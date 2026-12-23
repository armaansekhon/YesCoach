import type { Estimate, Score, Turn } from './types'

export const MIN_N = 8
const CTX_RATIO = 2.5

export function similar(turn: Turn, history: Turn[]): Turn[] {
  return history.filter(h => {
    if (h.id === turn.id || h.kind !== turn.kind) return false
    const a = turn.ctxAtSend
    const b = h.ctxAtSend
    if (a === 0 && b === 0) return true
    if (a === 0 || b === 0) return false
    const r = a > b ? a / b : b / a
    return r <= CTX_RATIO
  })
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  const a = sorted[lo] ?? 0
  const b = sorted[hi] ?? a
  return a + (b - a) * (pos - lo)
}

export function estimate(values: number[]): Estimate | null {
  if (values.length < MIN_N) return null
  const s = [...values].sort((a, b) => a - b)
  return { n: s.length, p10: quantile(s, 0.1), median: quantile(s, 0.5), p90: quantile(s, 0.9) }
}

// The earliest later turn in the same session, or undefined (the live case).
export function nextTurn(turn: Turn, history: Turn[]): Turn | undefined {
  const t0 = Date.parse(turn.ts)
  let best: Turn | undefined
  for (const h of history) {
    if (h.sessionId !== turn.sessionId || h.id === turn.id) continue
    const t = Date.parse(h.ts)
    if (t > t0 && (!best || t < Date.parse(best.ts))) best = h
  }
  return best
}

// Whether the next turn in the same session was a fix-up (none yet: no).
export function followedByFixup(turn: Turn, history: Turn[]): boolean {
  return nextTurn(turn, history)?.fixup === true
}

export function score(turn: Turn, history: Turn[]): Score | null {
  const sim = similar(turn, history)
  if (sim.length < MIN_N) return null
  const n = sim.length
  // What each cost (cache reads weigh a tenth), where this turn and 8 or more
  // of the similar ones kept one, among those; else raw tokens, as before.
  const costed = turn.cost === undefined ? [] : sim.filter(s => s.cost !== undefined)
  const cheaperThanPct = costed.length >= MIN_N
    ? Math.round((100 * costed.filter(s => (s.cost ?? 0) > (turn.cost ?? 0)).length) / costed.length)
    : Math.round((100 * sim.filter(s => s.tokens > turn.tokens).length) / n)
  const f = sim.filter(s => followedByFixup(s, history)).length / n
  // Mid-rank among the similar turns; with no next turn yet (the live turn)
  // the follow-up is unknown, so it sits exactly in the middle.
  const next = nextTurn(turn, history)
  const reworkPct = next === undefined ? 50 : next.fixup ? 100 * (f / 2) : 100 * (f + (1 - f) / 2)
  const mean = (cheaperThanPct + reworkPct) / 2
  const stars = Math.min(5, Math.floor(mean / 20) + 1) as Score['stars']
  return { stars, cheaperThanPct, n, fixupRate: f }
}

export function fmtTokens(n: number): string {
  const one = (x: number) => String(Math.round(x * 10) / 10)
  if (n < 1_000) return String(Math.round(n))
  if (Math.round(n / 1_000) < 1_000) return `${Math.round(n / 1_000)}k`
  if (n < 10_000_000) return `${one(n / 1_000_000)}M`
  if (Math.round(n / 1_000_000) < 1_000) return `${Math.round(n / 1_000_000)}M`
  return `${one(n / 1_000_000_000)}B`
}
