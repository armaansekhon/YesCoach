import { expect, test } from 'claude-code/testing'
import { addKnown, addNote, addWrong, feedbackLines, forget, NONE, parseFeedback, wasWrong } from './lib/feedback'
import { helpFirst } from './ui/guards'
import { mayOffer } from './lib/offer'
import { lessOften, parseSettings } from './lib/settings'
import { parseWay, shortlist, wayText } from './lib/ways'

const base = { feedback: NONE, version: '2.1.358', commands: [] }
const SKILLS = [
  { name: 'pack:systematic-debugging', description: 'Use when a bug or crash keeps coming back, before proposing fixes', source: 'plugin' },
  { name: 'pdf', description: 'Read and fill PDF forms', source: 'user' },
  { name: 'loop', description: 'Run a prompt again and again', source: 'builtin' },
]

test('settings: bad values fall back; Too many steps down and stops at quiet', () => {
  expect(parseSettings({ often: 'loud', ways: 'yes', lessons: false })).toMatchObject({ often: 'normal', ways: true, lessons: false })
  expect(parseSettings(null).review).toBe(true)
  expect([lessOften('more'), lessOften('normal'), lessOften('quiet')]).toEqual(['normal', 'quiet', 'quiet'])
})

test('feedback: scrubbed, blocks only prompts like it, can be forgotten, and bad data reads as none', () => {
  let f = addNote(NONE, 'n1', 1, 'I only test on Android, my key is sk-ant-abcdefghijklmnopqrstuv')
  expect(f.notes[0]!.text).not.toContain('sk-ant')
  f = addWrong(f, { id: 'w1', ts: 2, kind: 'live', draft: 'fix the login box that is not showing', said: 'Check iOS and Android.' })
  expect(wasWrong(f, 'live', 'fix the login box that is not showing up')).toBe(true)
  expect(wasWrong(f, 'live', 'write release notes for the new version')).toBe(false)
  expect(wasWrong(f, 'review', 'fix the login box that is not showing')).toBe(false)
  expect(feedbackLines(f, 'fix the login box').join(' ')).toContain('I only test on Android')
  expect(forget(f, 'w1').wrong).toEqual([])
  expect(parseFeedback({ notes: 'x', wrong: [1, null], known: [{}] })).toEqual(NONE)
  expect(feedbackLines(NONE, 'x')).toEqual([])
})

test('ways: a skill of theirs is offered for its own words, not for everyday ones; nothing for a small ask', () => {
  const ids = (draft: string) => shortlist({ ...base, draft, commands: SKILLS }).map(w => w.id)
  expect(ids('the crash keeps coming back when i open notifications')).toContain('pack:systematic-debugging')
  expect(ids('use the new file and run it')).toEqual([])
  expect(ids('rename the save button to Done')).toEqual([])
})

test('ways: one they know, one that was wrong here, and one too new are not offered', () => {
  const draft = 'keep checking the deploy every 5 minutes'
  const loop = (o: object) => shortlist({ ...base, draft, commands: SKILLS, ...o }).some(w => w.id === 'loop')
  expect(loop({})).toBe(true)
  expect(loop({ version: '2.1.60' })).toBe(false)
  expect(loop({ feedback: addKnown(NONE, { id: 'way:loop', ts: 1, name: 'Loop' }) })).toBe(false)
  expect(loop({ feedback: addWrong(NONE, { id: 'a', ts: 1, kind: 'way:loop', draft, said: 'x' }) })).toBe(false)
})

test('ways: an answer off the list, or not sure enough, is dropped; the wording fits the app', () => {
  const ways = shortlist({ ...base, draft: 'redesign the whole app, the api and the database' })
  expect(parseWay({ way: 'made-up', fit: 3 }, ways, 2)).toBeUndefined()
  expect(parseWay({ way: 'plan', fit: 1 }, ways, 2)).toBeUndefined()
  const plan = parseWay({ way: 'plan', fit: 3, wayWhy: 'It touches three parts' }, ways, 2)!
  expect(wayText(plan, true)).toBe('It touches three parts. Click the mode menu under your message and choose Plan.')
  expect(wayText(plan, false)).toContain('Shift+Tab')
})

test('a lesson: once a day, every third day after 3 ignored, weekly after 6 or on Quiet', () => {
  const now = new Date(2026, 11, 24, 15).getTime()
  const day = 86_400_000
  expect(mayOffer({ at: now - 3_600_000, ignored: 0 }, now, 'normal')).toBe(false)
  expect(mayOffer({ at: now - day, ignored: 2 }, now, 'normal')).toBe(true)
  expect(mayOffer({ at: now - day, ignored: 3 }, now, 'normal')).toBe(false)
  expect(mayOffer({ at: now - 3 * day, ignored: 3 }, now, 'normal')).toBe(true)
  expect(mayOffer({ at: now - 3 * day, ignored: 6 }, now, 'normal')).toBe(false)
  expect(mayOffer({ at: now - day, ignored: 0 }, now, 'quiet')).toBe(false)
})

test('a warning card puts the choice that helps first, sending as it is last', () => {
  expect(helpFirst([{ key: 'send' }, { key: 'trim' }, { key: 'file' }]).map(c => c.key)).toEqual(['trim', 'file', 'send'])
})
