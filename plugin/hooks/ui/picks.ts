// 5b: today's pick, shared by the report and /coach me: the person's turns,
// what was shown and said before (moves-YYYY-MM.jsonl: ids and times only),
// their ladder step and their Claude Code version. Shown once a day per move.
import type { EngineInterface } from 'claude-code'
import { dirs, loadTurns } from '../lib/ingest'
import { appendLines, dayOf, filePort, monthOf } from '../lib/ledger'
import { MOVES } from '../lib/moves-data'
import { pickToday, type MoveEvent, type Pick } from '../lib/pick'
import type { Turn } from '../lib/types'
import { readProfile } from './brain'

const DAY = 86_400_000
const LOG_DAYS = 90
export const moveLogPath = (data: string, ms: number): string => `${data}/moves-${monthOf(ms)}.jsonl`

const parse = (text: string): MoveEvent[] =>
  text.split('\n').flatMap((l): MoveEvent[] => {
    if (!l.trim()) return []
    try {
      const v = JSON.parse(l) as Record<string, unknown>
      if (typeof v.at !== 'number' || typeof v.id !== 'string') return []
      if (v.shown === true) return [{ at: v.at, id: v.id, shown: true }]
      if (v.said === 'try' || v.said === 'not-for-me') return [{ at: v.at, id: v.id, said: v.said }]
      return []
    } catch {
      return []
    }
  })

export async function readMoveLog($: EngineInterface, sinceMs: number, nowMs: number): Promise<MoveEvent[]> {
  const { data } = await dirs($)
  const port = filePort($)
  const out: MoveEvent[] = []
  const cur = new Date(new Date(sinceMs).getFullYear(), new Date(sinceMs).getMonth(), 1)
  while (cur.getTime() <= nowMs) {
    const f = await port.read(moveLogPath(data, cur.getTime())).catch(() => null)
    if (f) out.push(...parse(f.text))
    cur.setMonth(cur.getMonth() + 1)
  }
  return out.filter(e => e.at >= sinceMs)
}

export async function logMove($: EngineInterface, e: MoveEvent): Promise<void> {
  await appendLines(filePort($), moveLogPath((await dirs($)).data, e.at), [e]).catch(err => $.ui.log(`yescoach move log failed: ${err}`, { to: 'debug' }))
}

// Today's pick and tomorrow's; today's is logged as shown once a day.
export async function todayPick($: EngineInterface, retentionDays: number, log = true): Promise<{ pick: Pick; tomorrow?: Pick; events: MoveEvent[]; turns: Turn[] }> {
  const now = await $.clock.now()
  const turns = await loadTurns($, retentionDays).catch(() => [] as Turn[])
  const events = await readMoveLog($, now - LOG_DAYS * DAY, now).catch(() => [] as MoveEvent[])
  const profile = await readProfile($).catch(() => null)
  const version = await $.session.version().then(v => v.version, () => null)
  // Today's own show does not rest it for today.
  const today = dayOf(now)
  const before = events.filter(e => !('shown' in e && dayOf(e.at) === today))
  const r = pickToday(turns, before, MOVES, { now, ladderStep: profile?.ladder?.step.n ?? 1, version })
  if (log && !events.some(e => 'shown' in e && e.id === r.today.move.id && dayOf(e.at) === today)) {
    const shown: MoveEvent = { at: now, id: r.today.move.id, shown: true }
    await logMove($, shown)
    events.push(shown)
  }
  return { pick: r.today, ...(r.tomorrow ? { tomorrow: r.tomorrow } : {}), events, turns }
}
