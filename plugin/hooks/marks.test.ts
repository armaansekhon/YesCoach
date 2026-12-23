// 4d: what ingest keeps for the ladder — names only, never words. Line shapes
// follow Claude Code's transcripts (checked on real ones, aggregates only:
// .superpowers/sdd/2026-12-22-yescoach-4d-ladder/detector-study.md); every
// text here is made up.
import { expect, test } from 'claude-code/testing'
import { parseLine } from './lib/parse'
import { buildTurns, toolNames } from './lib/turns'
import type { TranscriptEvent } from './lib/types'

const TS = '2026-01-01T00:00:00Z'
const line = (o: Record<string, unknown>) => JSON.stringify({ timestamp: TS, sessionId: 's1', ...o })
const user = (content: unknown, extra: Record<string, unknown> = {}) => line({ type: 'user', message: { role: 'user', content }, ...extra })
const marks = (l: string) => parseLine(l, false).flatMap(e => (e.kind === 'mark' ? [e.name] : []))

test('4d: a slash command is a mark by its name; any other command is /custom; its arguments are never kept', () => {
  expect(parseLine(user('<command-name>/clear</command-name>\n<command-message>clear</command-message>\n<command-args></command-args>'), false))
    .toEqual([{ kind: 'mark', ts: TS, sessionId: 's1', name: '/clear' }])
  // The message can come first.
  expect(marks(user('<command-message>compact</command-message>\n<command-name>/compact</command-name>\n<command-args>keep the api notes</command-args>'))).toEqual(['/compact'])
  for (const n of ['/rewind', '/model', '/loop', '/schedule', '/mcp']) expect(marks(user(`<command-name>${n}</command-name>`))).toEqual([n])
  // A skill or a plugin's command: kept as /custom, never by its name.
  const custom = parseLine(user('<command-name>/my-team:deploy-notes</command-name>\n<command-args>secret project words</command-args>'), false)
  expect(custom).toEqual([{ kind: 'mark', ts: TS, sessionId: 's1', name: '/custom' }])
  expect(JSON.stringify(custom)).not.toContain('deploy')
  expect(JSON.stringify(custom)).not.toContain('secret')
  // Other built-ins are not a skill of theirs: no mark (seen in real transcripts).
  for (const n of ['/login', '/help', '/coach']) expect(marks(user(`<command-name>${n}</command-name>`))).toEqual([])
  // Still never a prompt.
  expect(parseLine(user('<command-name>/x</command-name>'), false).some(e => e.kind === 'prompt')).toBe(false)
  // Its printed output is not a command.
  expect(parseLine(user('<local-command-stdout>Set model to x</local-command-stdout>'), false)).toEqual([])
})

test('4d: a pasted picture, plan mode, a worktree folder, a CLAUDE.md read and a compact you asked for are marks', () => {
  // A picture with the prompt: the prompt, then its mark.
  const pic = parseLine(user([{ type: 'text', text: 'make it look like this [Image #1]' }, { type: 'image', source: {} }]), false)
  expect(pic.map(e => e.kind)).toEqual(['prompt', 'mark'])
  expect(marks(user([{ type: 'text', text: 'a' }, { type: 'image', source: {} }]))).toEqual(['image'])
  // A tool result with a picture is not the person's.
  expect(marks(user([{ type: 'tool_result', tool_use_id: 't', content: [{ type: 'image' }] }]))).toEqual([])
  // Plan mode, on the prompt line or as its own line (which has no time).
  expect(marks(user('plan the move', { permissionMode: 'plan' }))).toEqual(['plan'])
  expect(marks(user('go', { permissionMode: 'auto' }))).toEqual([])
  expect(parseLine(JSON.stringify({ type: 'permission-mode', permissionMode: 'plan', sessionId: 's1' }), false))
    .toEqual([{ kind: 'mark', ts: '', sessionId: 's1', name: 'plan' }])
  // A worktree: the prompt's folder, or the chat's worktree line.
  expect(marks(user('fix it', { cwd: '/work/app/.claude/worktrees/fix-login' }))).toEqual(['worktree'])
  expect(marks(user('fix it', { cwd: '/work/app' }))).toEqual([])
  expect(parseLine(JSON.stringify({ type: 'worktree-state', sessionId: 's1', worktreeSession: { worktreePath: '/w/x', worktreeName: 'x' } }), false).map(e => e.kind === 'mark' && e.name)).toEqual(['worktree'])
  expect(parseLine(JSON.stringify({ type: 'worktree-state', sessionId: 's1', worktreeSession: null }), false)).toEqual([])
  // CLAUDE.md read: a nested one, or the project's; auto memory is not theirs.
  expect(marks(line({ type: 'attachment', attachment: { type: 'nested_memory', path: '/work/app/src/CLAUDE.md', content: 'rules' } }))).toEqual(['claude-md'])
  expect(marks(line({ type: 'attachment', attachment: { type: 'instructions', files: [{ path: '/work/app/CLAUDE.md', type: 'Project', content: 'x' }] } }))).toEqual(['claude-md'])
  expect(marks(line({ type: 'attachment', attachment: { type: 'instructions', files: [{ path: '/m/MEMORY.md', type: 'AutoMem', content: 'x' }] } }))).toEqual([])
  expect(marks(line({ type: 'attachment', attachment: { type: 'hook_success', hookName: 'SessionStart:startup' } }))).toEqual([])
  // A compact the person asked for (the automatic one is not theirs).
  expect(marks(line({ type: 'system', subtype: 'compact_boundary', compactMetadata: { trigger: 'manual' } }))).toEqual(['/compact'])
  expect(marks(line({ type: 'system', subtype: 'compact_boundary', compactMetadata: { trigger: 'auto' } }))).toEqual([])
  // Never from a helper's own file.
  expect(parseLine(user('<command-name>/clear</command-name>'), true)).toEqual([])
})

test('4d: a helper given its own model, and the loop and schedule skills, are tool markers', () => {
  expect(toolNames([{ name: 'Agent', input: { model: 'haiku', prompt: 'x' } }])).toEqual(['Agent', 'Agent:model'])
  expect(toolNames([{ name: 'Agent', input: { prompt: 'x' } }])).toEqual(['Agent'])
  expect(toolNames([{ name: 'Skill', input: { skill: 'loop' } }])).toEqual(['Skill', 'Skill:loop'])
  expect(toolNames([{ name: 'Skill', input: { skill: 'schedule', args: 'x' } }])).toEqual(['Skill', 'Skill:schedule'])
  // Any other skill keeps no name.
  expect(toolNames([{ name: 'Skill', input: { skill: 'our-release-notes' } }])).toEqual(['Skill'])
})

const at = (min: number) => new Date(Date.parse(TS) + min * 60_000).toISOString()
const prompt = (sid: string, min: number, text = 'do it'): TranscriptEvent => ({ kind: 'prompt', ts: at(min), sessionId: sid, text })
const mark = (sid: string, min: number | null, name: string): TranscriptEvent => ({ kind: 'mark', ts: min === null ? '' : at(min), sessionId: sid, name })

test('4d: marks join the chat\'s latest prompt; before any prompt, or with no time, the first one; once each, sorted', () => {
  const turns = buildTurns([
    mark('a', 0, '/clear'), prompt('a', 1, 'first'), mark('a', 1, 'image'), mark('a', 2, '/compact'), prompt('a', 3, 'second'),
    mark('a', 4, '/compact'), mark('a', 4, '/compact'), mark('a', null, 'plan'),
    prompt('b', 0, 'other chat'),
  ], 'p')
  const byText = (sid: string, min: number) => turns.find(t => t.sessionId === sid && t.ts === at(min))!
  expect(byText('a', 1).marks).toEqual(['/clear', '/compact', 'image', 'plan'])
  expect(byText('a', 3).marks).toEqual(['/compact'])
  // A chat with none: no field.
  expect('marks' in byText('b', 0)).toBe(false)
  // Marks never start a turn of their own.
  expect(turns.length).toBe(3)
})

test('4d: a chat with marks but no prompt makes no turn', () => {
  expect(buildTurns([mark('a', 0, '/model')], 'p')).toEqual([])
})

test('final M3: a typed prompt that quotes a <command-name> tag is a prompt, not a command', () => {
  const pasted = parseLine(user('why does my log show <command-name>/clear</command-name> twice? fix the parser'), false)
  expect(pasted.map(e => e.kind)).toEqual(['prompt'])
  // A real command row, either tag order, still is one.
  expect(marks(user('<command-message>compact</command-message>\n<command-name>/compact</command-name>'))).toEqual(['/compact'])
  expect(marks(user('  <command-name>/clear</command-name>'))).toEqual(['/clear'])
})

test('5b: the commands the pro-move library looks for are marks by name', () => {
  const lib = ['/goal', '/ship', '/code-review', '/batch', '/fork', '/btw', '/eval-builder', '/branch', '/statusline', '/output-style', '/plugin', '/agents',
    '/remote-control', '/autofix-pr', '/background', '/claude-api', '/claude-security', '/deep-research', '/doctor', '/effort', '/fast', '/rename',
    '/security-review', '/skill-doctor', '/steward', '/teleport', '/ultrareview']
  for (const n of lib) expect(marks(user(`<command-name>${n}</command-name>`))).toEqual([n])
})
