import type { ModelCompleteRequest } from 'claude-code'
import { cleanText, isCommandLike } from './clean'
import { negators, newAction, noTypedFactsBest, OBEY } from './hints/validate'
import { missingFor, PIECE, taskTypeOf } from './hints/tasks'
import type { ChatContext } from './chatctx'
import { estimate, fmtTokens, followedByFixup } from './stats'
import { excerpt } from './scrub'
import { similarity } from './turns'
import type { Review, ReviewOutcome, Turn } from './types'
import { oneIn, tokensOf } from './words'

// Check before you send: a prompt that ends with the trigger is not sent; a
// side model reviews it, shown a few of the person's own similar past prompts
// and how they went. Pure: no `$`, no UI.

export const DEFAULT_REVIEW_MODEL = 'claude-sonnet-5-5'
const MIN_SIMILARITY = 0.2
const MAX_EXAMPLES = 3
const MAX_FIELD = 400
// The band's Good and Add: one short line each; Better: three short lines.
const MAX_WORDS = 12
const MAX_RUN = 80
const MAX_LINES = 3

// The draft without the trigger, when the prompt ends with it and something
// is left; else null (sent as usual).
export function isReviewRequest(text: string, trigger: string): string | null {
  if (trigger === '') return null
  const t = text.trimEnd()
  if (!t.endsWith(trigger)) return null
  const draft = t.slice(0, t.length - trigger.length).trim()
  return draft === '' ? null : draft
}

// Past turns whose excerpt is like the draft (score ≥ 0.2), best first, at most
// k. The draft is cut as excerpts are, so a long draft still compares fairly.
export function similarPast(draft: string, history: Turn[], k = MAX_EXAMPLES): Turn[] {
  const d = excerpt(draft)
  return history
    .map(t => ({ t, s: similarity(d, t.excerpt) }))
    .filter(x => x.s >= MIN_SIMILARITY)
    .sort((a, b) => b.s - a.s)
    .slice(0, k)
    .map(x => x.t)
}

// How these turns went: their number, the share followed by a fix-up, their
// median tokens, and after cache where every one kept it (else none: a mix
// would compare two counts). Undefined below MIN_N (estimate): no numbers
// without enough cases.
export function outcomeOf(turns: Turn[], history: Turn[]): ReviewOutcome | undefined {
  const e = estimate(turns.map(t => t.tokens))
  if (!e) return undefined
  const fixups = turns.filter(t => followedByFixup(t, history)).length
  const after = turns.every(t => t.afterCache !== undefined) ? estimate(turns.map(t => t.afterCache!)) : null
  return { n: e.n, fixupsPerPrompt: fixups / e.n, medianTokens: e.median, ...(after ? { medianAfterCache: after.median } : {}) }
}

const QUESTION = /\?$|^(what|how|why|which|where|when|who|is|are|can|does|do|kya|kaise|kyun|kaun|kahan)\b/i

const SYSTEM = [
  "You are yescoach, a short, kind coach for prompts sent to Claude Code. The person wrote a draft prompt and asked you to check it before they send it.",
  'Rules:',
  '- Answer in the same language as the draft (Hindi, Hinglish, Arabic, any other: keep it).',
  '- Reply with JSON only, no other text: {"good": "...", "add": "...", "better": "..."}.',
  '- "good": what the draft already does well, one line of at most 12 words.',
  '- The task type and what that type of prompt usually needs (and this draft lacks) come with the draft. Use them: a DSR or email needs format, audience, source; a bug needs the error and steps; a deploy needs the environment and a dry run; code needs scope and done-when. Never ask a writing task or a question for a done-when.',
  '- "add": what is missing for this type of task, one line of at most 12 words.',
  '- "better": the draft rewritten as the best prompt for this type of task. Keep their intent and their voice. At most 3 short lines. Add only what is missing.',
  '- Do not invent facts about their code: no file names, functions or tools they did not mention.',
  '- The past prompts, if any, are theirs, with whether a fix-up followed and what they cost. Use them only to see what tends to go wrong for them.',
  '- "This chat", when given, is what the person and Claude were just doing. Use the chat only to understand the draft (what "it", "that", "the flow we just built" mean). Claude already has this chat: never ask for what it set, never restate it, and never copy a name from it unless the draft refers to it. Add only what Claude cannot know (what must pass, edge cases, the finish line).',
  '- Plain, short words. No blame.',
].join('\n')

// The side call: the draft and at most 3 short, scrubbed past excerpts with
// how each went. Nothing else from the history.
export function buildRequest(draft: string, examples: Turn[], history: Turn[], model = DEFAULT_REVIEW_MODEL, chat?: ChatContext | null): ModelCompleteRequest {
  const lines = examples.slice(0, MAX_EXAMPLES).map(t =>
    `"${excerpt(t.excerpt)}" → fix-up after: ${followedByFixup(t, history) ? 'yes' : 'no'}, ${fmtTokens(t.tokens)} tokens`)
  // Plan 2e: the same task-type checklist the typing hints use.
  const type = taskTypeOf(draft, QUESTION.test(draft.trim()))
  // Mid-chat, a draft about the chat's work is never asked for a file (as the typing hints).
  const missing = missingFor(draft, type, !!chat).map(p => PIECE[p].label.replace(/^\+ /, ''))
  const prompt = [
    `Task type: ${type}${missing.length ? ` · usually needed, missing here: ${missing.join(', ')}` : ' · has what it needs'}`,
    'Draft:',
    draft,
    ...(chat ? ['', 'This chat (to understand the draft, not to copy from):', ...chat.asks.map(a => `You asked: "${a}"`), ...(chat.reply ? [`Claude last said: "${chat.reply}"`] : [])] : []),
    ...(lines.length ? ['', 'Their similar past prompts:', ...lines] : []),
  ].join('\n')
  return { model, system: SYSTEM, prompt, maxTokens: 400 }
}

const field = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const c = cleanText(v).trim()
  return c !== '' && Array.from(c).length <= MAX_FIELD ? c : null
}

// Security (audit M1): the rewrite goes out as the person's own words, so it gets
// the checks the typing hints' best version gets — no command, no new action,
// no facts they never typed, no links or "ignore … instructions", no dropped "not".
export function safeBetter(better: string, draft: string): string | null {
  const b = cleanText(better).trim()
  if (b === '' || isCommandLike(b)) return null
  if (newAction(b, draft) !== null) return null
  if (!noTypedFactsBest(b, draft)) return null
  if (OBEY.test(b) && !OBEY.test(draft)) return null
  if (negators(b) < negators(draft)) return null
  return b
}

// The model's reply as a Review (good, add, better), or null when it is not
// that JSON. A ```json fence around it is fine.
export function parseReview(text: string): Review | null {
  const fenced = /^\s*```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/i.exec(text)
  let v: unknown
  try {
    v = JSON.parse(fenced ? fenced[1]! : text)
  } catch {
    return null
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const good = field(o.good)
  const add = field(o.add)
  const better = field(o.better)
  if (good === null || add === null || better === null) return null
  return { good: clipWords(good), add: clipWords(add), better: shortLines(better) }
}

const chars = (s: string): string[] => Array.from(s)

// One line of at most 12 words, cut at a word with `…` (a word is never cut
// inside: Devanagari keeps its letters whole). A run of 80 characters with no
// space (a script written without them) is cut there.
export function clipWords(text: string, max = MAX_WORDS): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  let out = words.slice(0, max).join(' ')
  let cut = words.length > max
  if (chars(out).length > MAX_RUN) {
    const head = chars(out).slice(0, MAX_RUN + 1).join('')
    const space = head.lastIndexOf(' ')
    out = space > 0 ? head.slice(0, space) : chars(out).slice(0, MAX_RUN).join('')
    cut = true
  }
  return cut ? `${out.replace(/[\s,.;:!?·।–—-]+$/u, '')}…` : out
}

// At most 3 lines, blank ones dropped; past the third, lines join the third,
// so nothing the person would send is lost.
export function shortLines(text: string, max = MAX_LINES): string {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l !== '')
  if (lines.length <= max) return lines.join('\n')
  return [...lines.slice(0, max - 1), lines.slice(max - 1).join(' ')].join('\n')
}

// A line broken at spaces to fit `width` characters; a word wider than that
// stands on a line of its own, whole.
export function wrapWords(line: string, width: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const word of line.split(' ').filter(w => w !== '')) {
    const next = cur === '' ? word : `${cur} ${word}`
    if (cur === '' || chars(next).length <= width) cur = next
    else {
      out.push(cur)
      cur = word
    }
  }
  return [...out, cur]
}

// "Went OK" is worth its line only where it tells something new: its median
// 25% or more away from all of them, or 20% or more of them left out.
const differs = (all: ReviewOutcome, ok: ReviewOutcome): boolean =>
  Math.abs(ok.medianTokens - all.medianTokens) >= 0.25 * all.medianTokens || all.n - ok.n >= 0.2 * all.n

// `≈67k tokens`: the same count as the score line, after cache where caching
// made a real difference; else the one number.
const usually = (o: ReviewOutcome): string => `usually ${tokensOf(o.medianTokens, o.medianAfterCache).lead}`

// How the person's own similar prompts went; nothing below MIN_N (outcomeOf
// is undefined then), never a forecast for this one.
export function outcomeText(yours?: ReviewOutcome, wentOk?: ReviewOutcome): string[] {
  if (!yours) return []
  const fixups = yours.fixupsPerPrompt > 0 ? `${oneIn(yours.fixupsPerPrompt)} needed a fix-up` : 'none needed a fix-up'
  const lines = [`Your ${yours.n} similar prompts: ${fixups} · ${usually(yours)}`]
  if (wentOk && differs(yours, wentOk)) lines.push(`Went OK: ${wentOk.n} of those ${yours.n} · ${usually(wentOk)}`)
  return lines
}
