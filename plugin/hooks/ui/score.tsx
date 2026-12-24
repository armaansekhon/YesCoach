import { isApp } from './card'
import { costLine } from '../lib/whyshort'
import { isOn } from './settings'
import { atom, read, update } from 'claude-code'
import { ideaFor } from '../lib/ideas'
import { modelTipForTurn } from '../lib/modeltip'
import { ideaMutes, toShown } from '../lib/mutes'
import { countRow } from './checkup'
import type { CommandRunResult, EngineInterface, Next, RenderInput } from 'claude-code'
import type { MessageScore, WhyView } from '../../types'
import { loadTurns } from '../lib/ingest'
import { promptRowId, toTurn } from '../lib/live'
import type { LiveTurn } from '../lib/live'
import { score } from '../lib/stats'
import type { Turn } from '../lib/types'
import { afterCacheOf, buildWhy, heaviestOf } from '../lib/why'
import { fitScore, rowScore, scoreLine, WHY_HINT } from '../lib/words'
import { offFullscreen } from './meter'
import { NO_WHY, openWhy } from './why'

const scores = atom({ plugin: 'yescoach', key: 'scores' } as const, [] as MessageScore[])

const HISTORY_DAYS = 90
const KEEP = 50
// Rows read back where the conversation was empty when the prompt entered.
const ROWS_FROM_EMPTY = 1000
// How far the closing line's duration may be from the turn's own: the same
// figure, give or take rounding.
const DURATION_SLACK_MS = 5
// Which mark (by when its turn began) each closing line took, by the line's
// request id: a mark goes on one closing line only.
const claims = new Map<string, number>()

// The score's lines live beside the other words (lib/words): the report's
// long one, and the row's short one fitted to its room.
export { fitScore, rowScore, scoreLine, WHY_HINT }

// The closing line's score sits on its own line under it, two cells in (as
// the text of a message row).
const INDENT = 2
// The why? button beside the score on a row, with its gap.
const BUTTON_CELLS = 9

// The latest scored prompt's why, if any is kept.
async function latestWhy($: EngineInterface): Promise<WhyView | undefined> {
  return [...(await read($, scores))].reverse().find(m => m.why !== undefined)?.why
}

// `/coach why`: the band shows the latest scored prompt's why, on every
// surface; no scored prompt yet, one line in the chat saying so instead.
export async function coachWhy($: EngineInterface): Promise<CommandRunResult> {
  const view = await latestWhy($)
  if (!view) {
    $.ui.log('yescoach:why /coach why: no scored prompt kept in this chat yet', { to: 'debug' })
    return { text: NO_WHY, isTextDisplayOnly: true }
  }
  await openWhy($, view)
  return { isTextDisplayOnly: true }
}

// The newest row of the conversation, read just before a prompt enters: the
// bound its row is looked for after. null: none yet; undefined: not known.
export async function rowBound($: EngineInterface): Promise<string | null | undefined> {
  const rows = await $.session.messages({ last: 1 }).catch(() => undefined)
  if (!Array.isArray(rows)) return undefined
  return rows.length === 0 ? null : rows[rows.length - 1]?.uuid
}

// Find the row of the person's prompt among the rows after the bound, where
// session.append did not tell us (a plugin above may continue past that hook).
// No bound, or a refused read: unknown, and the closing line carries the score.
export async function linkPromptRow($: EngineInterface, live: LiveTurn): Promise<void> {
  if (live.messageId !== undefined || live.rowBound === undefined) return
  const bound = live.rowBound
  const rows = await $.session.messages(bound === null ? { last: ROWS_FROM_EMPTY } : { after: bound }).catch(() => undefined)
  if (Array.isArray(rows)) live.messageId = promptRowId(rows, live.promptText)
}

// The person's history to score against, read while the turn runs so the
// score is ready as it ends; a failed read scores against nothing.
export function historyFor($: EngineInterface): Promise<Turn[]> {
  return loadTurns($, HISTORY_DAYS).catch(() => [])
}

// The turn the person's Enter started has ended: score it against their own
// similar prompts and keep it for their message row and the closing line.
// Nothing goes to the model.
export async function finishTurn($: EngineInterface, live: LiveTurn, durationMs: number, interrupted: boolean): Promise<void> {
  await linkPromptRow($, live)
  const messageId = live.messageId
  const turn = toTurn(live, interrupted)
  const s = score(turn, await (live.history ?? historyFor($)))
  // Its why, at once from the turn's own figures; the setup's split follows
  // once the engine's breakdown is read (a local estimate), not held up for.
  const why: WhyView = { breakdown: buildWhy(live.usage, null), prompt: live.promptText, heaviest: [], ...(live.coach ? { coach: live.coach } : {}) }
  const mark: MessageScore = { ...(messageId === undefined ? {} : { messageId }), at: live.startedAt, durationMs, tokens: turn.tokens, afterCache: afterCacheOf(live.usage), kind: turn.kind, score: s, why }
  await update($, scores, list => [...list.filter(m => messageId === undefined || m.messageId !== messageId), mark].slice(-KEEP))
  addSetup($, live, mark).catch(err => $.ui.log(`yescoach why failed: ${err}`, { to: 'debug' }))
  // 4b check-up: how often a score finds its message row.
  await countRow($, messageId !== undefined)
  $.ui.log(`yescoach:score kept: ${turn.kind}, ${turn.tokens} tokens, ${s ? `${s.n} similar` : 'under 8 similar'}, ${durationMs}ms, row ${messageId === undefined ? 'not found' : 'found'}`, { to: 'debug' })
}

// The setup's split of a kept mark's why, from the engine's /context
// breakdown as it stands after the turn (`summary`: estimated locally).
async function addSetup($: EngineInterface, live: LiveTurn, mark: MessageScore): Promise<void> {
  const ctx = await $.session.usage({ breakdown: 'summary' }).then(u => u.context.breakdown ?? null, () => null)
  if (!ctx) return
  const breakdown = buildWhy(live.usage, ctx)
  const setup = breakdown.setup ? Object.values(breakdown.setup).reduce((a, b) => a + b, 0) : 0
  const setupShare = breakdown.conversation !== undefined && setup > 0 ? setup / (setup + breakdown.conversation) : undefined
  const turn = toTurn(live, false)
  // 4b: pauses and fades apply; no hold-back here — an idea on why is seen
  // only if the person opens it, so it is no fair test.
  const shown = (ideaFor('why', { turn: { steps: breakdown.steps ?? 1, ...(setupShare !== undefined ? { setupShare } : {}), kind: turn.kind, toolCalls: turn.toolCalls, agents: turn.agents }, ...(typeof breakdown.fill === 'number' ? { fill: breakdown.fill } : {}) }, await (live.history ?? Promise.resolve([])), await ideaMutes($)))
  const modelTip = modelTipForTurn(breakdown, live.model)
  const why: WhyView = { breakdown, prompt: live.promptText, heaviest: heaviestOf(ctx), ...(live.coach ? { coach: live.coach } : {}), ...(shown ? { idea: toShown(shown) } : {}), ...(modelTip ? { modelTip } : {}) }
  await update($, scores, list => list.map(m => (m.at === mark.at && m.messageId === mark.messageId ? { ...m, why } : m)))
}

// The rows drawn where rows are drawn again (fullscreen, desktop), by id: a
// row draws as its prompt enters, long before its turn ends, so by then the
// closing line knows whether the row will carry the score.
const drawnRows = new Set<string>()
const DRAWN_KEEP = 1000
function rowDrawn(id: string): void {
  if (drawnRows.has(id)) return
  drawnRows.add(id)
  if (drawnRows.size > DRAWN_KEEP) drawnRows.delete(drawnRows.values().next().value!)
}

// A faint line under the person's own message, once its turn has ended. The
// terminal's main screen does not draw a row again once it has scrolled into
// the transcript (the live run: drawn as the turn began, never after), so
// there the closing line carries the score instead. Any row its mark names:
// one the person typed, or one sent on their press (Use better, Use mine),
// which is this plugin's row.
export async function drawUserScore($: EngineInterface, e: RenderInput<'UserMessage'>, next: Next<'ui.render', RenderInput<'UserMessage'>>) {
  if (offFullscreen(e) || !(await isOn($, 'score'))) return next(e)
  rowDrawn(e.requestId)
  const mark = (await read($, scores)).find(m => m.messageId !== undefined && m.messageId === e.requestId)
  if (!mark) return next(e)
  const { Box, Button, Text } = $.ui.resolve(e)
  // A click on why? opens this prompt's why (desktop, and the terminal's
  // fullscreen layout, where clicks reach it); no hint beside a button.
  const view = mark.why
  const room = e.viewport ? e.viewport.columns - INDENT - (view ? BUTTON_CELLS : 0) : undefined
  const line = <Text dimColor wrap="truncate-end">{isApp(e.surface) ? costLine(mark.score, mark.afterCache ?? mark.tokens) : fitScore(mark.score, mark.tokens, mark.afterCache, false, room)}</Text>
  return (
    <Box flexDirection="column">
      {await next(e)}
      {view ? (
        <Box flexDirection="row" gap="sm">
          {line}
          <Button key={`why-${e.requestId}`} label={isApp(e.surface) ? 'Why?' : 'why?'} plain dimColor onPress={() => openWhy($, view)} />
        </Box>
      ) : line}
    </Box>
  )
}

// The terminal's closing line of that turn (`Baked for 4s`), drawn after the
// turn ends, told by its duration (the same, within rounding), among marks no
// other closing line took: off fullscreen always, elsewhere only where the
// message row was not found or never drawn, so the score shows once. The ctrl+o transcript
// draws the line as the engine does.
export async function drawTurnScore($: EngineInterface, e: RenderInput<'TurnDuration'>, next: Next<'ui.render', RenderInput<'TurnDuration'>>) {
  if (e.props.isExpanded === true || !(await isOn($, 'score'))) return next(e)
  const taken = new Set([...claims].filter(([id]) => id !== e.requestId).map(([, at]) => at))
  const own = claims.get(e.requestId)
  const fits = (m: MessageScore) => Math.abs(m.durationMs - e.props.durationMs) <= DURATION_SLACK_MS && !(m.at !== undefined && taken.has(m.at))
  const list = await read($, scores)
  // A claim on a mark no longer kept goes.
  const kept = new Set(list.map(m => m.at))
  for (const [id, at] of claims) if (!kept.has(at)) claims.delete(id)
  // Its own mark first (a redraw); else the newest that fits.
  const mark = list.find(m => own !== undefined && m.at === own) ?? [...list].reverse().find(fits)
  if (!mark) {
    if (list.length > 0 && own === undefined) $.ui.log(`yescoach:score closing line ${e.props.durationMs}ms took no mark (newest kept: ${list[list.length - 1]?.durationMs}ms)`, { to: 'debug' })
    return next(e)
  }
  if (mark.at !== undefined) claims.set(e.requestId, mark.at)
  if (mark.messageId !== undefined && !offFullscreen(e) && drawnRows.has(mark.messageId)) return next(e)
  const { Box, Text } = $.ui.resolve(e)
  // Its own line under the engine's, left-aligned: what does not fit goes
  // (the hint first), so it is never clipped or wrapped.
  const room = e.viewport ? e.viewport.columns - INDENT : undefined
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Box paddingLeft={INDENT}>
        <Text dimColor wrap="truncate-end">{fitScore(mark.score, mark.tokens, mark.afterCache, true, room)}</Text>
      </Box>
    </Box>
  )
}
