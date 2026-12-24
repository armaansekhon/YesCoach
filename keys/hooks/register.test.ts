import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { register } from './register'

// The hooks as registered, run on a small stand-in for `$`.
function world(hint: unknown, tip: unknown = null) {
  const hooks = new Map<string, (...a: unknown[]) => unknown>()
  const on = ((event: string, a: unknown, b?: unknown) => {
    hooks.set(b === undefined ? event : `${event}:${(a as { key: string }).key}`, (b ?? a) as (...x: unknown[]) => unknown)
    return { catch: () => undefined }
  }) as unknown as On
  void register(on, {})
  const state: Record<string, unknown> = { 'yescoach.livehint': hint, 'yescoach.tip': tip }
  const writes: unknown[] = []
  const at = (r: { plugin: string; key: string }) => `${r.plugin}.${r.key}`
  const $ = {
    ui: { log: () => undefined },
    session: { id: async () => 's1' },
    prompt: { read: async () => ({ text: 'fix the badge', cursor: 13 }) },
    state: {
      get: async (r: { plugin: string; key: string }) => ({ value: state[at(r)], version: 1 }),
      set: async (r: { plugin: string; key: string }, value: unknown) => { state[at(r)] = value; writes.push(value); return { isSet: true, version: 2 } },
    },
  }
  return { writes, run: async (name: string, e: object) => { const r = await hooks.get(name)!($, e, async () => 'went on'); for (let i = 0; i < 20; i++) await Promise.resolve(); return r } }
}
const HINT = { line: '', add: false, best: true, base: 'fix the badge' }

test('Tab on a hint is taken and told to yescoach; with no hint it goes on', async () => {
  const w = world(HINT)
  expect(await w.run('ui.key:tab', { key: 'tab' })).toEqual({})
  expect(w.writes).toEqual([{ key: 'tab', ctrl: false, n: 1 }])
  const none = world(null)
  expect(await none.run('ui.key:tab', { key: 'tab' })).toBe('went on')
  expect(none.writes).toEqual([])
})
test('Esc is told to yescoach and still goes on', async () => {
  const w = world(HINT)
  expect(await w.run('ui.key:escape', { key: 'escape' })).toBe('went on')
  expect(w.writes).toEqual([{ key: 'escape', ctrl: false, n: 1 }])
})
test('the spinner tip shows once a session', async () => {
  const tip = { id: 'yescoach.clear', label: 'yescoach', text: 'Start fresh' }
  const w = world(null, tip)
  expect(await w.run('ui.tip', { candidates: [] })).toEqual(tip)
  expect(await w.run('ui.tip', { candidates: [] })).toBe('went on')
})
