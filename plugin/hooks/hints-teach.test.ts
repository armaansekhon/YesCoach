import { expect, test } from 'claude-code/testing'
import { bestBlock, habitsIn, learned, lessonFor, noteAccepted, noteOwn, newTeach } from './lib/hints/teach'
import { lastReplyLine } from './lib/hints/context'

test('habits found in a prompt the person wrote themselves', () => {
  expect(habitsIn('Fix the badge in RatingScreen/VerifyCard.tsx, done when it shows on iOS and Android')).toEqual(['where', 'done', 'platform'])
  expect(habitsIn('what changed today? list each item in one line')).toEqual(['format', 'length', 'output', 'range', 'shape'])
  expect(habitsIn('first show a short plan, wait for my ok')).toEqual(['plan'])
  expect(habitsIn('isko theek karo')).toEqual([])
})

test('a habit written in 4 of the last 5 prompts is learned: the coach stops adding it', () => {
  let t = newTeach()
  for (const p of ['done when it works', 'done when tests pass', 'fix x', 'done when it shows', 'done when it loads']) t = noteOwn(t, p)
  expect(learned(t)).toEqual(['done'])
  t = noteOwn(t, 'fix y')
  expect(learned(t)).toEqual([])
})

test('accepting the same habit 3 times without writing it: the lesson asks them to try it themselves', () => {
  let t = newTeach()
  expect(lessonFor(t, ['done'])).toBe('lesson: say what "done" looks like, so Claude knows when to stop')
  for (let i = 0; i < 3; i++) t = noteAccepted(t, ['done'])
  expect(lessonFor(t, ['done'])).toBe('try adding the finish line yourself next time')
  t = noteOwn(t, 'done when it shows')
  expect(lessonFor(t, ['done'])).toBe('lesson: say what "done" looks like, so Claude knows when to stop')
})

test('the last reply line: Claude\'s last answer, first line, short', () => {
  const rows = [
    { role: 'user' as const, text: 'fix the badge', toolUses: [] },
    { role: 'assistant' as const, text: 'I updated VerifyCard.tsx so the badge renders after rating.\nMore detail…', toolUses: [] },
  ]
  expect(lastReplyLine(rows)).toBe('I updated VerifyCard.tsx so the badge renders after rating.')
  expect(lastReplyLine([])).toBeNull()
})

test('the block under the draft: best version, what it added, the lesson, the keys', () => {
  const b = bestBlock({ best: 'Fix the verify badge in @src/rating/VerifyCard.tsx: it does not show after rating. Done when it shows.', adds: ['where', 'done'], lesson: 'lesson: say what "done" looks like, so Claude knows when to stop', ghost: true, width: 100 })
  expect(b).toContain('✦ Suggested prompt\n  Fix the verify badge in @src/rating/VerifyCard.tsx')
  // Hint audit 2026-12-18: plain words, not checklist jargon ("Added source").
  expect(b).toContain('Added  the file or screen · what "done" looks like')
  expect(b).toContain('Why    say what "done" looks like')
  expect(b).toContain('tab use it (still editable)  ·  → add the ending  ·  ?? + enter for a deeper check')
  expect(bestBlock({ best: 'x', adds: [], lesson: null, ghost: false, width: 100 })).toContain('tab use it (still editable)  ·  ?? + enter for a deeper check')
  expect(bestBlock({ best: 'x', adds: [], lesson: null, ghost: false, width: 100 })).not.toContain('finish my sentence')
})
