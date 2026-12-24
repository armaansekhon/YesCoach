// What yescoach itself put in the message box: no suggestion of its own on it
// until the person changes it.
import type { EngineInterface } from 'claude-code'
import { attempt } from '../lib/compat'

let own: string | undefined
export const isOwnFill = (text: string): boolean => own !== undefined && text === own
export async function fillOwn($: EngineInterface, text: string): Promise<boolean> {
  own = text
  return (await attempt(() => $.prompt.fill({ text, mode: 'replace' })))?.isFilled === true
}
