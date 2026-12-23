// 4d: the pro ladder — five steps, each item seen only in the person's own
// chats (names in Turn.tools and Turn.marks), unseen → tried → habit with
// dates, and their step with its reason. Synthetic only.
import { expect, test } from 'claude-code/testing'
import { ITEMS, LEVELS, stepOf, updateLadder, usedOn, type ItemId } from './lib/ladder'
import { refFor } from './lib/library'
import { emptySkills, parseProfile, updateProfile } from './lib/profile'
import type { Turn } from './lib/types'

const D = (day: number, h = 10) => new Date(2026, 11, day, h, 0).getTime()
let n = 0
const turn = (day: number, more: Partial<Turn> = {}): Turn =>
  ({ id: `l${n++}`, sessionId: `ls${n}`, project: 'p', ts: new Date(D(day)).toISOString(), excerpt: 'do the thing', promptChars: 12, ctxAtSend: 0, tokens: 1000, toolCalls: 0, agents: 0, kind: 'feature', files: [], interrupted: false, fixup: false, model: 'opus', tools: [], ...more })
const days = (s: Set<string>) => [...s].sort()

test('4d: five steps, each with a plain name and meaning; every item has an official page and a 2–4-word meaning', () => {
  expect(LEVELS.map(l => l.name)).toEqual(['Clear prompts', 'Tidy chats', 'Helpers', 'Your own tools', 'Running many'])
  for (const l of LEVELS) {
    expect(l.meaning.split(' ').length).toBeLessThanOrEqual(4)
    for (const id of l.items) {
      expect(ITEMS[id].level).toBe(l.n)
      expect(refFor(id)).toBeDefined()
      const w = ITEMS[id].meaning.split(' ').length
      expect(w >= 2 && w <= 4).toBe(true)
    }
  }
  // Every item is on one step.
  expect(LEVELS.flatMap(l => l.items).sort()).toEqual((Object.keys(ITEMS) as ItemId[]).sort())
  // What the coach cannot see in chats is still on the path.
  expect(ITEMS.hooks.seen).toBe(false)
  expect(ITEMS.headless.seen).toBe(false)
})

test('4d: each detector sees its own names only', () => {
  const t = [
    turn(1, { marks: ['image'] }),
    turn(2, { marks: ['/clear'] }),
    turn(3, { marks: ['/compact'] }),
    turn(4, { tools: ['ExitPlanMode'] }), turn(5, { marks: ['plan'] }),
    turn(6, { marks: ['/rewind'] }),
    turn(7, { tools: ['Agent'] }), turn(8, { tools: ['Task'] }),
    turn(9, { tools: ['Bash', 'Bash:bg'] }),
    turn(10, { tools: ['Agent', 'Agent:model'] }), turn(11, { marks: ['/model'] }),
    turn(12, { tools: ['Skill'] }), turn(13, { marks: ['/custom'] }),
    turn(14, { tools: ['mcp__files__search'] }),
    turn(15, { marks: ['claude-md'] }),
    turn(16, { marks: ['worktree'] }), turn(17, { tools: ['EnterWorktree'] }),
    turn(18, { marks: ['/loop'] }), turn(19, { tools: ['Skill', 'Skill:schedule'] }),
  ]
  const on = (id: ItemId) => days(usedOn(id, t)).map(d => Number(d.slice(8)))
  expect(on('screenshots')).toEqual([1])
  expect(on('clear')).toEqual([2])
  expect(on('compact')).toEqual([3])
  expect(on('plan-mode')).toEqual([4, 5])
  expect(on('rewind')).toEqual([6])
  expect(on('subagents')).toEqual([7, 8, 10])
  expect(on('background')).toEqual([9])
  expect(on('choose-model')).toEqual([10, 11])
  expect(on('skills')).toEqual([12, 13, 19])
  expect(on('mcp')).toEqual([14])
  expect(on('claude-md')).toEqual([15])
  expect(on('worktrees')).toEqual([16, 17])
  expect(on('schedule')).toEqual([18, 19])
  // What the coach cannot see: never, whatever the turns.
  expect(on('hooks')).toEqual([])
  expect(on('headless')).toEqual([])
  // Old turns, stored before tools or marks were kept: nothing seen, nothing broken.
  const old = turn(20)
  delete old.tools
  for (const id of Object.keys(ITEMS) as ItemId[]) expect(usedOn(id, [old]).size).toBe(0)
})

test('4d: a model picked for a chat counts; the same model every time does not', () => {
  const same = [turn(1), turn(2), turn(3)]
  expect(usedOn('choose-model', same).size).toBe(0)
  // A chat started on another model than the usual one: picked for that job.
  const other = [...same, turn(4, { model: 'sonnet' }), turn(4, { model: '<synthetic>' }), turn(5, { model: '' })]
  expect(days(usedOn('choose-model', other)).map(d => Number(d.slice(8)))).toEqual([4])
})

test('4d: tried on first use, a habit on the third day, dates never move later, a habit stays', () => {
  const sk = emptySkills()
  const a = updateLadder(undefined, [turn(3, { tools: ['Agent'] })], sk, D(3))
  expect(a.items.subagents).toEqual({ state: 'tried', triedAt: '2026-12-03', days: 1 })
  expect(a.items.background).toEqual({ state: 'unseen', days: 0 })
  const b = updateLadder(a, [turn(3, { tools: ['Agent'] }), turn(3, { tools: ['Agent'] }), turn(5, { tools: ['Agent'] }), turn(9, { tools: ['Agent'] })], sk, D(9))
  expect(b.items.subagents).toEqual({ state: 'habit', triedAt: '2026-12-03', habitAt: '2026-12-09', days: 3 })
  // The old turns are gone (kept 30 days): the habit and its dates stay.
  const c = updateLadder(b, [turn(28, { tools: ['Agent'] })], sk, D(28))
  expect(c.items.subagents).toEqual({ state: 'habit', triedAt: '2026-12-03', habitAt: '2026-12-09', days: 1 })
  // An earlier use found later moves a date earlier, never later.
  const d = updateLadder(a, [turn(1, { tools: ['Agent'] })], sk, D(10))
  expect(d.items.subagents.triedAt).toBe('2026-12-01')
})

test('4d: the clear-asks items follow the brain\'s habits; a picture is seen in the chats', () => {
  const sk = { ...emptySkills(), done: { state: 'habit' as const, triedAt: '2026-12-01', habitAt: '2026-12-04' }, where: { state: 'tried' as const, triedAt: '2026-12-02' }, error: { state: 'slipped' as const, triedAt: '2026-11-20', habitAt: '2026-11-25', slippedAt: '2026-12-01' }, scope: { state: 'introduced' as const, introducedAt: '2026-12-01' } }
  const l = updateLadder(undefined, [turn(6, { marks: ['image'] })], sk, D(6))
  expect(l.items['done-when']).toMatchObject({ state: 'habit', triedAt: '2026-12-01', habitAt: '2026-12-04' })
  expect(l.items['at-files']).toMatchObject({ state: 'tried', triedAt: '2026-12-02' })
  // A habit that slipped is still something they tried.
  expect(l.items.specific).toMatchObject({ state: 'tried', triedAt: '2026-11-20' })
  expect(l.items.screenshots).toMatchObject({ state: 'tried', triedAt: '2026-12-06' })
})

test('4d: your step is the highest with a habit (or two things tried), said with its reason', () => {
  const sk = emptySkills()
  // A new person: step 1, said kindly.
  const none = updateLadder(undefined, [], sk, D(1))
  expect(none.step.n).toBe(1)
  expect(none.step.why).toBe('Everyone starts here. As you use more of Claude Code, the coach marks it on your path.')
  // Helpers on 12 days: step 3, with the number.
  const helpers = Array.from({ length: 12 }, (_, i) => turn(i + 1, { tools: ['Agent'] }))
  const h = updateLadder(undefined, helpers, sk, D(12))
  expect(h.step).toEqual({ n: 3, why: 'You use subagents (helpers that search) often: on 12 days lately.' })
  // Two things tried at step 2, nothing more: step 2.
  const two = updateLadder(undefined, [turn(1, { marks: ['/clear'] }), turn(2, { tools: ['ExitPlanMode'] })], sk, D(2))
  expect(two.step).toEqual({ n: 2, why: 'You tried /clear (start a fresh chat) and plan mode (plan before changing).' })
  // One thing tried once is not a step yet.
  expect(updateLadder(undefined, [turn(1, { tools: ['Bash:bg'] })], sk, D(1)).step.n).toBe(1)
  // A CLAUDE.md that Claude reads may be someone else's: it never sets the step alone.
  const md = Array.from({ length: 5 }, (_, i) => turn(i + 1, { marks: ['claude-md'] }))
  const m = updateLadder(undefined, md, sk, D(5))
  expect(m.items['claude-md'].state).toBe('habit')
  expect(m.step.n).toBe(1)
  // A clear-asks habit: step 1, said as theirs.
  const d = updateLadder(undefined, [], { ...sk, done: { state: 'habit', habitAt: '2026-12-01' } }, D(2))
  expect(d.step).toEqual({ n: 1, why: 'You often say what “done” looks like.' })
})

test('4d: a profile without a ladder still parses; updateProfile adds it and keeps it', () => {
  const p = parseProfile(JSON.stringify({ version: 1, createdAt: '2026-12-01', updatedAt: '2026-12-01', skills: emptySkills() }))
  expect(p !== null && p !== 'broken' && p.ladder).toBe(undefined)
  const broken = parseProfile(JSON.stringify({ version: 1, createdAt: '2026-12-01', updatedAt: '2026-12-01', skills: emptySkills(), ladder: 'x' }))
  expect(broken !== null && broken !== 'broken' && broken.ladder).toBe(undefined)
  const helpers = Array.from({ length: 3 }, (_, i) => turn(i + 1, { tools: ['Agent'] }))
  const a = updateProfile(null, { turns: helpers, joined: new Map(), rows: [], ideas: [], muted: [], now: D(3) })
  expect(a.ladder?.items.subagents.state).toBe('habit')
  expect(a.ladder?.step.n).toBe(3)
  const b = updateProfile(a, { turns: [], joined: new Map(), rows: [], ideas: [], muted: [], now: D(40) })
  expect(b.ladder?.items.subagents).toMatchObject({ state: 'habit', habitAt: '2026-12-03' })
  expect(b.ladder?.step.n).toBe(3)
})
