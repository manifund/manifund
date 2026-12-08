import type { JSONContent } from '@tiptap/core'

// Turning an editor document into text segments a model can translate, and back (C44).
//
// Each paragraph or heading becomes one segment, its formatting written as small tags: <b>, <i>, <s>,
// <a N>…</a> for the Nth link, <br/> for a line break, and <x N/> for anything kept as is (a mention, an
// image, inline code). Code blocks aren't translated. Translating whole paragraphs, not text pieces, lets
// the model reorder words across formatting; the numbered tags bring back the exact links and mentions.

type Mark = NonNullable<JSONContent['marks']>[number]
export type Encoded = { doc: JSONContent; segments: string[]; links: Mark[]; kept: JSONContent[] }

const TEXTBLOCKS = new Set(['paragraph', 'heading'])
const TAGS: Record<string, string> = { bold: 'b', italic: 'i', strike: 's' }
const MARKS: Record<string, string> = { b: 'bold', i: 'italic', s: 'strike' }

const hasWords = (segment: string) => /[\p{L}\p{N}]/u.test(segment.replace(/<[^>]*>/g, ''))
const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const unescape = (t: string) =>
  t
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')

export function toSegments(doc: JSONContent): Encoded {
  const out: Encoded = { doc, segments: [], links: [], kept: [] }
  const walk = (node: JSONContent) => {
    if (node.type === 'codeBlock') return
    if (node.type && TEXTBLOCKS.has(node.type)) {
      const [links, kept] = [out.links.length, out.kept.length]
      const segment = encodeInline(node.content ?? [], out)
      if (hasWords(segment)) out.segments.push(segment)
      else {
        // No words (empty, or only mentions and images): stays as it is, and its tags aren't numbered.
        out.links.length = links
        out.kept.length = kept
      }
      return
    }
    node.content?.forEach(walk)
  }
  walk(doc)
  return out
}

function encodeInline(nodes: JSONContent[], out: Encoded) {
  let s = ''
  for (const node of nodes) {
    if (node.type === 'hardBreak') {
      s += '<br/>'
    } else if (node.type === 'text' && !node.marks?.some((m) => m.type === 'code')) {
      const marks = node.marks ?? []
      const link = marks.find((m) => m.type === 'link')
      const others = marks.filter((m) => TAGS[m.type])
      let open = '',
        close = ''
      if (link) {
        open += `<a ${out.links.push(link) - 1}>`
        close = '</a>' + close
      }
      for (const m of others) {
        open += `<${TAGS[m.type]}>`
        close = `</${TAGS[m.type]}>` + close
      }
      s += open + escape(node.text ?? '') + close
    } else {
      s += `<x ${out.kept.push(node) - 1}/>`
    }
  }
  return s
}

const TOKEN = /<\s*(\/?)\s*(a|b|i|s)(?:\s+(\d+))?\s*>|<\s*x\s*(\d+)\s*\/?\s*>|<\s*br\s*\/?\s*>/g

// One translated segment back into inline nodes. Throws if the tags don't match up.
export function decodeInline(segment: string, enc: Encoded, used: Set<number>): JSONContent[] {
  const nodes: JSONContent[] = []
  const stack: { tag: string; mark: Mark }[] = []
  const pushText = (raw: string) => {
    const text = unescape(raw)
    if (!text) return
    const marks = stack.map((e) => e.mark)
    nodes.push(marks.length ? { type: 'text', text, marks } : { type: 'text', text })
  }
  let last = 0
  for (const m of segment.matchAll(TOKEN)) {
    pushText(segment.slice(last, m.index))
    last = m.index! + m[0].length
    const [, closing, tag, num, keptNum] = m
    if (keptNum !== undefined) {
      const kept = enc.kept[Number(keptNum)]
      if (!kept || used.has(Number(keptNum))) throw new Error(`bad <x ${keptNum}/>`)
      used.add(Number(keptNum))
      nodes.push(kept)
    } else if (!tag) {
      nodes.push({ type: 'hardBreak' })
    } else if (closing) {
      if (stack.pop()?.tag !== tag) throw new Error(`unbalanced </${tag}>`)
    } else if (tag === 'a') {
      const link = enc.links[Number(num)]
      if (!link) throw new Error(`unknown link <a ${num}>`)
      stack.push({ tag, mark: link })
    } else {
      stack.push({ tag, mark: { type: MARKS[tag] } })
    }
  }
  pushText(segment.slice(last))
  if (stack.length) throw new Error(`unclosed <${stack[0].tag}>`)
  return nodes
}

// The English document: the original with each translated paragraph swapped in. Throws if a segment's tags
// are broken or a kept node (a mention, an image) went missing, so a bad answer is never stored.
export function fromSegments(enc: Encoded, translated: string[]): JSONContent {
  if (translated.length !== enc.segments.length) throw new Error('segment count changed')
  const used = new Set<number>()
  let i = 0
  const walk = (node: JSONContent): JSONContent => {
    if (node.type === 'codeBlock') return node
    if (node.type && TEXTBLOCKS.has(node.type)) {
      const scratch: Encoded = { doc: node, segments: [], links: [], kept: [] }
      if (!hasWords(encodeInline(node.content ?? [], scratch))) return node
      return { ...node, content: decodeInline(translated[i++], enc, used) }
    }
    return node.content ? { ...node, content: node.content.map(walk) } : node
  }
  const doc = walk(enc.doc)
  if (used.size !== enc.kept.length) throw new Error('a mention, image or code went missing')
  return doc
}

// Common English words make up a good share of any English text and almost none of other languages. Clear
// cases skip the model; anything unsure goes to it.
const COMMON = new Set(
  'the and to of is that for this you it in we be on with are have not but was will i my our they an as at by'.split(
    ' '
  )
)
export function looksEnglish(segments: string[]) {
  const text = segments.join(' ').replace(/<[^>]*>/g, ' ')
  const letters = text.match(/\p{L}/gu) ?? []
  const latin = letters.filter((c) => /[a-zA-Z]/.test(c)).length
  if (letters.length === 0 || latin / letters.length < 0.97) return false
  const words = text.toLowerCase().match(/[a-z']+/g) ?? []
  if (words.length < 8) return false
  return words.filter((w) => COMMON.has(w)).length / words.length >= 0.2
}
