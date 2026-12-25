// Whether a prompt is the person's own typing. A terminal's Enter is `composer`.
// Claude Desktop and VS Code run the session as a host, so theirs arrive as
// `sdk`, like a script's (`claude -p`). Told apart by what only an app does: it
// lists itself as a surface, asks for a drawing, or reports typing. The real
// app (2.1.355, 2026-12-24) listed no surface at first, so any one is enough.
import type { EngineInterface } from 'claude-code'
import { attempt } from './compat'

let seen = false
// An app showed itself: it asked for a drawing, or a key was typed in its box.
export function noteApp(): void {
  seen = true
}
export function forgetApp(): void {
  seen = false
}

export async function typedBy($: EngineInterface, origin: { readonly kind: string }): Promise<boolean> {
  if (origin.kind === 'composer') return true
  return origin.kind === 'sdk' && (await inApp($))
}

// The session is drawn in a terminal (where typing is reported too, by now).
export async function inTerminal($: EngineInterface): Promise<boolean> {
  return ((await attempt(() => $.session.surfaces())) ?? []).includes('terminal')
}

// The session is shown in an app (Claude Desktop, VS Code).
export async function inApp($: EngineInterface): Promise<boolean> {
  if (seen) return true
  const on = (await attempt(() => $.session.surfaces())) ?? []
  return on.includes('desktop') || on.includes('vscode')
}
