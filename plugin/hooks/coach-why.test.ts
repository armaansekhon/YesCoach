import { expect, test } from 'claude-code/testing'
import { whyText } from './lib/why'
import type { WhyBreakdown } from './lib/why'
import { noteEdited, takeEdited } from './lib/coach'

// The live example: 157k before cache, ≈19k after, 3 steps of ~51k re-reads.
const b: WhyBreakdown = {
  total: 157_000, reread: 153_000, fresh: 3_000, output: 1_000, afterCache: 19_300, steps: 3, tools: 2, shell: true,
  setup: { tools: 13_000, skills: 10_000, mcp: 12_000, memory: 1_000, system: 5_000 }, conversation: 10_000,
}
const usual = { n: 27, fixupsPerPrompt: 1 / 14, medianTokens: 400_000, medianAfterCache: 62_000 }

test('a Use better prompt: what the better prompt did, against the usual — no "make it smaller" list', () => {
  const t = whyText(b, 'Is there any update in the docs since today?', [], 100, { via: 'better', usual })
  expect(t).toContain(" You used the coach's better prompt:")
  expect(t.join('\n')).toContain('This one     ≈19k tokens · 3 steps')
  expect(t.join('\n')).toContain('Your usual   ≈62k tokens for 27 similar asks (1 in 14 needed a fix-up)')
  expect(t.join('\n')).toContain('→ about 3× less than your usual for this kind of ask')
  expect(t.join('\n')).not.toContain('To make it smaller')
  expect(t.join('\n')).toContain('Most of the ≈19k is fixed setup')
})

test('an edited better prompt says so', () => {
  const t = whyText(b, 'x', [], 100, { via: 'edited', usual })
  expect(t).toContain(" You used the coach's better prompt, edited:")
})

test('fewer than 8 similar: no comparison, an honest line', () => {
  const t = whyText(b, 'x', [], 100, { via: 'better' })
  expect(t.join('\n')).toContain('Not enough of your similar prompts yet to compare.')
  expect(t.join('\n')).not.toContain('Your usual')
})

test('worse than usual is said plainly', () => {
  const t = whyText(b, 'x', [], 100, { via: 'better', usual: { ...usual, medianAfterCache: 9_000 } })
  expect(t.join('\n')).toContain('→ about 2× more than your usual; asks like this can still vary')
})

test('about the same', () => {
  const t = whyText(b, 'x', [], 100, { via: 'better', usual: { ...usual, medianAfterCache: 20_000 } })
  expect(t.join('\n')).toContain('→ about the same as your usual')
})

test('a normal prompt keeps the usual why', () => {
  expect(whyText(b, 'x', [], 100).join('\n')).toContain('To make it smaller')
})

test('an Edit of the better prompt sent from the box counts as coach-based; an unrelated prompt does not', () => {
  noteEdited('What is the update on the KB since today? List each change in one line.', usual, 1_000)
  expect(takeEdited('what is anything else new?', 2_000)).toBeUndefined()
  expect(takeEdited('What is the update on the KB since yesterday? List each change in one line.', 3_000)).toEqual({ via: 'edited', usual })
  expect(takeEdited('What is the update on the KB since yesterday? List each change in one line.', 4_000)).toBeUndefined()
})

test('an Edit older than 30 minutes no longer counts', () => {
  noteEdited('Fix the CommunityCard layout only.', usual, 0)
  expect(takeEdited('Fix the CommunityCard layout only.', 31 * 60_000)).toBeUndefined()
})
