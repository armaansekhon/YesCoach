// The lines of a better prompt: which say what the person said, and which were
// added for them (shown green, each can be taken out). Pure.
import { keptShare } from './hints/validate'

export type Line = { text: string; added: boolean }
const OWN = 0.5
export function linesOf(better: string, draft: string): Line[] {
  const all = better.split('\n').map(l => l.trim()).filter(l => l !== '')
  // The first line is the ask itself.
  return all.map((text, i) => ({ text, added: i > 0 && !draft.includes(text) && keptShare(draft, text) < OWN }))
}
export const without = (lines: readonly Line[], off: readonly number[]): string => lines.filter((_, i) => !off.includes(i)).map(l => l.text).join('\n')
