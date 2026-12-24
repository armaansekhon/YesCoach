// The coach in 20 by 18 small squares, his faces and how each one moves. Pure.
export type Mood = 'calm' | 'read' | 'think' | 'idea' | 'happy' | 'wink' | 'talk' | 'worry' | 'sorry' | 'sleep'
const INK: Record<string, string> = { k: '#1f1c1a', K: '#3a3531', o: '#e8743f', s: '#f5cfa8', S: '#e0ab7f', w: '#ffffff', b: '#17130f', m: '#54321d', n: '#e39a72', c: '#f7f2ea', r: '#8a3a28', y: '#efb93a', u: '#5fb0ea', g: '#8d939b', p: '#f0a98c' }
export const WIDE = 20
export const TALL = 18
const BASE = [
  '.....kkkkkkkk.......',
  '...kkkKKKKKKkkk.....',
  '..kkKKKooooKKKkk....',
  '..kKKKKooKKKKKKk....',
  '..kKKKKooooKKKKk....',
  '..oooooooooooooo....',
  '..kkkkkkkkkkkkkkkkk.',
  '..SsssssssssssskkkS.',
  '.SSssssssssssssssS..',
  '.SSssssssssssssssSS.',
  '.SSssssssssssssssSS.',
  '..SssssssnnsssssS...',
  '..SspsssnnnnsspsS...',
  '..Ssssmmmmmmmsss....',
  '...Smmmmsssmmmm.....',
  '....Ssssssssss......',
  '...oooScccccSooo....',
  '..oooooocccoooooo...',
]

type Eye = 'mid' | 'left' | 'down' | 'downl' | 'up' | 'upr' | 'shut' | 'smile'
type Mouth = 'small' | 'smile' | 'o' | 'grin' | 'flat'
type Extra = 'spark' | 'sweat' | 'zzz' | 'dots'
export type Frame = { eyes: Eye | readonly [Eye, Eye]; mouth?: Mouth; brow?: 'worry' | 'one'; extra?: Extra }
type Px = readonly [number, number, string]
const MOUTH: Record<Mouth, readonly Px[]> = {
  smile: [[6, 15, 'r'], [7, 15, 'r'], [8, 15, 'r'], [9, 15, 'r'], [10, 15, 'r']], small: [[8, 15, 'r'], [9, 15, 'r']], o: [[7, 15, 'r'], [8, 15, 'r'], [9, 15, 'r'], [8, 14, 'r']],
  grin: [[6, 15, 'r'], [7, 15, 'w'], [8, 15, 'w'], [9, 15, 'w'], [10, 15, 'r']], flat: [[7, 15, 'm'], [8, 15, 'm'], [9, 15, 'm']],
}
const BROW: Record<'worry' | 'one', readonly Px[]> = { worry: [[6, 7, 'm'], [7, 7, 'm'], [11, 7, 'm'], [12, 7, 'm']], one: [[11, 7, 'm'], [12, 7, 'm'], [13, 7, 'm']] }
const EXTRA: Record<Extra, readonly Px[]> = {
  spark: [[18, 1, 'y'], [17, 2, 'y'], [18, 2, 'y'], [19, 2, 'y'], [18, 3, 'y'], [0, 3, 'y']], sweat: [[18, 10, 'u'], [18, 11, 'u'], [17, 11, 'u']],
  zzz: [[16, 0, 'g'], [17, 0, 'g'], [18, 0, 'g'], [17, 1, 'g'], [16, 2, 'g'], [17, 2, 'g'], [18, 2, 'g']], dots: [[16, 1, 'g'], [18, 0, 'g']],
}

function pixels(f: Frame): string[][] {
  const g = BASE.map(r => [...r])
  const put = (x: number, y: number, c: string) => { g[y]![x] = c }
  const pair = typeof f.eyes === 'string' ? [f.eyes, f.eyes] : f.eyes
  for (const [i, x] of [5, 11].entries()) {
    const eye = pair[i]!
    if (eye === 'shut') { for (const k of [0, 1, 2]) put(x + k, 10, 'm'); continue }
    if (eye === 'smile') { put(x, 10, 'b'); put(x + 1, 9, 'b'); put(x + 2, 10, 'b'); continue }
    for (const k of [0, 1, 2]) for (const y of [8, 9, 10]) put(x + k, y, 'w')
    const px = x + (eye === 'left' || eye === 'down' || eye === 'downl' || eye === 'up' ? 0 : 1)
    const py = eye === 'up' || eye === 'upr' ? 8 : 9
    for (const k of [0, 1]) for (const y of [0, 1]) put(px + k, py + y, 'b')
    if (eye !== 'down' && eye !== 'downl') put(px + (px === x ? 0 : 1), py, 'w')
  }
  for (const [x, y, c] of f.brow ? BROW[f.brow] : []) put(x, y, c)
  for (const [x, y, c] of MOUTH[f.mouth ?? 'small']) put(x, y, c)
  for (const [x, y, c] of f.extra ? EXTRA[f.extra] : []) put(x, y, c)
  return g
}

// Rows of squares: runs of one color, `n` squares wide.
export type Run = { n: number; color?: string }
export function rows(f: Frame): Run[][] {
  return pixels(f).map(r => {
    const out: Run[] = []
    for (const c of r) {
      const color = INK[c]
      const last = out[out.length - 1]
      if (last && last.color === color) last.n++
      else out.push({ n: 1, ...(color ? { color } : {}) })
    }
    return out
  })
}

// Each mood in a loop: a face and how long it stays (ms).
export const MOODS: Record<Mood, readonly (readonly [Frame, number])[]> = {
  calm: [[{ eyes: 'mid' }, 2600], [{ eyes: 'shut' }, 150], [{ eyes: 'mid' }, 1800], [{ eyes: 'left' }, 900], [{ eyes: 'mid' }, 2200], [{ eyes: 'shut' }, 150]],
  read: [[{ eyes: 'downl' }, 420], [{ eyes: 'down' }, 420], [{ eyes: 'left' }, 420], [{ eyes: 'downl' }, 420], [{ eyes: 'shut' }, 150]],
  think: [[{ eyes: 'up', mouth: 'flat', brow: 'one', extra: 'dots' }, 700], [{ eyes: 'upr', mouth: 'flat', brow: 'one' }, 700], [{ eyes: 'up', mouth: 'flat', brow: 'one', extra: 'dots' }, 700], [{ eyes: 'shut', mouth: 'flat' }, 150]],
  idea: [[{ eyes: 'mid', mouth: 'smile', extra: 'spark' }, 900], [{ eyes: 'left', mouth: 'smile', extra: 'spark' }, 1500], [{ eyes: 'shut', mouth: 'smile' }, 150], [{ eyes: 'left', mouth: 'smile' }, 1500]],
  happy: [[{ eyes: 'smile', mouth: 'grin', extra: 'spark' }, 900], [{ eyes: 'smile', mouth: 'grin' }, 900], [{ eyes: 'mid', mouth: 'smile' }, 1400], [{ eyes: 'shut', mouth: 'smile' }, 150]],
  wink: [[{ eyes: ['mid', 'smile'], mouth: 'smile' }, 900], [{ eyes: 'mid', mouth: 'smile' }, 1400], [{ eyes: ['mid', 'smile'], mouth: 'smile' }, 700], [{ eyes: 'mid', mouth: 'smile' }, 1800]],
  talk: [[{ eyes: 'left', mouth: 'small' }, 260], [{ eyes: 'left', mouth: 'o' }, 220], [{ eyes: 'mid', mouth: 'smile' }, 260], [{ eyes: 'mid', mouth: 'o' }, 220], [{ eyes: 'mid' }, 1300], [{ eyes: 'shut' }, 150]],
  worry: [[{ eyes: 'mid', mouth: 'flat', brow: 'worry', extra: 'sweat' }, 1500], [{ eyes: 'left', mouth: 'flat', brow: 'worry' }, 900], [{ eyes: 'shut', mouth: 'flat', brow: 'worry' }, 150], [{ eyes: 'mid', mouth: 'o', brow: 'worry', extra: 'sweat' }, 900]],
  sorry: [[{ eyes: 'down', mouth: 'flat', brow: 'worry' }, 1800], [{ eyes: 'shut', mouth: 'flat', brow: 'worry' }, 200], [{ eyes: 'mid', mouth: 'flat', brow: 'worry' }, 1500]],
  sleep: [[{ eyes: 'shut', extra: 'zzz' }, 1400], [{ eyes: 'shut', mouth: 'o' }, 1200]],
}

// What is on screen decides his face; a passing one (reading, happy) comes
// after a message that is up, before the calm.
export type Seen = { feedback: 'ask' | 'saved' | null; review: 'thinking' | 'ready' | 'failed' | null; guard: boolean; hint: boolean; offer: boolean; mood: 'read' | 'happy' | 'wink' | 'think' | 'good' | null; quiet: boolean; fill: number | null }
// What he says beside his face: his own line first, then what he is doing, then a full chat.
export const sayOf = (s: Seen, line?: string | null): string | null =>
  s.review === 'thinking' ? 'checking…'
    : s.feedback || s.guard || s.hint || s.review ? null
      : s.mood === 'think' ? 'refining…'
        : s.mood === 'good' ? 'looks good'
          : line ?? (s.fill !== null && s.fill >= FULL ? `chat ${Math.round(s.fill)}% full` : null)
export const FULL = 75
export function moodOf(s: Seen): Mood {
  if (s.feedback) return s.feedback === 'ask' ? 'sorry' : 'wink'
  if (s.review) return s.review === 'thinking' ? 'think' : s.review === 'failed' ? 'sorry' : 'idea'
  if (s.guard) return 'worry'
  if (s.hint) return 'idea'
  if (s.mood) return s.mood === 'good' ? 'happy' : s.mood
  if (s.offer) return 'talk'
  if (s.quiet) return 'sleep'
  return s.fill !== null && s.fill >= FULL ? 'worry' : 'calm'
}
