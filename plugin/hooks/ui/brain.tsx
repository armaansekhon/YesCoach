// Plan 4b: the brain, the engine side. Playbook ideas held back on the hints'
// schedule and logged (ideas-YYYY-MM.jsonl, numbers and ids only); the
// profile (profile.json) rebuilt at session start after the day cards; the
// small `brain` flag the live paths read. Never throws into a session.
import type { EngineInterface } from 'claude-code'
import type { Shown } from '../lib/ideas'
import { heldBack } from '../lib/hints/learn'
import type { HintRow } from '../lib/hints/learn'
import { dirs } from '../lib/ingest'
import { appendLines, dayOf, filePort, monthOf } from '../lib/ledger'
import { mutedIdeas } from '../lib/mutes'
import { brainFlags, parseProfile, updateProfile, type IdeaEvent, type Profile } from '../lib/profile'
import type { Notebook } from './notebook'
import type { LessonEvent } from '../lib/lesson'
import { LESSON_LOG_DAYS, readLessonLog } from './lesson'

const DAY = 86_400_000

// The hints' `test` profile holds nothing back; neither do ideas then.
let holdBack = true
export function configureBrain(o: { holdBack: boolean }): void {
  holdBack = o.holdBack
}
// 4d: /coach me lessons follow the same setting.
export function holdBackOn(): boolean {
  return holdBack
}

export const ideaLogPath = (data: string, ms: number): string => `${data}/ideas-${monthOf(ms)}.jsonl`

const parseIdeas = (text: string): IdeaEvent[] =>
  text.split('\n').flatMap(l => {
    if (!l.trim()) return []
    try {
      const v = JSON.parse(l) as IdeaEvent
      return typeof v.at === 'number' && typeof v.sid === 'string' && typeof v.idea === 'string' && typeof v.shown === 'boolean' ? [v] : []
    } catch {
      return []
    }
  })

export async function readIdeaLog($: EngineInterface, sinceMs: number, nowMs: number): Promise<IdeaEvent[]> {
  const { data } = await dirs($)
  const port = filePort($)
  const out: IdeaEvent[] = []
  const d = new Date(sinceMs)
  const cur = new Date(d.getFullYear(), d.getMonth(), 1)
  while (cur.getTime() <= nowMs) {
    const f = await port.read(ideaLogPath(data, cur.getTime())).catch(() => null)
    if (f) out.push(...parseIdeas(f.text))
    cur.setMonth(cur.getMonth() + 1)
  }
  return out.filter(e => e.at >= sinceMs)
}

// An idea at an eligible moment: held back 1 in 5 in its first 2 weeks (from
// its first eligible moment), then 1 in 10, so the coach can tell whether
// ideas help. Every offer is logged; a failure to log never hides the idea.
let seq = 0
// `later`: the caller writes the log line itself once the idea really shows
// (final review M2: a review cancelled meanwhile logs nothing).
export async function offerIdea($: EngineInterface, shown: Shown | null, sid: string, later?: (write: () => Promise<void>) => void): Promise<Shown | null> {
  if (!shown) return null
  try {
    const now = await $.clock.now()
    const id = shown.idea.id
    const raw = await $.store.get('ideaFirstAt').catch(() => undefined)
    const first = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, number>
    const firstAt = typeof first[id] === 'number' ? first[id] : now
    if (first[id] === undefined) await $.store.set('ideaFirstAt', { ...first, [id]: now }).catch(() => undefined)
    const hold = holdBack && heldBack(`${sid}:${now}:${id}:${seq++}`, firstAt, now)
    const event: IdeaEvent = { at: now, sid, idea: id, shown: !hold }
    const write = async () => { await appendLines(filePort($), ideaLogPath((await dirs($)).data, now), [event]).catch(err => $.ui.log(`yescoach idea log failed: ${err}`, { to: 'debug' })) }
    if (later) later(write)
    else await write()
    return hold ? null : shown
  } catch (err) {
    $.ui.log(`yescoach idea offer failed: ${err}`, { to: 'debug' })
    return shown
  }
}

// Session start, after the day cards: the profile rebuilt from what is kept,
// written when it changed; the brain flag set. A profile that will not parse
// is kept aside as profile.broken.json and rebuilt. Null on failure.
export async function updateBrain($: EngineInterface, nb: Notebook, retentionDays: number): Promise<Profile | null> {
  try {
    const now = await $.clock.now()
    const { data } = await dirs($)
    const port = filePort($)
    const path = `${data}/profile.json`
    const f = await port.read(path).catch(() => null)
    let prev = f ? parseProfile(f.text) : null
    if (prev === 'broken') {
      await $.fs.write(`${data}/profile.broken.json`, f!.text).catch(() => undefined)
      prev = null
    }
    const raw = await $.store.get('hintLog').catch(() => undefined)
    const rows = (Array.isArray(raw) ? raw : []) as HintRow[]
    const ideas = await readIdeaLog($, now - retentionDays * DAY, now).catch(() => [] as IdeaEvent[])
    // 4d: lessons, scored pooled over the whole 90-day lesson log (the
    // ladder's saved dates tell whether each was tried, kept turns or not).
    const lessons = await readLessonLog($, now - LESSON_LOG_DAYS * DAY, now).catch(() => [] as LessonEvent[])
    const p = updateProfile(prev, { turns: nb.turns, joined: nb.joined, rows, ideas, lessons, muted: await mutedIdeas($), now })
    await writeProfile($, p, f)
    // Set only when it changed (a run that changes nothing writes nothing).
    const flags = brainFlags(p, dayOf(now))
    if (JSON.stringify(await $.store.get('brain').catch(() => undefined)) !== JSON.stringify(flags)) await $.store.set('brain', flags).catch(() => undefined)
    return p
  } catch (err) {
    $.ui.log(`yescoach brain failed: ${err}`, { to: 'debug' })
    return null
  }
}

// Written only when changed; another session writing first: ours is built
// from the same data, written over it once. A failure is logged, not thrown.
export async function writeProfile($: EngineInterface, p: Profile, was?: { text: string; version: number } | null): Promise<void> {
  const port = filePort($)
  const path = `${(await dirs($)).data}/profile.json`
  const text = JSON.stringify(p)
  if (was && was.text === text) return
  try {
    const cur = was === undefined ? await port.read(path).catch(() => null) : was
    if (await port.write(path, text, cur?.version ?? 0)) return
    const again = await port.read(path).catch(() => null)
    await port.write(path, text, again?.version)
  } catch (err) {
    $.ui.log(`yescoach profile not written: ${err}`, { to: 'debug' })
  }
}

export async function readProfile($: EngineInterface): Promise<Profile | null> {
  const f = await filePort($).read(`${(await dirs($)).data}/profile.json`).catch(() => null)
  const p = f ? parseProfile(f.text) : null
  return p === 'broken' ? null : p
}
