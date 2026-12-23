import type { TranscriptEvent } from './types'

// A block a plugin or the engine fenced into the user turn (a prompt.submit
// context, a reminder): never the person's words.
// Only fenced blocks at the end of the text, each opening a line and closed:
// a tag the person pasted mid-prompt keeps all their words.
const TRAILING = /(?:^|\n)<system-reminder>(?:(?!<system-reminder>)[\s\S])*<\/system-reminder>\s*$/
function unfenced(text: string): string {
  let out = text
  for (let m = TRAILING.exec(out); m; m = TRAILING.exec(out)) out = out.slice(0, m.index).trimEnd()
  return out
}
// A text block that is one fenced block whole.
const isFenced = (text: string): boolean => unfenced(text.trim()) === ''

type Block = { type?: string; text?: string; name?: string; input?: Record<string, unknown> }

const num = (v: unknown): number => (typeof v === 'number' ? v : 0)

// 4d: built-in slash commands kept by name; any other (a skill, a plugin's
// command) is `/custom`, its name never kept; other built-ins (BUILT_IN) no
// mark. Arguments are never kept.
export const COMMANDS = new Set(['/clear', '/compact', '/rewind', '/model', '/loop', '/schedule', '/mcp', '/agents', '/hooks', '/memory', '/init', '/plan', '/context', '/cost', '/resume',
  // 5b: what the pro-move library looks for.
  '/goal', '/ship', '/code-review', '/batch', '/fork', '/btw', '/eval-builder', '/branch', '/statusline', '/output-style', '/plugin', '/remote-control', '/autofix-pr', '/background', '/claude-api', '/claude-security', '/deep-research', '/doctor', '/effort', '/fast', '/rename', '/security-review', '/skill-doctor', '/steward', '/teleport', '/ultrareview'])
// Other built-in commands: no mark (they are not a skill of the person's).
// Seen in real transcripts: /login, /help.
const BUILT_IN = new Set(['/add-dir', '/bashes', '/bug', '/config', '/copy', '/exit', '/export', '/feedback', '/help', '/ide', '/install-github-app', '/keybindings', '/login', '/logout', '/permissions', '/plugins', '/pr-comments', '/privacy-settings', '/quit', '/release-notes', '/review', '/sandbox', '/stats', '/status', '/tasks', '/terminal-setup', '/theme', '/todos', '/upgrade', '/usage', '/vim', '/coach'])
// Only a row that starts with the command tags (final review M3): a typed
// prompt quoting a <command-name> tag stays a prompt.
const COMMAND = /^\s*(?:<command-message>[^<]*<\/command-message>\s*)?<command-name>\s*(\/[^<\s]*)\s*<\/command-name>/
const WORKTREE = /[\\/]\.claude[\\/]worktrees[\\/]/
const CLAUDE_MD = /(^|[\\/])CLAUDE\.md$/
type Mark = Extract<TranscriptEvent, { kind: 'mark' }>
const markOf = (ts: string, sessionId: string, name: string): Mark => ({ kind: 'mark', ts, sessionId, name })

// The lines that are not a prompt or a reply but say what the person used.
function otherMarks(obj: any, ts: string, sessionId: string): TranscriptEvent[] {
  if (obj.type === 'permission-mode') return obj.permissionMode === 'plan' ? [markOf(ts, sessionId, 'plan')] : []
  if (obj.type === 'worktree-state') return obj.worktreeSession && typeof obj.worktreeSession === 'object' ? [markOf(ts, sessionId, 'worktree')] : []
  if (obj.type === 'system' && obj.subtype === 'compact_boundary') return obj.compactMetadata?.trigger === 'manual' ? [markOf(ts, sessionId, '/compact')] : []
  if (obj.type === 'attachment') {
    const a = obj.attachment
    if (a?.type === 'nested_memory' && typeof a.path === 'string' && CLAUDE_MD.test(a.path)) return [markOf(ts, sessionId, 'claude-md')]
    if (a?.type === 'instructions' && Array.isArray(a.files) && a.files.some((f: any) => f && f.type !== 'AutoMem' && typeof f.path === 'string' && CLAUDE_MD.test(f.path))) return [markOf(ts, sessionId, 'claude-md')]
  }
  return []
}

export function parseLine(line: string, isSubagent: boolean): TranscriptEvent[] {
  let obj: any
  try {
    obj = JSON.parse(line)
  } catch {
    return []
  }
  if (!obj || typeof obj !== 'object') return []
  const ts = String(obj.timestamp ?? '')
  const sessionId = String(obj.sessionId ?? '')
  const content = obj.message?.content
  // A helper's own file: its lines say what the helper did, not the person.
  if (!isSubagent && obj.type !== 'user' && obj.type !== 'assistant') return otherMarks(obj, ts, sessionId)

  if (obj.type === 'user') {
    if (obj.isCompactSummary === true) return [{ kind: 'compact', ts, sessionId }]
    if (obj.isMeta === true) return []
    const blocks: Block[] = Array.isArray(content) ? content : []
    if (blocks.some(b => b?.type === 'tool_result')) return []
    const text =
      typeof content === 'string'
        ? unfenced(content)
        : blocks.filter(b => b?.type === 'text' && typeof b.text === 'string' && !isFenced(b.text)).map(b => unfenced(b.text!)).join('\n')
    if (!text.trim()) return []
    if (text.startsWith('[Request interrupted')) return [{ kind: 'interrupt', ts, sessionId }]
    if (isSubagent) return []
    if (obj.origin != null && obj.origin.kind !== 'human') return []
    const cmd = COMMAND.exec(text)
    if (cmd) return BUILT_IN.has(cmd[1]!) ? [] : [markOf(ts, sessionId, COMMANDS.has(cmd[1]!) ? cmd[1]! : '/custom')]
    if (text.startsWith('<') || text.startsWith('This session is being continued') || text.startsWith('Caveat')) return []
    const out: TranscriptEvent[] = [{ kind: 'prompt', ts, sessionId, text }]
    if (blocks.some(b => b?.type === 'image')) out.push(markOf(ts, sessionId, 'image'))
    if (obj.permissionMode === 'plan') out.push(markOf(ts, sessionId, 'plan'))
    if (typeof obj.cwd === 'string' && WORKTREE.test(obj.cwd)) out.push(markOf(ts, sessionId, 'worktree'))
    return out
  }

  if (obj.type === 'assistant' && obj.message?.usage) {
    const u = obj.message.usage
    const reply: Extract<TranscriptEvent, { kind: 'reply' }> = {
      kind: 'reply', ts, sessionId, model: String(obj.message.model ?? ''),
      usage: {
        input: num(u.input_tokens), output: num(u.output_tokens),
        cacheRead: num(u.cache_read_input_tokens), cacheCreate: num(u.cache_creation_input_tokens),
      },
    }
    if (typeof obj.message.id === 'string' && obj.message.id) reply.messageId = obj.message.id
    if (typeof obj.requestId === 'string' && obj.requestId) reply.requestId = obj.requestId
    const out: TranscriptEvent[] = [reply]
    if (Array.isArray(content)) {
      for (const b of content as Block[]) {
        if (b?.type === 'tool_use' && typeof b.name === 'string') {
          out.push({ kind: 'tool', ts, sessionId, name: b.name, input: b.input && typeof b.input === 'object' && !Array.isArray(b.input) ? b.input : {} })
        }
      }
    }
    return out
  }
  return []
}
