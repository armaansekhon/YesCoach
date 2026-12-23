import { expect, test } from 'claude-code/testing'
import { bestExample, placeholderText, spinnerTip, whyTipRows } from './lib/moment'
import { ideaOf } from './lib/playbook'
import type { Turn } from './lib/types'

let n = 0
const turn = (o: Partial<Turn> = {}): Turn => ({
  id: `s:${n}`, sessionId: 's' + Math.floor(n / 2), project: 'p', ts: new Date(Date.UTC(2026, 11, 1, 0, n++)).toISOString(),
  excerpt: 'make the cards better', promptChars: 20, ctxAtSend: 50_000, tokens: 100_000, toolCalls: 3, agents: 0,
  kind: 'ui', files: [], interrupted: false, fixup: false, model: 'claude-opus-5-5', ...o,
})
const pair = (ask: Partial<Turn>, fixup: boolean): Turn[] => {
  const a = turn(ask)
  return [a, turn({ sessionId: a.sessionId, fixup, excerpt: 'ok', kind: ask.kind ?? 'ui' })]
}
// 10 vague asks (half fixed up) and 10 with a finish line (1 fixed up).
const gapHistory = () => [
  ...Array.from({ length: 10 }, (_, i) => pair({ excerpt: 'make the cards better' }, i < 5)).flat(),
  ...Array.from({ length: 10 }, (_, i) => pair({ excerpt: 'Fix CommunityCard spacing only, done when both phones match the mock', afterCache: 9_000 + i }, i < 1)).flat(),
]

test('the empty-box example: one of their own prompts with a finish line that needed no fix-up, the cheapest; none without 8', () => {
  const ex = bestExample(gapHistory())
  expect(ex).toBe('Fix CommunityCard spacing only, done when both phones match the mock')
  expect(placeholderText(ex!)).toBe('Try it like your best prompts: "Fix CommunityCard spacing only, done when both phones…"')
  expect(bestExample(gapHistory().slice(0, 30))).toBeUndefined()
})

test('the spinner tip: the idea their own history backs most, labelled Coach; nothing when muted or unbacked', () => {
  expect(spinnerTip(gapHistory(), [])).toEqual({ id: 'yescoach-finish-line', label: 'Coach', text: 'say what "done" looks like — your prompts without a finish line needed a fix-up 5 in 10 times' })
  expect(spinnerTip(gapHistory(), ['finish-line'])).toBeNull()
  expect(spinnerTip([], [])).toBeNull()
})

test('Why? on a tip: the idea, their proof with a real example, the impact, and how to try it', () => {
  const rows = whyTipRows(ideaOf('done-when')!, gapHistory(), 100)
  const t = rows.join('\n')
  expect(rows[0]).toBe('yescoach · why "Say what "done" looks like"?')
  expect(t).toContain('Idea     Claude stops when the work looks done. Tell it the finish line, and a check to run.')
  expect(t).toContain('Proof    "make the cards better" → a fix-up came after')
  expect(t).toContain('vs       your prompts with a finish line: 1 in 10 needed a fix-up (10 of them)')
  expect(t).toContain('Impact   5 in 10 → 1 in 10 fix-ups for you')
  expect(t).toContain('Try it   end your next prompt with "Done when: …"')
  expect(t).toContain('From Claude\'s docs · code.claude.com/docs/en/best-practices')
})

test('Why? with too little history: the idea and how to try it, no made-up proof', () => {
  const t = whyTipRows(ideaOf('done-when')!, [], 100).join('\n')
  expect(t).toContain('Idea ')
  expect(t).toContain('Not enough of your own prompts yet to show proof.')
  expect(t).not.toContain('Impact')
})
