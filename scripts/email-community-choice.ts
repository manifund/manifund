import { appendFileSync, existsSync, readFileSync } from 'fs'
import path from 'path'
import { escapeHtml, postmarkResult, sendEmail, type EmailResult } from '@/utils/email'

// Sends the Community Choice 2026 launch email, written by Austin and kept in
// scripts/email-community-choice.md (first line `Subject: ...`, blank line, then the body).
// Plain text + minimal HTML so it reads like a hand-typed email; Postmark broadcast stream.
//
// Usage:
//   bun run scripts/email-community-choice.ts --csv people.csv              # dry run (default)
//   bun run scripts/email-community-choice.ts --test you@x.org [--csv people.csv]
//   bun run scripts/email-community-choice.ts --send --csv people.csv [--log path]
//
// The CSV needs an email column (email / Email / email_address) and may have a name column
// (name / full_name / first_name ...). --send appends each address Postmark accepts to
// scripts/.email-community-choice.sent.log, and skips addresses already in it on a rerun.
// Needs POSTMARK_SERVER_TOKEN in the environment (e.g. .env.local) for --test and --send.

const FROM = 'Austin from Manifund <austin@manifund.org>'
// Bulk mail goes on the broadcast stream, like the weekly digest (utils/weekly-digest.ts).
const MESSAGE_STREAM = 'broadcast'
const BATCH_SIZE = 500 // Postmark's limit per /email/batch call
const CONTENT_PATH = path.join(__dirname, 'email-community-choice.md')
const DEFAULT_LOG = path.join(__dirname, '.email-community-choice.sent.log')
// Postmark fills this in per recipient on broadcast streams.
const UNSUBSCRIBE = '{{{pm:unsubscribe}}}'
const GREETING = /^Hey \[friend\],$/m

type Recipient = { email: string; name?: string }

// ---------- args ----------

function parseArgs(argv: string[]) {
  const opts: { csv?: string; test?: string; send: boolean; log: string } = {
    send: false,
    log: DEFAULT_LOG,
  }
  const value = (i: number, flag: string) => {
    const v = argv[i + 1]
    if (!v || v.startsWith('--')) fail(`${flag} needs a value`)
    return v
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--csv') opts.csv = value(i++, a)
    else if (a === '--test') opts.test = value(i++, a)
    else if (a === '--log') opts.log = value(i++, a)
    else if (a === '--send') opts.send = true
    else if (a === '--dry-run') continue
    else fail(`Unknown argument: ${a}`)
  }
  if (opts.send && opts.test) fail('--send and --test are mutually exclusive')
  if (argv.includes('--dry-run') && (opts.send || opts.test))
    fail('--dry-run cannot be combined with --send or --test')
  if (!opts.test && !opts.csv) fail('--csv <path> is required (except with --test)')
  return opts
}

function fail(message: string): never {
  console.error(`Error: ${message}`)
  process.exit(1)
}

// ---------- CSV ----------

// Minimal RFC 4180 parser: quoted fields, doubled quotes, commas and newlines inside quotes.
function parseCsv(input: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const text = input.replace(/^﻿/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const normalizeHeader = (h: string) => h.toLowerCase().replace(/[^a-z]/g, '')
const EMAIL_HEADERS = ['email', 'emailaddress', 'mail']
// In order of preference: a first-name column beats a full-name one.
const NAME_HEADERS = ['firstname', 'first', 'givenname', 'name', 'fullname', 'displayname']
const EMAIL_RE = /^[^\s@<>",]+@[^\s@<>",]+\.[^\s@<>",]+$/

function readRecipients(csvPath: string) {
  if (!existsSync(csvPath)) fail(`CSV not found: ${csvPath}`)
  const [header, ...rows] = parseCsv(readFileSync(csvPath, 'utf8'))
  if (!header) fail(`CSV is empty: ${csvPath}`)
  const headers = header.map(normalizeHeader)
  const emailCol = headers.findIndex((h) => EMAIL_HEADERS.includes(h))
  if (emailCol === -1) fail(`No email column in ${csvPath} (headers: ${header.join(', ')})`)
  const nameCol = NAME_HEADERS.map((n) => headers.indexOf(n)).find((i) => i !== -1) ?? -1

  const recipients: Recipient[] = []
  const seen = new Set<string>()
  const skipped = { blank: 0, invalid: 0, duplicate: 0 }
  for (const row of rows) {
    if (row.every((f) => f.trim() === '')) continue // empty line, not a person
    const email = (row[emailCol] ?? '').trim().toLowerCase()
    if (!email) skipped.blank++
    else if (!EMAIL_RE.test(email)) skipped.invalid++
    else if (seen.has(email)) skipped.duplicate++
    else {
      seen.add(email)
      const name = nameCol === -1 ? '' : (row[nameCol] ?? '').trim()
      recipients.push({ email, ...(name ? { name } : {}) })
    }
  }
  return { recipients, skipped }
}

// ---------- rendering ----------

function loadContent() {
  const raw = readFileSync(CONTENT_PATH, 'utf8').replace(/\r\n/g, '\n')
  const match = raw.match(/^Subject:\s*(.+)\n\s*\n([\s\S]*)$/)
  if (!match)
    fail(`${CONTENT_PATH} must start with "Subject: ...", then a blank line, then the body`)
  return { subject: match[1].trim(), body: match[2].trim() }
}

function firstName(name?: string) {
  const first = name?.trim().split(/\s+/)[0]
  // Skip things that are clearly not a first name (an email, a handle, initials).
  if (!first || first.includes('@') || first.length < 2) return undefined
  return first
}

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'ul'; items: string[] }

function parseBlocks(body: string): Block[] {
  const blocks: Block[] = []
  for (const chunk of body.split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trim())
    if (lines.every((l) => /^[-*]\s+/.test(l)))
      blocks.push({ kind: 'ul', items: lines.map((l) => l.replace(/^[-*]\s+/, '')) })
    else if (lines.length === 1 && /^#{1,6}\s+/.test(lines[0]))
      blocks.push({ kind: 'h', text: lines[0].replace(/^#{1,6}\s+/, '') })
    else blocks.push({ kind: 'p', text: lines.join(' ') })
  }
  return blocks
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g
const BOLD = /\*\*(.+?)\*\*/g
const ITALIC = /(^|[^*\w])[*_](?![\s*_])(.+?)[*_](?![*\w])/g

// Links are swapped for placeholder tokens first, so the emphasis rules never touch their URLs.
function withLinks(
  s: string,
  link: (text: string, url: string) => string,
  rest: (s: string) => string
) {
  const links: string[] = []
  const tokenized = s.replace(LINK, (_, text: string, url: string) => {
    links.push(link(text, url))
    return `\u0000${links.length - 1}\u0000`
  })
  return rest(tokenized).replace(/\u0000(\d+)\u0000/g, (_, i: string) => links[Number(i)])
}

const inlineText = (s: string) =>
  withLinks(
    s,
    (text, url) => (text === url ? url : `${text} (${url})`),
    (t) => t.replace(BOLD, '$1').replace(ITALIC, '$1$2')
  )

const inlineHtml = (s: string) =>
  withLinks(
    s,
    (text, url) => `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>`,
    (t) => escapeHtml(t).replace(BOLD, '<b>$1</b>').replace(ITALIC, '$1<i>$2</i>')
  )

function render(recipient: Recipient | undefined, content = loadContent()) {
  const first = firstName(recipient?.name)
  const body = content.body.replace(GREETING, first ? `Hey ${first},` : 'Hi there,')
  const blocks = parseBlocks(body)

  const textBody =
    blocks
      .map((b) =>
        b.kind === 'ul' ? b.items.map((i) => `- ${inlineText(i)}`).join('\n') : inlineText(b.text)
      )
      .join('\n\n') +
    `\n\nIf you'd rather not get emails like this, unsubscribe here: ${UNSUBSCRIBE}\n`

  const htmlBody =
    blocks
      .map((b) =>
        b.kind === 'ul'
          ? `<ul>\n${b.items.map((i) => `<li>${inlineHtml(i)}</li>`).join('\n')}\n</ul>`
          : b.kind === 'h'
            ? `<p><b>${inlineHtml(b.text)}</b></p>`
            : `<p>${inlineHtml(b.text)}</p>`
      )
      .join('\n') +
    `\n<p>If you'd rather not get emails like this, <a href="${UNSUBSCRIBE}">unsubscribe here</a>.</p>\n`

  return { subject: content.subject, textBody, htmlBody }
}

// ---------- Postmark ----------

function requireToken() {
  if (!process.env.POSTMARK_SERVER_TOKEN)
    fail('POSTMARK_SERVER_TOKEN is not set (put it in .env.local or export it)')
}

type PostmarkAnswer = { ErrorCode?: number; Message?: string; MessageID?: string }

// One /email/batch call. Returns one result per message, or throws if Postmark refused the whole
// call (bad token, malformed request, network), since every later batch would fail the same way.
async function sendBatch(recipients: Recipient[]): Promise<EmailResult[]> {
  const content = loadContent()
  const payload = recipients.map((r) => {
    const { subject, textBody, htmlBody } = render(r, content)
    return {
      From: FROM,
      To: r.email,
      Subject: subject,
      TextBody: textBody,
      HtmlBody: htmlBody,
      MessageStream: MESSAGE_STREAM,
    }
  })
  const response = await fetch('https://api.postmarkapp.com/email/batch', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Postmark-Server-Token': process.env.POSTMARK_SERVER_TOKEN ?? '',
    },
    body: JSON.stringify(payload),
  })
  const json = (await response.json().catch(() => null)) as PostmarkAnswer[] | PostmarkAnswer | null
  if (!Array.isArray(json) || json.length !== recipients.length) {
    const r = postmarkResult(response.status, { ErrorCode: -1, ...(json as PostmarkAnswer) })
    throw new Error(`Postmark refused the batch: ${r.ok ? 'unexpected answer' : r.message}`)
  }
  return json.map((entry) => postmarkResult(response.status, entry))
}

function readSentLog(logPath: string) {
  if (!existsSync(logPath)) return new Set<string>()
  return new Set(
    readFileSync(logPath, 'utf8')
      .split('\n')
      .map((l) => l.trim().toLowerCase())
      .filter(Boolean)
  )
}

// ---------- modes ----------

function printSkipped(recipients: Recipient[], skipped: Record<string, number>) {
  const total = skipped.blank + skipped.invalid + skipped.duplicate
  console.log(`Recipients: ${recipients.length}`)
  console.log(
    `Skipped rows: ${total} (blank email ${skipped.blank}, invalid ${skipped.invalid}, duplicate ${skipped.duplicate})`
  )
}

function printSample(recipient: Recipient | undefined) {
  const { subject, textBody, htmlBody } = render(recipient)
  console.log(`\nSample for: ${recipient ? recipient.email : '(no recipient)'}`)
  console.log(`From: ${FROM}`)
  console.log(`Stream: ${MESSAGE_STREAM}`)
  console.log(`Subject: ${subject}`)
  console.log('\n----- TEXT -----')
  console.log(textBody)
  console.log('----- HTML -----')
  console.log(htmlBody)
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const { recipients, skipped } = opts.csv
    ? readRecipients(opts.csv)
    : { recipients: [], skipped: { blank: 0, invalid: 0, duplicate: 0 } }

  if (opts.test) {
    requireToken()
    if (!EMAIL_RE.test(opts.test)) fail(`Not an email address: ${opts.test}`)
    const sample = recipients[0]
    const { subject, textBody, htmlBody } = render(sample)
    console.log(
      `TEST -> ${opts.test} (rendered as ${sample ? `${sample.email}'s copy` : 'a nameless copy'})`
    )
    const result = await sendEmail(opts.test, subject, htmlBody, textBody, FROM, MESSAGE_STREAM, {
      script: 'email-community-choice',
    })
    if (!result.ok) fail(`Postmark refused the test send: ${result.message}`)
    console.log(`Sent (Postmark MessageID ${result.messageId})`)
    return
  }

  printSkipped(recipients, skipped)

  if (!opts.send) {
    printSample(recipients[0])
    console.log('Dry run: nothing sent. Re-run with --test <email> or --send.')
    return
  }

  requireToken()
  const alreadySent = readSentLog(opts.log)
  const todo = recipients.filter((r) => !alreadySent.has(r.email))
  console.log(`Already sent (in ${opts.log}): ${recipients.length - todo.length}`)
  console.log(`Sending to ${todo.length}...`)

  let sent = 0
  const failed: { email: string; message: string }[] = []
  for (let i = 0; i < todo.length; i += BATCH_SIZE) {
    const chunk = todo.slice(i, i + BATCH_SIZE)
    let results: EmailResult[]
    try {
      results = await sendBatch(chunk)
    } catch (e) {
      console.error(`\n${(e as Error).message}`)
      console.error(`Stopped after ${sent} sent. Rerun to continue; sent addresses are skipped.`)
      break
    }
    results.forEach((result, j) => {
      const { email } = chunk[j]
      if (result.ok) {
        appendFileSync(opts.log, `${email}\n`)
        sent++
        console.log(`sent ${email}`)
      } else {
        failed.push({ email, message: `${result.errorCode ?? ''} ${result.message}`.trim() })
        console.error(`FAILED ${email}: ${result.errorCode ?? ''} ${result.message}`)
      }
    })
  }

  console.log('\nSummary')
  console.log(`  sent: ${sent}`)
  console.log(`  skipped (already sent): ${recipients.length - todo.length}`)
  console.log(`  failed: ${failed.length}`)
  console.log(`  not attempted: ${todo.length - sent - failed.length}`)
  for (const f of failed) console.log(`    ${f.email}: ${f.message}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
