import { expect, test } from 'claude-code/testing'
import { askOf, mayAsk, ownLine, parseLog, withAnswer, type AskLog, type Gap } from './lib/asking'

const G = 'Let people log in with Google.'
const E = 'Let people log in with email and a password.'
const base = {
  readings: [{ label: 'Google', line: G, touches: ['OAuth setup', 'Google button'], quote: '' }, { label: 'Email and password', line: E, touches: ['signup form', 'password reset'], quote: '' }],
  whoKnows: 'person', ifWrong: 'redo', gap: 'behaviour', question: 'How should people log in?',
}
const better = `Add login.\n${G}\nKeep the current pages working.`
const ask = (o: object = {}, draft = 'add login', chat = '', b = better) => askOf({ ...base, ...o }, b, draft, chat, l => !l.includes('deploy'))
const no = (r: ReturnType<typeof ask>) => ('no' in r ? r.no : 'asked')

test('asks when only the person can tell and a wrong guess means a redo', () => {
  expect(ask()).toEqual({ question: 'How should people log in?', gap: 'behaviour', options: [{ label: 'Google', line: G }, { label: 'Email and password', line: E }] })
})

test('stays quiet in every other case', () => {
  expect(no(ask({ readings: [] }))).toBe('one reading')
  expect(no(ask({ readings: [base.readings[0]] }))).toBe('one reading')
  expect(no(ask({ whoKnows: 'code' }))).toContain('can settle it')
  expect(no(ask({ ifWrong: 'tweak' }))).toContain('small fix')
  expect(no(ask({ question: 'Hm' }))).toBe('no clear question')
  expect(no(ask({}, 'yes go ahead'))).toContain('go-ahead')
  expect(no(ask({}, 'how does the login work?'))).toContain('question')
  expect(no(ask({ readings: [{ ...base.readings[0], touches: ['login page'] }, { ...base.readings[1], touches: ['login page'] }] }))).toBe('both lead to the same work')
  expect(no(ask({ readings: [base.readings[0], { ...base.readings[1], line: 'Add email login and deploy it.' }] }))).toContain('may not be shown')
  expect(no(ask({}, 'add login', '', 'Add login.'))).toBe('the guess is not in the prompt')
})

test('a quote settles it only when its words are really in the chat', () => {
  const readings = [{ ...base.readings[0], quote: 'we will use google sign in' }, base.readings[1]]
  expect(no(ask({ readings }, 'add login', 'ok so we will use Google sign in for this'))).toBe('the chat tells which')
  expect(no(ask({ readings }, 'add login', 'nothing about it'))).toBe('asked')
})

test('not often: never twice in a row, one check in four, and a kind they skip twice rests', () => {
  const log = (checks: number, asked: [number, Gap, 'guess' | 'other' | 'skipped'][]): AskLog => ({ checks, asked: asked.map(([at, gap, answer]) => ({ at, gap, answer })) })
  expect(mayAsk(log(5, []), 'goal')).toBe(true)
  expect(mayAsk(log(5, [[4, 'goal', 'other']]), 'look')).toBe(false)
  expect(mayAsk(log(10, [[4, 'goal', 'other'], [8, 'look', 'other']]), 'scope')).toBe(false)
  expect(mayAsk(log(20, [[4, 'goal', 'skipped'], [9, 'goal', 'guess']]), 'goal')).toBe(false)
  expect(mayAsk(log(20, [[4, 'goal', 'skipped'], [9, 'goal', 'guess']]), 'look')).toBe(true)
  expect(mayAsk(log(40, [[4, 'goal', 'skipped'], [9, 'goal', 'guess']]), 'goal')).toBe(true)
  expect(mayAsk(log(20, [[4, 'goal', 'other'], [9, 'goal', 'guess']]), 'goal')).toBe(true)
  expect(parseLog('junk')).toEqual({ checks: 0, asked: [] })
})

test('the answer takes the place of the guess and nothing else', () => {
  const a = ask()
  if (!('question' in a)) throw new Error('no question')
  expect(withAnswer(better, a, E)).toBe(`Add login.\n${E}\nKeep the current pages working.`)
})

test('a few words of their own keep what was asked, and the ask itself', () => {
  const a = ask()
  if (!('question' in a)) throw new Error('no question')
  expect(ownLine(a, 'phone with otp', better, 'add login')).toBe('How should people log in: phone with otp.')
  expect(ownLine(a, 'phone with otp', `${G}\nKeep the pages.`, 'add login')).toBe('add login. How should people log in: phone with otp.')
  expect(ownLine(a, 'Let people log in with a phone number.', better, 'add login')).toBe('Let people log in with a phone number.')
})
