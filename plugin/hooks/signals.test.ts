// 5b Task 2: the history signals the pro-move picker reads. Synthetic turns only.
import { expect, test } from 'claude-code/testing'
import { matchExample, signalStrengths, SIGNALS } from './lib/signals'
import type { Turn } from './lib/types'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 22, 18, 0).getTime()
let n = 0
const mk = (s: number, i: number, more: Partial<Turn> = {}): Turn => ({
  id: `g${n++}`, sessionId: `s${s}`, project: 'p', ts: new Date(NOW - 10 * DAY + s * 3_600_000 + i * 60_000).toISOString(),
  excerpt: `change the settings form so it saves ${s}-${i}`, promptChars: 120, ctxAtSend: 30_000, tokens: 10_000, toolCalls: 3, agents: 0,
  kind: 'feature', files: [], interrupted: false, fixup: false, model: 'm', tools: [], ...more,
})
const many = (k: number, more: Partial<Turn> = {}) => Array.from({ length: k }, (_, i) => mk(i, 0, more))

test('5b signals: every signal is 0..1 and general is always 0.2', () => {
  const s = signalStrengths(many(30), NOW)
  expect(Object.keys(s).sort()).toEqual([...SIGNALS].sort())
  for (const v of Object.values(s)) expect(v >= 0 && v <= 1).toBe(true)
  expect(s.general).toBe(0.2)
})

test('5b signals: UI-heavy work, fix-up chains, and asks with no finish line', () => {
  const ui = signalStrengths(many(20, { kind: 'ui' }), NOW)
  expect(ui.ui_work).toBeGreaterThanOrEqual(0.5)
  const chain = [mk(1, 0), mk(1, 1, { fixup: true }), mk(1, 2, { fixup: true }), mk(1, 3, { fixup: true }), mk(1, 4, { fixup: true }), mk(1, 5, { fixup: true })]
  expect(signalStrengths([...many(10), ...chain], NOW).fixup_chains).toBeGreaterThan(0)
  expect(signalStrengths(many(20), NOW).no_done_line).toBeGreaterThanOrEqual(0.8)
  expect(signalStrengths(many(20, { excerpt: 'add export; done when the csv opens in excel' }), NOW).no_done_line).toBe(0)
})

test('5b signals: an empty history gives zeros (and general)', () => {
  const s = signalStrengths([], NOW)
  expect(s.general).toBe(0.2)
  expect(Object.entries(s).filter(([k, v]) => k !== 'general' && v !== 0)).toEqual([])
})

test('5b signals: only the last 30 days count', () => {
  const old = many(20, { kind: 'ui', ts: new Date(NOW - 60 * DAY).toISOString() })
  expect(signalStrengths(old, NOW).ui_work).toBe(0)
})

test('5b signals: the example is the newest prompt of theirs that shows the signal', () => {
  const t = [mk(1, 0, { kind: 'ui', excerpt: 'older ui ask' }), mk(2, 0, { kind: 'ui', excerpt: 'newer ui ask' }), mk(3, 0, { excerpt: 'not ui' })]
  expect(matchExample('ui_work', t)?.excerpt).toBe('newer ui ask')
  expect(matchExample('general', t)).toBeUndefined()
})

test('5b signals: a pasted blob or a code dump is never shown as "you wrote"; a paste signal shows none', () => {
  const t = [mk(3, 0, { kind: 'ui', excerpt: 'FACTS: {"period_days":30,"chats":26,"prompts":1547}' }), mk(2, 0, { kind: 'ui', excerpt: 'make the header blue on mobile' })]
  expect(matchExample('ui_work', t)?.excerpt).toBe('make the header blue on mobile')
  expect(matchExample('pastes', [mk(3, 0, { promptChars: 9000, excerpt: 'here is the log see the error' })])).toBeUndefined()
})
