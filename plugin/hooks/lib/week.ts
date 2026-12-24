// The panel's My week: this week against the last, what prompts asked again were
// missing, the habits, and what became of the coach's suggestions. Every number
// from the person's own days; too few, and it says so. Pure.
import type { DayCard } from './days'
import { dayOf, type LedgerLine } from './ledger'
import type { HintRow } from './hints/learn'
import { countAsks } from './hints/text'
import { intentOf } from './hints/gate'
import { CHECKLIST, missingPieces, taskTypeOf, type Piece } from './hints/tasks'
import type { Skills, SkillId } from './profile'
import { MIN_N } from './stats'
import type { Turn } from './types'

const DAY = 86_400_000
export type ReasonId = 'done' | 'where' | 'many' | 'other'
export const REASON: Record<ReasonId, { name: string; tip: string }> = {
  done: { name: 'Did not say when it is done', tip: 'Add how you will know it is right.' },
  where: { name: 'Did not say where', tip: 'Name the file, screen or part.' },
  many: { name: 'Too many asks at once', tip: 'Send one ask at a time.' },
  other: { name: 'You added or changed something', tip: 'That is normal. Nothing to fix.' },
}
export type WeekDay = { name: string; redos: number; tokens: number; oldRedos: number; oldTokens: number; note: string }
export type Reason = { id: ReasonId; n: number; example: string }
export type HabitRow = { name: string; dots: number; say: string }
export type Week = { days: WeekDay[]; redos: number; oldRedos: number | null; tokens: number; oldTokens: number | null; reasons: Reason[]; habits: HabitRow[]; used: number; skipped: number }

// What the prompt before a redo was missing, by its own words (what it lacked,
// not a proof of why it was asked again).
export function reasonOf(t: Turn): ReasonId {
  if (countAsks(t.excerpt) >= 3) return 'many'
  const type = taskTypeOf(t.excerpt, intentOf(t.excerpt) === 'question')
  const missing = missingPieces(t.excerpt, type)
  return missing.includes('where') ? 'where' : missing.includes('done') || missing.includes('criteria') || missing.includes('expected') ? 'done' : 'other'
}

const NAMES: Record<SkillId, string> = { done: 'Say when it is done', where: 'Name the place', error: 'Paste the error', scope: 'Say what must not change' }
export function habitRows(skills: Skills | undefined, facts: Partial<Record<SkillId, number>>): HabitRow[] {
  if (!skills) return []
  return (Object.keys(NAMES) as SkillId[]).flatMap((id): HabitRow[] => {
    const st = skills[id].state
    if (st === 'unseen') return []
    const n = facts[id] ?? 0
    const dots = st === 'habit' ? 5 : st === 'introduced' ? Math.min(1, n) : Math.max(1, Math.min(4, n))
    return [{ name: NAMES[id], dots, say: dots === 0 ? 'Not yet' : st === 'habit' ? 'A habit now' : st === 'slipped' ? 'Slipping, use it again' : dots >= 4 ? 'Almost a habit' : dots >= 2 ? 'Getting there' : 'Just started' }]
  }).sort((a, b) => b.dots - a.dots)
}

const TOOK = new Set(['accepted', 'typed'])
const LEFT = new Set(['ignored', 'dismissed'])
export function buildWeek(o: { cards: readonly DayCard[]; turns: readonly Turn[]; rows: readonly HintRow[]; lines: readonly LedgerLine[]; skills?: Skills; now: number }): Week {
  const at = new Date(o.now)
  const noon = new Date(at.getFullYear(), at.getMonth(), at.getDate(), 12).getTime()
  const card = new Map(o.cards.map(c => [c.day, c]))
  const day = (back: number) => dayOf(noon - back * DAY)
  // The prompt each redo followed.
  const sorted = [...o.turns].sort((a, b) => a.ts.localeCompare(b.ts))
  const last = new Map<string, Turn>()
  const redone: { day: string; t: Turn; why: ReasonId }[] = []
  for (const t of sorted) {
    const before = last.get(t.sessionId)
    if (t.fixup && before) redone.push({ day: dayOf(Date.parse(t.ts)), t: before, why: reasonOf(before) })
    last.set(t.sessionId, t)
  }
  const since = day(6)
  const mine = redone.filter(r => r.day >= since)
  const days = [6, 5, 4, 3, 2, 1, 0].map((back): WeekDay => {
    const d = day(back)
    const c = card.get(d)
    const old = card.get(day(back + 7))
    const why = mine.filter(r => r.day === d && r.why !== 'other')[0]
    const note = !c || c.asks + c.fixups === 0 ? 'No prompts' : c.fixups === 0 ? 'Every prompt worked the first time' : why ? REASON[why.why].name : REASON.other.name
    return { name: new Date(noon - back * DAY).toLocaleDateString('en', { weekday: 'short' }), redos: c?.fixups ?? 0, tokens: Math.round(c?.afterCache ?? 0), oldRedos: old?.fixups ?? 0, oldTokens: Math.round(old?.afterCache ?? 0), note }
  })
  const sum = (f: (d: WeekDay) => number) => days.reduce((n, d) => n + f(d), 0)
  // Last week counts only where it had enough prompts to compare with.
  const oldAsks = [7, 8, 9, 10, 11, 12, 13].reduce((n, b) => n + (card.get(day(b))?.asks ?? 0), 0)
  const reasons = (Object.keys(REASON) as ReasonId[]).map((id): Reason => {
    const list = mine.filter(r => r.why === id)
    return { id, n: list.length, example: (list.filter(r => r.t.excerpt.trim().split(/\s+/).length >= 4).at(-1) ?? list.at(-1))?.t.excerpt ?? '' }
  }).filter(r => r.n > 0).sort((a, b) => (a.id === 'other' ? 1 : b.id === 'other' ? -1 : b.n - a.n))
  const from = noon - 6.5 * DAY
  const shown = o.rows.filter(r => r.ts >= from && r.shown && r.kind !== 'checklist')
  const checks = o.lines.filter(l => l.at >= from && l.review)
  // Days on which each habit was written in full.
  const facts: Partial<Record<SkillId, number>> = {}
  for (const id of Object.keys(NAMES) as SkillId[]) facts[id] = o.cards.filter(c => c.day >= day(13) && (c.habits[id] ?? 0) - (c.guessed?.[id] ?? 0) > 0).length
  return {
    days, redos: sum(d => d.redos), oldRedos: oldAsks >= MIN_N ? sum(d => d.oldRedos) : null, tokens: sum(d => d.tokens), oldTokens: oldAsks >= MIN_N ? sum(d => d.oldTokens) : null,
    reasons, habits: habitRows(o.skills, facts),
    used: shown.filter(r => TOOK.has(r.outcome ?? '')).length + checks.filter(l => l.review === 'better' || l.review === 'edited').length,
    skipped: shown.filter(r => LEFT.has(r.outcome ?? '')).length + checks.filter(l => l.review === 'mine' || l.review === 'closed').length,
  }
}

// About how much the coach saved: each helped prompt that worked the first time,
// times how often this person's other prompts need a redo, times what a redo
// costs them. Null until there is enough to say it.
export type Saved = { total: number; days: number[] }
export function savedOf(cards: readonly DayCard[], now: number): Saved | null {
  const recent = cards.filter(c => c.day >= dayOf(now - 30 * DAY))
  const plain = recent.reduce((s, c) => ({ asks: s.asks + c.plain.asks, first: s.first + c.plain.firstTry }), { asks: 0, first: 0 })
  const costs = recent.flatMap(c => c.fixupCosts).sort((a, b) => a - b)
  const at = new Date(now)
  const noon = new Date(at.getFullYear(), at.getMonth(), at.getDate(), 12).getTime()
  const week = [6, 5, 4, 3, 2, 1, 0].map(b => cards.find(c => c.day === dayOf(noon - b * DAY))?.helped.firstTry ?? 0)
  if (plain.asks < 20 || costs.length < 5 || week.reduce((a, b) => a + b, 0) < 3) return null
  const each = (1 - plain.first / plain.asks) * costs[Math.floor(costs.length / 2)]!
  const days = week.map(n => Math.round(n * each))
  const total = days.reduce((a, b) => a + b, 0)
  return total >= 1000 ? { total, days } : null
}

// Whether they leave this out of most prompts that need it: only short prompts
// count (a long one is kept cut), and only with enough of them.
const WHOLE = 150
export function oftenSkips(piece: unknown, asks: readonly Turn[]): boolean {
  const need = asks.filter(t => t.promptChars >= 15 && t.promptChars <= WHOLE).slice(-60).flatMap(t => {
    const type = taskTypeOf(t.excerpt, intentOf(t.excerpt) === 'question')
    return CHECKLIST[type].includes(piece as Piece) ? [missingPieces(t.excerpt, type).includes(piece as Piece)] : []
  })
  return need.length >= MIN_N && need.filter(Boolean).length / need.length >= 0.6
}

// Today's tokens against a usual day of theirs: the middle of the last 30 days
// they worked. No usual day before there are 3.
export function todayUse(cards: readonly DayCard[], now: number): { n: number; usual: number | null } {
  const today = dayOf(now)
  const past = cards.filter(c => c.day < today && c.day >= dayOf(now - 30 * DAY) && c.asks > 0).map(c => c.afterCache).sort((a, b) => a - b)
  return { n: Math.round(cards.find(c => c.day === today)?.afterCache ?? 0), usual: past.length >= 3 ? Math.round(past[Math.floor(past.length / 2)]!) : null }
}
