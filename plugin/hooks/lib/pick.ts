// 5b: today's pick — one pro move or one principle — from the person's own
// history. Score = the sum of its signals' strengths; never one they already
// use, never one shown in the last 14 days, half after "Not for me" (90 days),
// never one newer than their Claude Code. Principle and feature days take
// turns (principles 2 days of 3 below ladder step 3); on a principle day, a
// principle their history shows they skip (signal ≥ 0.6) leads. The same day gives the
// same pick. Never empty: with nothing left, the least recently shown.
import { usesMove, type Move } from './moves'
import { matchExample, signalStrengths, type SignalId } from './signals'
import type { Turn } from './types'

const DAY = 86_400_000
const REST_DAYS = 14
const NOT_FOR_ME_DAYS = 90
const SKIPPED = 0.6

export type MoveEvent = { at: number; id: string; shown: true } | { at: number; id: string; said: 'try' | 'not-for-me' }
export type Pick = { move: Move; why: SignalId; example?: Turn }

// Whether version `a` is newer than `b` (dotted numbers).
export function newerThan(a: string, b: string): boolean {
  const pa = a.split('.').map(x => parseInt(x, 10) || 0)
  const pb = b.split('.').map(x => parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0)
  return false
}

const dayNumber = (ms: number): number => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY)

export function pickToday(turns: readonly Turn[], events: readonly MoveEvent[], moves: readonly Move[], o: { now: number; ladderStep: number; version: string | null }): { today: Pick; tomorrow?: Pick } {
  const sig = signalStrengths(turns, o.now)
  const lastShown = (id: string) => Math.max(-Infinity, ...events.filter(e => e.id === id && 'shown' in e).map(e => e.at))
  const notForMe = (id: string) => events.some(e => e.id === id && 'said' in e && e.said === 'not-for-me' && o.now - e.at < NOT_FOR_ME_DAYS * DAY)
  const eligible = moves.filter(m => !(o.version && m.min_version && newerThan(m.min_version, o.version)) && !usesMove(m, turns))
  const scored = eligible
    .map((m, order) => {
      const strongest = [...m.signals].sort((a, b) => sig[b] - sig[a])[0] ?? 'general'
      const rested = o.now - lastShown(m.id) < REST_DAYS * DAY
      const score = rested ? 0 : m.signals.reduce((s, x) => s + sig[x], 0) * (notForMe(m.id) ? 0.5 : 1)
      return { m, score, why: strongest, order }
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
  const live = scored.filter(x => x.score > 0)
  const principles = live.filter(x => x.m.track === 'principle')
  const features = live.filter(x => x.m.track === 'feature')
  const day = dayNumber(o.now)
  const principleDay = o.ladderStep < 3 ? day % 3 !== 0 : day % 2 === 0
  // The order to take from: a skipped principle, then today's track, then the other.
  const skipped = principles.filter(x => sig[x.why] >= SKIPPED && x.why !== 'general')
  // Days take turns; on a principle day a principle they skip leads.
  let ranked = (principleDay ? [...skipped, ...principles, ...features] : [...features, ...skipped, ...principles]).filter((x, i, a) => a.indexOf(x) === i)
  // Nothing fits (a new user): the easiest principles not resting, then anything, least recently shown first.
  if (!ranked.length) {
    const rest = scored.filter(x => o.now - lastShown(x.m.id) >= REST_DAYS * DAY)
    ranked = [...rest.filter(x => x.m.track === 'principle').sort((a, b) => a.m.level - b.m.level || a.order - b.order), ...rest.filter(x => x.m.track === 'feature')]
    if (!ranked.length) ranked = [...scored].sort((a, b) => lastShown(a.m.id) - lastShown(b.m.id))
  }
  const toPick = (x: (typeof ranked)[number]): Pick => {
    const example = matchExample(x.why, turns)
    return { move: x.m, why: x.why, ...(example ? { example } : {}) }
  }
  const [a, b] = ranked
  if (!a) throw new Error('yescoach: the move library is empty')
  return { today: toPick(a), ...(b ? { tomorrow: toPick(b) } : {}) }
}
