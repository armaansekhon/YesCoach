import { expect, test } from 'claude-code/testing'
import type { DayCard } from './lib/days'
import { dayOf } from './lib/ledger'
import { linesOf, without } from './lib/lines'
import { bar, battery, chart, dots, meter, spark } from './lib/pics'
import { mergePlan, parsePlan } from './lib/plan'
import { isVague, quip, quipLang, quipsFor } from './lib/quips'
import type { Turn } from './lib/types'
import { buildWeek, oftenSkips, savedOf, todayUse } from './lib/week'
import { costLine, whyShort } from './lib/whyshort'

const NOW = new Date(2026, 11, 24, 15).getTime()
const DAY = 86_400_000
const cardOf = (back: number, o: Partial<DayCard> = {}): DayCard => ({
  day: dayOf(NOW - back * DAY), asks: 10, firstTry: 9, fixups: 1, interrupted: 0, tokens: 1e6, afterCache: 100_000, fixupCosts: [50_000],
  helped: { asks: 2, firstTry: 2, hint: 2, review: 0, guard: 0 }, plain: { asks: 8, firstTry: 6 }, hints: { shown: 0, heldBack: 0, fixupShown: 0, fixupHeld: 0 }, habits: {}, partial: false, byKind: {}, ...o,
})
const turn = (min: number, excerpt: string, fixup = false): Turn => ({ id: `t${min}`, sessionId: 's', project: 'p', ts: new Date(NOW - 3_600_000 + min * 60_000).toISOString(), excerpt, promptChars: excerpt.length, ctxAtSend: 0, tokens: 1000, toolCalls: 0, agents: 0, kind: 'feature', files: [], interrupted: false, fixup, model: 'opus' })

test('my week: seven days against the seven before; the reason for a redo comes from the prompt before it', () => {
  const cards = [...Array(14).keys()].map(b => cardOf(b, { fixups: b < 7 ? 1 : 2 }))
  const w = buildWeek({ cards, turns: [turn(1, 'fix the layout'), turn(2, 'no, the header one', true)], rows: [], lines: [], now: NOW })
  expect([w.redos, w.oldRedos, w.days.length]).toEqual([7, 14, 7])
  expect(w.reasons).toEqual([{ id: 'where', n: 1, example: 'fix the layout' }])
  expect(w.days[6]!.note).toBe('Did not say where')
})

test('my week: no last week to compare with says so; an empty day is no perfect day', () => {
  const w = buildWeek({ cards: [cardOf(0, { fixups: 0 })], turns: [], rows: [], lines: [], now: NOW })
  expect(w.oldRedos).toBeNull()
  expect(w.days[6]!.note).toBe('Every prompt worked the first time')
  expect(w.days[0]!.note).toBe('No prompts')
})

test('saved: an estimate from their own days, and nothing while there is too little', () => {
  expect(savedOf([cardOf(0)], NOW)).toBeNull()
  const s = savedOf([...Array(7).keys()].map(b => cardOf(b)), NOW)!
  // 2 helped a day, 1 in 4 of the others needed a redo, a redo costs 50k.
  expect(s.days).toEqual(Array(7).fill(25_000))
  expect(s.total).toBe(175_000)
  expect(savedOf([...Array(7).keys()].map(b => cardOf(b, { helped: { asks: 0, firstTry: 0, hint: 0, review: 0, guard: 0 } })), NOW)).toBeNull()
})

test('why: the parts add up to the figure, and the tip fits the biggest one', () => {
  const b = { total: 155_000, reread: 152_000, fresh: 3000, output: 469, afterCache: 18_669 }
  const w = whyShort(b, { cheaperThanPct: 40 })
  expect(w.title).toBe('This message used 19k tokens. That is normal for you.')
  expect(Math.round(w.parts.reduce((n, p) => n + p.n, 0))).toBe(18_669)
  expect(w.tip).toContain('Start a new chat')
  expect(whyShort({ ...b, fresh: 90_000 }).tip).toContain('@')
  expect(whyShort(b, { cheaperThanPct: 90 }).tip).toContain('Nothing to change')
  expect(costLine({ cheaperThanPct: 10 }, 40_000)).toBe('40k tokens, more than usual for you')
  expect(costLine(null, 400)).toBe('under 1k tokens')
})

test('added lines are told from their own words, and can be taken out', () => {
  const l = linesOf('Fix the login page: it looks bad on mobile.\nShow me before and after screenshots.\nDo not change the api.', 'fix the login page it looks bad on mobile, dont change the api')
  expect(l.map(x => x.added)).toEqual([false, true, false])
  expect(without(l, [1])).toBe('Fix the login page: it looks bad on mobile.\nDo not change the api.')
})

test('his lines: what fits the moment, the most telling first, with the real numbers in', () => {
  const m = { started: true, tries: 1, hour: 11, weekday: 3, asks: 8, redos: 0, newHabit: false, lesson: false, lines: 1, ok: false, vague: false, fill: 10, awayDays: 0, skipped: 0, used: 0 }
  expect(quipsFor(m)).toEqual([])
  expect(quipsFor({ ...m, started: false, tries: 3 })).toEqual(['first'])
  expect(quipsFor({ ...m, tries: 3, ok: true })).toEqual(['third', 'ok'])
  expect(quipsFor({ ...m, hour: 18, weekday: 5 })).toEqual(['clean', 'friday'])
  expect(quip('paste', 'en', [], 0, { lines: 420 }).line).toContain('420 lines')
  expect(quip('late', 'en', [], 0, { hour: 1 }).line).toContain('1 am')
  expect(quip('late', 'hinglish', [], 0, { hour: 1 }).line).toContain('Raat ke 1 baj gaye')
  for (const lang of ['en', 'hinglish'] as const) for (const k of ['paste', 'late', 'lesson'] as const) for (const luck of [0, 0.3, 0.6, 0.99]) expect(quip(k, lang, [], luck).line).not.toContain('{')
  expect(['make it better', 'fix this', 'pls fix it properly', 'isko better karo', 'ise theek kar do'].every(isVague)).toBe(true)
  expect(['fix it on the login page', 'make the header better'].some(isVague)).toBe(false)
})

test('"You often skip it" only when their short prompts really show it', () => {
  const asks = [...Array(10).keys()].map(i => turn(i, 'fix the crash in the login screen'))
  expect(oftenSkips('done', asks) || oftenSkips('expected', asks)).toBe(true)
  expect(oftenSkips('where', asks)).toBe(false)
  expect(oftenSkips('expected', asks.slice(0, 4))).toBe(false)
  expect(oftenSkips(undefined, asks)).toBe(false)
})

test('pictures are plain svg with no broken number, even for nothing', () => {
  for (const s of [bar([]), bar([{ n: 1, color: 'red' }, { n: 1e6, color: 'blue' }]), battery(0), battery(130), spark([]), spark([0, 0]), dots(3), chart([0, 0, 0], [0, 0, 0], 2), chart([1], [1], 0)]) {
    expect(s.startsWith('<svg')).toBe(true)
    expect(s).not.toMatch(/NaN|Infinity|undefined/)
  }
})

test('he does not say the same line again until the others were said', () => {
  const said: string[] = []
  for (let i = 0; i < 6; i++) said.push(quip('poke', 'en', said, 0.4).id)
  expect(new Set(said).size).toBe(6)
  // All said: the oldest one comes first.
  expect(quip('poke', 'en', said, 0.4).id).toBe(said[0]!)
})

test('his language: Hinglish after a Hinglish prompt, else as often as they write it', () => {
  expect(quipLang('login nahi ho raha hai theek karo', [], 0.99)).toBe('hinglish')
  expect(quipLang('fix the login page', ['fix the header'], 0)).toBe('en')
  expect(quipLang('', ['header ko thoda better karo', 'fix the header'], 0.4)).toBe('hinglish')
  expect(quipLang('', ['header ko thoda better karo', 'fix the header'], 0.6)).toBe('en')
})

test('plan: the newest reading of all chats, never an old one; a window that ended is forgotten', () => {
  const at = (h: number) => new Date(NOW + h * 3_600_000).toISOString()
  const w = (used: number, h = 2) => [{ kind: 'five_hour', percentUsed: used, resetsAt: at(h) }]
  // Another chat heard 72, this quiet one still holds 18.
  const seen = mergePlan(mergePlan([], NOW, w(72)), NOW, w(18))
  expect(seen.map(x => x.used)).toEqual([72])
  expect(mergePlan(seen, NOW + 3 * 3_600_000, [])).toEqual([])
  expect(mergePlan(seen, NOW + 3 * 3_600_000, w(4, 7)).map(x => x.used)).toEqual([4])
  expect(mergePlan([], NOW, [{ kind: 'five_hour', percentUsed: 5 }])).toEqual([])
  expect(parsePlan('x')).toEqual([])
})

test('today against a usual day: the middle of their own days, and none before there are three', () => {
  const cards = [cardOf(0, { afterCache: 30_000 }), cardOf(1, { afterCache: 100_000 }), cardOf(2, { afterCache: 60_000 }), cardOf(3, { asks: 0, afterCache: 0 })]
  expect(todayUse(cards, NOW)).toEqual({ n: 30_000, usual: null })
  expect(todayUse([...cards, cardOf(4, { afterCache: 40_000 })], NOW)).toEqual({ n: 30_000, usual: 60_000 })
  expect(todayUse([], NOW)).toEqual({ n: 0, usual: null })
  for (const v of [0, 0.4, 1.2, 9]) expect(meter(v)).not.toMatch(/NaN|Infinity/)
})
