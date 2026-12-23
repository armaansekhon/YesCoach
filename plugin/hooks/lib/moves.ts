// 5b: a pro move (a Claude Code feature) or a principle (works with any AI),
// as the library ships it (lib/moves-data.ts, generated from the researched
// catalogue), and whether a person already uses it.
import type { SignalId } from './signals'
import type { Turn } from './types'

export type Study = { what: string; why_it_works: string; how: string[]; walkthrough: string[]; pitfalls: { mistake: string; avoid: string }[]; practice: { level: 'easy' | 'medium' | 'stretch'; task: string }[]; go_deeper: { url: string; note: string }[]; minutes: number }
export type Move = {
  id: string; track: 'feature' | 'principle'; name: string; category: string; level: number
  hook: string; hook_hi: string; why: string; example: { before: string; after: string }
  steps: string[]; try_now: string; challenge: string; sources: string[]; min_version: string | null; works_with: string[]
  signals: SignalId[]; uses: string[]; study: Study; study_hi: string
}

// Uses it: one of its marks (slash commands, plan, worktree…) or tools seen in their turns.
export function usesMove(m: Move, turns: readonly Turn[]): boolean {
  if (!m.uses.length) return false
  // A trailing * is a prefix: 'mcp__*' is any MCP tool.
  const hit = (x: string) => m.uses.some(u => (u.endsWith('*') ? x.startsWith(u.slice(0, -1)) : x === u))
  return turns.some(t => (t.marks ?? []).some(hit) || (t.tools ?? []).some(hit))
}
