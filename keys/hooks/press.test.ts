import { expect, test } from 'claude-code/testing'
import { takes } from './press'

const BASE = 'fix the badge'
const at = (text: string, cursor = text.length) => ({ text, cursor })
const both = { line: '', add: true, best: true, base: BASE }

test('no hint, or a caret inside the draft: every key does what it always does', () => {
  for (const key of ['tab', 'right']) {
    expect(takes({ key }, at(BASE), null)).toBe(false)
    expect(takes({ key }, at(BASE, 3), both)).toBe(false)
  }
})
test('Tab and Ctrl+→ take the suggested prompt, → the ending', () => {
  expect(takes({ key: 'tab' }, at(BASE), both)).toBe(true)
  expect(takes({ key: 'tab' }, at(BASE), { ...both, add: false })).toBe(true)
  expect(takes({ key: 'right', ctrl: true }, at(BASE), { ...both, add: false })).toBe(true)
  expect(takes({ key: 'right' }, at(BASE), both)).toBe(true)
  expect(takes({ key: 'right' }, at(BASE), { ...both, add: false })).toBe(false)
})
test('a suggested prompt for an older draft is not taken; Tab still completes @files and /commands; Shift+Tab is never ours', () => {
  expect(takes({ key: 'tab' }, at(`${BASE} on`), { ...both, add: false })).toBe(false)
  expect(takes({ key: 'tab' }, at('fix @src/ba'), { ...both, base: 'fix @src/ba' })).toBe(false)
  expect(takes({ key: 'tab', shift: true }, at(BASE), both)).toBe(false)
})
