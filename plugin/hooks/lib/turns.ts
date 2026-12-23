import type { Kind, TranscriptEvent, Turn } from './types'
import { afterCacheOf, costOf } from './why'

type ToolUse = { name: string; input: Record<string, unknown> }

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const UI_EXT = /\.(tsx|jsx|css|scss|html|vue|svelte)$/i
const DOC_EXT = /\.(md|txt|rst)$/i
const UI_CMD = /simulator|emulator|screenshot|maestro/i
const TEST_CMD = /\b(test|tests|jest|pytest|vitest)\b|\bgo test\b|\bcargo test\b/i
const GIT_CMD = /(^|[\s;&|(])git\s/
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob'])
const WEB_TOOLS = new Set(['WebSearch', 'WebFetch'])
const FIXUP_GAP_MS = 10 * 60 * 1000

const editedPath = (t: ToolUse): string => {
  const p = t.input.file_path ?? t.input.notebook_path
  return typeof p === 'string' ? p : ''
}
const command = (t: ToolUse): string => (typeof t.input.command === 'string' ? t.input.command : '')

// The tools a turn ran, once each, with markers lib/ideas reads.
export function toolNames(tools: ToolUse[]): string[] {
  const names = new Set<string>()
  for (const t of tools) {
    names.add(t.name)
    if (t.name === 'Bash' && t.input.run_in_background === true) names.add('Bash:bg')
    if (t.name === 'Bash' && TEST_CMD.test(command(t))) names.add('Bash:test')
    // 4d: a helper given a model of its own; the loop and schedule skills
    // (any other skill keeps no name).
    if ((t.name === 'Agent' || t.name === 'Task') && typeof t.input.model === 'string' && t.input.model) names.add(`${t.name}:model`)
    if (t.name === 'Skill' && (t.input.skill === 'loop' || t.input.skill === 'schedule')) names.add(`Skill:${t.input.skill}`)
  }
  return [...names]
}

export function classifyKind(tools: ToolUse[]): Kind {
  const edits = tools.filter(t => EDIT_TOOLS.has(t.name))
  const files = [...new Set(edits.map(editedPath).filter(Boolean))]
  const bashes = tools.filter(t => t.name === 'Bash')

  if (files.some(f => UI_EXT.test(f)) || bashes.some(t => UI_CMD.test(command(t)))) return 'ui'

  const firstEdit = tools.findIndex(t => EDIT_TOOLS.has(t.name))
  const testAfterEdit = firstEdit >= 0 && tools.some((t, i) => i > firstEdit && t.name === 'Bash' && TEST_CMD.test(command(t)))
  const sized = (): Kind => (files.length <= 3 ? 'bugfix' : 'feature')
  if (testAfterEdit) return sized()

  if (edits.length > 0 && files.length > 0 && files.every(f => DOC_EXT.test(f))) return 'docs'
  if (edits.length > 0) return sized()

  if (bashes.some(t => GIT_CMD.test(command(t)))) return 'git'
  if (tools.some(t => WEB_TOOLS.has(t.name))) return 'research'
  if (tools.length > 0 && tools.every(t => READ_TOOLS.has(t.name))) return 'research'
  return 'chat'
}

const trigrams = (s: string): Set<string> => {
  const cps = Array.from(s.toLowerCase().replace(/\s+/g, ' ').trim())
  const out = new Set<string>()
  for (let i = 0; i + 3 <= cps.length; i++) out.add(cps.slice(i, i + 3).join(''))
  return out
}

export function similarity(a: string, b: string): number {
  const na = a.toLowerCase().replace(/\s+/g, ' ').trim()
  const nb = b.toLowerCase().replace(/\s+/g, ' ').trim()
  if (Array.from(na).length < 3 && Array.from(nb).length < 3) return na !== '' && na === nb ? 1 : 0
  const A = trigrams(na)
  const B = trigrams(nb)
  if (A.size === 0 || B.size === 0) return 0
  let inter = 0
  for (const g of A) if (B.has(g)) inter++
  return inter / (A.size + B.size - inter)
}

export function isFixup(prev: Turn, prevPromptText: string, cur: Turn, curPromptText: string, gapMs: number): boolean {
  if (gapMs > FIXUP_GAP_MS) return false
  return prev.interrupted || similarity(prevPromptText, curPromptText) >= 0.45 || cur.files.some(f => prev.files.includes(f))
}

type Reply = Extract<TranscriptEvent, { kind: 'reply' }>

// One reply per API response, in first-seen order: lines sharing a message id
// (else request id) are one response, whose usage is the line with the most
// output (later lines carry the full output). Replies with no id count alone.
function distinctReplies(evs: TranscriptEvent[]): Reply[] {
  const out: Reply[] = []
  const at = new Map<string, number>()
  for (const e of evs) {
    if (e.kind !== 'reply') continue
    const key = e.messageId ?? e.requestId
    if (key === undefined) { out.push(e); continue }
    const i = at.get(key)
    if (i === undefined) { at.set(key, out.length); out.push(e) }
    else if (e.usage.output > out[i]!.usage.output) out[i] = { ...e, model: out[i]!.model }
  }
  return out
}

type Bucket = { prompt: Extract<TranscriptEvent, { kind: 'prompt' }>; events: TranscriptEvent[] }

export function buildTurns(all: TranscriptEvent[], project: string): Turn[] {
  // 4d: a mark with no time is for the whole chat: it goes to its first prompt.
  const timeless = all.filter(e => e.kind === 'mark' && Number.isNaN(Date.parse(e.ts)))
  const events = all.filter(e => !timeless.includes(e))
  const sorted = events
    .map(e => ({ e, t: Date.parse(e.ts) }))
    .sort((x, y) => x.t - y.t || (x.e.kind === 'prompt' ? 0 : 1) - (y.e.kind === 'prompt' ? 0 : 1))
    .map(x => x.e)

  const buckets: Bucket[] = []
  const latest = new Map<string, Bucket>()
  const first = new Map<string, Bucket>()
  // Marks before a chat's first prompt wait for it.
  const early = new Map<string, TranscriptEvent[]>()
  for (const e of sorted) {
    if (e.kind === 'prompt') {
      const b = { prompt: e, events: [...(first.has(e.sessionId) ? [] : (early.get(e.sessionId) ?? []))] }
      buckets.push(b)
      latest.set(e.sessionId, b)
      if (!first.has(e.sessionId)) first.set(e.sessionId, b)
    } else if (latest.has(e.sessionId)) {
      latest.get(e.sessionId)!.events.push(e)
    } else if (e.kind === 'mark') {
      early.set(e.sessionId, [...(early.get(e.sessionId) ?? []), e])
    }
  }
  for (const e of timeless) first.get(e.sessionId)?.events.push(e)

  const turns: Turn[] = []
  const prevOf = new Map<string, { turn: Turn; text: string; end: number }>()
  for (const { prompt, events: evs } of buckets) {
    const tools = evs.flatMap(e => (e.kind === 'tool' ? [{ name: e.name, input: e.input }] : []))
    const replies = distinctReplies(evs)
    const first = replies[0]
    const files = [...new Set(tools.filter(t => EDIT_TOOLS.has(t.name)).map(editedPath).filter(Boolean))]
    const turn: Turn = {
      id: prompt.sessionId + ':' + prompt.ts,
      sessionId: prompt.sessionId,
      project,
      ts: prompt.ts,
      excerpt: '',
      promptChars: prompt.text.length,
      ctxAtSend: first ? first.usage.cacheRead + first.usage.cacheCreate + first.usage.input : 0,
      tokens: replies.reduce((n, r) => n + r.usage.input + r.usage.output + r.usage.cacheRead + r.usage.cacheCreate, 0),
      cost: replies.reduce((n, r) => n + costOf(r.usage), 0),
      afterCache: replies.reduce((n, r) => n + afterCacheOf(r.usage), 0),
      toolCalls: tools.length,
      agents: tools.filter(t => t.name === 'Task' || t.name === 'Agent').length,
      kind: classifyKind(tools),
      files,
      interrupted: evs.some(e => e.kind === 'interrupt'),
      fixup: false,
      model: first ? first.model : '',
      tools: toolNames(tools),
    }
    const marks = [...new Set(evs.flatMap(e => (e.kind === 'mark' ? [e.name] : [])))].sort()
    if (marks.length) turn.marks = marks
    const prev = prevOf.get(prompt.sessionId)
    if (prev) {
      const gap = Date.parse(prompt.ts) - prev.end
      turn.fixup = isFixup(prev.turn, prev.text, turn, prompt.text, gap)
    }
    // Marks keep no reliable time of their own (some have none): not the end.
    const end = Date.parse(evs.filter(e => e.kind !== 'mark').at(-1)?.ts ?? prompt.ts)
    prevOf.set(prompt.sessionId, { turn, text: prompt.text, end })
    turns.push(turn)
  }
  return turns
}
