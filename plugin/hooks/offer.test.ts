import { expect, test } from 'claude-code/testing'
import type { EngineInterface } from 'claude-code'
import { closeOffer, offerFrom, offerLine, openFromCoach, setLuck } from './ui/offer'
import { forgetApp, noteApp } from './lib/typed'

const NOW = new Date(2026, 11, 24, 15).getTime()
function world(o: { box?: string; store?: Record<string, unknown>; review?: unknown } = {}) {
  let now = NOW
  const timers: { at: number; fn: () => void; off: boolean }[] = []
  const store = new Map<string, unknown>(Object.entries({ firstRunDone: true, ...o.store }))
  const state = new Map<string, { value: unknown; version: number }>()
  if (o.review) state.set('review', { value: o.review, version: 1 })
  const $ = {
    ui: { log: () => undefined },
    store: { get: async (k: string) => store.get(k), set: async (k: string, v: unknown) => { store.set(k, v) } },
    state: {
      get: async (r: { key: string }) => state.get(r.key) ?? { value: undefined, version: 0 },
      set: async (r: { key: string }, value: unknown) => { const version = (state.get(r.key)?.version ?? 0) + 1; state.set(r.key, { value, version }); return { isSet: true, version } },
    },
    clock: { now: async () => now, after: (ms: number, fn: () => void) => { const t = { at: now + ms, fn, off: false }; timers.push(t); return { cancel: () => { t.off = true } } } },
    env: { get: async () => '/h' },
    fs: { read: async () => { throw new Error('none') }, list: async () => [], stat: async () => { throw new Error('none') }, exists: async () => false, write: async () => undefined },
    session: { usage: async () => ({ context: {} }), id: async () => 's1', cwd: async () => '/w', version: async () => ({ version: '2.1.358' }), info: async () => ({ state: { status: 'idle' } }), surfaces: async () => ['desktop'] },
    prompt: { read: async () => ({ text: o.box ?? '', cursor: 0 }) },
  } as unknown as EngineInterface
  return {
    $, store, line: () => (state.get('offer')?.value as { line: string } | null | undefined)?.line ?? null,
    async pass(ms: number) { now += ms; for (const t of timers.filter(x => !x.off && x.at <= now)) { t.off = true; t.fn() } for (let i = 0; i < 300; i++) await Promise.resolve() },
  }
}
const ready = async (w: ReturnType<typeof world>) => { noteApp(); setLuck(() => 0); offerFrom(NOW - 11 * 60_000); await offerLine(w.$, 30); await w.pass(1600) }

test('a lesson line leaves after 20 seconds, and counts as ignored; not twice a day', async () => {
  const w = world()
  await ready(w)
  expect(w.line()).toMatch(/Click me|laptop|grass/)
  await w.pass(20_000)
  expect(w.line()).toBeNull()
  expect((w.store.get('lessonOffer') as { ignored: number }).ignored).toBe(1)
  await ready(w)
  expect(w.line()).toBeNull()
  forgetApp()
})

test('no lesson line over a half-typed prompt, another coach message, early in a chat, or when turned off', async () => {
  for (const o of [{ box: 'fix the' }, { review: { phase: 'ready' } }, { store: { coachSettings: { lessons: false } } }, { store: { coachSettings: { coach: false } } }, { store: { quietDay: '2026-12-24' } }]) {
    const w = world(o)
    await ready(w)
    expect(w.line()).toBeNull()
  }
  const early = world()
  noteApp()
  offerFrom(NOW - 60_000)
  await offerLine(early.$, 30)
  await early.pass(1600)
  expect(early.line()).toBeNull()
  forgetApp()
})

test('typing takes the line away at once', async () => {
  const w = world()
  await ready(w)
  expect(w.line()).not.toBeNull()
  await closeOffer(w.$)
  expect(w.line()).toBeNull()
  forgetApp()
})

test('a new person is told about /coach start, at once; the third try gets a nudge', async () => {
  const w = world({ store: { firstRunDone: false } })
  noteApp()
  offerFrom(NOW)
  await offerLine(w.$, 30)
  await w.pass(1600)
  expect(w.line()).toContain('/coach start')
  const t = world()
  setLuck(() => 0)
  await offerLine(t.$, 30, { tries: 3, ok: false })
  await t.pass(1600)
  expect(t.line()).toMatch(/Third time|Same fix|Find the cause|number three|like you|louder/)
  forgetApp()
})

test('he is rare: a moment that fits often passes in silence; two lines a day at most; Quiet means no jokes', async () => {
  const quietly = world()
  noteApp()
  setLuck(() => 0.9)
  await offerLine(quietly.$, 30, { tries: 3 })
  await quietly.pass(1600)
  expect(quietly.line()).toBeNull()
  setLuck(() => 0)
  const full = world({ store: { quipSaid: { day: '2026-12-24', kinds: ['ok', 'vague'] } } })
  await offerLine(full.$, 30, { tries: 3 })
  await full.pass(1600)
  expect(full.line()).toBeNull()
  const hush = world({ store: { coachSettings: { often: 'quiet' }, lessonOffer: { at: NOW, ignored: 0 } } })
  await offerLine(hush.$, 30, { tries: 3 })
  await hush.pass(1600)
  expect(hush.line()).toBeNull()
  forgetApp()
})

test('one click opens the panel once; quick ones after it only poke him, and the third gets an answer', async () => {
  let opened = 0
  const w = world()
  const $ = { ...w.$, ui: { log: () => undefined, open: async () => { opened++; return { isPlaced: true } } } } as unknown as EngineInterface
  noteApp()
  setLuck(() => 0.99)
  await openFromCoach($, 30)
  expect([opened, w.line()]).toEqual([1, null])
  for (let i = 0; i < 4; i++) await openFromCoach($, 30)
  expect(opened).toBe(1)
  expect(w.line()).not.toBeNull()
  // Later, a click is a click again.
  await w.pass(30_000)
  await openFromCoach($, 30)
  expect(opened).toBe(2)
  forgetApp()
})
