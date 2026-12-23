// The current chat, for understanding a draft (author 2026-12-18, Opus
// second opinion): the last asks and the start of Claude's reply, scrubbed
// and short; dropped on a topic switch.
import { expect, test } from 'claude-code/testing'
import { chatContext } from './lib/chatctx'
import { buildRequest } from './lib/review'
import { buildPack } from './lib/hints/pack'

const ASKS = ['add the rsvp button to the event screen', 'make the rsvp list show attendee avatars']
const REPLY = 'Done: the event screen now has an RSVP button and the attendee list shows avatars.'

test('chat context: kept when the draft points back or shares words; dropped on a topic switch', () => {
  expect(chatContext('test the flow we just built', ASKS, REPLY, { asks: 2, chars: 150, reply: 200 })).toEqual({ asks: ASKS, reply: REPLY })
  expect(chatContext('now check it on android', ASKS, REPLY, { asks: 2, chars: 150, reply: 200 })).not.toBeNull()
  expect(chatContext('the rsvp count is wrong after cancel', ASKS, REPLY, { asks: 2, chars: 150, reply: 200 })).not.toBeNull()
  expect(chatContext('write a DSR for today from the git logs', ASKS, REPLY, { asks: 2, chars: 150, reply: 200 })).toBeNull()
  expect(chatContext('test the flow we just built', [], undefined, { asks: 2, chars: 150, reply: 200 })).toBeNull()
})

test('chat context: short, scrubbed, the newest asks only', () => {
  const c = chatContext('continue with that', ['old ask one', 'old ask two', `set the key sk-ant-api03-${'x'.repeat(40)} and ${'word '.repeat(60)}`], REPLY, { asks: 1, chars: 100, reply: 50 })!
  expect(c.asks.length).toBe(1)
  expect(c.asks[0]).not.toContain('sk-ant-api03')
  expect(Array.from(c.asks[0]!).length).toBeLessThanOrEqual(100)
  expect(Array.from(c.reply!).length).toBeLessThanOrEqual(50)
})

test('?? request: carries the chat for understanding only, and asks for no file mid-chat', () => {
  const r = buildRequest('test the flow we just built', [], [], undefined, { asks: ASKS, reply: REPLY })
  expect(r.prompt).toContain('This chat (to understand the draft')
  expect(r.prompt).toContain('You asked: "make the rsvp list show attendee avatars"')
  expect(r.prompt).toContain(`Claude last said: "${REPLY}"`)
  expect(r.prompt).not.toMatch(/missing here:[^\n]*file or screen/)
  expect(r.system as string).toContain('Use the chat only to understand the draft')
  const none = buildRequest('test the flow we just built', [], [])
  expect(none.prompt).not.toContain('This chat')
})

test('live pack: carries your last ask (short) when the chat context stands', () => {
  const p = buildPack({ marked: 'test the flow we just built', lang: 'en', intent: 'task', asks: 1, busy: false, open: ['shape'], ranked: [], reply: REPLY, asked: ASKS[1], now: 0 } as never)
  expect(p.text).toContain('L0 you last asked: "make the rsvp list show attendee avatars"')
})

test('chat context (I6): one shared everyday word is not the same topic', () => {
  const asks = ['can you fix the code for the rsvp list avatars']
  expect(chatContext('can you write a short DSR from the code changes today', asks, undefined, { asks: 2, chars: 150, reply: 200 })).toBeNull()
  expect(chatContext('the rsvp avatars look blurry on android', asks, undefined, { asks: 2, chars: 150, reply: 200 })).not.toBeNull()
})
