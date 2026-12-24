// Live refine v3 §7 (v2 §6): learning and quieting. What became of each
// suggestion (never the draft), how a kind goes quiet by itself, the
// held-back group that keeps the numbers honest, and the weekly line. Pure.
import { dayOf } from './caps'
import { fmtTokens } from '../stats'
import { oneIn } from '../words'
import type { Muted } from './validate'

const DAY = 86_400_000
export const KEEP_ROWS = 2000
const KEEP_DAYS = 90
const QUIET_AFTER = 5
const WORD_FILE_IGNORES = 2
const PROOF_DAYS = 14
const MIN_N = 8
// §7: a kind taken under 15% of the time after 20 shown goes quiet 14 days.
const LOW_ACCEPT = 0.15
const LOW_ACCEPT_AFTER = 20
const LOW_ACCEPT_DAYS = 14

export type RowKind = 'error' | 'pointer' | 'steps' | 'fresh' | 'retry' | 'where' | 'done' | 'plan' | 'shape' | 'ask' | 'best' | 'checklist'
export type Outcome = 'accepted' | 'typed' | 'ignored' | 'cleared' | 'dismissed'
export type HintRow = {
  id: string
  ts: number
  sessionId: string
  kind: RowKind
  lane: 'local' | 'model' | 'cache'
  // false: held back or dropped.
  shown: boolean
  // Which check failed (A1–A9, V3–V14).
  dropped?: string
  // A valid suggestion withheld for the honest comparison.
  heldBack?: boolean
  // File path, `P1`, `E1` or the kind: never the draft.
  ref?: string
  // For where: the draft word that matched and the path (repo-relative).
  word?: string
  path?: string
  // The line shown (our values filled in), for /coach hints.
  line?: string
  lang: string
  gain?: number
  latencyMs?: number
  tokensIn?: number
  tokensCached?: number
  tokensOut?: number
  outcome?: Outcome
  // An accepted addition was still in the prompt as sent.
  keptAtSend?: boolean
  sentTurnId?: string
  fixupAfter?: boolean
  costAfter?: number
}

export const KIND_NAMES: Record<RowKind, string> = {
  error: 'the last error', pointer: '"it" = the file', steps: 'one step at a time', fresh: 'fresh chat', retry: 'retry',
  where: 'where to look', done: 'finish line', plan: 'plan first', shape: 'answer shape', ask: '"it" = ? (ask)', best: 'best version', checklist: 'what this task needs',
}

const took = (r: HintRow) => r.outcome === 'accepted' || r.outcome === 'typed'

export type QuietState = Muted & { quiet: { kind: RowKind; why: 'skipped' | 'no-effect' | 'rarely-taken' }[] }

const rate = (rows: HintRow[]) => {
  const known = rows.filter(r => r.fixupAfter !== undefined)
  return { n: known.length, rate: known.length ? known.filter(r => r.fixupAfter).length / known.length : 0 }
}

// §7: kinds quiet for `quietDays` after 5 ignored in a row; taken under 15%
// after 20 shown, 14 days; where word|path pairs ignored twice; 👎 pairs;
// after 2 weeks, kinds no better than held back. Only rows since
// `/coach hints on` (resetAt) count.
export function mutedState(rows: readonly HintRow[], now: number, o: { resetAt: number; firstOnAt: number; thumbs: readonly { kind: string; ref?: string }[]; quietDays: number }): QuietState {
  // The clear rewrite has its own, shorter quiet (clearQuiet).
  const live = rows.filter(r => r.ts > o.resetAt && r.kind in KIND_NAMES && r.ref !== CLEAR_REF && r.ref !== WAY_REF).sort((a, b) => a.ts - b.ts)
  const kinds = new Set<string>()
  const quiet: QuietState['quiet'] = []
  for (const k of Object.keys(KIND_NAMES) as RowKind[]) {
    const shown = live.filter(r => r.kind === k && r.shown && r.outcome !== undefined)
    const tail = shown.slice(-QUIET_AFTER)
    if (tail.length === QUIET_AFTER && tail.every(r => r.outcome === 'ignored' || r.outcome === 'dismissed') && now - tail[tail.length - 1]!.ts < o.quietDays * DAY) {
      kinds.add(k)
      quiet.push({ kind: k, why: 'skipped' })
      continue
    }
    const recent = shown.slice(-LOW_ACCEPT_AFTER)
    if (recent.length === LOW_ACCEPT_AFTER && recent.filter(took).length / recent.length < LOW_ACCEPT && now - recent[recent.length - 1]!.ts < LOW_ACCEPT_DAYS * DAY) {
      kinds.add(k)
      quiet.push({ kind: k, why: 'rarely-taken' })
      continue
    }
    if (now - o.firstOnAt >= PROOF_DAYS * DAY) {
      const s = rate(live.filter(r => r.kind === k && r.shown))
      const h = rate(live.filter(r => r.kind === k && r.heldBack))
      if (s.n >= MIN_N && h.n >= MIN_N && !(s.rate <= 0.8 * h.rate)) {
        kinds.add(k)
        quiet.push({ kind: k, why: 'no-effect' })
      }
    }
  }
  const wordFile = new Set<string>()
  const ignores = new Map<string, number>()
  for (const r of live) {
    if (r.kind !== 'where' || r.outcome !== 'ignored' || !r.word || !r.path) continue
    const key = `${r.word}|${r.path}`
    const c = (ignores.get(key) ?? 0) + 1
    ignores.set(key, c)
    if (c >= WORD_FILE_IGNORES) wordFile.add(key)
  }
  const pairs = new Set(o.thumbs.map(t => `${t.kind}|${t.ref ?? ''}`))
  return { kinds, pairs, wordFile, quiet }
}

// The rewrite of what is typed (clear.ts): five skipped in a row and it rests
// for the day only. It is the one suggestion there is, so two weeks would read
// as broken.
export const CLEAR_REF = 'clear'
// A better way shown alone (lib/ways): "I know this" and "wrong" quiet it, not skips.
export const WAY_REF = 'way'
export function clearQuiet(rows: readonly HintRow[], now: number, resetAt: number): boolean {
  const tail = rows.filter(r => r.ref === CLEAR_REF && r.ts > resetAt && r.shown && r.outcome !== undefined && r.outcome !== 'cleared').sort((a, b) => a.ts - b.ts).slice(-QUIET_AFTER)
  return tail.length === QUIET_AFTER && tail.every(r => r.outcome === 'ignored' || r.outcome === 'dismissed') && dayOf(tail[tail.length - 1]!.ts) === dayOf(now)
}

export function quietLines(q: QuietState): string[] {
  return q.quiet.map(x => x.why === 'skipped'
    ? `I stopped "${KIND_NAMES[x.kind]}" suggestions: you skipped ${QUIET_AFTER} in a row · /coach hints on to bring them back`
    : x.why === 'rarely-taken'
      ? `"${KIND_NAMES[x.kind]}" suggestions were rarely taken, so they are off for 2 weeks · /coach hints on to bring them back`
      : `"${KIND_NAMES[x.kind]}" suggestions made no difference for you, so they are off · /coach hints on to bring them back`)
}

// §7: an accepted addition still in the prompt as sent.
export function keptAtSend(sent: string, added: string): boolean {
  const a = added.trim()
  return a !== '' && sent.includes(a)
}

// FNV-1a: the same id always lands in the same group.
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

// §6.3 (author's decision): 1 in 5 valid hints held back for the first 2
// weeks after hints were first on, then 1 in 10.
export function heldBack(id: string, firstOnAt: number, now: number): boolean {
  return hash(id) % (now - firstOnAt < PROOF_DAYS * DAY ? 5 : 10) === 0
}

export function keepRows(rows: readonly HintRow[], now: number): HintRow[] {
  return rows.filter(r => now - r.ts <= KEEP_DAYS * DAY).slice(-KEEP_ROWS)
}

// §7: this week's line for /coach hints; the comparison only with 8+ on each side.
// `refining: 41 shown · you took 17 · fix-up after: took 1 in 5 (17) · held back 1 in 2 (9) · cost 21k tokens (0.001%)`
export function weeklyHintLines(rows: readonly HintRow[], now: number, o: { weekTokens?: number }): string[] {
  const week = rows.filter(r => now - r.ts < 7 * DAY && r.kind in KIND_NAMES)
  const shown = week.filter(r => r.shown)
  const held = week.filter(r => r.heldBack)
  if (shown.length === 0 && held.length === 0) return []
  const taken = shown.filter(took)
  const s = rate(taken)
  const h = rate(held)
  const compare = s.n >= MIN_N && h.n >= MIN_N ? `fix-up after: took ${oneIn(s.rate)} (${s.n}) · held back ${oneIn(h.rate)} (${h.n})` : `fix-up after: too few to tell yet`
  const tokens = week.reduce((t, r) => t + (r.tokensIn ?? 0) + (r.tokensCached ?? 0) + (r.tokensOut ?? 0), 0)
  const share = o.weekTokens ? ` (${Math.round((100_000 * tokens) / o.weekTokens) / 1000}%)` : ''
  const lines = [`refining: ${shown.length} shown · you took ${taken.length} · ${compare} · cost ${fmtTokens(tokens)} tokens${share}`]
  const best = (Object.keys(KIND_NAMES) as RowKind[])
    .map(k => ({ k, n: shown.filter(r => r.kind === k).length, took: taken.filter(r => r.kind === k).length }))
    .filter(x => x.took > 0)
    .sort((a, b) => b.took - a.took)[0]
  if (best) lines.push(`  most taken: "${KIND_NAMES[best.k]}" · ${best.took} of ${best.n}`)
  return lines
}
