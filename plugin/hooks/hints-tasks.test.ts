import { expect, test } from 'claude-code/testing'
import { refersBack, checklistLine, CHECKLIST, missingFor, missingPieces, NO_WHERE, PIECE, piecesAdded, taskTypeOf, TASK_TYPES } from './lib/hints/tasks'
import { openKinds } from './lib/hints/context'
import { learned, lessonFor, newTeach, noteOwn } from './lib/hints/teach'
import { validateAnswer } from './lib/hints/validate'
import type { Pack } from './lib/hints/pack'
import type { Piece } from './lib/hints/tasks'

test('every type has a checklist and every piece has words', () => {
  expect(TASK_TYPES.length).toBe(11)
  for (const t of TASK_TYPES) {
    expect(CHECKLIST[t].length).toBeGreaterThan(1)
    for (const p of CHECKLIST[t]) expect(PIECE[p].label.startsWith('+ ')).toBe(true)
  }
})

test('the type of task, from the draft (EN and Hinglish)', () => {
  expect(taskTypeOf('create a short brief DSR', false)).toBe('writing')
  expect(taskTypeOf('the login crashes after otp', false)).toBe('debug')
  expect(taskTypeOf('login nahi chal raha', false)).toBe('debug')
  expect(taskTypeOf('review my PR for the chat changes', false)).toBe('review')
  expect(taskTypeOf('how many users signed up last week', true)).toBe('data')
  expect(taskTypeOf('write unit tests for the verify flow', false)).toBe('testing')
  expect(taskTypeOf('deploy the backend to staging', false)).toBe('ops')
  expect(taskTypeOf('make the profile card padding smaller', false)).toBe('ui')
  expect(taskTypeOf('what is the best way to handle offline sync', true)).toBe('planning')
  expect(taskTypeOf('add a resend button to otp', false)).toBe('ui')
  expect(taskTypeOf('add retry logic to the payment api', false)).toBe('code')
  expect(taskTypeOf('how does the matching work', true)).toBe('question')
  expect(taskTypeOf('let us think about next quarter', false)).toBe('general')
})

test('what is missing, for the type', () => {
  expect(missingPieces('create a short brief DSR', 'writing')).toEqual(['format', 'audience', 'source', 'tone'])
  expect(missingPieces('write the DSR for the team from the KB, as bullets, 5 points, simple language', 'writing')).toEqual([])
  expect(missingPieces('the login crashes after otp', 'debug')).toEqual(['error', 'where', 'repro', 'expected', 'platform'])
  expect(missingPieces('the LoginScreen crashes when I tap verify, it should open home', 'debug')).toEqual(['error', 'platform'])
  expect(missingPieces('the LoginScreen crashes on android when I tap verify, it should open home', 'debug')).toEqual(['error'])
  expect(missingPieces('deploy the backend to staging', 'ops')).toEqual(['safety', 'done'])
})

const openFor = (typed: string, question = false) => {
  const type = taskTypeOf(typed, question)
  return openKinds({ typed, intent: question ? 'question' : 'task', hasPath: false, busy: false, hasPaste: false, candidates: 0, finishStat: false, taskType: type, missing: missingPieces(typed, type) })
}

test('opening by task type: writing gets detail help and never "done when"', () => {
  expect(openFor('create a short brief DSR')).toEqual(['shape'])
  expect(openFor('write an email to the client about the delay')).not.toContain('done')
})

test('opening by task type: a debug draft with the error already in it is not asked for it; ops gets safety', () => {
  expect(missingPieces('the login crashes with TypeError: cannot read property token of undefined', 'debug')).not.toContain('error')
  expect(openFor('deploy the backend to staging')).toContain('shape')
  expect(openFor('add retry logic to the payment api')).toContain('done')
})

test('opening by task type: planning opens plan; a question opens shape', () => {
  expect(openFor('what is the best way to handle offline sync', true)).toContain('plan')
  expect(openFor('how does the matching work', true)).toEqual(['shape'])
})

test('validation by type: "done" never fits a writing task; a detail fits any task whose checklist misses one', () => {
  const pack = { text: '', draft: 'create a short brief DSR', lang: 'en', intent: 'task', asks: 1, open: ['done', 'shape'], files: [] } as unknown as Pack
  const ctx = { draft: 'create a short brief DSR', intent: 'task' as const, lang: 'en' as const, busy: false, pack, muted: { kinds: new Set<string>(), pairs: new Set<string>(), wordFile: new Set<string>() }, recent: [], sameDraft: true, existing: new Set<string>(), columns: 100, prefix: '', taskType: 'writing' as const, missing: ['format', 'audience'] as Piece[] }
  const done = validateAnswer({ k: 'done', add: ' — done when the team has read it', why: 'clear end', gain: 2, best: '', adds: [] }, ctx)
  expect('drop' in done && done.drop).toBe('A9')
  const shape = validateAnswer({ k: 'shape', add: ' — for the team, as bullets: done, in progress, blockers', why: 'ready to send', gain: 2, best: '', adds: [] }, ctx)
  expect('ok' in shape).toBe(true)
})

test('teaching per piece: a writing habit the person keeps writing is learned and no longer added', () => {
  let t = newTeach()
  for (const p of ['DSR as bullets for the team', 'email as bullets', 'notes as bullets', 'summary as bullets', 'report as bullets']) t = noteOwn(t, p)
  expect(learned(t)).toContain('format')
  expect(lessonFor(newTeach(), ['audience'])).toBe('lesson: say who will read it, so the words fit them')
})

test('live run: the free checklist line, per type and language', () => {
  expect(checklistLine('writing', ['format', 'audience', 'source', 'tone'], 'en')).toBe('◆ for a better result, add: where to look (KB, code, git) · list, table or short answer · who will read it')
  expect(checklistLine('debug', ['error', 'repro'], 'hinglish')).toBe('◆ behtar jawab ke liye add karo: the exact error · steps to reproduce')
  expect(checklistLine('code', ['done'], 'en')).toBe('◆ for a better result, add: what "done" looks like')
  expect(checklistLine('code', [], 'en')).toBeNull()
})

test('live run: a writing best version is strong by the pieces it adds; a DSR is never offered files', () => {
  expect(piecesAdded('Write a short DSR for the team as bullets from today\'s git commits', 'create a short brief DSR')).toBeGreaterThanOrEqual(2)
  expect(piecesAdded('create a short brief DSR', 'create a short brief DSR')).toBe(0)
  expect(NO_WHERE.has('writing')).toBe(true)
  expect(NO_WHERE.has('code')).toBe(false)
  const open = openKinds({ typed: 'create a short brief DSR', intent: 'task', hasPath: false, busy: false, hasPaste: false, candidates: 4, finishStat: false, taskType: 'writing', missing: ['format', 'audience'] })
  expect(open).not.toContain('where')
})

test('live run 2026-12-18: the free line says what to add in plain words, not labels', () => {
  expect(checklistLine('question', ['depth', 'source', 'format'], 'en')).toBe('◆ for a better answer, add: where to look (KB, code, git) · overview or detail · list, table or short answer')
})

test('live run 2026-12-18: mid-chat, a draft that points back at the work just done needs no file — the chat has it; "mobiel" names the platform', () => {
  for (const t of ['we need to test the cuurent flow that we recently implimented in the mobiel side', 'test what we just built', 'abhi jo humne banaya usko test karo', 'test the same flow as above'])
    expect(refersBack(t)).toBe(true)
  expect(refersBack('test the login screen')).toBe(false)
  expect(missingPieces('we need to test the cuurent flow that we recently implimented in the mobiel side', 'testing')).not.toContain('platform')
})

// Hint study 2026-12-18: 1,900 real prompts. Drafts in the same style
// (paraphrased): no capitals, typos, fillers first, the ask in the middle.
test('study: what kind of task — natural symptoms are bugs, a question about code is a question, typo\'d verbs still ask for a change', () => {
  for (const t of ['i still cant see the read receipts here', 'the app says something went wrong after i tap save', 'the card breaks when i press join twice',
    'the banner was not getting selected when i tap it', 'the progress bar is wrong i did every step and it still shows 40%', "didn't see the new filters on my phone",
    'lets find where the sync is going wrong from the client side'])
    expect(taskTypeOf(t, false)).toBe('debug')
  // "no issue" is no bug.
  expect(taskTypeOf('no issue with login now lets move to the search', false)).not.toBe('debug')
  expect(taskTypeOf('leave it as is no issue there', false)).not.toBe('debug')
  // A question about code (not a request) is a question.
  expect(taskTypeOf('is this a small fix or a big change ?', true)).toBe('question')
  expect(taskTypeOf('are we ready to merge the cache work into develop ?', true)).toBe('question')
  expect(taskTypeOf('any update on that ?', true)).toBe('question')
  // Typo'd verbs still ask for a change; a shareable build is ops.
  expect(taskTypeOf('we need to implemnt the checkout flow in the app', false)).toBe('code')
  expect(taskTypeOf('make me a shareable ios build of the beta branch', false)).toBe('ops')
  expect(taskTypeOf('i need a simple document that explains this setup to a new teammate', false)).toBe('writing')
})

test('study: mid-chat, a draft whose "it"/"this" points at the chat is never asked for a file; a new chat still is', () => {
  expect(missingFor('can we add more smoothness to it like a soft fade', 'ui', true)).not.toContain('where')
  expect(missingFor('can we add more smoothness to it like a soft fade', 'ui', false)).toContain('where')
  expect(missingFor('add a fade to the profile card', 'ui', true)).toContain('where')
  // Where is opened only when the checklist misses it.
  const open = openKinds({ typed: 'can we add more smoothness to it like a soft fade', intent: 'task', hasPath: false, busy: false, hasPaste: false, candidates: 3, finishStat: false, taskType: 'ui', missing: missingFor('can we add more smoothness to it like a soft fade', 'ui', true) })
  expect(open).not.toContain('where')
})
