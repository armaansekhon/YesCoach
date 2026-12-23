// The turn running now, as the engine raises it: started by the person's own
// Enter, filled by each main-loop step, made Turn-shaped at its end.
import { classifyKind } from './turns'
import type { Turn, Usage } from './types'
import { afterCacheOf, costOf } from './why'
import type { LiveTurnUsage } from './why'

type StepUsage = { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number; model: string }
type ToolUse = { name: string; input: unknown }
// The tools that run a shell command.
const SHELL = new Set(['Bash', 'PowerShell'])

import type { CoachUse } from '../../types'

export type LiveTurn = {
  startedAt: number
  promptText: string
  turnId?: string
  messageId?: string
  // The newest row before the prompt entered: its row is looked for only
  // after it. null: the conversation had none; absent: not known, so no look.
  rowBound?: string | null
  ctxAtSend?: number
  // The person's history, being read while the turn runs.
  history?: Promise<Turn[]>
  tokens: number
  // The turn's usage split (cache read, cache write, fresh input, output),
  // summed over every step (the subagents' also kept apart), and the main
  // loop's steps: the why and the cost.
  usage: LiveTurnUsage
  toolCalls: number
  agents: number
  tools: { name: string; input: Record<string, unknown> }[]
  model: string
  // Sent from the coach's better prompt (Use better, or Edit then sent).
  coach?: CoachUse
}

export const startLive = (startedAt: number, promptText: string): LiveTurn =>
  ({ startedAt, promptText, tokens: 0, usage: { input: 0, output: 0, cacheRead: 0, cacheCreate: 0, mainSteps: 0, mainTools: 0, shellTools: 0, agent: { input: 0, output: 0, cacheRead: 0, cacheCreate: 0 } }, toolCalls: 0, agents: 0, tools: [], model: '' })

// One model response of the turn, the main loop's or a subagent's: history
// counts both, so the live turn does too. Only the main loop's first response
// sets the context the prompt was sent with.
export function addStep(live: LiveTurn, usage: StepUsage | null, toolUses: readonly ToolUse[], fromAgent: boolean): void {
  if (usage) {
    const input = usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens
    if (!fromAgent && live.ctxAtSend === undefined) {
      live.ctxAtSend = input
      live.model = usage.model
    }
    live.tokens += input + usage.output_tokens
    const u = live.usage
    u.input += usage.input_tokens
    u.output += usage.output_tokens
    u.cacheRead += usage.cache_read_input_tokens
    u.cacheCreate += usage.cache_creation_input_tokens
    if (!fromAgent) u.mainSteps++
    else {
      // Kept apart too: a subagent's reads are of its own chat (the why).
      const a = (u.agent ??= { input: 0, output: 0, cacheRead: 0, cacheCreate: 0 })
      a.input += usage.input_tokens
      a.output += usage.output_tokens
      a.cacheRead += usage.cache_read_input_tokens
      a.cacheCreate += usage.cache_creation_input_tokens
    }
  }
  for (const t of toolUses) {
    const input = t.input && typeof t.input === 'object' ? (t.input as Record<string, unknown>) : {}
    live.tools.push({ name: t.name, input })
    live.toolCalls++
    if (t.name === 'Agent' || t.name === 'Task') live.agents++
    // The main loop's own tool runs, for the why's "it ran 5 commands".
    if (!fromAgent) {
      live.usage.mainTools++
      if (SHELL.has(t.name)) live.usage.shellTools++
    }
  }
}

const splitOf = (u: LiveTurnUsage): Usage => ({ input: u.input, output: u.output, cacheRead: u.cacheRead, cacheCreate: u.cacheCreate })

export function toTurn(live: LiveTurn, interrupted: boolean): Turn {
  const ts = new Date(live.startedAt).toISOString()
  return {
    id: `live:${live.turnId ?? ts}`,
    sessionId: `live:${live.turnId ?? ts}`,
    project: '',
    ts,
    excerpt: '',
    promptChars: live.promptText.length,
    ctxAtSend: live.ctxAtSend ?? 0,
    tokens: live.tokens,
    cost: costOf(splitOf(live.usage)),
    afterCache: afterCacheOf(splitOf(live.usage)),
    toolCalls: live.toolCalls,
    agents: live.agents,
    kind: classifyKind(live.tools),
    files: [],
    interrupted,
    fixup: false,
    model: live.model,
  }
}

type Row = { role: 'user' | 'assistant'; text: string; uuid?: string; toolResults?: readonly unknown[] }

// The id of the row that holds the person's prompt, among the rows stored
// after the turn began (`rows`, the bound's): a user row, no tool result,
// that is the prompt exactly; else one that is the prompt then a new line
// (context blocks after it). More than one that qualifies: none, so a score
// is never put on the wrong row. None for an empty prompt.
export function promptRowId(rows: readonly Row[], promptText: string): string | undefined {
  const text = promptText.trim()
  if (!text) return undefined
  const users = rows.filter(r => r.role === 'user' && r.uuid !== undefined && (r.toolResults?.length ?? 0) === 0)
  const exact = users.filter(r => r.text.trim() === text)
  if (exact.length > 0) return exact.length === 1 ? exact[0]?.uuid : undefined
  const led = users.filter(r => r.text.trim().startsWith(`${text}\n`))
  return led.length === 1 ? led[0]?.uuid : undefined
}
