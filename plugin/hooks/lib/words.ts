import { fmtTokens } from './stats'
import type { Kind, Score } from './types'

// What the person reads: kinds in plain words, rates as "1 in N", their own
// prompts quoted short with links hidden.

// The prompts a score compares with, after "similar" (`similar UI prompts`).
const PROMPTS: Record<Kind, string> = {
  ui: 'UI prompts',
  bugfix: 'bug-fix prompts',
  feature: 'new-feature prompts',
  docs: 'docs prompts',
  git: 'git prompts',
  research: 'look-up prompts',
  chat: 'prompts where Claude changed no files',
}
export const promptsOf = (k: Kind): string => PROMPTS[k]

// `●●●●○ 4.1M tokens · cheaper than 7 of your 10 similar UI prompts` (the
// tour's words), or `4.1M tokens` alone: compared only with the person's own
// prompts of the same kind.
export function scoreLine(s: Score | null, tokens: number, kind?: Kind): string {
  const t = `${fmtTokens(tokens)} tokens`
  if (!s) return t
  // The score line's own word for chat: `quick asks`.
  const similar = `similar ${kind === 'chat' ? 'quick asks' : kind ? promptsOf(kind) : 'prompts'}`
  // The edges in words: "0 of your 10" and "10 of your 10" would overstate.
  const p = s.cheaperThanPct
  const share = p < 5 ? `almost none of your ${similar}` : p > 95 ? `nearly all of your ${similar}` : `${Math.min(9, Math.max(1, Math.round(p / 10)))} of your 10 ${similar}`
  return `${'●'.repeat(s.stars)}${'○'.repeat(5 - s.stars)} ${t} · cheaper than ${share}`
}

// The tokens as the row says them: `≈70k tokens` with the raw total after it
// (`294k before cache`) where cached re-reads made a real difference (the
// after-cache figure 10% or more under the total); else `60k tokens` alone.
export function tokensOf(tokens: number, afterCache?: number): { lead: string; raw?: string } {
  if (afterCache === undefined || !(afterCache < 0.9 * tokens)) return { lead: `${fmtTokens(tokens)} tokens` }
  return { lead: `≈${fmtTokens(afterCache)} tokens`, raw: `(${fmtTokens(tokens)} before cache)` }
}

const dots = (s: Score): string => `${'●'.repeat(s.stars)}${'○'.repeat(5 - s.stars)}`
// `cheaper than 4 of 10`; the edges in words.
const cheaper = (s: Score): string => {
  const p = s.cheaperThanPct
  return `cheaper than ${p < 5 ? 'almost none' : p > 95 ? 'nearly all' : `${Math.min(9, Math.max(1, Math.round(p / 10)))} of 10`}`
}

// The score on the person's row or the closing line, kept to one short line:
// `●●●○○ ≈70k tokens (294k before cache) · cheaper than 4 of 10`, or the
// tokens alone where there is no score.
export function rowScore(s: Score | null, tokens: number, afterCache?: number): string {
  const t = tokensOf(tokens, afterCache)
  const head = t.raw ? `${t.lead} ${t.raw}` : t.lead
  return s ? `${dots(s)} ${head} · ${cheaper(s)}` : head
}

// After the score where no button is beside it: how to ask why.
export const WHY_HINT = ' · /coach why'

const cells = (text: string): number => Array.from(text).length

// The row's score in `room` columns (none given: all of it): the hint goes
// first, then the before-cache total, then the comparison; the dots and the
// tokens always stay.
export function fitScore(s: Score | null, tokens: number, afterCache: number | undefined, hint: boolean, room?: number): string {
  const t = tokensOf(tokens, afterCache)
  const line = rowScore(s, tokens, afterCache)
  const lean = s ? `${dots(s)} ${t.lead} · ${cheaper(s)}` : t.lead
  const tries = [hint ? `${line}${WHY_HINT}` : line, line, lean, s ? `${dots(s)} ${t.lead}` : t.lead]
  if (room === undefined) return tries[0]!
  return tries.find(x => cells(x) <= room) ?? tries[3]!
}

// A rate as people say it: `1 in 20`; from one half up, `6 in 10`; zero, `none`.
export function oneIn(rate: number): string {
  if (!(rate > 0)) return 'none'
  if (rate >= 0.5) return `${Math.round(rate * 10)} in 10`
  return `1 in ${Math.round(1 / rate)}`
}

const QUOTE_CHARS = 60
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi

// The prompt without its links, for judging whether it says anything.
export const words = (excerpt: string): string => excerpt.replace(LINK, '').replace(/\s+/g, ' ').trim()

// The prompt with its links hidden (`‹link›`), its spaces collapsed.
export const unlinked = (excerpt: string): string => excerpt.replace(LINK, '‹link›').replace(/\s+/g, ' ').trim()

// `"check this ‹link›"`: links hidden, cut near 60 characters on a word boundary.
export function quote(excerpt: string): string {
  let text = unlinked(excerpt)
  let cut = false
  if (text.endsWith('…')) {
    text = text.slice(0, -1).trimEnd()
    cut = true
  }
  const chars = Array.from(text)
  if (chars.length > QUOTE_CHARS) {
    const head = chars.slice(0, QUOTE_CHARS + 1).join('')
    const space = head.lastIndexOf(' ')
    text = (space > QUOTE_CHARS / 2 ? head.slice(0, space) : chars.slice(0, QUOTE_CHARS).join('')).replace(/[\s,.;:!?-]+$/, '')
    cut = true
  }
  return `"${text}${cut ? '…' : ''}"`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// `17 Nov` (UTC, as the files' dates are kept).
export function shortDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

// `1,351`.
export const thousands = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

// An explicit mention of this plugin: `yescoach`, a `/coach` command, or
// `coach` beside one of its own words. Never `coach` alone: the person's own
// work may have a Coach screen, coaching, a coachmark.
const NAMED = /\byescoach\b|(^|\s)\/coach\b/i
const BESIDE = /\bcoach\b.*\b(plugin|score|meter|brief|tour)\b|\b(plugin|score|meter|brief|tour)\b.*\bcoach\b/i
export const mentionsCoach = (text: string): boolean => NAMED.test(text) || BESIDE.test(text)
