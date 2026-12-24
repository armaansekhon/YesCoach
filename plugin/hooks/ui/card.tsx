// A coach message above the box. In an app it already stands in a grey card of
// the app's own, so no frame of ours. In a terminal: the plain band.
import type { RenderChildren } from 'claude-code'

type El = { Box: unknown; Text: unknown }
// `side`: the quiet button at the far end ("Not helpful?").
export type Card = { title?: string; note?: string; body: RenderChildren[]; buttons?: RenderChildren[]; side?: RenderChildren }
// Whether the coach himself stands by the box (yescoach-keys draws him).
let here = false
export function noteCoach(on: boolean): void {
  here = on
}
export const hasRoom = (): boolean => here
export const isApp = (surface: string): boolean => surface !== 'terminal'
// Behind a prompt: see-through, so it suits a light and a dark app.
export const PROMPT_BG = '#8080801f'

// A prompt in a card: one soft box in the code font, its lines close together
// and each wrapped under itself. An added line is green with a + before it, and
// `out` (its ✕) after it.
// `guess`: a line a question is open about, marked ? until it is answered.
export type PromptLine = { text: string; added?: boolean; guess?: boolean; out?: RenderChildren }
export function promptBlock(el: El, lines: readonly PromptLine[]) {
  const { Box, Text } = el as { Box: (p: Record<string, unknown>) => never; Text: (p: Record<string, unknown>) => never }
  const plus = lines.some(l => l.added || l.guess)
  const ink = (l: PromptLine) => (l.guess ? { color: 'warning' } : l.added ? { color: 'success' } : {})
  return (
    <Box flexDirection="column" paddingX={1} paddingY="xs" backgroundColor={PROMPT_BG}>
      {lines.map(l => (
        <Box flexDirection="row" alignItems="flex-start">
          {plus ? <Box width={2} flexShrink={0}><Text mono size="footnote" {...ink(l)}>{l.guess ? '?' : l.added ? '+' : ' '}</Text></Box> : null}
          <Box flexGrow={1} flexShrink={1}><Text mono size="footnote" {...ink(l)}>{l.text}</Text></Box>
          {l.out ?? null}
        </Box>
      ))}
    </Box>
  )
}

export function card(el: El, surface: string, c: Card) {
  const { Box, Text } = el as { Box: (p: Record<string, unknown>) => never; Text: (p: Record<string, unknown>) => never }
  const there = (x: unknown) => x !== null && x !== undefined && x !== false
  const body = c.body.filter(there)
  const buttons = (c.buttons ?? []).filter(there)
  if (!isApp(surface)) return <Box flexDirection="column">{c.title ? <Text bold>{c.title}</Text> : null}{body}{buttons.length || c.side ? <Box flexDirection="row" flexWrap="wrap" columnGap={3} marginLeft={1}>{[...buttons, c.side].filter(there)}</Box> : null}</Box>
  return (
    <Box flexDirection="column" gap="sm">
      {c.title ? <Box flexDirection="row" gap="sm" alignItems="center"><Text weight="semibold" size="heading">{c.title}</Text>{c.note ? <Text dimColor size="footnote">{c.note}</Text> : null}</Box> : null}
      {body}
      {buttons.length || c.side ? (
        <Box flexDirection="row" alignItems="center">
          <Box flexDirection="row" flexWrap="wrap" columnGap={1} flexGrow={1}>{buttons}</Box>
          {c.side ?? null}
        </Box>
      ) : null}
    </Box>
  )
}
