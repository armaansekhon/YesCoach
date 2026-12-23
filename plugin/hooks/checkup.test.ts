// 4b: the check-up — the coach checks itself, on this computer only, with no
// model call. Quiet when fine; one line when something needs a look; one
// toast when something is broken.
import { expect, test } from 'claude-code/testing'
import { checkRows, selfTest, statusOf, type CheckFacts } from './lib/checkup'
import { nbWorld, turnAt } from './nb.fixture'

const NOW = new Date(2026, 11, 22, 18, 0).getTime()
const DAY = 86_400_000
const MiB = 1024 * 1024
const fine: CheckFacts = {
  now: NOW, newestTurnAt: NOW - 3_600_000, staleChats: 0, storeBytes: 200_000, turnFileBytes: [400_000], promptLines: 50, linkedLines: 49,
  hintsOn: true, typed3d: 30, shown3d: 4, callsToday: 20, callCap: 150, shown7d: 25, held7d: 4, holdBackOn: true,
  rowsFound: 30, rowsMissing: 1, cardsOff: [], longExcerpts: 0, secrets: 0, selfTest: [],
}
const bad = (more: Partial<CheckFacts>) => checkRows({ ...fine, ...more }).filter(r => r.status !== 'ok').map(r => `${r.id}:${r.status}`)

test('all good: green, no problems, every check has a plain line', () => {
  const rows = checkRows(fine)
  expect(rows.every(r => r.status === 'ok')).toBe(true)
  expect(rows.length).toBeGreaterThanOrEqual(10)
  expect(statusOf(rows, '2026-12-22')).toEqual({ at: '2026-12-22', status: 'green', problems: [] })
})

test('each rule at its edge', () => {
  expect(bad({ staleChats: 1 })).toEqual(['history:amber'])
  expect(bad({ storeBytes: 3 * MiB })).toEqual([])
  expect(bad({ storeBytes: 3 * MiB + 1 })).toEqual(['store:red'])
  expect(bad({ turnFileBytes: [10, 3 * MiB + 1] })).toEqual(['turns:red'])
  expect(bad({ promptLines: 20, linkedLines: 17 })).toEqual(['links:amber'])
  expect(bad({ promptLines: 19, linkedLines: 0 })).toEqual([])
  expect(bad({ typed3d: 20, shown3d: 0 })).toEqual(['hints:amber'])
  expect(bad({ typed3d: 20, shown3d: 0, hintsOn: false })).toEqual([])
  expect(bad({ callsToday: 150 })).toEqual(['calls:amber'])
  expect(bad({ shown7d: 20, held7d: 0 })).toEqual(['holdback:amber'])
  expect(bad({ shown7d: 20, held7d: 0, holdBackOn: false })).toEqual([])
  expect(bad({ rowsFound: 7, rowsMissing: 3 })).toEqual(['scores:amber'])
  expect(bad({ rowsFound: 5, rowsMissing: 4 })).toEqual([])
  expect(bad({ cardsOff: ['2026-12-20'] })).toEqual(['cards:amber'])
  expect(bad({ longExcerpts: 1 })).toEqual(['privacy:red'])
  expect(bad({ secrets: 2 })).toEqual(['privacy:red'])
  expect(bad({ selfTest: ['hash'] })).toEqual(['selftest:red'])
  const s = statusOf(checkRows({ ...fine, staleChats: 1, secrets: 1 }), '2026-12-22')
  expect(s.status).toBe('red')
  expect(s.problems.map(p => p.id)).toEqual(['history', 'privacy'])
})

test('the self-test passes on today\'s code', () => {
  expect(selfTest()).toEqual([])
})

const COACH = (args: string) => ({ command: 'coach', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } }) as const

test('/coach checkup lists every check with a mark and, for a problem, a plain fix', async (t, on) => {
  const long = turnAt(NOW - DAY, 'x'.repeat(10), { excerpt: 'y'.repeat(200) })
  const w = nbWorld(t, on, { now: NOW, turns: [long] })
  await w.start()
  const out = (await t.command.run(COACH('checkup'))).text
  expect(out).toContain('yescoach check-up')
  expect(out).toContain('✓ ')
  expect(out).toContain('✗ ')
  expect(out).toContain('Fix: ')
})

test('a red problem shows one toast, once; a green day shows none', async (t, on) => {
  const long = turnAt(NOW - DAY, 'x'.repeat(10), { excerpt: 'y'.repeat(200) })
  const w = nbWorld(t, on, { now: NOW, turns: [long] })
  await w.start()
  const told = w.toasts.filter(x => x.startsWith('yescoach check-up:'))
  expect(told.length).toBe(1)
  expect(told[0]).toContain('/coach checkup')
  await w.start()
  await w.clock.set(NOW + DAY)
  await w.start()
  expect(w.toasts.filter(x => x.startsWith('yescoach check-up:')).length).toBe(1)
  const prof = w.json<{ checkup?: { status: string } }>('/cfg/yescoach/profile.json')
  expect(prof?.checkup?.status).toBe('red')
})

test('a green check-up stays quiet', async (t, on) => {
  const w = nbWorld(t, on, { now: NOW, turns: [turnAt(NOW - DAY, 'add a settings toggle')] })
  await w.start()
  expect(w.toasts.filter(x => x.startsWith('yescoach check-up:'))).toEqual([])
  expect(w.store.get('checkupDay')).toBe('2026-12-22')
})

test('final UX: the scores row says where the score went, in plain words', () => {
  const ok = checkRows(fine).find(r => r.id === 'scores')!
  const amber = checkRows({ ...fine, rowsFound: 7, rowsMissing: 3 }).find(r => r.id === 'scores')!
  for (const r of [ok, amber]) expect(r.say).not.toMatch(/find their message/)
  expect(ok.say).toBe('Each score shows next to your message.')
  expect(amber.say).toBe('Some scores could not show next to your message, so they showed under Claude’s answer instead.')
})
