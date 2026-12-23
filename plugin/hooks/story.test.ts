import { expect, test } from 'claude-code/testing'
import { buildFacts } from './lib/brief'
import { tokenWords, winLine } from './lib/story'
import type { Kind, Turn } from './lib/types'

// Synthetic histories shaped for each top finding: short replies in long
// chats (with a UI strength), a kind with many fix-ups, stopped agents.
const START = Date.parse('2026-11-20T09:00:00.000Z')
let seq = 0
const mk = (o: Partial<Turn>): Turn => { const i = seq++; return { id: `t${i}`, sessionId: `s${i}`, project: 'p', ts: new Date(START + i * 600_000).toISOString(), excerpt: `prompt ${i}`, promptChars: 60, ctxAtSend: 20_000, tokens: 2_000_000, toolCalls: 2, agents: 0, kind: 'ui', files: [], interrupted: false, fixup: false, model: 'm', ...o } }
function task(kind: Kind, fix: boolean, o: Partial<Turn>): Turn[] { const t = mk({ kind, ...o }); return fix ? [t, mk({ kind, sessionId: t.sessionId, ts: new Date(Date.parse(t.ts) + 30_000).toISOString(), fixup: true, excerpt: 'no, put it back' })] : [t] }
function storyHistory(): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < 100; i++) out.push(...task('ui', i % 20 === 0, { excerpt: `make the save button full width on mobile ${i}`, tokens: 2_000_000 + i * 10_000 }))
  for (let i = 0; i < 100; i++) out.push(...task('chat', i % 4 === 0, { excerpt: `explain how the auth refresh works in this app ${i}`, tokens: 1_000_000 + i * 10_000 }))
  for (let i = 0; i < 20; i++) out.push(mk({ kind: 'chat', excerpt: i % 5 === 0 ? 'go on' : 'continue', promptChars: 8, ctxAtSend: 412_000 + i, tokens: 30_000_000 + i * 2_400_000 }))
  return out
}
function kindHistory(): Turn[] { return storyHistory().filter(t => t.promptChars !== 8) }
function agentHistory(): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < 10; i++) out.push(mk({ kind: 'feature', agents: 2, interrupted: i < 7, excerpt: `research every screen and rebuild the settings flow ${i}`, tokens: 9_000_000 + i * 100_000, ctxAtSend: 120_000 }))
  for (let i = 0; i < 30; i++) out.push(mk({ kind: 'feature', excerpt: `add a pause account option in settings with a confirm step ${i}`, tokens: 3_000_000 + i * 10_000 }))
  return out
}

// The chat's one line after a read: the habit and why, in numbers only.
test('the biggest win names the habit and why, with no words of your prompts', () => {
  const long = winLine(buildFacts(storyHistory()))
  expect(long).toBe('Biggest win for you: For new work, start a fresh chat and say in one line what you want (short replies in very long chats cost you about 26× a normal prompt).')
  expect(winLine(buildFacts(kindHistory()))).toBe('Biggest win for you: For questions where Claude changed no files, say what done looks like (these needed a fix-up more often than your usual).')
  expect(winLine(buildFacts(agentHistory()))).toBe('Biggest win for you: For big jobs, say the goal, the files, and what done looks like (you had to stop Claude more often on these).')
  for (const line of [long, winLine(buildFacts(kindHistory())), winLine(buildFacts(agentHistory()))]) {
    expect(line).not.toMatch(/continue|go on|explain how|research every/)
  }
})

test('with nothing clear, the biggest win is a gentle line', () => {
  expect(winLine(null)).toBe('Nothing stands out clearly yet. Keep working; yescoach will look again on its own.')
  expect(winLine(buildFacts(Array.from({ length: 10 }, () => mk({}))))).toBe('Nothing stands out clearly yet. Keep working; yescoach will look again on its own.')
})

test('big numbers in words, then short', () => {
  expect(tokenWords(77_000_000)).toBe('77 million (77M)')
  expect(tokenWords(4_100_000)).toBe('4.1 million (4.1M)')
  expect(tokenWords(216_000)).toBe('216 thousand (216k)')
  expect(tokenWords(1_200_000_000)).toBe('1.2 billion (1.2B)')
  expect(tokenWords(640)).toBe('640')
})
