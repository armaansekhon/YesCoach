// The engine lets the person fold the band ([-], ctrl+x ctrl+a) and keeps it
// folded; a plugin cannot unfold it (AbovePrompt.isCollapsed is read-only).
// So a coach message waiting in a folded band says so under the input, where
// it is seen. Which messages wait folded is noted as the band draws; the
// hint row is asked to draw again when that changes.
import type { EngineInterface } from 'claude-code'

export const FOLDED_HINT = 'yescoach: your coach box is folded · ctrl+x ctrl+a to open it'

const waiting = new Set<string>()

export function noteFolded($: EngineInterface, source: string, isWaitingFolded: boolean): void {
  if (waiting.has(source) === isWaitingFolded) return
  if (isWaitingFolded) waiting.add(source)
  else waiting.delete(source)
  Promise.resolve()
    .then(() => $.ui.invalidate('ui.render'))
    .catch(() => undefined)
}

export const isFoldedWaiting = (): boolean => waiting.size > 0
