import { formatDateUtc } from '@/utils/formatting'
import { dueOn, type ReminderStep } from '@/utils/update-schedule'
import { firstName, names, type AudiencePerson, type UpdateAudience } from '@/utils/update-audience'
import { escapeHtml } from '@/utils/email'
import { notificationModel } from '@/lib/notifications/notification-email'

// The update reminder emails (P26, P34), for the "notification" Postmark template
// (TEMPLATE_IDS.NOTIFICATION): short paragraphs, a link to the project, the faces of who will read
// the update (P33), and links that open the update and close forms directly (?action=).

const SITE = 'https://manifund.org'
const ORANGE = '#ea580c'

type ProjectBits = { title: string; slug: string; type: string }

const projectUrl = (slug: string, action?: 'update' | 'close') =>
  `${SITE}/projects/${slug}${action ? `?action=${action}` : ''}`

const link = (href: string, html: string) =>
  `<a href="${escapeHtml(href)}" target="_blank" style="color: ${ORANGE}; text-decoration: none; font-weight: bold;">${html}</a>`

const para = (html: string) => `<p style="margin: 0 0 14px; line-height: 1.5em;">${html}</p>`

// Supabase-hosted photos come as a 56px square crop (sharp at 28px, and never stretched into an
// oval in clients that ignore object-fit); other hosts' photos as they are.
function thumbnail(url: string) {
  return url.includes('/storage/v1/object/public/')
    ? `${url.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/')}?width=56&height=56&resize=cover`
    : url
}

// A 28px round photo, or the first letter on grey for people without one. Links to their profile;
// their name shows on hover.
function face(p: AudiencePerson) {
  const name = escapeHtml(p.full_name || p.username)
  const inner = p.avatar_url
    ? `<img src="${escapeHtml(thumbnail(p.avatar_url))}" width="28" height="28" alt="${name}" style="display: block; width: 28px; min-width: 28px; max-width: 28px; height: 28px; border-radius: 50%; border: 0; object-fit: cover;" />`
    : `<div style="width: 28px; height: 28px; border-radius: 50%; background: #e5e7eb; color: #4b5563; font-size: 13px; line-height: 28px; text-align: center;">${escapeHtml(firstName(p).slice(0, 1).toUpperCase())}</div>`
  // A fixed-width cell: the template's img { max-width: 100% } would otherwise let the sentence
  // beside the faces squeeze the cell, narrowing each photo into an oval.
  return `<td width="32" style="width: 32px; min-width: 32px; padding: 0; vertical-align: middle;"><a href="${escapeHtml(`${SITE}/${p.username}`)}" target="_blank" title="${name}" style="text-decoration: none; display: block;">${inner}</a></td>`
}

// The faces on a line of their own, the sentence under them: nothing beside the faces competes
// for width, on narrow phone screens too.
function readerRow(people: AudiencePerson[], html: string) {
  return (
    `<table cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin: 0 0 4px;"><tr>` +
    people.map(face).join('') +
    `</tr></table>` +
    `<div style="font-size: 14px; line-height: 1.4em; color: #374151; margin: 0 0 12px;">${html}</div>`
  )
}

// Who will read the update, with their faces (P33); '' when nobody would.
function readersHtml(audience: UpdateAudience, slug: string) {
  const { followers, followerCount, admins } = audience
  const rows: string[] = []
  if (followerCount > 0) {
    // "Maya, Sam, Lee and <a>25 others</a>": the rest link to the full list of followers.
    const shown = followers.slice(0, 3).map((p) => escapeHtml(firstName(p)))
    const rest = followerCount - shown.length
    const who =
      rest > 0
        ? `${shown.join(', ')} and ${link(`${SITE}/projects/${slug}/followers`, `${rest} other${rest === 1 ? '' : 's'}`)}`
        : escapeHtml(names(followers, followerCount))
    rows.push(
      readerRow(
        followers,
        `${who} ${followerCount === 1 ? 'follows' : 'follow'} your project and will get your update by email.`
      )
    )
  }
  if (admins.length > 0) {
    rows.push(
      readerRow(
        admins,
        escapeHtml(`${names(admins, admins.length)} from the Manifund team read every update.`)
      )
    )
  }
  if (!rows.length) return ''
  return (
    `<div style="margin: 4px 0 18px; padding: 12px 14px; background: #f9fafb; border-radius: 8px;">` +
    `<div style="font-size: 13px; font-weight: bold; color: #111827; margin: 0 0 8px;">Who will read it</div>` +
    rows.join('') +
    `</div>`
  )
}

function readersText(audience: UpdateAudience, slug: string) {
  const { followers, followerCount, admins } = audience
  const lines: string[] = []
  if (followerCount > 0) {
    lines.push(
      `${names(followers, followerCount)} ${followerCount === 1 ? 'follows' : 'follow'} your project and will get your update by email.`
    )
  }
  if (admins.length > 0) {
    lines.push(`${names(admins, admins.length)} from the Manifund team read every update.`)
  }
  if (followerCount > 0) lines.push(`Everyone who follows: ${SITE}/projects/${slug}/followers`)
  return lines.length ? `Who will read it:\n${lines.join('\n')}` : ''
}

// The required-update reminder (P26): on the due date, a week later and two weeks later.
export function reminderEmail(
  props: ProjectBits & {
    update_interval_months: number
    updates_optional: boolean
    dueDate: Date
    step: ReminderStep
    audience: UpdateAudience
    now?: Date
  }
) {
  const { title, slug, type, update_interval_months, updates_optional, dueDate, step } = props
  const funders = type === 'cert' ? 'investors' : 'donors'
  const dueText = formatDateUtc(dueDate, { month: 'long', day: 'numeric' })
  const dueToday = dueOn(dueDate) === dueOn(props.now ?? new Date())
  const projectLink = link(projectUrl(slug), escapeHtml(title))

  const opening =
    // "Due today" only on the due date itself (a run can be missed, e.g. around a deploy).
    dueToday
      ? [`A progress update on `, ` is due today (${dueText}).`]
      : step === 0
        ? [`A progress update on `, ` was due on ${dueText}.`]
        : [`A progress update on `, ` was due on ${dueText}, and we haven't seen one yet.`]
  const why = `Your grant agreement asks for an update at least every ${update_interval_months} months, so Manifund and your ${funders} know how things are going. It can be short and informal: what you've done so far, what's next, and anything you need help with.`
  const escalation =
    step === 2 && !updates_optional
      ? "This is our last automatic reminder. Next, someone from the Manifund team will follow up with you. Projects with an overdue report are marked publicly and can't receive donations or withdraw funds until they post."
      : ''
  const closeBefore = "If you're done working on this or want to end your grant period, you can "
  const closeLinkText = 'close your project and post a final report'

  const html = [
    para(`${opening[0]}${projectLink}${escapeHtml(opening[1])}`),
    para(escapeHtml(why)),
    readersHtml(props.audience, slug),
    escalation ? para(escapeHtml(escalation)) : '',
    para(`${escapeHtml(closeBefore)}${link(projectUrl(slug, 'close'), closeLinkText)} instead.`),
  ].join('')
  const text = [
    `${opening[0]}"${title}"${opening[1]}`,
    why,
    readersText(props.audience, slug),
    escalation,
    `${closeBefore}${closeLinkText} instead: ${projectUrl(slug, 'close')}`,
  ]
    .filter(Boolean)
    .join('\n\n')

  return notificationModel({
    subject:
      step === 0
        ? dueToday
          ? `Your update on ${title} is due today`
          : `Your update on ${title} is due`
        : step === 1
          ? `Reminder: your update on ${title} is overdue`
          : `Final reminder: your update on ${title} is overdue`,
    heading: step === 0 ? 'Your project update is due' : 'Your project update is overdue',
    htmlContent: html,
    textContent: text,
    button: { url: projectUrl(slug, 'update'), text: 'Post an update' },
  })
}

// The optional monthly reminder (P34): between required updates, no follow-up.
export function monthlyReminderEmail(
  props: ProjectBits & { dueDate: Date; audience: UpdateAudience }
) {
  const { title, slug, type, dueDate } = props
  const funders = type === 'cert' ? 'investors' : 'donors'
  const projectLink = link(projectUrl(slug), escapeHtml(title))
  const ask = `Want to share how it's going? Monthly updates are optional but encouraged, and they can be short and informal: what you've done so far, what's next, and anything you need help with. They're a good chance to get feedback, help, and support from ${funders}.`
  const why = `Your next required update is due on ${formatDateUtc(dueDate, { month: 'long', day: 'numeric' })}.`

  const html = [
    para(`It's been a month since your last update on ${projectLink}.`),
    para(escapeHtml(ask)),
    readersHtml(props.audience, slug),
    para(escapeHtml(why)),
  ].join('')
  const text = [
    `It's been a month since your last update on "${title}".`,
    ask,
    readersText(props.audience, slug),
    why,
  ]
    .filter(Boolean)
    .join('\n\n')

  return notificationModel({
    subject: `Share a quick update on ${title}?`,
    heading: 'How is your project going?',
    htmlContent: html,
    textContent: text,
    button: { url: projectUrl(slug, 'update'), text: 'Post an update' },
  })
}
