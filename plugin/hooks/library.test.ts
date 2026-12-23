// 4c: the library — official links only, each checked by the builder.
import { expect, test } from 'claude-code/testing'
import { LIBRARY, refFor, type LadderItem } from './lib/library'
import SOURCES from './playbook-sources.fixture'

const ITEMS: LadderItem[] = ['done-when', 'specific', 'at-files', 'screenshots', 'tests', 'clear', 'compact', 'plan-mode', 'rewind', 'subagents', 'background', 'choose-model', 'skills', 'hooks', 'mcp', 'claude-md', 'worktrees', 'headless', 'schedule', 'tokens', 'context', 'cache', 'costs']
const BLAME = /\b(wrong|mistake|bad|fail\w*|stupid|lazy|should have)\b/i

test('every library source is a verified official page', () => {
  for (const r of LIBRARY) expect(SOURCES).toContain(r.source)
})

test('link is the source minus .md, on an official host', () => {
  for (const r of LIBRARY) {
    expect(r.link).toBe(r.source.replace(/\.md$/, ''))
    expect(r.link).toMatch(/^https:\/\/(code\.claude\.com|platform\.claude\.com)\/docs\/en\//)
  }
})

test('ids unique, checked is a date, every ladder item has a link, levels 1 to 5', () => {
  expect(new Set(LIBRARY.map(r => r.id)).size).toBe(LIBRARY.length)
  for (const r of LIBRARY) {
    expect(r.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect([1, 2, 3, 4, 5]).toContain(r.level)
  }
  for (const i of ITEMS) expect(refFor(i)?.ladderItem).toBe(i)
})

test('each line is short and plain, with no blame', () => {
  for (const r of LIBRARY) {
    expect(r.oneLine.split(/\s+/).length).toBeLessThanOrEqual(20)
    expect(r.title.split(/\s+/).length).toBeLessThanOrEqual(6)
    expect(BLAME.test(r.oneLine) || BLAME.test(r.title)).toBe(false)
  }
})
