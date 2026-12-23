import { expect, test } from 'claude-code/testing'
import { askWhat, concreteAdds, goAheadLine, vagueFinish } from './lib/hints/concrete'

test('a finish line with nothing you can see or check is filler', () => {
  expect(vagueFinish('Done tab hai jab yeh sahi se chale.')).toBe(true)
  expect(vagueFinish(' — done when it works properly')).toBe(true)
  expect(vagueFinish(' — jab sahi chale tab done')).toBe(true)
  expect(vagueFinish(' — done when the badge shows after rating')).toBe(false)
  expect(vagueFinish(' — done when VerifyCard.test.ts passes')).toBe(false)
  expect(vagueFinish(' in {F1}')).toBe(false)
})

test('real facts a best version adds beyond the draft: slots, platforms, a test, an answer size, a plan', () => {
  expect(concreteAdds('Fix the badge in {F1}. Check iOS and Android. Done when it shows after rating.', 'fix the badge')).toBe(3)
  expect(concreteAdds('Isko theek karo abhi. Done tab hai jab yeh sahi se chale.', 'isko theek karo abhi')).toBe(0)
  expect(concreteAdds('What is in today\'s DSR? List each item in one line.', 'what is today dsr')).toBe(1)
})

test('isko = ? — asked naturally in their language, with the consequence and recent files', () => {
  expect(askWhat({ typed: 'isko theek karo abhi', lang: 'hinglish', hasPath: false, known: false, recent: ['rating/VerifyCard.tsx', 'chat/ChatScreen.tsx'] }))
    .toBe('◆ isko = ? screen ya file ka naam do (@ se chuno) — warna Claude andaza lagayega aur galat jagah badal sakta hai\n    recent: VerifyCard.tsx · ChatScreen.tsx')
  expect(askWhat({ typed: 'fix it now', lang: 'en', hasPath: false, known: false, recent: [] }))
    .toBe('◆ "it" = ? name the screen or file (type @) — otherwise Claude guesses and may change the wrong thing')
  expect(askWhat({ typed: 'fix it now', lang: 'en', hasPath: false, known: true, recent: [] })).toBeNull()
  expect(askWhat({ typed: 'fix the verify badge', lang: 'en', hasPath: false, known: false, recent: [] })).toBeNull()
  expect(askWhat({ typed: 'fix it in @src/a.ts', lang: 'en', hasPath: true, known: false, recent: [] })).toBeNull()
})

test('a go-ahead ("continue") speaks only when it matters: a long chat, or Claude asked something', () => {
  expect(goAheadLine({ typed: 'continue', lang: 'en', fill: 64, lastReply: 'Done with step 1.' }))
    .toBe('◆ chat is 64% full — "continue" re-reads all of it · /compact first, or start fresh for new work')
  expect(goAheadLine({ typed: 'kar do', lang: 'hinglish', fill: 70, lastReply: undefined }))
    .toBe('◆ chat 70% bhar chuka hai — "kar do" pura chat dobara padhega · pehle /compact, ya naye kaam ke liye fresh chat')
  expect(goAheadLine({ typed: 'yes', lang: 'en', fill: 20, lastReply: 'Should I go ahead with the staging check and the meet-up fix list?' }))
    .toBe('◆ Claude asked: "Should I go ahead with the staging check and the meet-up fix list?" — say which, so it doesn\'t guess')
  expect(goAheadLine({ typed: 'continue', lang: 'en', fill: 20, lastReply: 'Done with step 1.' })).toBeNull()
})

test('a go-ahead in a brand-new chat: nothing to continue yet', () => {
  expect(goAheadLine({ typed: 'continue', lang: 'en', fill: 3, lastReply: undefined, fresh: true }))
    .toBe('◆ new chat — there\'s nothing to "continue" yet · say what to work on, or Claude will guess')
  expect(goAheadLine({ typed: 'kar do', lang: 'hinglish', fill: 3, lastReply: undefined, fresh: true }))
    .toBe('◆ naya chat hai — "kar do" ke liye abhi kuch nahi hai · batao kis kaam pe aage badhna hai, warna Claude andaza lagayega')
})

test('live run 2026-12-18: recent files show by name only, never a helper worktree copy', () => {
  const line = askWhat({ typed: 'in this module fix the entire flow', lang: 'en', hasPath: false, known: false, recent: ['app/.claude/worktrees/agent-a07/src/PhotoMenuSheet.tsx', 'kb/sessions/2026-12-17-meetup-journey-plan.md', 'src/screens/app/CommunityAdminsScreen/PhotoMenuSheet.tsx'] })
  expect(line!.split('\n')[1]).toBe('    recent: 2026-12-17-meetup-journey-plan.md · PhotoMenuSheet.tsx')
})

test('live run 2026-12-18: "this week" / "is hafte" is a time, not a thing to name', () => {
  for (const typed of ['how much work is left for the backend this week', 'what changed this morning', 'ye hafte kitna kaam bacha hai'])
    expect(askWhat({ typed, lang: 'en', hasPath: false, known: false, recent: [] })).toBeNull()
  expect(askWhat({ typed: 'fix this module flow', lang: 'en', hasPath: false, known: false, recent: [] })).not.toBeNull()
})

test('live run 2026-12-18: "this kb" / "this repo" is the place you are in; a question is warned about the wrong place, not a wrong change', () => {
  for (const typed of ['where is the verify modules in this kb', 'how is auth done in this repo', 'what does this project use for tests'])
    expect(askWhat({ typed, lang: 'en', hasPath: false, known: false, recent: [], question: true })).toBeNull()
  expect(askWhat({ typed: 'what does this do', lang: 'en', hasPath: false, known: false, recent: [], question: true })).toBe('◆ "this" = ? name the screen or file (type @) — otherwise Claude may look in the wrong place')
})

test('live run 2026-12-18: "it" after the thing is named in the same draft is resolved; a long run-on draft is the AI\'s to judge', () => {
  const q = (typed: string) => askWhat({ typed, lang: 'en', hasPath: false, known: false, recent: [] })
  expect(q('ok so we need to integrate the subscription in the app but first we need to check the kb as well also we need research about it first how we are going to impliment it')).toBeNull()
  expect(q('the header is broken, fix it')).toBeNull()
  expect(q('payment flow mein bug hai, isko theek karo')).toBeNull()
  expect(q('fix it now')).not.toBeNull()
  expect(q('isko theek karo abhi')).not.toBeNull()
  expect(q('in this module fix the entire flow')).not.toBeNull()
})
