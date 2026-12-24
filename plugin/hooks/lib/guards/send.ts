// Plan 3: the before-send guards. Pure: plain data in, a band (or null) out.
// Free and honest: arithmetic, or the person's own history at n ≥ 8.
import { MIN_N, fmtTokens } from '../stats'
import { similarity } from '../turns'
import type { Kind, Turn } from '../types'
import { intentOf } from '../hints/gate'
import { isGoAhead } from '../hints/text'

export type GuardId = 'full' | 'cold' | 'paste' | 'repeat' | 'model' | 'circles' | 'wander' | 'scope'
export type Choice = { key: string; label: string }
export type Band = { id: GuardId; title: string; detail?: string; choices: Choice[] }

const SEND: Choice = { key: 'send', label: 'Send anyway' }
export const FULL_AT = 70
export const COLD_FILL_AT = 50
// The prompt cache's window is not in the history: 60 min is the longest
// Claude Code uses, so a "cold" band is never wrong (Plan 3 ruling).
export const COLD_AFTER_MS = 60 * 60_000

// 1. A very full chat, or a cold cache on a big one.
export function fullChat(o: { fill?: number; contextTokens?: number; followUp: boolean; idleMs?: number }): Band | null {
  if (o.fill === undefined || o.contextTokens === undefined) return null
  const ctx = `~${fmtTokens(o.contextTokens)} tokens`
  const fresh = { key: 'fresh', label: 'Start fresh with a brief' }
  if (o.fill >= FULL_AT && !o.followUp) {
    return { id: 'full', title: `This chat is ${Math.round(o.fill)}% full · each step re-reads ${ctx}`, detail: 'A new task goes cheaper in a fresh chat.', choices: [SEND, { key: 'compact', label: 'Compact first' }, fresh] }
  }
  if (o.fill >= COLD_FILL_AT && o.idleMs !== undefined && o.idleMs >= COLD_AFTER_MS) {
    return { id: 'cold', title: `Back after ${Math.round(o.idleMs / 60_000)} min · the cache has expired · this send re-reads ${ctx} at full price`, choices: [SEND, { key: 'compact', label: 'Compact first' }, fresh] }
  }
  return null
}

// 2. A big paste: re-read on every step after it.
export const PASTE_LINES = 300
export const PASTE_TOKENS = 8_000
export function bigPaste(o: { lines: number; chars: number }): Band | null {
  const tokens = Math.round(o.chars / 4)
  if (o.lines < PASTE_LINES && tokens < PASTE_TOKENS) return null
  return { id: 'paste', title: `You're pasting ${o.lines.toLocaleString('en')} lines (~${fmtTokens(tokens)} tokens) · it's re-read every step`, choices: [SEND, { key: 'trim', label: 'Keep only the error part' }, { key: 'file', label: 'Save to a file, point Claude to it' }] }
}

const ERRORISH = /\b(error|exception|fail(ed|ure|s)?|fatal|panic|traceback|cannot|undefined|denied|refused|timeout|✗|×)\b|^\s+at\s|^E\s/i
// The line that names the error. Stack lines ("at …") and passing mentions of
// "failed" only count where no line names one: a long stack before the error
// used to fill all the room (2026-12-24).
const NAMED = /\b\w*(Error|Exception)\b\s*[:(]|\berror(\s+TS\d+)?\s*:|\berror TS\d+|^\s*(FAIL|FATAL|PANIC|panic:|fatal:|Traceback|E\s{2,})|ERR!|[✗✕×]\s/
const BEFORE = 3
const AFTER = 4
const FIRST = 50
const LAST = 30
// The error lines with a few lines around each, the first 50 and the last 30 at
// most; null when none.
export function trimToError(text: string): string | null {
  const lines = text.split('\n')
  const named = lines.some(l => NAMED.test(l))
  const keep = new Set<number>()
  lines.forEach((l, i) => { if ((named ? NAMED : ERRORISH).test(l)) for (let j = Math.max(0, i - BEFORE); j <= Math.min(lines.length - 1, i + (named ? AFTER : BEFORE)); j++) keep.add(j) })
  if (keep.size === 0) return null
  const out: string[] = []
  let last = -2
  for (const i of [...keep].sort((a, b) => a - b)) {
    if (i !== last + 1 && out.length) out.push('…')
    out.push(lines[i]!)
    last = i
  }
  return (out.length <= FIRST + LAST ? out : [...out.slice(0, FIRST), '…', ...out.slice(-LAST)]).join('\n')
}

// 3. The same ask again, right after it went wrong.
// Final review I3: ≥ 0.7 alike, and only after a try that went wrong (stopped,
// or a failed run); never a go-ahead or a follow-up.
export const SAME_AT = 0.7
// A reply that goes on ("yes go ahead with that", "ok continue"), not a new try.
const LEADS_ON = /^(ok|okay|yes|yeah|yep|haan|han|sure|go ahead|continue|proceed|do it|carry on|theek hai)\b/i
export function repeatTry(o: { typed: string; recent: readonly { text: string; tokens: number; failed?: boolean }[] }): Band | null {
  if (o.typed.trim().split(/\s+/).length < 3) return null
  if (isGoAhead(o.typed) || intentOf(o.typed) === 'follow-up' || LEADS_ON.test(o.typed.trim())) return null
  const same = o.recent.slice(-2).filter(p => similarity(p.text, o.typed) >= SAME_AT)
  if (!same.some(p => p.failed)) return null
  if (same.length === 0) return null
  const tries = same.length + 1
  const cost = same.reduce((s, p) => s + p.tokens, 0)
  const nth = tries === 2 ? '2nd' : '3rd'
  return { id: 'repeat', title: `${nth} try at the same ask · the last ${same.length === 1 ? 'one' : 'ones'} cost ~${fmtTokens(cost)} tokens`, detail: "Add what's different: the error, the file, what went wrong.", choices: [SEND, { key: 'edit', label: 'Add detail' }] }
}

// 4. The model for the ask: suggest only. Numbers only from the person's own
// history (n ≥ 8 on both models), else a plain suggestion.
const SMALL: Partial<Record<Kind, string>> = { research: 'a quick lookup', git: 'a git task', docs: 'a docs edit', chat: 'a quick question' }
const BIG = /opus|fable/i
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
export function wrongModel(o: { model: string; kind?: Kind; history: readonly Turn[] }): Band | null {
  const what = o.kind ? SMALL[o.kind] : undefined
  if (!what || !BIG.test(o.model)) return null
  const same = o.history.filter(t => t.kind === o.kind)
  const big = same.filter(t => BIG.test(t.model))
  const small = same.filter(t => /sonnet|haiku/i.test(t.model))
  const use: Choice = { key: 'sonnet', label: 'Use Sonnet for this' }
  if (big.length >= MIN_N && small.length >= MIN_N) {
    const cost = (ts: Turn[]) => median(ts.map(t => t.afterCache ?? t.tokens))
    const fix = (ts: Turn[]) => ts.filter(t => t.fixup).length / ts.length
    const x = cost(big) / Math.max(1, cost(small))
    if (x >= 1.5 && fix(small) <= fix(big) + 0.1) return { id: 'model', title: `Looks like ${what} on ${/fable/i.test(o.model) ? 'Fable' : 'Opus'} · your ${small.length} similar asks on Sonnet cost ~${x.toFixed(1)}× less, with no more fix-ups`, choices: [SEND, use] }
    return null
  }
  return { id: 'model', title: `Looks like ${what} · Sonnet is likely enough for it`, choices: [SEND, use] }
}
