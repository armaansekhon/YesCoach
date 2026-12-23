// 4a: day cards — numbers only, one per local day, kept forever; rebuilt
// while the day's turns are still kept; today is never stored.
import { expect, test } from 'claude-code/testing'
import { backfillLines, buildCard, dayFileYears, ownHabits, parseDayFile, refreshCards, yearText, type DayCard } from './lib/days'
import { joinLedger, textHash, type LedgerLine } from './lib/ledger'
import { excerpt } from './lib/scrub'
import type { HintRow } from './lib/hints/learn'
import type { Turn } from './lib/types'

const D = (day: number, h = 10, m = 0, s = 0) => new Date(2026, 11, day, h, m, s).getTime()
let n = 0
const turn = (at: number, text: string, more: Partial<Turn> = {}): Turn =>
  ({ id: `t${n++}`, sessionId: 's', project: 'p', ts: new Date(at).toISOString(), excerpt: excerpt(text), promptChars: text.length, ctxAtSend: 0, tokens: 1000, afterCache: 800, toolCalls: 0, agents: 0, kind: 'feature', files: [], interrupted: false, fixup: false, model: 'm', ...more })
const line = (t: Turn, more: Partial<LedgerLine> = {}): LedgerLine => ({ sid: t.sessionId, at: Date.parse(t.ts), hash: textHash(t.excerpt), habits: [], ...more })
const row = (at: number, more: Partial<HintRow> = {}): HintRow => ({ id: `r${n++}`, ts: at, sessionId: 's', kind: 'where', lane: 'local', shown: true, lang: 'en', ...more }) as HintRow

test('a card counts asks, first tries and fix-ups', () => {
  const ts = [turn(D(22, 10), 'add a logout button'), turn(D(22, 10, 5), 'it does not show', { fixup: true, afterCache: 20_000 }), turn(D(22, 11), 'make the header blue'), turn(D(22, 12), 'add tests for login'), turn(D(22, 13), 'write the release note')]
  const c = buildCard('2026-12-22', ts, new Map(), [])
  expect(c.asks).toBe(4)
  expect(c.firstTry).toBe(3)
  expect(c.fixups).toBe(1)
  expect(c.fixupCosts).toEqual([20_000])
  expect(c.tokens).toBe(5000)
})

test('helped vs plain; a guard close is not help; habits from lines, a turn without a line marks the card partial', () => {
  const a = turn(D(22, 10), 'fix the crash in login'), af = turn(D(22, 10, 3), 'still broken', { fixup: true })
  const b = turn(D(22, 11), 'add a dark mode toggle'), c = turn(D(22, 12), 'rename the user model'), d = turn(D(22, 13), 'bump the version')
  const ts = [a, af, b, c, d]
  const joined = joinLedger(ts, [line(a, { hint: ['where'], habits: ['error'] }), line(b, { review: 'better', habits: ['done', 'where'] }), line(c, { guard: { id: 'paste', choice: 'close' } }), line(af)])
  const card = buildCard('2026-12-22', ts, joined, [])
  expect(card.helped).toEqual({ asks: 2, firstTry: 1, hint: 1, review: 1, guard: 0 })
  expect(card.plain).toEqual({ asks: 2, firstTry: 2 })
  expect(card.habits).toEqual({ error: 1, done: 1, where: 1 })
  expect(card.partial).toBe(true)
})

test('hint numbers come from the hint log of that day', () => {
  const rows = [row(D(22, 9)), row(D(22, 9), { fixupAfter: true }), row(D(22, 9), { shown: false, heldBack: true, fixupAfter: true }), row(D(21, 9))]
  expect(buildCard('2026-12-22', [], new Map(), rows).hints).toEqual({ shown: 2, heldBack: 1, fixupShown: 1, fixupHeld: 1 })
})

test('midnight: a prompt at 23:59:30 counts on its day; today is never stored', () => {
  const ts = [turn(D(21, 23, 59, 30), 'late fix for the header'), turn(D(22, 0, 5), 'early ask today')]
  const r = refreshCards({}, ts, new Map(), [], D(22, 0, 10), D(1))
  expect(Object.keys(r.cards)).toEqual(['2026-12-21'])
  expect(r.cards['2026-12-21']!.asks).toBe(1)
  expect(r.today.day).toBe('2026-12-22')
  expect(r.today.asks).toBe(1)
})

test('refresh heals a missed day, rebuilds days in retention, keeps older cards untouched', () => {
  const old: DayCard = { ...buildCard('2026-11-01', [], new Map(), []), asks: 42 }
  const stale: DayCard = { ...buildCard('2026-12-20', [], new Map(), []), asks: 99 }
  const ts = [turn(D(20, 10), 'one'), turn(D(21, 10), 'two')]
  const r = refreshCards({ '2026-11-01': old, '2026-12-20': stale }, ts, new Map(), [], D(22, 9), D(1))
  expect(r.cards['2026-11-01']!.asks).toBe(42)
  expect(r.cards['2026-12-20']!.asks).toBe(1)
  expect(r.cards['2026-12-21']!.asks).toBe(1)
})

test('a corrupt or empty days file is treated as empty', () => {
  expect(parseDayFile('')).toEqual({ version: 1, days: {} })
  expect(parseDayFile(JSON.stringify({ version: 1, days: { '2026-12-01': { day: '2026-12-01' } } }))!.days['2026-12-01']).toBeDefined()
})

test('backfill: an accepted hint row becomes a line for the next turn of its session, once', () => {
  const t1 = turn(D(22, 10, 1), 'fix the login in auth')
  const rows = [row(D(22, 10), { outcome: 'accepted', kind: 'where' }), row(D(22, 10), { outcome: 'ignored' })]
  const lines = backfillLines(rows, [t1], new Map())
  expect(lines.length).toBe(1)
  expect(lines[0]).toMatchObject({ sid: 's', hint: ['where'], backfill: true, partial: true, hash: textHash(t1.excerpt) })
  expect(backfillLines(rows, [t1], joinLedger([t1], lines))).toEqual([])
})

// ---- Final review 4a
test('C1: a days file that will not parse is never overwritten (its old cards are kept forever)', () => {
  expect(parseDayFile('{not json')).toBeNull()
  const cards = { '2026-12-20': buildCard('2026-12-20', [], new Map(), []) }
  expect(yearText(null, cards, 2026)).toBeNull()
  expect(yearText(parseDayFile(''), cards, 2026)).toContain('2026-12-20')
})

test('I1: the day on the retention edge is not rebuilt from part of its turns', () => {
  const full: DayCard = { ...buildCard('2026-12-20', [], new Map(), []), asks: 9 }
  const ts = [turn(D(20, 15), 'late on the edge day'), turn(D(21, 10), 'next day')]
  const r = refreshCards({ '2026-12-20': full }, ts, new Map(), [], D(22, 9), D(20, 12))
  expect(r.cards['2026-12-20']!.asks).toBe(9)
  expect(r.cards['2026-12-21']!.asks).toBe(1)
})

test('I3: only advice taken counts as a guard helping; Send anyway and a mute do not', () => {
  const ts = [turn(D(22, 10), 'paste one'), turn(D(22, 11), 'paste two'), turn(D(22, 12), 'paste three'), turn(D(22, 13), 'paste four')]
  const joined = joinLedger(ts, [line(ts[0]!, { guard: { id: 'paste', choice: 'send' } }), line(ts[1]!, { guard: { id: 'paste', choice: 'mute' } }), line(ts[2]!, { guard: { id: 'paste', choice: 'trim' } }), line(ts[3]!, { guard: { id: 'full', choice: 'fresh' } })])
  const c = buildCard('2026-12-22', ts, joined, [])
  expect(c.helped.guard).toBe(2)
  expect(c.plain.asks).toBe(2)
})

// ---- 4b Task 1
test('M5: a card with one guessed turn still knows the habits written in full', () => {
  const a = turn(D(22, 10), 'add a logout button, done when it shows')
  const b = turn(D(22, 11), 'fix src/auth/login.ts please')
  const ts = [a, b]
  const card = buildCard('2026-12-22', ts, joinLedger(ts, [line(a, { habits: ['done'] })]), [])
  expect(card.partial).toBe(true)
  expect(card.guessed).toEqual({ where: 1 })
  expect(ownHabits(card)).toEqual({ done: 1 })
  // A card stored before 4b: partial, no guessed — nothing is claimed.
  expect(ownHabits({ ...card, guessed: undefined })).toEqual({})
})

test('every year with a day file is read, plus the years that may be written', () => {
  expect(dayFileYears(['days-2019.json', 'turns-2026-12.jsonl', 'days-2025.json', 'days-x.json', 'today.html'], [2026, 2026])).toEqual([2019, 2025, 2026])
})
