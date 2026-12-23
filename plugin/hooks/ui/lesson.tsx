// Plan 4d: `/coach me` — one lesson in the band, only when asked (spec §6.4).
// Picked by lib/lesson over the profile, the kept turns and the lesson log
// (lessons-YYYY-MM.jsonl: ids and times only); held back on the hints'
// schedule for the fair test, the next lesson shown instead. Show me opens
// the lesson's official page; 👍 too easy / 👎 too hard are logged and move
// the step lessons are picked at. No model, nothing sent anywhere.
import { atom, read, update } from 'claude-code'
import type { CommandRunResult, EngineInterface, Next, RenderInput } from 'claude-code'
import type { LessonOpen } from '../../types'
import { heldBack } from '../lib/hints/learn'
import { dirs, loadTurns } from '../lib/ingest'
import { ITEMS, updateLadder, type ItemId } from '../lib/ladder'
import { appendLines, filePort, monthOf } from '../lib/ledger'
import { choose, isShow, lessonsFor, type Lesson, type LessonEvent } from '../lib/lesson'
import { mutedIdeas } from '../lib/mutes'
import { openPage } from '../lib/open'
import { emptySkills } from '../lib/profile'
import { holdBackOn, readProfile } from './brain'
import { claimSlot } from './slot'

const DAY = 86_400_000
export const LESSON_LOG_DAYS = 90

const lessonBand = atom({ plugin: 'yescoach', key: 'lesson' } as const, null as LessonOpen)

export const NO_READ = 'To get lessons, the coach first reads your chats. Type /coach start.'
export const NONE_LEFT = 'No new lesson right now. You have seen the ones that fit your step lately. Your path is on the daily page: type /coach month, then All time.'

export const lessonLogPath = (data: string, ms: number): string => `${data}/lessons-${monthOf(ms)}.jsonl`

const isItem = (v: unknown): v is ItemId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, v)
const parseLessons = (text: string): LessonEvent[] =>
  text.split('\n').flatMap((l): LessonEvent[] => {
    if (!l.trim()) return []
    try {
      const v = JSON.parse(l) as Record<string, unknown>
      if (typeof v.at !== 'number' || !isItem(v.item)) return []
      if (typeof v.shown === 'boolean' && typeof v.sid === 'string') return [{ at: v.at, sid: v.sid, item: v.item, shown: v.shown }]
      if (v.vote === 1 || v.vote === -1) return [{ at: v.at, item: v.item, vote: v.vote }]
      if (v.said === 'known' || v.said === 'not-for-me') return [{ at: v.at, item: v.item, said: v.said }]
      return []
    } catch {
      return []
    }
  })

export async function readLessonLog($: EngineInterface, sinceMs: number, nowMs: number): Promise<LessonEvent[]> {
  const { data } = await dirs($)
  const port = filePort($)
  const out: LessonEvent[] = []
  const d = new Date(sinceMs)
  const cur = new Date(d.getFullYear(), d.getMonth(), 1)
  while (cur.getTime() <= nowMs) {
    const f = await port.read(lessonLogPath(data, cur.getTime())).catch(() => null)
    if (f) out.push(...parseLessons(f.text))
    cur.setMonth(cur.getMonth() + 1)
  }
  return out.filter(e => e.at >= sinceMs)
}

async function logLesson($: EngineInterface, events: LessonEvent[]): Promise<void> {
  if (!events.length) return
  const now = await $.clock.now()
  await appendLines(filePort($), lessonLogPath((await dirs($)).data, now), events).catch(err => $.ui.log(`yescoach lesson log failed: ${err}`, { to: 'debug' }))
}

// The first lesson may be held back for the fair test (`hold`); then the next
// one is shown. Both are logged; a log that fails never hides the lesson.
export async function offerLesson($: EngineInterface, list: readonly Lesson[], sid: string, hold: (id: ItemId) => boolean): Promise<Lesson | undefined> {
  const { show, held } = choose(list, hold)
  if (!show) return undefined
  const at = await $.clock.now()
  await logLesson($, [...(held ? [{ at, sid, item: held.id, shown: false }] : []), { at, sid, item: show.id, shown: true }])
  return show
}

// `/coach me`.
export async function coachMe($: EngineInterface, retentionDays: number): Promise<CommandRunResult> {
  if ((await $.store.get('firstRunDone')) !== true) return { text: NO_READ, isTextDisplayOnly: true }
  const now = await $.clock.now()
  const sid = await $.session.id()
  const turns = await loadTurns($, retentionDays).catch(() => [])
  const saved = await readProfile($).catch(() => null)
  const skills = saved?.skills ?? emptySkills()
  const p = { skills, teaching: saved?.teaching ?? {}, next: saved?.next ?? [], ladder: saved?.ladder ?? updateLadder(undefined, turns, skills, now) }
  const events = await readLessonLog($, now - LESSON_LOG_DAYS * DAY, now).catch(() => [] as LessonEvent[])
  const list = lessonsFor(p, turns, events, await mutedIdeas($), now, retentionDays)
  // Each lesson's first eligible moment starts its hold-back schedule.
  const firstAt = (id: ItemId) => Math.min(now, ...events.filter(e => isShow(e) && e.item === id).map(e => e.at))
  const hold = (id: ItemId) => holdBackOn() && heldBack(`${sid}:${now}:lesson:${id}`, firstAt(id), now)
  const shown = await offerLesson($, list, sid, hold)
  if (!shown) return { text: NONE_LEFT, isTextDisplayOnly: true }
  // One coach message at a time: the lesson takes the slot.
  await claimSlot($, 'lesson')
  await update($, lessonBand, (): LessonOpen => ({ id: shown.id, title: shown.title, lines: shown.lines, link: shown.link }))
  return { isTextDisplayOnly: true }
}

export async function closeLesson($: EngineInterface): Promise<void> {
  await update($, lessonBand, (): LessonOpen => null)
}

// 5a: I know this / Not for me; neither moves the step lessons are picked at.
async function say($: EngineInterface, item: ItemId, said: 'known' | 'not-for-me'): Promise<void> {
  await logLesson($, [{ at: await $.clock.now(), item, said }])
  await closeLesson($)
}

// Under what lies beneath the band's row: the title, the lesson's lines (the
// link and the step dim), then its buttons.
export async function drawLesson($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const open = await read($, lessonBand)
  if (!open || e.props.hasSurvey) return next(e)
  const { Box, Button, Text } = $.ui.resolve(e)
  const [why, how, more, step] = open.lines
  const item = open.id as ItemId
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Text bold>{open.title}</Text>
      {why ? <Text>{why}</Text> : null}
      {how ? <Text>{how}</Text> : null}
      {more ? <Text dimColor>{more}</Text> : null}
      {step ? <Text dimColor>{step}</Text> : null}
      <Text> </Text>
      <Box flexDirection="row" gap="sm" marginLeft={1}>
        <Button key="lesson-show" label="Show me" onPress={() => { void openPage($, open.link) }} />
        <Button key="lesson-easy" label="I know this" onPress={() => say($, item, 'known')} />
        <Button key="lesson-hard" label="Not for me" onPress={() => say($, item, 'not-for-me')} />
        <Button key="lesson-close" label="Close" onPress={() => closeLesson($)} />
      </Box>
    </Box>
  )
}
