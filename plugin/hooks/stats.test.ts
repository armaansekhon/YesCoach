import { expect, test } from 'claude-code/testing'
import { MIN_N, estimate, fmtTokens, score, similar } from './lib/stats'
import type { Turn } from './lib/types'

let seq = 0
const mk = (o: Partial<Turn> = {}): Turn => ({
  id: `t${seq++}`, sessionId: `s${seq}`, project: 'p', ts: '2026-01-01T00:00:00Z', excerpt: '',
  promptChars: 10, ctxAtSend: 1000, tokens: 100, toolCalls: 0, agents: 0, kind: 'bugfix',
  files: [], interrupted: false, fixup: false, model: 'm', ...o,
})

test('MIN_N is 8', () => expect(MIN_N).toBe(8))

test('estimate below MIN_N is null', () => expect(estimate([1, 2, 3, 4, 5, 6, 7])).toBe(null))
test('estimate interpolates', () => {
  const e = estimate([10, 9, 8, 7, 6, 5, 4, 3, 2, 1])!
  expect(e.n).toBe(10)
  expect(e.median).toBe(5.5)
  expect(Math.abs(e.p10 - 1.9) < 1e-9).toBe(true)
  expect(Math.abs(e.p90 - 9.1) < 1e-9).toBe(true)
})

test('similar: same kind, ctx within 2.5x inclusive, excludes self', () => {
  const t = mk({ ctxAtSend: 1000 })
  const hist = [
    t,
    mk({ ctxAtSend: 2500 }), mk({ ctxAtSend: 400 }), // inclusive edges
    mk({ ctxAtSend: 2501 }), mk({ ctxAtSend: 399 }),
    mk({ ctxAtSend: 1000, kind: 'ui' }),
    mk({ ctxAtSend: 0 }),
  ]
  expect(similar(t, hist).map(x => x.id)).toEqual([hist[1]?.id, hist[2]?.id])
})
test('similar: zero ctx rules', () => {
  const z = mk({ ctxAtSend: 0 })
  const hist = [mk({ ctxAtSend: 0 }), mk({ ctxAtSend: 5 })]
  expect(similar(z, hist)).toEqual([hist[0]])
  expect(similar(mk({ ctxAtSend: 5 }), [mk({ ctxAtSend: 0 })])).toEqual([])
})

const pool = (n: number, tokens: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => mk({ tokens: tokens(i), sessionId: `pool${i}` }))

test('score null with 7 similar', () => expect(score(mk(), pool(7, () => 100))).toBe(null))

test('score cheaperThanPct 75 with 20 similar, cheaper than 15', () => {
  const t = mk({ tokens: 100 })
  const hist = pool(20, i => (i < 15 ? 200 : 50))
  const s = score(t, hist)!
  expect(s.cheaperThanPct).toBe(75)
  expect(s.n).toBe(20)
  expect(s.fixupRate).toBe(0)
  // f=0, not followed: rework pct 50; mean(75, 50) = 62.5 -> 4
  expect(s.stars).toBe(4)
})

test('followed by fix-up scores lower than identical not followed', () => {
  const hist = pool(20, i => (i < 10 ? 200 : 50))
  const a = mk({ tokens: 100, sessionId: 'A', ts: '2026-02-01T00:00:00Z' })
  const b = mk({ tokens: 100, sessionId: 'B', ts: '2026-02-01T00:00:00Z' })
  const fix = mk({ sessionId: 'A', ts: '2026-02-01T00:05:00Z', fixup: true })
  const ok = mk({ sessionId: 'B', ts: '2026-02-01T00:05:00Z', fixup: false })
  const sa = score(a, [...hist, a, fix])!
  const sb = score(b, [...hist, b, ok])!
  expect(sa.stars).toBeLessThan(sb.stars)
})

test('fixupRate and rework percentile (mid-rank)', () => {
  // 10 similar turns; 5 followed by fix-up -> f = 0.5
  const hist: Turn[] = []
  for (let i = 0; i < 10; i++) {
    const sid = `x${i}`
    hist.push(mk({ sessionId: sid, tokens: 100, ts: '2026-03-01T00:00:00Z' }))
    if (i < 5) hist.push(mk({ sessionId: sid, kind: 'chat', ts: '2026-03-01T00:01:00Z', fixup: true }))
  }
  // followers are kind chat so not "similar"; but similar turns whose next is a fix-up count
  // a history turn whose next turn was no fix-up: rework pct = 100*(0.5+0.25)=75
  const t = mk({ tokens: 100, sessionId: 'h', ts: '2026-03-02T00:00:00Z' })
  const next = mk({ sessionId: 'h', kind: 'chat', ts: '2026-03-02T00:01:00Z' })
  const s = score(t, [...hist, t, next])!
  expect(s.fixupRate).toBe(0.5)
  expect(s.cheaperThanPct).toBe(0) // none strictly more
  expect(s.stars).toBe(2) // mean(0,75)=37.5
})

test('a live turn (follow-up unknown) scores on cost alone: rework pct is 50', () => {
  // 10 similar turns, 5 followed by a fix-up -> f = 0.5
  const hist: Turn[] = []
  for (let i = 0; i < 10; i++) {
    const sid = `lv${i}`
    hist.push(mk({ sessionId: sid, tokens: 100, ts: '2026-03-01T00:00:00Z' }))
    if (i < 5) hist.push(mk({ sessionId: sid, kind: 'chat', ts: '2026-03-01T00:01:00Z', fixup: true }))
  }
  const s = score(mk({ tokens: 1 }), hist)!
  expect(s.cheaperThanPct).toBe(100)
  // mean(100, 50) = 75 -> 4 stars (not mean(100, 75) = 87.5 -> 5)
  expect(s.stars).toBe(Math.min(5, Math.floor((s.cheaperThanPct + 50) / 2 / 20) + 1))
  expect(s.stars).toBe(4)
})

test('stars boundaries (f=0 so rework pct is 50; mean = (cost + 50) / 2)', () => {
  const at = (moreCount: number) =>
    score(mk({ tokens: 100 }), pool(10, i => (i < moreCount ? 200 : 100)))!.stars
  expect(at(1)).toBe(2) // cost 10 -> 30
  expect(at(3)).toBe(3) // cost 30 -> exactly 40
  expect(at(7)).toBe(4) // cost 70 -> exactly 60
  expect(at(0)).toBe(2) // cost 0 -> 25
})

test('stars 5 and 1 at the extremes', () => {
  // every similar turn followed by a fix-up: f=1; this one's next was no fix-up -> rework 100; cost 100 -> 100
  const hist: Turn[] = []
  for (let i = 0; i < 8; i++) {
    hist.push(mk({ sessionId: `e${i}`, tokens: 100, ts: '2026-03-01T00:00:00Z' }))
    hist.push(mk({ sessionId: `e${i}`, kind: 'chat', ts: '2026-03-01T00:01:00Z', fixup: true }))
  }
  const best = mk({ tokens: 1, sessionId: 'y', ts: '2026-04-01T00:00:00Z' })
  const after = mk({ sessionId: 'y', kind: 'chat', ts: '2026-04-01T00:01:00Z' })
  expect(score(best, [...hist, best, after])!.stars).toBe(5)
  // costliest and followed by a fix-up -> 0
  const t = mk({ tokens: 999, sessionId: 'z', ts: '2026-04-01T00:00:00Z' })
  const fix = mk({ sessionId: 'z', kind: 'chat', ts: '2026-04-01T00:01:00Z', fixup: true })
  expect(score(t, [...pool(8, () => 100), t, fix])!.stars).toBe(1)
})

test('fmtTokens bands', () => {
  expect(fmtTokens(850)).toBe('850')
  expect(fmtTokens(850_400)).toBe('850k')
  expect(fmtTokens(4_100_000)).toBe('4.1M')
  expect(fmtTokens(4_000_000)).toBe('4M')
  expect(fmtTokens(105_000_000)).toBe('105M')
  expect(fmtTokens(12_600_000_000)).toBe('12.6B')
  expect(fmtTokens(12_000_000_000)).toBe('12B')
})
