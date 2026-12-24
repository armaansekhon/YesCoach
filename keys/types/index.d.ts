// A key pressed on a yescoach hint, for yescoach to act on; `n` makes each press new.
export type Press = { key: 'right' | 'tab' | 'escape' | 'coach'; ctrl: boolean; n: number }
// yescoach's own value, read here: the hint standing (plugin/types LiveHint).
export type LiveHint = { line: string; add: boolean; best: boolean; base: string } | null
export type SpinnerTip = { id: string; label: string; text: string } | null
// What the coach's face follows (plugin/types).
export type Phase<P extends string> = { phase: P } | null
export type Look = { coach: boolean; moves: boolean; quiet: boolean } | null
export type MoodNow = 'read' | 'happy' | 'wink' | 'think' | 'good' | null

declare module 'claude-code' {
  interface PluginState {
    yescoach: {
      livehint: LiveHint
      tip: SpinnerTip
      review: Phase<'thinking' | 'ready' | 'failed'>
      feedback: Phase<'ask' | 'saved'>
      guard: object | null
      offer: { line: string } | null
      mood: MoodNow
      look: Look
      contextPct: number | null
    }
    'yescoach-keys': { press: Press; ready: boolean }
  }
}
