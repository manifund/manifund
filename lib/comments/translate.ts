import 'server-only'
import OpenAI from 'openai'
import type { JSONContent } from '@tiptap/core'
import { createAdminClient } from '@/db/supabase-admin'
import { log } from '@/lib/log'
import type { CommentRow } from './types'
import { toSegments, fromSegments, looksEnglish } from './translate-format'

// Machine translation of comments (C44). A comment is translated once, after it's saved; readers get the
// stored English version, so reading costs nothing. Gemini first: Gemini models led the human evaluations of
// WMT25 and WMT26 (the yearly machine-translation shared task), where Claude placed lower. Haiku if Gemini
// fails. Both go through OpenRouter, like the moderation check.
const PRIMARY_MODEL = 'google/gemini-3.8-flash'
const FALLBACK_MODEL = 'anthropic/claude-haiku-5.5'

const SYSTEM_PROMPT = `You translate comments on Manifund, a platform where people fund charitable projects (effective altruism, AI safety, science, global health). Comments are often informal and use community jargon (regrantor, impact certificate, EA, x-risk); keep jargon, names, usernames, URLs, numbers and code as they are.

You get JSON: {"segments": [...]}, the comment's paragraphs in order. Segments carry markup: <b>, <i>, <s> (bold, italic, strikethrough), <a N>…</a> (a link), <x N/> (a mention, image or code that stays as is) and <br/> (a line break).

1. Decide the main language the comment is written in, as an ISO 639-1 code. Judge the comment as a whole: an English comment that quotes another language is English.
2. If it is English, answer exactly {"lang": "en"}.
3. Otherwise answer {"lang": "<code>", "segments": [...]} with one English segment per input segment, in the same order. Translate faithfully and naturally, keeping the author's tone. Keep every tag, with its number, around the words it covers in your translation; never add, drop or renumber a tag. Escape <, > and & in text as &lt;, &gt; and &amp;.

Answer with the JSON only.`

export type Translation = { lang: string; translation: JSONContent | null; model: string | null }

export function hasTranslationKeys() {
  return Boolean(process.env.OPENROUTER_API_KEY)
}

// The language of a document and, if it isn't English, its English version. Throws if both models fail.
export async function translateDoc(doc: JSONContent): Promise<Translation> {
  const encoded = toSegments(doc)
  // Only images, code or mentions: nothing to translate ('zxx' is "no linguistic content").
  if (encoded.segments.length === 0) return { lang: 'zxx', translation: null, model: null }
  // Clearly English: skip the call (most comments).
  if (looksEnglish(encoded.segments)) return { lang: 'en', translation: null, model: null }
  let lastError: unknown
  for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const { lang, segments } = await callModel(model, encoded.segments)
      if (lang === 'en') return { lang, translation: null, model }
      return { lang, translation: fromSegments(encoded, segments!), model }
    } catch (e) {
      lastError = e
      log.warn('comment.translate_model_failed', { model, error: String(e) })
    }
  }
  throw lastError
}

async function callModel(model: string, segments: string[]) {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new Error('Missing OPENROUTER_API_KEY')
  const openrouter = new OpenAI({ apiKey, baseURL: 'https://openrouter.ai/api/v1' })
  const completion = await openrouter.chat.completions.create({
    model,
    max_tokens: 32_000,
    temperature: 0,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: JSON.stringify({ segments }) },
    ],
  })
  const raw = completion.choices[0]?.message?.content ?? ''
  const match = raw.match(/\{[\s\S]*\}/)
  if (!match) throw new Error(`no JSON in the answer: "${raw.slice(0, 120)}"`)
  const parsed = JSON.parse(match[0])
  const lang = typeof parsed.lang === 'string' ? parsed.lang.toLowerCase().trim() : ''
  if (!/^[a-z]{2,3}$/.test(lang)) throw new Error(`bad language code: ${parsed.lang}`)
  if (lang === 'en') return { lang }
  if (
    !Array.isArray(parsed.segments) ||
    parsed.segments.length !== segments.length ||
    !parsed.segments.every((s: unknown) => typeof s === 'string')
  ) {
    throw new Error(`expected ${segments.length} segments, got ${parsed.segments?.length}`)
  }
  return { lang, segments: parsed.segments as string[] }
}

// Translate a saved comment and store the result. Never throws: a comment without a translation just shows
// its own words. The write only lands if the words are still the ones translated (an edit, a removal or a
// doxxing hold since then clears the translation columns and changes edited_at or content).
export async function translateComment(
  comment: Pick<CommentRow, 'id' | 'content' | 'edited_at'>
): Promise<Translation | null> {
  if (!comment.content || !hasTranslationKeys()) return null
  let result: Translation
  try {
    result = await translateDoc(comment.content as JSONContent)
  } catch (e) {
    log.error('comment.translate_failed', { comment_id: comment.id, error: String(e) })
    return null
  }
  let update = createAdminClient()
    .from('comments')
    .update({
      lang: result.lang,
      translation: result.translation,
      translation_model: result.model,
    })
    .eq('id', comment.id)
    .is('lang', null)
    .not('content', 'is', null)
  update = comment.edited_at
    ? update.eq('edited_at', comment.edited_at)
    : update.is('edited_at', null)
  const { error } = await update
  if (error) {
    log.error('comment.translate_save_failed', { comment_id: comment.id, error })
    return null
  }
  if (result.translation) {
    log.info('comment.translated', {
      comment_id: comment.id,
      lang: result.lang,
      model: result.model,
    })
  }
  return result
}
