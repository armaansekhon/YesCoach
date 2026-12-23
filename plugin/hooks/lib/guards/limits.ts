// Plan 3: the live alarms' thresholds from the person's own history (n ≥ 8
// turns of the kind), else the defaults.
import { MIN_N } from '../stats'
import type { Kind, Turn } from '../types'
import { DEFAULT_LIMITS, type Limits } from './live'

const at = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0 }

export function limitsFor(history: readonly Turn[], kind?: Kind): Limits {
  const same = kind ? history.filter(t => t.kind === kind) : history
  const pool = same.length >= MIN_N ? same : history.length >= MIN_N ? history : []
  if (pool.length === 0) return DEFAULT_LIMITS
  const edited = pool.filter(t => t.files.length > 0)
  return {
    tokensP90: Math.max(DEFAULT_LIMITS.tokensP90 / 4, at(pool.map(t => t.tokens), 0.9)),
    filesMedian: edited.length >= MIN_N ? Math.max(1, at(edited.map(t => t.files.length), 0.5)) : DEFAULT_LIMITS.filesMedian,
  }
}
