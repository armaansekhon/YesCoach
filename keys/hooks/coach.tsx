// The coach on the edge of the message box, drawn in small squares and moved on
// the app's own clock: no call to the hooks for a blink. A click on him is
// posted to yescoach-keys.
import type { ClientSurface } from 'claude-code'
import { MOODS, rows, TALL, WIDE, type Mood } from './faces'

type Props = { mood: Mood; moves: boolean }
type State = { mood: Mood; at: number; left: number; still: boolean }
const TICK_MS = 100
const pct = (n: number, of: number): string => `${Math.round((n / of) * 1e5) / 1e3}%`

export default function Coach(props: Props, surface: ClientSurface<State>) {
  const { Box } = surface.elements
  const loop = MOODS[props.mood]
  const still = !props.moves || surface.isMotionReduced
  let s = surface.state
  if (s === undefined) {
    s = { mood: props.mood, at: 0, left: loop[0]![1], still }
    surface.setState(s)
    surface.onPointer(e => { if (e.type === 'down') surface.post({ open: true }) })
    surface.every(TICK_MS, () => {
      const cur = surface.state
      if (!cur || cur.still || !surface.isWindowFocused) return
      cur.left -= TICK_MS
      if (cur.left > 0) return
      const next = (cur.at + 1) % MOODS[cur.mood].length
      surface.setState({ ...cur, at: next, left: MOODS[cur.mood][next]![1] })
    })
  }
  // A new mood starts at its first face.
  if (s.mood !== props.mood) {
    s.mood = props.mood
    s.at = 0
    s.left = loop[0]![1]
  }
  s.still = still
  // Shares of the region, not characters: a character's shape leaves gaps.
  return (
    <Box flexDirection="column" width="100%" height="100%">
      {rows(loop[still ? 0 : s.at % loop.length]![0]).map(r => (
        <Box flexDirection="row" width="100%" height={pct(1, TALL)} flexShrink={0}>
          {r.map(c => <Box width={pct(c.n, WIDE)} height="100%" flexShrink={0} {...(c.color ? { backgroundColor: c.color } : {})} />)}
        </Box>
      ))}
    </Box>
  )
}
