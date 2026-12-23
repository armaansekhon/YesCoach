import { expect, test } from 'claude-code/testing'
import { PLAYBOOK } from './lib/playbook'
import { hasFinishLine, ideaFor, newToYou } from './lib/ideas'
import type { Turn } from './lib/types'
import SOURCES from './playbook-sources.fixture'

let n = 0
const turn = (o: Partial<Turn> = {}): Turn => ({
  id: `s:${n}`, sessionId: 's' + Math.floor(n / 2), project: 'p', ts: new Date(Date.UTC(2026, 11, 1, 0, n++)).toISOString(),
  excerpt: 'make the cards better', promptChars: 20, ctxAtSend: 50_000, tokens: 100_000, toolCalls: 3, agents: 0,
  kind: 'ui', files: [], interrupted: false, fixup: false, model: 'claude-opus-5-5', ...o,
})
// `ask` then (fixup ? a fix-up : a clean next ask) in its own session.
const pair = (ask: Partial<Turn>, fixup: boolean): Turn[] => {
  const a = turn(ask)
  const b = turn({ sessionId: a.sessionId, fixup, kind: ask.kind ?? 'ui' })
  return [a, b]
}

test('every playbook entry rests on a verified official source', () => {
  for (const i of PLAYBOOK) expect(SOURCES).toContain(i.source)
})

test('finish-line cues: not "I need X", not तक inside a word, not a question', () => {
  expect(hasFinishLine('mujhe ek naya button chahiye')).toBe(false)
  expect(hasFinishLine('मुझे पुस्तक की लिस्ट चाहिए')).toBe(false)
  expect(hasFinishLine('should be this a hook?')).toBe(false)
})

test('finish-line cues in English, Hinglish and Hindi', () => {
  expect(hasFinishLine('Fix the card. Done when both phones look right.')).toBe(true)
  expect(hasFinishLine('card theek karo jab tak dono phone pe sahi na dikhe')).toBe(true)
  expect(hasFinishLine('बटन ठीक करो, दोनों फ़ोन पर सही दिखना चाहिए')).toBe(true)
  expect(hasFinishLine('make the cards better')).toBe(false)
})

test('done-when: with too little history, shown from the draft alone, with no personal numbers', () => {
  const s = ideaFor('review', { draft: 'make the cards better' }, [], [])
  expect(s?.idea.trigger).toBe('done-when')
  expect(s?.personal).toBeUndefined()
})

test('done-when: the person\'s own gap shows as a "For you" line (n ≥ 8 each side)', () => {
  const h = [
    ...Array.from({ length: 10 }, (_, i) => pair({ excerpt: 'make the cards better' }, i < 5)).flat(),
    ...Array.from({ length: 10 }, (_, i) => pair({ excerpt: 'fix the card, done when it looks right' }, i < 1)).flat(),
  ]
  const s = ideaFor('review', { draft: 'make the header nicer' }, h, [])
  expect(s?.idea.trigger).toBe('done-when')
  expect(s?.personal).toBe('For you: asks without a finish line needed a fix-up 5 in 10 times (vs 1 in 10 with one).')
})

test('done-when: enough history showing no problem → never shown', () => {
  const h = [
    ...Array.from({ length: 10 }, (_, i) => pair({ excerpt: 'make the cards better' }, i < 1)).flat(),
    ...Array.from({ length: 10 }, (_, i) => pair({ excerpt: 'fix it, done when it works' }, i < 1)).flat(),
  ]
  expect(ideaFor('review', { draft: 'make the header nicer' }, h, [])?.idea.trigger).not.toBe('done-when')
})

test('a draft with a finish line in Hinglish never gets the done-when idea', () => {
  expect(ideaFor('review', { draft: 'header theek karo jab tak center me na aa jaye' }, [], [])?.idea.trigger).not.toBe('done-when')
})

test('name-files: a file named without @', () => {
  const s = ideaFor('review', { draft: 'fix the padding in CommunityCard.tsx, done when it matches' }, [], [])
  expect(s?.idea.trigger).toBe('name-files')
  expect(ideaFor('review', { draft: 'fix the padding in @src/CommunityCard.tsx, done when it matches' }, [], [])).toBeNull()
})

test('a muted idea never shows again', () => {
  expect(ideaFor('review', { draft: 'make the cards better' }, [], ['done-when'])?.idea.trigger).not.toBe('done-when')
})

test('why: a heavy setup gets the turn-off-MCP idea; a long chat the fresh-chat idea; the costlier wins', () => {
  expect(ideaFor('why', { turn: { steps: 1, setupShare: 0.8 } }, [], [])?.idea.trigger).toBe('setup-heavy')
  expect(ideaFor('why', { turn: { steps: 1, setupShare: 0.2 }, fill: 60 }, [], [])?.idea.trigger).toBe('fresh-chat')
  expect(ideaFor('why', { turn: { steps: 1, setupShare: 0.2 }, fill: 75 }, [], [])?.idea.trigger).toBe('compact')
})

test('new to you: plan mode for someone who makes big changes and never used it', () => {
  const h = Array.from({ length: 9 }, () => turn({ kind: 'feature', files: ['a', 'b', 'c', 'd'], tools: ['Edit', 'Write'] }))
  const s = newToYou(h, [])
  expect(s?.idea.trigger).toBe('plan-mode')
  expect(s?.personal).toBe('You made 9 big changes (4+ files) without plan mode.')
  expect(newToYou([...h, turn({ tools: ['ExitPlanMode'] })], [])?.idea.trigger).not.toBe('plan-mode')
})

test('new to you: nothing when history carries no tool lists yet, or every fitting feature was used', () => {
  expect(newToYou(Array.from({ length: 20 }, () => turn({ kind: 'feature', files: ['a', 'b', 'c', 'd'] })), [])).toBeNull()
  expect(newToYou([turn({ tools: ['Edit'] })], [])).toBeNull()
})

