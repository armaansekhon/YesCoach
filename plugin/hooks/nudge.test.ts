// 5b Task 7: the 7 pm nudge to look at the day. Synthetic data only.
import { expect, test } from 'claude-code/testing'
import { nbWorld, turnAt } from './nb.fixture'
import { NUDGE_LINE } from './ui/nudge'

const DAY = 86_400_000
const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m).getTime()
const nudges = (w: { toasts: string[] }) => w.toasts.filter(x => x === NUDGE_LINE).length

test('5b nudge: at 19:00, once, after a day with asks — not before', async (t, on) => {
  const w = nbWorld(t, on, { now: at(18), turns: [turnAt(at(18) - DAY, 'add the export button')] })
  await w.start()
  await w.clock.advance(59 * 60_000)
  await w.settle()
  expect(nudges(w)).toBe(0)
  await w.clock.advance(2 * 60_000)
  await w.settle()
  expect(nudges(w)).toBe(1)
  expect(w.store.get('nudgedDay')).toBe('2026-12-22')
})

test('5b nudge: a session opened after 19:00 says it at once', async (t, on) => {
  const w = nbWorld(t, on, { now: at(20, 30), turns: [turnAt(at(10), 'fix the date bug')] })
  await w.start()
  expect(nudges(w)).toBe(1)
})

test('5b nudge: never twice in a day, even from a second session', async (t, on) => {
  const w = nbWorld(t, on, { now: at(20), turns: [turnAt(at(10), 'fix the date bug')] })
  await w.start()
  await w.start()
  expect(nudges(w)).toBe(1)
})

test('5b nudge: never in a headless run', async (t, on) => {
  const w = nbWorld(t, on, { now: at(20), turns: [turnAt(at(10), 'fix the date bug')] })
  await w.start(false)
  expect(nudges(w)).toBe(0)
})

test('5b nudge: off with nudgeHour -1', { options: { nudgeHour: -1 } }, async (t, on) => {
  const w = nbWorld(t, on, { now: at(20), turns: [turnAt(at(10), 'fix the date bug')] })
  await w.start()
  expect(nudges(w)).toBe(0)
})

test('5b nudge: quiet after quiet days (nothing new to see)', async (t, on) => {
  const w = nbWorld(t, on, { now: at(20), turns: [turnAt(at(10) - 5 * DAY, 'fix the date bug')] })
  await w.start()
  expect(nudges(w)).toBe(0)
})
