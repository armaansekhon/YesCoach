// Plan 2e fix wave (final-review-2e.md Important #1–#5): the task type from
// real sentences, the pieces a draft really has, the calls a draft opens, the
// pieces a best version may claim, and the type rules on the best version.
import { expect, test } from 'claude-code/testing'
import { missingPieces, piecesIn, taskTypeOf } from './lib/hints/tasks'
import type { Piece, TaskType } from './lib/hints/tasks'
import { openKinds } from './lib/hints/context'
import { addsThatFit, validateBest } from './lib/hints/validate'
import { SYSTEM_V4 } from './lib/hints/pack'
import type { Pack } from './lib/hints/pack'

// #1: real sentences (EN + Hinglish), the review's misfires included.
const TYPES: [string, TaskType, boolean?][] = [
  ['add a POST endpoint for users', 'code'],
  ['add a reply button to comments', 'ui'],
  ['make the summary card bigger', 'ui'],
  ['change the toast message text', 'ui'],
  ['add push notifications to the app', 'code'],
  ['merge these two helper functions', 'code'],
  ['add error handling to the payment api', 'code'],
  ['fix the dashboard layout', 'ui'],
  ['write a DSR from the git logs', 'writing'],
  ['write an email to the qa team', 'writing'],
  ['write a report on the outage', 'writing'],
  ['create a short brief DSR', 'writing'],
  ['the login crashes after otp', 'debug'],
  ['login nahi chal raha', 'debug'],
  ['deploy the backend to staging', 'ops'],
  ['review my PR', 'review'],
  ['how many users signed up last week', 'data', true],
  ['make a dsr', 'writing'],
  ['client ke liye ek email likho delay ke baare mein', 'writing'],
  ['aaj ka DSR bana do', 'writing'],
  ['draft a message to the client about the delay', 'writing'],
  ['summarize the meeting notes for the team', 'writing'],
  ['write release notes for v2', 'writing'],
  ['the app shows a blank screen after login', 'debug'],
  ['payment page is broken on ios', 'debug'],
  ['checkout fails with a 500', 'debug'],
  ['isko theek karo, crash ho raha hai', 'debug'],
  ['write unit tests for the verify flow', 'testing'],
  ['test likho verify flow ke liye', 'testing'],
  ['merge my branch into main', 'ops'],
  ['push my changes to the remote', 'ops'],
  ['staging pe deploy karo', 'ops'],
  ['PR review karo', 'review'],
  ['check the logs for 500 errors since monday', 'data'],
  ['write a sql query for active users', 'data'],
  ['kitne users ne kal signup kiya', 'data', true],
  ['make the profile card padding smaller', 'ui'],
  ['button ka color change karo', 'ui'],
  ['add retry logic to the payment api', 'code'],
  ['refactor the auth service', 'code'],
  ['is function ko refactor karo', 'code'],
  ['add logs to the payment flow', 'code'],
  ['add email validation to signup', 'code'],
  ['rename the user model to account', 'code'],
  ['what is the best way to handle offline sync', 'planning', true],
  ['ok so now we need to impliment the payemnt integration first we need to do the reaseach how we can integrate the payemwnt process in the app', 'planning'],
  ['research how to add stripe to the app', 'planning'],
  ['pehle research karo payment kaise integrate kare', 'planning'],
  ['how does the matching work', 'question', true],
  ['let us think about next quarter', 'general'],
]

test('#1: the type of task, from real sentences (EN + Hinglish)', () => {
  const wrong = TYPES.filter(([s, t, q]) => taskTypeOf(s, q === true) !== t).map(([s, t, q]) => `${s} → ${taskTypeOf(s, q === true)} (want ${t})`)
  expect(wrong).toEqual([])
  expect(TYPES.length).toBeGreaterThanOrEqual(30)
})

// #2: what the draft has, only when it really says it.
const has = (t: string, p: Piece) => piecesIn(t).includes(p)
test('#2 error: describing an error is not pasting it', () => {
  expect(has('the login shows an error when I tap verify', 'error')).toBe(false)
  expect(has('the error handling is wrong somewhere here', 'error')).toBe(false)
  expect(has('login crashes with TypeError: cannot read property token of undefined', 'error')).toBe(true)
  expect(has('it fails, Error: connect ECONNREFUSED 127.0.0.1', 'error')).toBe(true)
  expect(has('verify breaks: `token is null`', 'error')).toBe(true)
  expect(has('it throws\n    at verify (src/auth.ts:42:7)', 'error')).toBe(true)
  expect(has('the toast says "something went wrong"', 'error')).toBe(true)
})

test('#2 scope: only/without/don\'t touch/leave X alone, not "just" or "bas"', () => {
  expect(has('just fix it', 'scope')).toBe(false)
  expect(has('bas itna karo', 'scope')).toBe(false)
  expect(has('leave the page now', 'scope')).toBe(false)
  expect(has('change only the header', 'scope')).toBe(true)
  expect(has('fix it without new packages', 'scope')).toBe(true)
  expect(has("don't touch the api", 'scope')).toBe(true)
  expect(has('leave the footer alone', 'scope')).toBe(true)
  expect(has('sirf header badlo', 'scope')).toBe(true)
})

test('#2 env: staging/prod/dev server/a branch name, not bare main or local', () => {
  expect(has('deploy the main api', 'env')).toBe(false)
  expect(has('keep it in local state', 'env')).toBe(false)
  expect(has('fix the main screen', 'env')).toBe(false)
  expect(has('deploy the backend to staging', 'env')).toBe(true)
  expect(has('run it on prod', 'env')).toBe(true)
  expect(has('restart the dev server', 'env')).toBe(true)
  expect(has('push to main', 'env')).toBe(true)
  expect(has('merge branch feature/otp-retry', 'env')).toBe(true)
})

test('#2 where: not "the screen", not platform names or pairs', () => {
  expect(has('fix the screen', 'where')).toBe(false)
  expect(has('check it on iOS/Android', 'where')).toBe(false)
  expect(has('add and/or remove items', 'where')).toBe(false)
  expect(has('sync it with GitHub and YouTube', 'where')).toBe(false)
  expect(has('fix the login screen', 'where')).toBe(true)
  expect(has('fix the LoginScreen', 'where')).toBe(true)
  expect(has('fix src/auth/login.ts', 'where')).toBe(true)
  expect(has('check @src/app', 'where')).toBe(true)
})

test('#2 others: format, states, criteria, range need the real thing', () => {
  expect(has('add a column to the users table', 'format')).toBe(false)
  expect(has('at this point it is slow', 'format')).toBe(false)
  expect(has('write it as bullets', 'format')).toBe(true)
  expect(has('move the token into redux state', 'states')).toBe(false)
  expect(has('add an empty state and a loading spinner', 'states')).toBe(true)
  expect(has('make the green button bigger', 'criteria')).toBe(false)
  expect(has('all tests should pass', 'criteria')).toBe(true)
  expect(has('since it is slow, cache it', 'range')).toBe(false)
  expect(has('add space between the cards', 'range')).toBe(false)
  expect(has('signups since monday', 'range')).toBe(true)
})

test('#2 Hinglish: audience, source and tone', () => {
  expect(has('team ke liye DSR bana do', 'audience')).toBe(true)
  expect(has('client ko email likho', 'audience')).toBe(true)
  expect(has('KB se DSR bana do', 'source')).toBe(true)
  expect(has('git se aaj ka DSR', 'source')).toBe(true)
  expect(has('logs se summary do', 'source')).toBe(true)
  expect(has('email simple rakhna', 'tone')).toBe(true)
  expect(has('formal tone mein likho', 'tone')).toBe(true)
  expect(missingPieces('team ke liye KB se DSR bana do, simple bhasha mein', 'writing')).toEqual(['format', 'length'])
})

// #3: a call opens only for the type's top two missing pieces.
const openFor = (typed: string, question = false, extra: Partial<Parameters<typeof openKinds>[0]> = {}) => {
  const type = taskTypeOf(typed, question)
  return openKinds({ typed, intent: question ? 'question' : 'task', hasPath: false, busy: false, hasPaste: false, candidates: 0, finishStat: false, taskType: type, missing: missingPieces(typed, type), ...extra })
}

test('#3: a typical vague 3-word draft opens at most one kind', () => {
  for (const d of ['make a dsr', 'fix the login', 'improve the app', 'the login crashes', 'deploy the backend', 'plan the sprint']) {
    expect(openFor(d).length).toBeLessThanOrEqual(1)
  }
})

test('#3: goal alone never opens plan; the old SCOPE / 12-word rule still does', () => {
  expect(openFor('improve the app')).not.toContain('plan')
  expect(openFor('let us think about next quarter')).not.toContain('plan')
  expect(openFor('refactor the whole auth flow')).toContain('plan')
})

test('#3: only the top two missing pieces open; code keeps v4', () => {
  // ops misses env, safety, done: env and safety are details (shape), done is third.
  expect(openFor('deploy the backend')).toEqual(['shape'])
  // code: v4 — done for a task, where from candidates; scope and platform open nothing.
  expect(openFor('fix the login in the LoginScreen, done when it opens')).toEqual([])
  expect(openFor('fix the login', false, { candidates: 2 })).toEqual(['where', 'done'])
})

// #4: adds only name missing pieces (plus the general shape/plan/steps).
test('#4: adds keep only missing pieces; the answer is not rejected', () => {
  expect(addsThatFit(['where', 'scope', 'done', 'plan'], ['where', 'done'])).toEqual(['where', 'done', 'plan'])
  expect(addsThatFit(['format'], ['audience'])).toEqual([])
})

test('#4: the SYSTEM examples label a file "where" and show TYPE · MISSING; one is writing', () => {
  const examples = SYSTEM_V4.slice(SYSTEM_V4.indexOf('Examples'))
  expect(examples).not.toContain('"scope"')
  expect(examples.match(/TYPE \w+ · MISSING /g)?.length).toBe(3)
  expect(examples).toContain('TYPE writing')
  expect(examples).toMatch(/\{F1\}[^\n]*"adds":\["where"/)
})

// #5: the type rules on the best version.
const PACK = { text: '', draft: '', lang: 'en', intent: 'task', asks: 1, open: ['shape'], lossy: false, files: [{ id: 'F1', path: 'src/dsr/notes.md', tail: 'dsr/notes.md', why: '', share: 1, lastTurn: true }] } as unknown as Pack
const NO_MUTES = { kinds: new Set<string>(), pairs: new Set<string>(), wordFile: new Set<string>() }
const B = (best: string, draft: string, taskType: TaskType) => validateBest(best, { draft, lang: 'en', pack: PACK, gain: 3, existing: new Set(['F1']), muted: NO_MUTES, taskType })

test('#5: a writing best version never ends "done when" (NO_DONE): the sentence is cut, the rest stands (live run 2026-12-18)', () => {
  expect(B('Create a short DSR for the team as bullets. Done when the team has read it.', 'create a short brief DSR', 'writing')).toEqual({ ok: 'Create a short DSR for the team as bullets.', cut: ['B-type'] })
  expect(B('Done when the team has read it.', 'create a short brief DSR', 'writing')).toEqual({ drop: 'B-type' })
  expect(B('Create a short DSR for the team, as bullets: done, in progress, blockers.', 'create a short brief DSR', 'writing')).toEqual({ ok: 'Create a short DSR for the team, as bullets: done, in progress, blockers.' })
})

test('#5 (live run 2026-12-18): a file-less type may name a real file as its source', () => {
  expect(B('Create a short DSR for the team from {F1}, as bullets.', 'create a short brief DSR', 'writing')).toEqual({ ok: 'Create a short DSR for the team from @src/dsr/notes.md, as bullets.' })
  expect(B('List the backend tasks left to do, from {F1}, as a short list with status.', 'what are the backend tasks left to do ?', 'question')).toEqual({ ok: 'List the backend tasks left to do, from @src/dsr/notes.md, as a short list with status.' })
  // A code task may still name the file.
  expect('ok' in B('Fix the login bug in {F1}, done when the login opens home.', 'fix the login bug', 'code')).toBe(true)
})

test('live run 2026-12-18: a rewrite in other words of the same root is the same ask (verify → verification, kb → knowledge base, where → find)', () => {
  const ok = (best: string) => validateBest(best, { draft: 'where is the verify modules in this kb', lang: 'en', pack: { ...PACK, files: [] } as Pack, gain: 2, existing: new Set(), muted: NO_MUTES, taskType: 'question' })
  expect('ok' in ok('Locate the verification module files in this knowledge base and list their paths.')).toBe(true)
  expect(ok('Write a new login screen with a dark theme.')).toEqual({ drop: 'B-intent' })
})
