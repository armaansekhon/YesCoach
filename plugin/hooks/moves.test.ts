// 5b Task 2: the shipped library is whole and safe to show.
import { expect, test } from 'claude-code/testing'
import { MOVES } from './lib/moves-data'
import { SIGNALS } from './lib/signals'

test('5b library: every entry is whole, linked to an official https source, with known signals', () => {
  expect(MOVES.length).toBeGreaterThanOrEqual(100)
  expect(MOVES.filter(m => m.track === 'principle').length).toBeGreaterThanOrEqual(30)
  for (const m of MOVES) {
    expect(m.signals.length).toBeGreaterThan(0)
    for (const s of m.signals) expect(SIGNALS as readonly string[]).toContain(s)
    expect(m.sources.every(u => u.startsWith('https://'))).toBe(true)
    expect(m.hook.split(/\s+/).length).toBeLessThanOrEqual(14)
    expect(m.study.how.length).toBeGreaterThan(0)
    expect(m.study.practice.map(p => p.level)).toEqual(['easy', 'medium', 'stretch'])
  }
  expect(new Set(MOVES.map(m => m.id)).size).toBe(MOVES.length)
})

test('5b library: principles need no tool to be detected and say which AI tools they work with', () => {
  for (const m of MOVES.filter(x => x.track === 'principle')) {
    expect(m.uses).toEqual([])
    expect(m.works_with.length).toBeGreaterThan(0)
  }
})
