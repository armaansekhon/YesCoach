// Plan 2c, in the moment: the empty-box example, the spinner tip and "Why?"
// on a tip (live typing hints are ui/hints). Everything comes from
// the person's own history (read once per session) and the playbook.
import type { EngineInterface, Next, RenderInput } from 'claude-code'
import { bestExample, placeholderText, spinnerTip, whyTipRows } from '../lib/moment'
import { ideaMutes } from '../lib/mutes'
import { PLAYBOOK } from '../lib/playbook'
import type { Turn } from '../lib/types'
import { historyFor } from './score'

let history: Turn[] = []
// Sessions that began empty (new, not resumed) and have had no prompt typed yet.
const freshSessions = new Set<string>()
// Sessions whose spinner already showed yescoach's tip: once per session.
const tipped = new Set<string>()

// Read once as the session starts (never holding it up); then the empty box
// is asked to draw again, now that the example is known.
export async function primeMoment($: EngineInterface): Promise<void> {
  const sid = await $.session.id()
  const rows = await $.session.messages({ last: 1 }).catch(() => null)
  if (Array.isArray(rows) && rows.length === 0) freshSessions.add(sid)
  history = await historyFor($)
  try { $.ui.invalidate('ui.render') } catch { /* drawn again at the next draw */ }
}

// The person typed a prompt in this session: the empty box goes back to normal.
export function noteTyped(sessionId: string): void {
  freshSessions.delete(sessionId)
}

export async function drawPlaceholder($: EngineInterface, e: RenderInput<'Placeholder'>, next: Next<'ui.render', RenderInput<'Placeholder'>>) {
  const ex = freshSessions.has(e.props.sessionId) ? bestExample(history) : undefined
  return next(ex ? { ...e, props: { ...e.props, text: placeholderText(ex) } } : e)
}

// The spinner's tip: once per session, never an idea the person muted (read
// now, so a 👎 a moment ago counts).
export async function answerTip($: EngineInterface): Promise<{ id: string; label: string; text: string } | null> {
  const sid = await $.session.id()
  if (tipped.has(sid)) return null
  const tip = spinnerTip(history, await ideaMutes($))
  if (tip) tipped.add(sid)
  return tip
}

// "Why?" on a tip: the lines, with the person's own proof.
export async function whyTip($: EngineInterface, ideaId: string): Promise<{ ideaId: string; rows: string[] } | null> {
  const idea = PLAYBOOK.find(i => i.id === ideaId)
  if (!idea) return null
  return { ideaId, rows: whyTipRows(idea, history.length ? history : await historyFor($), 100) }
}
