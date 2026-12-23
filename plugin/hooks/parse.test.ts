import { expect, test } from 'claude-code/testing'
import { parseLine } from './lib/parse'

const base = { timestamp: '2026-01-01T00:00:00Z', sessionId: 's1' }
const line = (o: Record<string, unknown>) => JSON.stringify({ ...base, ...o })
const user = (content: unknown, extra: Record<string, unknown> = {}) =>
  line({ type: 'user', message: { role: 'user', content }, ...extra })

test('user prompt becomes a prompt event', () => {
  expect(parseLine(user('fix the bug'), false)).toEqual([
    { kind: 'prompt', ts: base.timestamp, sessionId: 's1', text: 'fix the bug' },
  ])
})
test('text blocks are joined', () => {
  const l = user([{ type: 'text', text: 'a' }, { type: 'image', source: {} }, { type: 'text', text: 'b' }])
  const r = parseLine(l, false)
  // 4d: the picture is a mark after the prompt.
  expect(r.map(e => e.kind)).toEqual(['prompt', 'mark'])
  expect(r[0]?.kind === 'prompt' && r[0].text).toBe('a\nb')
})
test('meta line is ignored', () => {
  expect(parseLine(user('hello', { isMeta: true }), false)).toEqual([])
})
test('command wrappers and continuation text are not prompts (4d: a command is a mark)', () => {
  expect(parseLine(user('<command-name>/x</command-name>'), false).map(e => e.kind)).toEqual(['mark'])
  expect(parseLine(user('This session is being continued from...'), false)).toEqual([])
  expect(parseLine(user('Caveat: messages below'), false)).toEqual([])
})
test('tool result line is not a prompt', () => {
  const l = user([{ type: 'tool_result', tool_use_id: 't', content: 'ok' }, { type: 'text', text: 'x' }])
  expect(parseLine(l, false)).toEqual([])
})
test('compact summary becomes compact', () => {
  expect(parseLine(user('summary...', { isCompactSummary: true }), false)).toEqual([
    { kind: 'compact', ts: base.timestamp, sessionId: 's1' },
  ])
})
test('assistant line gives reply plus tools', () => {
  const l = line({
    type: 'assistant',
    message: {
      model: 'm1',
      usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 300, cache_creation_input_tokens: 4 },
      content: [
        { type: 'text', text: 'ok' },
        { type: 'tool_use', name: 'Edit', input: { file_path: 'a' } },
        { type: 'tool_use', name: 'Bash', input: { command: 'ls' } },
      ],
    },
  })
  expect(parseLine(l, false)).toEqual([
    { kind: 'reply', ts: base.timestamp, sessionId: 's1', usage: { input: 1, output: 2, cacheRead: 300, cacheCreate: 4 }, model: 'm1' },
    { kind: 'tool', ts: base.timestamp, sessionId: 's1', name: 'Edit', input: { file_path: 'a' } },
    { kind: 'tool', ts: base.timestamp, sessionId: 's1', name: 'Bash', input: { command: 'ls' } },
  ])
})
test('missing usage fields count as 0', () => {
  const l = line({ type: 'assistant', message: { model: 'm', usage: { output_tokens: 5 }, content: [] } })
  const r = parseLine(l, false)
  expect(r[0]?.kind === 'reply' && r[0].usage).toEqual({ input: 0, output: 5, cacheRead: 0, cacheCreate: 0 })
})
test('interrupt', () => {
  expect(parseLine(user([{ type: 'text', text: '[Request interrupted by user]' }]), false)).toEqual([
    { kind: 'interrupt', ts: base.timestamp, sessionId: 's1' },
  ])
})
test('subagent user line produces no prompt', () => {
  expect(parseLine(user('do a thing'), true)).toEqual([])
})
test('bad json gives nothing', () => {
  expect(parseLine('{not json', false)).toEqual([])
})
test('Hindi prompt keeps exact text', () => {
  const r = parseLine(user('इस बटन को ठीक करो'), false)
  expect(r[0]?.kind === 'prompt' && r[0].text).toBe('इस बटन को ठीक करो')
})

test('only human-origin lines are prompts', () => {
  expect(parseLine(user('hi', { origin: { kind: 'human' } }), false).length).toBe(1)
  expect(parseLine(user('hi', { origin: { kind: 'peer' } }), false)).toEqual([])
  expect(parseLine(user('hi', { origin: { kind: 'task-notification' } }), false)).toEqual([])
})
test('interrupt still counts with non-human origin', () => {
  expect(parseLine(user('[Request interrupted by user]', { origin: { kind: 'peer' } }), false).length).toBe(1)
})
test('whitespace-only text is not a prompt', () => {
  expect(parseLine(user('  \n '), false)).toEqual([])
})
test('non-object tool input becomes empty object', () => {
  const l = line({ type: 'assistant', message: { model: 'm', usage: {}, content: [{ type: 'tool_use', name: 'X', input: 'str' }] } })
  const r = parseLine(l, false)
  expect(r[1]?.kind === 'tool' && r[1].input).toEqual({})
})

test('reply carries the message id and request id when present', () => {
  const l = line({ type: 'assistant', requestId: 'req_1', message: { id: 'msg_1', model: 'm', usage: { output_tokens: 1 }, content: [] } })
  const r = parseLine(l, false)
  expect(r[0]?.kind === 'reply' && r[0].messageId).toBe('msg_1')
  expect(r[0]?.kind === 'reply' && r[0].requestId).toBe('req_1')
})

// What a plugin's prompt.submit context may look like on disk: the API says it
// is "fenced in the user turn", one block after the prompt as typed, and a
// plugin's note is stored as a `plugin_note` attachment. None of it is ever
// the person's prompt, so ingest never counts it.
const ABOUT = 'The user runs yescoach, a local coaching plugin. Its brief (above the input) ...'
test('a plugin-added context row is never counted as a prompt, in any shape it may be stored', () => {
  const fenced = `<system-reminder>\n${ABOUT}\n</system-reminder>`
  // A block after the prompt, in the prompt's own row: the prompt alone counts.
  const same = parseLine(user([{ type: 'text', text: 'what is yescoach?' }, { type: 'text', text: fenced }]), false)
  expect(same).toEqual([{ kind: 'prompt', ts: base.timestamp, sessionId: 's1', text: 'what is yescoach?' }])
  // The same, as one string.
  const joined = parseLine(user(`what is yescoach?\n\n${fenced}`), false)
  expect(joined).toEqual([{ kind: 'prompt', ts: base.timestamp, sessionId: 's1', text: 'what is yescoach?' }])
  // A row of its own: a meta user row, a fenced user row, an attachment row.
  expect(parseLine(user([{ type: 'text', text: fenced }], { isMeta: true }), false)).toEqual([])
  expect(parseLine(user([{ type: 'text', text: fenced }]), false)).toEqual([])
  expect(parseLine(user(fenced), false)).toEqual([])
  expect(parseLine(line({ type: 'attachment', attachment: { type: 'plugin_note', plugin: 'yescoach', content: ABOUT } }), false)).toEqual([])
})

test('a reminder tag pasted inside a prompt keeps all its text; only a trailing fenced block is left out', () => {
  const pasted = 'why does this log say <system-reminder>stale cache</system-reminder> and then crash at boot?'
  expect(parseLine(user(pasted), false)).toEqual([{ kind: 'prompt', ts: base.timestamp, sessionId: 's1', text: pasted }])
  const opened = 'the build prints <system-reminder> and stops, why'
  expect(parseLine(user([{ type: 'text', text: opened }]), false)).toEqual([{ kind: 'prompt', ts: base.timestamp, sessionId: 's1', text: opened }])
  const trailing = `${pasted}\n\n<system-reminder>\nplugin note\n</system-reminder>`
  expect(parseLine(user(trailing), false)).toEqual([{ kind: 'prompt', ts: base.timestamp, sessionId: 's1', text: pasted }])
})
