import { expect, test } from 'claude-code/testing'
import { oneIn, promptsOf, quote, shortDate, thousands } from './lib/words'

test('oneIn: a rate as "1 in N", "k in 10" from one half up, "none" at zero', () => {
  expect(oneIn(0.05)).toBe('1 in 20')
  expect(oneIn(1 / 21.4)).toBe('1 in 21')
  expect(oneIn(0.3)).toBe('1 in 3')
  expect(oneIn(0.6)).toBe('6 in 10')
  expect(oneIn(1)).toBe('10 in 10')
  expect(oneIn(0)).toBe('none')
})

test('kinds in plain words: the prompts a score compares with', () => {
  expect(promptsOf('ui')).toBe('UI prompts')
  expect(promptsOf('bugfix')).toBe('bug-fix prompts')
  expect(promptsOf('feature')).toBe('new-feature prompts')
  expect(promptsOf('docs')).toBe('docs prompts')
  expect(promptsOf('git')).toBe('git prompts')
  expect(promptsOf('research')).toBe('look-up prompts')
  expect(promptsOf('chat')).toBe('prompts where Claude changed no files')
})

test('quote: links become ‹link›, long text is cut near 60 on a word boundary', () => {
  expect(quote('check this https://api.example.com/docs/')).toBe('"check this ‹link›"')
  expect(quote('move tab to end of the sidebar menu also change the black ui icons i want links'))
    .toBe('"move tab to end of the sidebar menu also change the black ui…"')
  // An excerpt already cut short keeps one ellipsis.
  expect(quote('short and cut…')).toBe('"short and cut…"')
  // One long word is cut where it must be.
  expect(quote('x'.repeat(80))).toBe(`"${'x'.repeat(60)}…"`)
})

test('shortDate: day and month', () => {
  expect(shortDate(Date.parse('2026-11-17T10:00:00Z'))).toBe('17 Nov')
})

test('thousands: a comma every three digits', () => {
  expect(thousands(1351)).toBe('1,351')
  expect(thousands(60)).toBe('60')
  expect(thousands(1234567)).toBe('1,234,567')
})
