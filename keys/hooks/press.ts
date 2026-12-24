import type { LiveHint } from '../types'

export type Key = { key: string; ctrl?: boolean; shift?: boolean; meta?: boolean }

// Whether a key takes the hint standing (else the key does what it always
// does): Tab or Ctrl+→ the suggested prompt, else the ending; → the ending.
// Only with the caret at the end of the draft the hint was made for.
export function takes(k: Key, box: { text: string; cursor: number }, hint: LiveHint | undefined): boolean {
  if (!hint || k.shift || k.meta || box.text.slice(box.cursor).trim() !== '') return false
  const tab = k.key === 'tab' && !k.ctrl
  if (!tab && k.key !== 'right') return false
  // Never Tab from an @file or /command being completed.
  if (tab && /(^|\s)[@/]\S*$/.test(box.text.slice(0, box.cursor))) return false
  if ((tab || k.ctrl) && hint.best && box.text.trimEnd() === hint.base.trimEnd()) return true
  return hint.add && box.cursor === box.text.length && box.text.startsWith(hint.base)
}
