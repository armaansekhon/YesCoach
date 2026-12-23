// 5b Task 3: today's pro move or principle. Synthetic moves and turns only.
import { expect, test } from 'claude-code/testing'
import { newerThan, pickToday, type MoveEvent } from './lib/pick'
import { usesMove, type Move } from './lib/moves'
import type { Turn } from './lib/types'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 22, 18, 0).getTime()
let n = 0
const mk = (i: number, more: Partial<Turn> = {}): Turn => ({
  id: `p${n++}`, sessionId: `s${i}`, project: 'p', ts: new Date(NOW - 5 * DAY + i * 60_000).toISOString(),
  excerpt: `change the settings form ${i}`, promptChars: 120, ctxAtSend: 30_000, tokens: 10_000, toolCalls: 3, agents: 0,
  kind: 'feature', files: [], interrupted: false, fixup: false, model: 'm', tools: [], ...more,
})
const move = (id: string, more: Partial<Move> = {}): Move => ({
  id, track: 'feature', name: id, category: 'x', level: 4, hook: `${id} hook`, hook_hi: `${id} hook`, why: 'why', example: { before: 'b', after: 'a' },
  steps: ['s'], try_now: 't', challenge: 'c', sources: ['https://code.claude.com/docs/en/x'], min_version: null, works_with: ['Claude Code'], signals: ['general'], uses: [],
  study: { what: 'w', why_it_works: 'w', how: ['h'], walkthrough: ['w'], pitfalls: [{ mistake: 'm', avoid: 'a' }], practice: [{ level: 'easy', task: 't' }], go_deeper: [], minutes: 5 }, study_hi: 'w', ...more,
})
const MOVES: Move[] = [
  move('chrome', { signals: ['ui_work'], uses: ['/chrome'] }),
  move('goal', { signals: ['fixup_chains'], uses: ['/goal'] }),
  move('worktrees', { signals: ['parallel_sessions'], uses: ['worktree'] }),
  move('done-when', { track: 'principle', level: 1, signals: ['no_done_line'] }),
  move('why-first', { track: 'principle', level: 1, signals: ['no_why'] }),
  move('newest', { signals: ['general'], min_version: '9.0.0' }),
]
const ui = Array.from({ length: 20 }, (_, i) => mk(i, { kind: 'ui', excerpt: `make the header blue so that it matches the brand; done when it matches the mock ${i}` }))
const o = { now: NOW, ladderStep: 4, version: '2.1.351' }

test('5b pick: the strongest fit for their history, with their own example', () => {
  const p = pickToday(ui, [], MOVES, o)
  expect(p.today.move.id).toBe('chrome')
  expect(p.today.why).toBe('ui_work')
  expect(p.today.example?.excerpt).toMatch(/make the header blue/)
  expect(p.tomorrow?.move.id).not.toBe('chrome')
})

test('5b pick: principle days and feature days take turns, even when they skip principles; a skipped principle leads its day', () => {
  const vague = Array.from({ length: 20 }, (_, i) => mk(i, { kind: 'ui', excerpt: `make the header nicer ${i}` }))
  const two = [pickToday(vague, [], MOVES, o).today.move, pickToday(vague, [], MOVES, { ...o, now: NOW + DAY }).today.move]
  expect(two.map(m => m.track).sort()).toEqual(['feature', 'principle'])
  expect(two.find(m => m.track === 'principle')!.id).toBe('done-when')
  expect(two.find(m => m.track === 'feature')!.id).toBe('chrome')
})

test('5b pick: never one they already use, never one shown in the last 14 days; 30 days later it may return', () => {
  const used = [...ui, mk(99, { marks: ['/chrome'] })]
  expect(pickToday(used, [], MOVES, o).today.move.id).not.toBe('chrome')
  const shown: MoveEvent[] = [{ at: NOW - 3 * DAY, id: 'chrome', shown: true }]
  expect(pickToday(ui, shown, MOVES, o).today.move.id).not.toBe('chrome')
  expect(pickToday(ui, [{ at: NOW - 30 * DAY, id: 'chrome', shown: true }], MOVES, o).today.move.id).toBe('chrome')
})

test('5b pick: a move newer than their Claude Code is never picked', () => {
  const only = [MOVES[5]!, MOVES[3]!]
  const p = pickToday([], [], only, o)
  expect(p.today.move.id).toBe('done-when')
  expect(newerThan('9.0.0', '2.1.351')).toBe(true)
  expect(newerThan('2.1.10', '2.1.351')).toBe(false)
  expect(newerThan('2.1.400', '2.1.351')).toBe(true)
})

test('5b pick: a new user still gets a pick, a principle; never empty even when everything is used', () => {
  const p = pickToday([], [], MOVES, o)
  expect(p.today.move.track).toBe('principle')
  const allUsed: MoveEvent[] = MOVES.map(m => ({ at: NOW - DAY, id: m.id, shown: true }))
  expect(pickToday([], allUsed, MOVES, o).today).toBeDefined()
})

test('5b pick: the same day gives the same pick; Not for me halves its score', () => {
  expect(pickToday(ui, [], MOVES, o).today.move.id).toBe(pickToday(ui, [], MOVES, o).today.move.id)
  const notForMe: MoveEvent[] = [{ at: NOW - 20 * DAY, id: 'chrome', said: 'not-for-me' }]
  const twoUi = [move('a', { signals: ['ui_work'] }), move('chrome', { signals: ['ui_work'] })]
  expect(pickToday(ui, notForMe, [twoUi[1]!, twoUi[0]!], o).today.move.id).toBe('a')
})

test('5b uses: a trailing * matches any tool with that start (an MCP server)', () => {
  const chrome = move('chrome', { uses: ['mcp__claude-in-chrome__*'] })
  expect(usesMove(chrome, [mk(1, { tools: ['mcp__claude-in-chrome__navigate'] })])).toBe(true)
  expect(usesMove(chrome, [mk(1, { tools: ['mcp__other__x'] })])).toBe(false)
})
