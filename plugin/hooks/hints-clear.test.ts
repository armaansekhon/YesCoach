import { expect, test } from 'claude-code/testing'
import { checkAdds, checkClear, clearChat, clearPrompt, onlySpelling } from './lib/hints/clear'
import { clearQuiet, mutedState } from './lib/hints/learn'
import type { HintRow } from './lib/hints/learn'

const none = { asks: [], reply: '' }
test('"possible or not" and "isn\'t" do not count as a lost "not"; a real limit does', () => {
  expect(checkClear('Check whether these are possible.', 'chekc these are possible or not', none, 'en')).toHaveProperty('ok')
  expect(checkClear("The aim isn't clear in words.", 'the aim is not clear in words', none, 'en')).toHaveProperty('ok')
  expect(checkClear('Fix the header and the login screen.', 'fix teh header dont touch the login screen', none, 'en')).toHaveProperty('drop')
})

test('secrets never go: not from the draft, the asks or the answer', () => {
  const key = 'sk-ant-abcdefghijklmnopqrstuvwxyz012345'
  const p = clearPrompt(`use ${key} here`, clearChat([{ role: 'user', text: `my key ${key}` }, { role: 'assistant', text: `saved ${key}` }]), 'en')
  expect(p).not.toContain(key)
})

test('a long answer goes as its start and its end', () => {
  const c = clearChat([{ role: 'assistant', text: `START ${'word '.repeat(2000)}END` }])
  expect(c.reply.startsWith('START')).toBe(true)
  expect(c.reply.endsWith('END')).toBe(true)
  expect(c.reply.length).toBeLessThan(3100)
})

test('five skipped in a row rest it for the day only; other suggestions are not muted by it', () => {
  const now = new Date(2026, 11, 24, 15).getTime()
  const rows = [1, 2, 3, 4, 5].map(i => ({ id: `${i}`, ts: now - i * 1000, sessionId: 's', kind: 'best', lane: 'model', shown: true, lang: 'en', ref: 'clear', outcome: 'ignored' })) as unknown as HintRow[]
  expect(clearQuiet(rows, now, 0)).toBe(true)
  expect(clearQuiet(rows, now + 86_400_000, 0)).toBe(false)
  expect(clearQuiet(rows, now, now)).toBe(false)
  expect(mutedState(rows, now, { resetAt: 0, firstOnAt: 0, thumbs: [], quietDays: 14 }).kinds.has('best')).toBe(false)
})

test('a missing line written as a plain sentence counts like one with its name (every short prompt lost them all)', () => {
  const lines = ['Check spacing, alignment and font sizes, and list what looks wrong.', 'Change only the look; signing in must keep working.', 'Show me before and after screenshots.']
  const got = checkAdds(lines, 'fix the login page it not looking to good ?', none, 'en')
  expect(got.map(a => a.text)).toEqual(lines)
  expect(new Set(got.map(a => a.piece)).size).toBe(3)
  expect(checkAdds(['Make sure it works well.', 'Check it on [device].', 'Deploy it when done.'], 'fix the login page', none, 'en')).toEqual([])
})

test('the same words, only spelled right, are no suggestion', () => {
  expect(onlySpelling('Fix the login page, it is not looking good', 'fix teh login page it is not loking good')).toBe(true)
  expect(onlySpelling('Fix the login page on the sign-in screen for guests', 'fix the login page')).toBe(false)
})
