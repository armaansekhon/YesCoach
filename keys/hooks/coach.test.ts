import { expect, test } from 'claude-code/testing'
import Coach from './coach'
import { moodOf, sayOf, MOODS, rows, TALL, WIDE, type Mood } from './faces'

const quiet = { feedback: null, review: null, guard: false, hint: false, offer: false, mood: null, quiet: false, fill: 20 } as const

test('every face is 18 rows of 20 squares', () => {
  for (const loop of Object.values(MOODS)) for (const [f] of loop) {
    const r = rows(f)
    expect(r.length).toBe(TALL)
    for (const row of r) expect(row.reduce((n, c) => n + c.n, 0)).toBe(WIDE)
  }
})

test('his mood follows what is on screen', () => {
  expect(moodOf(quiet)).toBe('calm')
  expect(moodOf({ ...quiet, fill: 80 })).toBe('worry')
  expect(moodOf({ ...quiet, quiet: true })).toBe('sleep')
  expect(moodOf({ ...quiet, mood: 'read' })).toBe('read')
  expect(moodOf({ ...quiet, mood: 'read', hint: true })).toBe('idea')
  expect(moodOf({ ...quiet, review: 'thinking', hint: true })).toBe('think')
  expect(moodOf({ ...quiet, feedback: 'ask', review: 'ready' })).toBe('sorry')
})

// A stand-in for the app's drawing thread.
function surface(o: { still?: boolean } = {}) {
  const el = (type: string) => (p: unknown) => ({ type, p })
  let tick = () => undefined as void
  let point = (_: { type: string }) => undefined as void
  const posts: unknown[] = []
  const s = {
    elements: { Box: el('Box'), Text: el('Text') }, state: undefined as { at: number } | undefined, setState(n: { at: number }) { s.state = n },
    isWindowFocused: true, isMotionReduced: o.still === true, columns: 12, rows: 8, beneath: [],
    every: (_: number, fn: () => void) => { tick = fn; return () => undefined }, onPointer: (fn: typeof point) => { point = fn; return () => undefined }, onKey: () => () => undefined,
    post: (d: unknown) => { posts.push(d) },
  }
  const draw = (mood: Mood, moves = true) => Coach({ mood, moves }, s as never)
  return { s, draw, posts, wait: (ms: number) => { for (let i = 0; i < ms / 100; i++) tick() }, click: () => point({ type: 'down' }) }
}

test('he moves, starts a new mood at its first face, and stands still when asked to', () => {
  const a = surface()
  a.draw('calm')
  a.wait(2700)
  expect(a.s.state!.at).toBe(1)
  a.draw('think')
  expect(a.s.state!.at).toBe(0)
  const b = surface({ still: true })
  b.draw('calm')
  b.wait(5000)
  expect(b.s.state!.at).toBe(0)
  const c = surface()
  c.draw('calm', false)
  c.wait(5000)
  expect(c.s.state!.at).toBe(0)
})

test('a click on him asks for his panel', () => {
  const a = surface()
  a.draw('calm')
  a.click()
  expect(a.posts).toEqual([{ open: true }])
})

test('he mentions a full chat only when it is, and his own line comes before it', () => {
  expect(sayOf(quiet)).toBeNull()
  expect(sayOf({ ...quiet, fill: 78 })).toBe('chat 78% full')
  expect(sayOf({ ...quiet, fill: 78 }, 'Clean work today.')).toBe('Clean work today.')
  expect(sayOf({ ...quiet, hint: true }, 'Clean work today.')).toBeNull()
})

test('he says when the AI is reading your prompt, and when it is fine as it is', () => {
  expect(sayOf(quiet)).toBeNull()
  expect(sayOf({ ...quiet, mood: 'think' })).toBe('refining…')
  expect(moodOf({ ...quiet, mood: 'think' })).toBe('think')
  expect(sayOf({ ...quiet, mood: 'good' })).toBe('looks good')
  expect(sayOf({ ...quiet, review: 'thinking' })).toBe('checking…')
  expect(sayOf({ ...quiet, mood: 'think', hint: true })).toBeNull()
})
