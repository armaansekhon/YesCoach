// Live refine v3 §7 (v2 §6): what became of each suggestion, how a kind goes
// quiet, the held-back group and the weekly line; and the privacy gate.
// Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { heldBack, keepRows, keptAtSend, mutedState, quietLines, weeklyHintLines } from './lib/hints/learn'
import type { HintRow } from './lib/hints/learn'
import { hintMode } from './lib/hints/privacy'

const NOW = Date.parse('2026-12-17T12:00:00.000Z')
const DAY = 86_400_000
let n = 0
const row = (o: Partial<HintRow>): HintRow => ({ id: `r${n++}`, ts: NOW - DAY, sessionId: 's', kind: 'done', lane: 'model', shown: true, lang: 'en', ...o })

test('kept at send: an accepted addition still in the prompt as sent', () => {
  expect(keptAtSend('fix the badge — done when it shows', ' — done when it shows')).toBe(true)
  expect(keptAtSend('fix the badge — done when it is visible', ' — done when it shows')).toBe(false)
  expect(keptAtSend('fix the badge', '  ')).toBe(false)
})

const o = (x: Partial<Parameters<typeof mutedState>[2]> = {}) => ({ resetAt: 0, firstOnAt: NOW - DAY, thumbs: [], quietDays: 14, ...x })

test('quieting: 5 ignored in a row → that kind stops (14 days normal, 1 day test); /coach hints on starts the count over', () => {
  const five = Array.from({ length: 5 }, (_, i) => row({ kind: 'done', ts: NOW - DAY + i, outcome: i % 2 ? 'ignored' : 'dismissed', ref: 'P1' }))
  expect(mutedState(five, NOW, o()).kinds.has('done')).toBe(true)
  expect(mutedState(five, NOW + 14 * DAY, o()).kinds.has('done')).toBe(false)
  expect(mutedState(five, NOW + DAY, o({ quietDays: 1 })).kinds.has('done')).toBe(false)
  expect(mutedState([...five.slice(0, 4), row({ kind: 'done', outcome: 'accepted' })], NOW, o()).kinds.has('done')).toBe(false)
  expect(mutedState(five, NOW, o({ resetAt: NOW - 1 })).kinds.has('done')).toBe(false)
  expect(quietLines(mutedState(five, NOW, o()))).toEqual(['I stopped "finish line" suggestions: you skipped 5 in a row · /coach hints on to bring them back'])
})

test('quieting: a kind taken under 15% after 20 shown goes quiet 14 days', () => {
  const rows = Array.from({ length: 20 }, (_, i) => row({ kind: 'shape', ts: NOW - DAY + i, outcome: i === 0 || i === 8 ? 'accepted' : i % 2 ? 'ignored' : 'cleared' }))
  const m = mutedState(rows, NOW, o())
  expect(m.kinds.has('shape')).toBe(true)
  expect(quietLines(m)).toEqual(['"answer shape" suggestions were rarely taken, so they are off for 2 weeks · /coach hints on to bring them back'])
  const better = rows.map((r, i) => (i < 4 ? { ...r, outcome: 'typed' as const } : r))
  expect(mutedState(better, NOW, o()).kinds.has('shape')).toBe(false)
})

test('quieting: a where for the same word ignored twice mutes that word→path; 👎 mutes kind + ref', () => {
  const two = [0, 1].map(() => row({ kind: 'where', word: 'verify', path: 'src/V.tsx', ref: 'src/V.tsx', outcome: 'ignored' }))
  const m = mutedState(two, NOW, o({ thumbs: [{ kind: 'steps', ref: 'steps' }] }))
  expect(m.wordFile.has('verify|src/V.tsx')).toBe(true)
  expect(m.pairs.has('steps|steps')).toBe(true)
  expect(mutedState(two.slice(0, 1), NOW, o()).wordFile.size).toBe(0)
})

test('quieting: after 2 weeks a kind no better than held back (n ≥ 8 each) is dropped as no effect', () => {
  const firstOnAt = NOW - 20 * DAY
  const shown = Array.from({ length: 10 }, (_, i) => row({ kind: 'plan', fixupAfter: i < 5, outcome: 'accepted' }))
  const held = Array.from({ length: 10 }, (_, i) => row({ kind: 'plan', shown: false, heldBack: true, fixupAfter: i < 5 }))
  const m = mutedState([...shown, ...held], NOW, o({ firstOnAt }))
  expect(m.kinds.has('plan')).toBe(true)
  expect(quietLines(m)).toEqual(['"plan first" suggestions made no difference for you, so they are off · /coach hints on to bring them back'])
  const better = Array.from({ length: 10 }, (_, i) => row({ kind: 'plan', fixupAfter: i < 2, outcome: 'accepted' }))
  expect(mutedState([...better, ...held], NOW, o({ firstOnAt })).kinds.has('plan')).toBe(false)
  expect(mutedState([...shown, ...held], NOW, o({ firstOnAt: NOW - 5 * DAY })).kinds.has('plan')).toBe(false)
  // Old v2 rows (kinds no longer made) count for nothing.
  expect(mutedState([row({ kind: 'point' as never, outcome: 'ignored' })], NOW, o()).kinds.size).toBe(0)
})

test('held back: 1 in 5 for the first 2 weeks, then 1 in 10, the same for the same id', () => {
  const ids = Array.from({ length: 2000 }, (_, i) => `s:${i}:${i * 7}`)
  const early = ids.filter(id => heldBack(id, NOW - DAY, NOW)).length / ids.length
  const late = ids.filter(id => heldBack(id, NOW - 30 * DAY, NOW)).length / ids.length
  expect(early).toBeGreaterThan(0.15)
  expect(early).toBeLessThan(0.25)
  expect(late).toBeGreaterThan(0.06)
  expect(late).toBeLessThan(0.14)
  expect(heldBack('abc', NOW - DAY, NOW)).toBe(heldBack('abc', NOW - DAY, NOW))
})

test('the weekly line: accepted vs held back only with 8+ on each side; tokens with the cache counted', () => {
  const shown = Array.from({ length: 12 }, (_, i) => row({ kind: 'done', fixupAfter: i < 2, outcome: i < 9 ? 'accepted' : 'ignored', tokensIn: 300, tokensCached: 600, tokensOut: 50 }))
  const held = Array.from({ length: 8 }, (_, i) => row({ kind: 'done', shown: false, heldBack: true, fixupAfter: i < 4, tokensIn: 300, tokensCached: 600, tokensOut: 50 }))
  expect(weeklyHintLines([...shown, ...held], NOW, { weekTokens: 10_000_000 })).toEqual([
    'refining: 12 shown · you took 9 · fix-up after: took 1 in 5 (9) · held back 5 in 10 (8) · cost 19k tokens (0.19%)',
    '  most taken: "finish line" · 9 of 12',
  ])
  const few = weeklyHintLines([...shown, ...held.slice(0, 6)], NOW, {})
  expect(few[0]).toBe('refining: 12 shown · you took 9 · fix-up after: too few to tell yet · cost 17k tokens')
  expect(weeklyHintLines([], NOW, {})).toEqual([])
})

test('rows kept: the last 2,000, 90 days', () => {
  const old = row({ ts: NOW - 91 * DAY })
  expect(keepRows([old, row({})], NOW).length).toBe(1)
  expect(keepRows(Array.from({ length: 2100 }, () => row({})), NOW).length).toBe(2000)
})

const base = { liveHints: true, aiHints: true, screenReader: false, remote: false, dataRules: [] as string[], offBox: false, quietToday: false, hintsOff: false, consent: 'yes' as const }
test('privacy: AI only with data rules exactly [], no Remote Control, a yes; else local or off', () => {
  expect(hintMode(base)).toEqual({ mode: 'ai' })
  expect(hintMode({ ...base, liveHints: false })).toEqual({ mode: 'off', reason: 'liveHints off' })
  expect(hintMode({ ...base, hintsOff: true })).toEqual({ mode: 'off', reason: '/coach hints off' })
  expect(hintMode({ ...base, quietToday: true })).toEqual({ mode: 'off', reason: '/coach quiet' })
  expect(hintMode({ ...base, screenReader: true })).toEqual({ mode: 'off', reason: 'screen reader' })
  expect(hintMode({ ...base, remote: true })).toEqual({ mode: 'off', reason: 'remote host' })
  expect(hintMode({ ...base, aiHints: false })).toEqual({ mode: 'local', reason: 'aiHints off' })
  expect(hintMode({ ...base, dataRules: undefined })).toEqual({ mode: 'local', reason: 'data rules unknown' })
  expect(hintMode({ ...base, dataRules: ['zdr'] })).toEqual({ mode: 'local', reason: 'data rules: zdr' })
  expect(hintMode({ ...base, offBox: undefined })).toEqual({ mode: 'local', reason: 'remote control' })
  expect(hintMode({ ...base, offBox: true })).toEqual({ mode: 'local', reason: 'remote control' })
  expect(hintMode({ ...base, consent: 'no' })).toEqual({ mode: 'local', reason: 'said no to sending drafts' })
  expect(hintMode({ ...base, consent: undefined })).toEqual({ mode: 'ask' })
})
