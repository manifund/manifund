import type { JSONContent } from '@tiptap/core'

// The same document with every link mark dropped, so its links read as plain text.
export function withoutLinks(content: JSONContent | null | unknown): JSONContent | null {
  if (!content || typeof content !== 'object') return null
  const strip = (node: JSONContent): JSONContent => ({
    ...node,
    marks: node.marks?.filter((m) => m.type !== 'link'),
    content: node.content?.map(strip),
  })
  return strip(content as JSONContent)
}
