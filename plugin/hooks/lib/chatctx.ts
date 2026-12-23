// The current chat, to understand a draft (author, 2026-12-18; Opus second
// opinion): the person's last asks and the start of Claude's last reply,
// scrubbed and short. Kept only when the draft goes on with the chat: it
// points back ("we just built", it/this/that) or shares a word with it; a
// draft on a new topic gets none, so stale context never steers it.
import { excerpt } from './scrub'
import { refersBack } from './hints/tasks'
import { POINTER } from './hints/text'

export type ChatContext = { asks: string[]; reply?: string }
export type ChatLimits = { asks: number; chars: number; reply: number }

const SMALL = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'into', 'have', 'need', 'make', 'want', 'what', 'when', 'then', 'also', 'just', 'please', 'karo', 'kardo', 'hai',
  // Final review I6: everyday words that do not make two asks the same topic.
  'you', 'can', 'not', 'are', 'fix', 'app', 'code', 'add', 'check', 'write', 'get', 'use', 'new', 'now', 'all', 'our', 'see', 'show', 'look', 'change', 'changes', 'today', 'file', 'files', 'screen', 'work', 'working', 'issue', 'update', 'run', 'test', 'tests', 'short', 'done', 'let', 'its', 'are', 'was', 'will', 'should', 'there', 'here', 'some', 'more'])
const words = (t: string): Set<string> =>
  new Set((t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(w => Array.from(w).length >= 3 && !SMALL.has(w)))

export function chatContext(draft: string, asks: readonly string[], reply: string | undefined, lim: ChatLimits): ChatContext | null {
  const recent = asks.filter(a => a.trim() !== '').slice(-lim.asks)
  if (recent.length === 0 && !reply) return null
  const mine = words(draft)
  const theirs = words([...recent, reply ?? ''].join(' '))
  const shares = [...mine].some(w => theirs.has(w))
  const pointsBack = refersBack(draft) || POINTER.test(draft) || /\b(that|these|those|them|continue|same)\b/i.test(draft)
  if (!shares && !pointsBack) return null
  return { asks: recent.map(a => excerpt(a, lim.chars)), ...(reply ? { reply: excerpt(reply, lim.reply) } : {}) }
}
