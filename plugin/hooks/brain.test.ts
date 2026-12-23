// 4b: the brain at work — ideas held back fairly and logged, the profile kept
// at session start, paused and learned things kept quiet. Synthetic only.
import { expect, test } from 'claude-code/testing'
import { configureBrain, offerIdea, readIdeaLog, updateBrain } from './ui/brain'
import { brainFlagsOf, ideaMutes } from './lib/mutes'
import { heldBack } from './lib/hints/learn'
import { PLAYBOOK } from './lib/playbook'
import { FDATA, fake$ } from './fake.fixture'
import type { Notebook } from './ui/notebook'
import { buildCard } from './lib/days'

const NOW = new Date(2026, 11, 22, 10, 0).getTime()
const DAY = 86_400_000
const idea = PLAYBOOK.find(i => i.id === 'clear')!
const nb = (): Notebook => ({ today: buildCard('2026-12-22', [], new Map(), []), past: [], turns: [], joined: new Map(), lines: [] })

test('the hold-back schedule: about 1 in 5 in an idea\'s first 2 weeks, then about 1 in 10', () => {
  const early = Array.from({ length: 1000 }, (_, i) => heldBack(`s:${i}:clear`, NOW, NOW + DAY)).filter(Boolean).length
  const later = Array.from({ length: 1000 }, (_, i) => heldBack(`s:${i}:clear`, NOW, NOW + 20 * DAY)).filter(Boolean).length
  expect(early).toBeGreaterThan(150)
  expect(early).toBeLessThan(250)
  expect(later).toBeGreaterThan(60)
  expect(later).toBeLessThan(140)
})

test('every offered idea is logged, shown or held back; its first moment is kept; a held-back one is not shown', async () => {
  configureBrain({ holdBack: true })
  const w = fake$({ now: NOW })
  const out: boolean[] = []
  for (let i = 0; i < 20; i++) {
    w.at(NOW + i * 1000)
    out.push((await offerIdea(w.$, { idea }, `s${i}`)) !== null)
  }
  const log = w.lines(`${FDATA}/ideas-2026-12.jsonl`)
  expect(log.length).toBe(20)
  expect(log.map(l => l.shown)).toEqual(out)
  expect(out.filter(x => !x).length).toBeGreaterThan(0)
  expect(out.filter(x => x).length).toBeGreaterThan(10)
  expect(w.store.get('ideaFirstAt')).toEqual({ clear: NOW })
  expect(log[0]).toEqual({ at: NOW, sid: 's0', idea: 'clear', shown: out[0] })
  expect((await readIdeaLog(w.$, NOW - DAY, NOW + DAY)).length).toBe(20)
  // No idea: nothing logged. The test profile holds nothing back.
  expect(await offerIdea(w.$, null, 's')).toBeNull()
  configureBrain({ holdBack: false })
  for (let i = 0; i < 10; i++) expect(await offerIdea(w.$, { idea }, `t${i}`)).not.toBeNull()
  configureBrain({ holdBack: true })
})

test('a log that cannot be written never hides the idea', async () => {
  configureBrain({ holdBack: false })
  const w = fake$({ now: NOW, denyWrite: /ideas-/ })
  expect(await offerIdea(w.$, { idea }, 's')).toEqual({ idea })
  configureBrain({ holdBack: true })
})

test('a paused idea and one whose habit is formed stay quiet; the person\'s own mutes are not changed', async () => {
  const w = fake$({ now: NOW, store: { ideaMutes: ['tests'], brain: { hints: [], ideas: ['clear'], guards: [], habits: ['done'] } } })
  expect((await ideaMutes(w.$)).sort()).toEqual(['clear', 'finish-line', 'tests'])
  expect(w.store.get('ideaMutes')).toEqual(['tests'])
  // A bad flag reads as nothing paused.
  const bad = fake$({ now: NOW, store: { brain: 'nope' } })
  expect(await brainFlagsOf(bad.$)).toEqual({ hints: [], ideas: [], guards: [], habits: [] })
})

test('updateBrain writes profile.json and the brain flag; a broken profile is kept aside and rebuilt', async () => {
  const w = fake$({ now: NOW, files: { [`${FDATA}/profile.json`]: '{broken' } })
  const p = await updateBrain(w.$, nb(), 30)
  expect(p?.createdAt).toBe('2026-12-22')
  expect(w.text(`${FDATA}/profile.broken.json`)).toBe('{broken')
  expect(JSON.parse(w.text(`${FDATA}/profile.json`)!).version).toBe(1)
  expect(w.store.get('brain')).toEqual({ hints: [], ideas: [], guards: [], habits: [] })
  // A second run keeps createdAt.
  w.at(NOW + 3 * DAY)
  expect((await updateBrain(w.$, nb(), 30))?.createdAt).toBe('2026-12-22')
})

test('updateBrain never throws: a profile that cannot be written leaves the session alone', async () => {
  const w = fake$({ now: NOW, denyWrite: /profile/ })
  expect(await updateBrain(w.$, nb(), 30)).not.toBeNull()
  expect(w.logs.some(l => l.includes('profile'))).toBe(true)
})

// ---- 4d: /coach me lessons, held back on the same schedule, logged, scored.
import { offerLesson, readLessonLog } from './ui/lesson'
import type { Lesson } from './lib/lesson'
const lesson = (id: Lesson['id']): Lesson => ({ id, title: id, lines: ['a', 'b', 'c'], link: 'https://code.claude.com/docs/en/costs' })

test('4d: a held-back lesson is logged, and the next one is shown instead', async () => {
  const w = fake$({ now: NOW })
  const shown = await offerLesson(w.$, [lesson('clear'), lesson('compact')], 's1', () => true)
  expect(shown?.id).toBe('compact')
  expect(w.lines(`${FDATA}/lessons-2026-12.jsonl`)).toEqual([
    { at: NOW, sid: 's1', item: 'clear', shown: false },
    { at: NOW, sid: 's1', item: 'compact', shown: true },
  ])
  // Not held: the first is shown, one line.
  const w2 = fake$({ now: NOW })
  expect((await offerLesson(w2.$, [lesson('clear'), lesson('compact')], 's1', () => false))?.id).toBe('clear')
  expect(w2.lines(`${FDATA}/lessons-2026-12.jsonl`)).toEqual([{ at: NOW, sid: 's1', item: 'clear', shown: true }])
  // None: nothing logged.
  const w3 = fake$({ now: NOW })
  expect(await offerLesson(w3.$, [], 's1', () => true)).toBeUndefined()
  expect(w3.text(`${FDATA}/lessons-2026-12.jsonl`)).toBeUndefined()
  // A log that cannot be written never hides the lesson.
  const w4 = fake$({ now: NOW, denyWrite: /lessons-/ })
  expect((await offerLesson(w4.$, [lesson('clear')], 's1', () => false))?.id).toBe('clear')
})

test('4d: the lesson log reads back across months, bad lines skipped; the brain scores lessons from it', async () => {
  const w = fake$({ now: NOW, files: {
    [`${FDATA}/lessons-2026-11.jsonl`]: JSON.stringify({ at: NOW - 30 * DAY, sid: 's', item: 'clear', shown: true }) + '\nnot json\n',
    [`${FDATA}/lessons-2026-12.jsonl`]: JSON.stringify({ at: NOW - DAY, item: 'clear', vote: 1 }) + '\n' + JSON.stringify({ at: NOW - DAY, item: 'nope', shown: true }) + '\n',
  } })
  const log = await readLessonLog(w.$, NOW - 90 * DAY, NOW)
  expect(log).toEqual([{ at: NOW - 30 * DAY, sid: 's', item: 'clear', shown: true }, { at: NOW - DAY, item: 'clear', vote: 1 }])
  // The 90-day lesson log is scored, not only the 30 days of kept turns.
  const p = await updateBrain(w.$, nb(), 7)
  expect(p?.teaching['lesson:all']).toMatchObject({ how: 'tested', shown: 1 })
  expect(p?.ladder?.step.n).toBe(1)
})
