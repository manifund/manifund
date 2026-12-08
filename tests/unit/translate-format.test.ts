import { describe, expect, test } from 'bun:test'
import type { JSONContent } from '@tiptap/core'
import { toSegments, fromSegments, looksEnglish } from '@/lib/comments/translate-format'

// C44: a translation keeps the comment's formatting, links and mentions.
const doc: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Hola ' },
        { type: 'mention', attrs: { id: 'u1', label: 'ana' } },
        { type: 'text', text: ', mira ' },
        {
          type: 'text',
          text: 'este enlace',
          marks: [{ type: 'link', attrs: { href: 'https://x.org' } }],
        },
        { type: 'text', text: ' y ' },
        { type: 'text', text: 'npm i', marks: [{ type: 'code' }] },
        { type: 'hardBreak' },
        { type: 'text', text: 'muy <importante>', marks: [{ type: 'bold' }, { type: 'italic' }] },
      ],
    },
    { type: 'paragraph' },
    { type: 'codeBlock', content: [{ type: 'text', text: 'const x = 1' }] },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Gracias' }] }],
        },
      ],
    },
  ],
}

describe('C44 translation format', () => {
  test('encodes paragraphs with numbered tags, skipping code and empty blocks', () => {
    const enc = toSegments(doc)
    expect(enc.segments).toEqual([
      'Hola <x 0/>, mira <a 0>este enlace</a> y <x 1/><br/><b><i>muy &lt;importante&gt;</i></b>',
      'Gracias',
    ])
  })

  test('decodes a translation back, with links, mentions and marks intact', () => {
    const enc = toSegments(doc)
    const out = fromSegments(enc, [
      'Hi <x 0/>, look at <a 0>this link</a> and <x 1/><br/><b><i>very &lt;important&gt;</i></b>',
      'Thanks',
    ])
    const p = out.content![0].content!
    expect(p[1]).toEqual({ type: 'mention', attrs: { id: 'u1', label: 'ana' } })
    expect(p[3]).toEqual({
      type: 'text',
      text: 'this link',
      marks: [{ type: 'link', attrs: { href: 'https://x.org' } }],
    })
    expect(p[5]).toEqual({ type: 'text', text: 'npm i', marks: [{ type: 'code' }] })
    expect(p[6]).toEqual({ type: 'hardBreak' })
    expect(p[7]).toEqual({
      type: 'text',
      text: 'very <important>',
      marks: [{ type: 'bold' }, { type: 'italic' }],
    })
    expect(out.content![2]).toEqual(doc.content![2]) // code block untouched
    expect(out.content![3].content![0].content![0].content).toEqual([
      { type: 'text', text: 'Thanks' },
    ])
    expect(doc.content![0].content![0].text).toBe('Hola ') // the original isn't changed
  })

  test('refuses a translation that drops a mention or breaks a tag', () => {
    const enc = toSegments(doc)
    expect(() => fromSegments(enc, ['Hi, look <a 0>here</a> <x 1/>', 'Thanks'])).toThrow()
    expect(() => fromSegments(enc, ['Hi <x 0/> <b>x <x 1/>', 'Thanks'])).toThrow()
    expect(() => fromSegments(enc, ['Hi <x 0/> <x 1/> <a 7>x</a>', 'Thanks'])).toThrow()
    expect(() => fromSegments(enc, ['Hi <x 0/> <x 1/>'])).toThrow()
  })

  test('only clearly English text skips the model', () => {
    expect(
      looksEnglish([
        'Thanks for the update, this is a great project and we are excited to fund it.',
      ])
    ).toBe(true)
    expect(looksEnglish(['Thanks a lot!'])).toBe(false) // too short to tell
    expect(
      looksEnglish([
        'Saya bukan pemberi hibah, tetapi sebagai seorang peneliti saya ingin bertanya.',
      ])
    ).toBe(false)
    expect(
      looksEnglish(['Me parece un proyecto muy interesante y espero que consigan la financiación.'])
    ).toBe(false)
    expect(
      looksEnglish(['这是一个很好的项目，我们希望它能成功。 The and the and the and the'])
    ).toBe(false)
  })
})
