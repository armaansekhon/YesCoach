// Plan 4a: day cards. Each local calendar day rolled into numbers and ids
// only (never prompt words), kept forever in days-YYYY.json so the week,
// month and all-time views outlive the 30 days turns are kept. A day still
// inside retention is rebuilt each time (a missed night heals itself);
// today is worked out but never stored.
import { habitsIn } from './hints/teach'
import type { HintRow } from './hints/learn'
import { dayOf, joinLedger, textHash, type LedgerLine } from './ledger'
import { followedByFixup } from './stats'
import type { Kind, Turn } from './types'

export type DayCard = {
  day: string
  asks: number
  firstTry: number
  fixups: number
  interrupted: number
  tokens: number
  afterCache: number
  // What each fix-up turn cost (after cache), at most 50.
  fixupCosts: number[]
  helped: { asks: number; firstTry: number; hint: number; review: number; guard: number }
  plain: { asks: number; firstTry: number }
  hints: { shown: number; heldBack: number; fixupShown: number; fixupHeld: number }
  // The person's own habits (ids → times written).
  habits: Record<string, number>
  // Some turns had no ledger line: their habits were read from the 160-char excerpt.
  partial: boolean
  // 4b (M5): the habit counts that came from an excerpt, not a full ledger line.
  guessed?: Record<string, number>
  byKind: Partial<Record<Kind, { asks: number; firstTry: number }>>
}
export type DayFile = { version: 1; days: Record<string, DayCard> }

const MAX_COSTS = 50
// Final review I3: a guard helped only when its advice was taken.
const TOOK = new Set(['edit', 'compact', 'fresh', 'trim', 'file', 'sonnet', 'stop'])
export function isHelped(l: LedgerLine | undefined): boolean {
  return !!(l?.hint?.length || l?.review === 'better' || l?.review === 'edited' || (l?.guard && TOOK.has(l.guard.choice)))
}
const costOfTurn = (t: Turn) => t.afterCache ?? t.tokens

export function buildCard(day: string, turns: Turn[], joined: Map<string, LedgerLine>, rows: HintRow[]): DayCard {
  const mine = turns.filter(t => dayOf(Date.parse(t.ts)) === day)
  const c: DayCard = {
    day, asks: 0, firstTry: 0, fixups: 0, interrupted: 0, tokens: 0, afterCache: 0, fixupCosts: [],
    helped: { asks: 0, firstTry: 0, hint: 0, review: 0, guard: 0 }, plain: { asks: 0, firstTry: 0 },
    hints: { shown: 0, heldBack: 0, fixupShown: 0, fixupHeld: 0 }, habits: {}, partial: false, byKind: {},
  }
  for (const t of mine) {
    c.tokens += t.tokens
    c.afterCache += costOfTurn(t)
    if (t.interrupted) c.interrupted++
    const l = joined.get(t.id)
    const guess = !l || !!l.partial
    for (const h of l ? l.habits : habitsIn(t.excerpt)) {
      c.habits[h] = (c.habits[h] ?? 0) + 1
      if (guess) (c.guessed ??= {})[h] = (c.guessed[h] ?? 0) + 1
    }
    if (guess) c.partial = true
    if (t.fixup) {
      c.fixups++
      if (c.fixupCosts.length < MAX_COSTS) c.fixupCosts.push(costOfTurn(t))
      continue
    }
    const ok = !followedByFixup(t, turns)
    c.asks++
    if (ok) c.firstTry++
    const k = (c.byKind[t.kind] ??= { asks: 0, firstTry: 0 })
    k.asks++
    if (ok) k.firstTry++
    const hint = !!l?.hint?.length
    const review = l?.review === 'better' || l?.review === 'edited'
    const guard = !!l?.guard && TOOK.has(l.guard.choice)
    const side = hint || review || guard ? c.helped : c.plain
    side.asks++
    if (ok) side.firstTry++
    if (hint) c.helped.hint++
    if (review) c.helped.review++
    if (guard) c.helped.guard++
  }
  for (const r of rows) {
    if (dayOf(r.ts) !== day) continue
    if (r.shown) {
      c.hints.shown++
      if (r.fixupAfter) c.hints.fixupShown++
    } else if (r.heldBack) {
      c.hints.heldBack++
      if (r.fixupAfter) c.hints.fixupHeld++
    }
  }
  return c
}

// 4b (M5): the habits the person wrote in full that day (not read from an
// excerpt). A card stored before 4b with guessed turns claims none.
export function ownHabits(c: DayCard): Record<string, number> {
  if (c.partial && !c.guessed) return {}
  const out: Record<string, number> = {}
  for (const [h, n] of Object.entries(c.habits)) {
    const k = n - (c.guessed?.[h] ?? 0)
    if (k > 0) out[h] = k
  }
  return out
}

// 4b: the years whose day file exists (from the folder's listing), and the ones that may be written.
export function dayFileYears(names: readonly string[], must: readonly number[]): number[] {
  const found = names.flatMap(n => { const m = /^days-(\d{4})\.json$/.exec(n); return m ? [Number(m[1])] : [] })
  return [...new Set([...found, ...must])].sort((a, b) => a - b)
}

// Rebuilds every closed day that has turns since `keptSince` (cards before
// that stay as stored) and works out today's card.
export function refreshCards(stored: Record<string, DayCard>, turns: Turn[], joined: Map<string, LedgerLine>, rows: HintRow[], now: number, keptSince: number): { cards: Record<string, DayCard>; today: DayCard } {
  const today = dayOf(now)
  const cards = { ...stored }
  const days = new Set(turns.filter(t => Date.parse(t.ts) >= keptSince).map(t => dayOf(Date.parse(t.ts))))
  // Final review I1: only days whose turns are all still kept (from their local midnight).
  for (const d of days) if (d < today && new Date(`${d}T00:00:00`).getTime() >= keptSince) cards[d] = buildCard(d, turns, joined, rows)
  delete cards[today]
  return { cards, today: buildCard(today, turns, joined, rows) }
}

// Empty or absent: no cards yet. A file that will not parse: null, and it is
// never written over (final review C1: its old cards are kept forever).
export function parseDayFile(text: string): DayFile | null {
  if (text.trim() === '') return { version: 1, days: {} }
  try {
    const v = JSON.parse(text) as DayFile
    if (v && typeof v === 'object' && v.days && typeof v.days === 'object') return { version: 1, days: v.days }
  } catch {
    // corrupt
  }
  return null
}

// The year's file text from the cards, or null when it must not be written.
export function yearText(file: DayFile | null, cards: Record<string, DayCard>, year: number): string | null {
  if (file === null) return null
  const days = Object.fromEntries(Object.entries(cards).filter(([d]) => d.startsWith(`${year}-`)).sort(([a], [b]) => a.localeCompare(b)))
  return Object.keys(days).length ? JSON.stringify({ version: 1, days } satisfies DayFile) : null
}

// Once: the hint log's taken hints, as ledger lines for the turn each went
// into (the first of that session within 10 minutes), where no line is yet.
export function backfillLines(rows: HintRow[], turns: Turn[], joined: Map<string, LedgerLine>): LedgerLine[] {
  const out: LedgerLine[] = []
  const done = new Set<string>()
  for (const r of rows) {
    if (r.outcome !== 'accepted') continue
    const t = turns
      .filter(x => x.sessionId === r.sessionId && Date.parse(x.ts) >= r.ts && Date.parse(x.ts) - r.ts <= 10 * 60_000)
      .sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))[0]
    if (!t || joined.has(t.id) || done.has(t.id)) continue
    done.add(t.id)
    out.push({ sid: t.sessionId, at: Date.parse(t.ts), hash: textHash(t.excerpt), habits: habitsIn(t.excerpt), hint: [r.kind], partial: true, backfill: true })
  }
  return out
}

export { joinLedger }
