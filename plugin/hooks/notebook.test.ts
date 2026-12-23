// 4b: the notebook in an engine world — the backfill flag (4a minor M4).
import { expect, test } from 'claude-code/testing'
import { nbWorld, turnAt } from './nb.fixture'
import type { HintRow } from './lib/hints/learn'

const NOW = new Date(2026, 11, 22, 18, 0).getTime()
const DAY = 86_400_000

test('M4: the backfill flag is set only once its lines are written', async (t, on) => {
  const at = NOW - DAY
  const row = { id: 'r1', ts: at - 60_000, sessionId: 's', kind: 'where', lane: 'local', shown: true, lang: 'en', outcome: 'accepted' } as HintRow
  const w = nbWorld(t, on, { now: NOW, turns: [turnAt(at, 'fix the login screen')], store: { hintLog: [row] }, denyWrite: /help-\d{4}-\d{2}\.jsonl$/ })
  await w.start()
  expect(w.store.get('ledgerBackfilled')).toBeUndefined()
  w.allowWrites()
  await w.start()
  expect(w.store.get('ledgerBackfilled')).toBe(true)
  expect(w.text('/cfg/yescoach/help-2026-12.jsonl')).toContain('"backfill":true')
})

test('4b: session start keeps the profile after the day cards (a headless run does not)', async (t, on) => {
  const at = NOW - DAY
  const headless = nbWorld(t, on, { now: NOW, turns: [turnAt(at, 'fix the login screen')] })
  await headless.start(false)
  expect(headless.text('/cfg/yescoach/profile.json')).toBeUndefined()
  await headless.start()
  const p = headless.json<{ version: number; createdAt: string }>('/cfg/yescoach/profile.json')
  expect(p).toMatchObject({ version: 1, createdAt: '2026-12-22' })
  expect(headless.text('/cfg/yescoach/days-2026.json')).toContain('2026-12-21')
})

const COACH = (args: string) => ({ command: 'coach', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } }) as const

test('4b: /coach month writes and opens the page on its Month tab', async (t, on) => {
  const w = nbWorld(t, on, { now: NOW, turns: [turnAt(NOW - DAY, 'add a settings toggle')] })
  await w.start()
  expect((await t.command.run(COACH('month'))).text).toBe('Your month: /cfg/yescoach/month.html (opening it now)')
  expect(w.text('/cfg/yescoach/month.html')).toContain('"open":"month"')
})

test('4b: the All-time tab reads a day file from a year long before retention', async (t, on) => {
  const old = { version: 1, days: { '2019-03-04': { day: '2019-03-04', asks: 6, firstTry: 3, fixups: 3, interrupted: 0, tokens: 1, afterCache: 1, fixupCosts: [], helped: { asks: 0, firstTry: 0, hint: 0, review: 0, guard: 0 }, plain: { asks: 6, firstTry: 3 }, hints: { shown: 0, heldBack: 0, fixupShown: 0, fixupHeld: 0 }, habits: {}, partial: false, byKind: {} } } }
  const w = nbWorld(t, on, { now: NOW, turns: [turnAt(NOW - DAY, 'add a settings toggle')], files: { '/cfg/yescoach/days-2019.json': JSON.stringify(old) } })
  await w.start()
  const page = w.text('/cfg/yescoach/today.html')!
  const data = JSON.parse(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(page)![1]!) as { days: { d: string; asks: number }[] }
  // The 2019 day is in the history the page draws.
  expect(data.days.find(r => r.d === '2019-03-04')?.asks).toBe(6)
  // The old year's file is never rewritten.
  expect(w.text('/cfg/yescoach/days-2019.json')).toBe(JSON.stringify(old))
})
