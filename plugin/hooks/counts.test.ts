import { expect, test } from 'claude-code/testing'
import { plainCounts } from './lib/counts'

test('a size the draft never said loses its number', () => {
  const d = 'write a summary of what we did today'
  expect(plainCounts('Write it in 5 lines.', d)).toBe('Write it in a few lines.')
  expect(plainCounts('Give 2–3 options with trade-offs', d)).toBe('Give a few options with trade-offs')
  expect(plainCounts('as 8-10 short bullets', d)).toBe('as a few short bullets')
  expect(plainCounts('Three ideas, then the top 3 points', d)).toBe('A few ideas, then the top points')
})

test('a size the person said stays, in digits, words or Hindi', () => {
  expect(plainCounts('Give 3 options', 'give three options')).toBe('Give 3 options')
  expect(plainCounts('in 5 lines', 'explain in 5 lines')).toBe('in 5 lines')
  expect(plainCounts('5 points', 'paanch points me batao')).toBe('5 points')
})

test('other numbers and one line are left alone', () => {
  for (const s of ['in one line', 'Fix issue #3 in step 2', 'v2.1 lines up', 'iOS 18 and Android 15', 'both ways']) expect(plainCounts(s, 'x')).toBe(s)
})
