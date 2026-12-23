import { expect, test } from 'claude-code/testing'
import type { SessionContextBreakdown } from 'claude-code'
import { score } from './lib/stats'
import type { Turn } from './lib/types'
import { addStep, startLive } from './lib/live'
import { afterCacheOf, buildWhy, costOf, heaviestOf, whyText } from './lib/why'
import type { WhyBreakdown } from './lib/why'
import { scoreLine } from './lib/words'

const K = 1_000

test('costOf: what you pay for, in relative units (cache reads 0.1, cache writes 1.25, input 1, output 5)', () => {
  expect(costOf({ input: 1_000, output: 0, cacheRead: 0, cacheCreate: 0 })).toBe(1_000)
  expect(costOf({ input: 0, output: 1_000, cacheRead: 0, cacheCreate: 0 })).toBe(5_000)
  expect(costOf({ input: 0, output: 0, cacheRead: 1_000, cacheCreate: 0 })).toBe(100)
  expect(costOf({ input: 0, output: 0, cacheRead: 0, cacheCreate: 1_000 })).toBe(1_250)
  expect(costOf({ input: 7 * K, output: 1 * K, cacheRead: 52 * K, cacheCreate: 0 })).toBe(7_000 + 5_000 + 5_200)
})

let seq = 0
const mk = (o: Partial<Turn> = {}): Turn => ({
  id: `w${seq++}`, sessionId: `ws${seq}`, project: 'p', ts: '2026-01-01T00:00:00Z', excerpt: '',
  promptChars: 10, ctxAtSend: 50_000, tokens: 60_000, toolCalls: 0, agents: 0, kind: 'chat',
  files: [], interrupted: false, fixup: false, model: 'm', ...o,
})

test('the score compares cost, not raw tokens: the same tokens mostly re-read from cache rank cheaper', () => {
  // Ten similar asks, 60k tokens each, half of them mostly cached (cheap), half mostly fresh (dear).
  const cheap = costOf({ input: 2 * K, output: 1 * K, cacheRead: 57 * K, cacheCreate: 0 })
  const dear = costOf({ input: 40 * K, output: 1 * K, cacheRead: 19 * K, cacheCreate: 0 })
  const hist = Array.from({ length: 10 }, (_, i) => mk({ cost: i < 5 ? cheap : dear }))
  // By tokens alone every one ties: cheaper than none.
  expect(score(mk({ tokens: 60_000 }), hist.map(h => ({ ...h, cost: undefined })))!.cheaperThanPct).toBe(0)
  // By cost, a mostly-cached ask of the same size is cheaper than the dear half.
  const cached = mk({ tokens: 60_000, cost: costOf({ input: 1 * K, output: 1 * K, cacheRead: 58 * K, cacheCreate: 0 }) })
  expect(score(cached, hist)!.cheaperThanPct).toBe(100)
  const fresh = mk({ tokens: 60_000, cost: costOf({ input: 50 * K, output: 1 * K, cacheRead: 9 * K, cacheCreate: 0 }) })
  expect(score(fresh, hist)!.cheaperThanPct).toBe(0)
  expect(score(cached, hist)!.stars).toBeGreaterThan(score(fresh, hist)!.stars)
})

test('the score falls back to tokens where fewer than 8 similar asks have a cost kept', () => {
  const hist = Array.from({ length: 10 }, (_, i) => mk({ tokens: i < 5 ? 100_000 : 10_000, cost: i < 3 ? 1 : undefined }))
  // By cost it would beat none; by tokens it beats the five of 100k.
  expect(score(mk({ tokens: 60_000, cost: 999_999 }), hist)!.cheaperThanPct).toBe(50)
})

test('the score line: chat is "quick asks", other kinds keep their names', () => {
  const s = { stars: 4, cheaperThanPct: 90, n: 10, fixupRate: 0 } as const
  expect(scoreLine(s, 60_000, 'chat')).toBe('●●●●○ 60k tokens · cheaper than 9 of your 10 similar quick asks')
  expect(scoreLine(s, 60_000, 'ui')).toBe('●●●●○ 60k tokens · cheaper than 9 of your 10 similar UI prompts')
})

// The engine's /context breakdown, as `$.session.usage({ breakdown: 'summary' })` answers it.
const row = (id: NonNullable<SessionContextBreakdown['categories'][number]['id']>, tokens: number, kind: 'used' | 'free' | 'buffer' | 'deferred' = 'used') =>
  ({ id, name: id, tokens, color: 'x', isDeferred: kind === 'deferred', kind })
const CTX = {
  categories: [
    row('system_tools', 12 * K), row('skills', 9 * K), row('mcp_tools', 5 * K), row('mcp_instructions', 1 * K),
    row('memory_files', 4 * K), row('messages', 18 * K), row('free_space', 100 * K, 'free'),
    row('autocompact_buffer', 30 * K, 'buffer'), row('mcp_tools_deferred', 40 * K, 'deferred'),
  ],
  totalTokens: 49 * K, maxTokens: 200 * K, rawMaxTokens: 200 * K, autocompactSource: 'model', percentage: 25, gridRows: [], model: 'm',
  memoryFiles: [{ path: '/w/CLAUDE.md', type: 'Project', tokens: 4 * K }],
  mcpTools: [
    { name: 'mcp__linear__a', serverName: 'linear', tokens: 2_500, isLoaded: true },
    { name: 'mcp__linear__b', serverName: 'linear', tokens: 1_500, isLoaded: true },
    { name: 'mcp__notes__a', serverName: 'notes-app', tokens: 1_000, isLoaded: true },
    { name: 'mcp__big__a', serverName: 'big-unloaded', tokens: 9_000, isLoaded: false },
  ],
  agents: [],
  skills: {
    totalSkills: 3, includedSkills: 3, tokens: 9 * K,
    skillFrontmatter: [
      { name: 'brainstorming', source: 'plugin', pluginName: 'superpowers', tokens: 2 * K },
      { name: 'tdd', source: 'plugin', pluginName: 'superpowers', tokens: 1_500 },
      { name: 'pdf', source: 'userSettings', tokens: 5_500 },
    ],
  },
  isAutoCompactEnabled: true,
  apiUsage: null,
} as unknown as SessionContextBreakdown

// The live run's turn: 6 main steps, 5 shell commands, 252k re-read from
// cache over them, 39k new, a 2k answer.
const LIVE = { input: 2_000, cacheCreate: 37_400, cacheRead: 252_400, output: 2_200, mainSteps: 6, mainTools: 5, shellTools: 5 }
// The breakdown of ONE read: the setup 38k (tools 13k, skills 10k, connected tools 10k, instructions 5k).
const CTX_LIVE = {
  ...CTX,
  categories: [row('system_tools', 13 * K), row('skills', 10 * K), row('mcp_tools', 10 * K), row('system_prompt', 5 * K), row('messages', 4 * K), row('free_space', 900 * K, 'free')],
  totalTokens: 60 * K, maxTokens: 1_000 * K, rawMaxTokens: 1_000 * K, percentage: 6,
} as unknown as SessionContextBreakdown
// The live run's setup: one connected tool of 7k, and 14 small skills from
// two plugins (about 10k together, each under 1k).
const SMALL_SKILLS = [
  ...Array.from({ length: 8 }, (_, i) => ({ name: `sp${i}`, source: 'plugin', pluginName: 'superpowers', tokens: 700 })),
  ...Array.from({ length: 6 }, (_, i) => ({ name: `mp${i}`, source: 'plugin', pluginName: 'mattpocock-skills', tokens: 650 })),
]
const CTX_SETUP = {
  ...CTX_LIVE,
  mcpTools: [{ name: 'mcp__artifacts__a', serverName: 'claude-artifacts', tokens: 7_000, isLoaded: true }],
  skills: { totalSkills: 14, includedSkills: 14, tokens: 9_500, skillFrontmatter: SMALL_SKILLS },
} as unknown as SessionContextBreakdown
const HEAVY = heaviestOf(CTX_SETUP)

test('afterCacheOf: the tokens with each cached re-read counted at a tenth', () => {
  expect(afterCacheOf({ input: 2_000, output: 2_200, cacheRead: 252_400, cacheCreate: 37_400 })).toBe(2_000 + 2_200 + 25_240 + 37_400)
})

test('buildWhy: re-read is the cache read, new is fresh input and cache writes; steps, tools and the after-cache figure', () => {
  expect(buildWhy({ ...LIVE }, null)).toEqual({ total: 294_000, reread: 252_400, fresh: 39_400, output: 2_200, afterCache: 66_840, steps: 6, tools: 5, shell: true })
  // Not all shell: not "commands".
  expect(buildWhy({ ...LIVE, shellTools: 4 }, null).shell).toBe(false)
  expect(buildWhy({ ...LIVE, mainTools: 0, shellTools: 0 }, null).shell).toBe(false)
})

// The bug the live run showed: the setup was summed over the turn's 6 steps
// (234k "fixed setup") as if it were the setup's size. It is ONE read's.
test('buildWhy: the setup split is for ONE re-read, never summed over the steps; the chat is the rest of one re-read', () => {
  const b = buildWhy({ ...LIVE }, CTX_LIVE)
  expect(b.setup).toEqual({ tools: 13 * K, skills: 10 * K, mcp: 10 * K, memory: 0, system: 5 * K })
  expect(Math.round(b.conversation!)).toBe(Math.round(252_400 / 6 - 38 * K))
  expect(b.fill).toBe(6)
  // One step: the same setup, the chat the rest of that one read.
  const one = buildWhy({ input: 6 * K, cacheCreate: 1 * K, cacheRead: 52 * K, output: 1 * K, mainSteps: 1, mainTools: 0, shellTools: 0 }, CTX)
  expect(one.setup).toEqual({ tools: 12 * K, skills: 9 * K, mcp: 6 * K, memory: 4 * K, system: 0 })
  expect(one.conversation).toBe(21 * K)
  // One re-read smaller than the setup (a cold cache): no split, rather than a guess.
  expect(buildWhy({ input: 50 * K, cacheCreate: 0, cacheRead: 10 * K, output: 1 * K, mainSteps: 1, mainTools: 0, shellTools: 0 }, CTX).setup).toBeUndefined()
})

// A subagent reads its own chat: its tokens are the turn's, but never the
// main chat's re-reads, so they never swell "the whole chat (~42k)".
const AGENT = { input: 1_000, output: 3_000, cacheRead: 120_000, cacheCreate: 20_000 }
test('buildWhy with a subagent: the main loop\'s re-reads stay apart; the subagents are their own figure', () => {
  const b = buildWhy({ input: 2_000 + AGENT.input, cacheCreate: 37_400 + AGENT.cacheCreate, cacheRead: 252_400 + AGENT.cacheRead, output: 2_200 + AGENT.output, mainSteps: 6, mainTools: 5, shellTools: 5, agent: AGENT }, CTX_LIVE)
  expect(b).toMatchObject({ total: 294_000 + 144_000, reread: 252_400, fresh: 39_400, output: 2_200, agents: 144_000, steps: 6 })
  // The after-cache figure is the whole turn's, subagents too.
  expect(b.afterCache).toBe(66_840 + 1_000 + 3_000 + 12_000 + 20_000)
  // One re-read is the main chat's alone: 252.4k over 6 steps.
  expect(Math.round(b.conversation!)).toBe(Math.round(252_400 / 6 - 38 * K))
  const lines = whyText(b, 'x', [], 100)
  expect(lines.join(' ')).toContain('re-read the whole chat (~42k)')
  const i = lines.findIndex(l => l.includes('re-reading the chat'))
  expect(lines.slice(i, i + 5)).toEqual([
    '     252k  re-reading the chat (6 × ~42k, cached)',
    '      39k  new text: command results it read',
    '       2k  Claude\'s answer',
    '     144k  subagents (their own chats)',
    '    ≈103k  after cache: re-reading the same chat counts at about 1/10',
  ])
})

test('addStep: a subagent\'s usage is kept apart from the main loop\'s', () => {
  const live = startLive(0, 'x')
  addStep(live, { input_tokens: 10, output_tokens: 1, cache_read_input_tokens: 100, cache_creation_input_tokens: 5, model: 'm' }, [], false)
  addStep(live, { input_tokens: 20, output_tokens: 2, cache_read_input_tokens: 200, cache_creation_input_tokens: 7, model: 'm' }, [], true)
  expect(live.usage).toMatchObject({ input: 30, output: 3, cacheRead: 300, cacheCreate: 12, mainSteps: 1, agent: { input: 20, output: 2, cacheRead: 200, cacheCreate: 7 } })
})

test('heaviestOf: the three biggest skills or connected tools you could turn off', () => {
  expect(heaviestOf(CTX)).toEqual(['pdf skill 6k', 'linear tools 4k', 'brainstorming skill 2k'])
  expect(heaviestOf(null)).toEqual([])
})

// An item is named alone only at 2k or more; the rest of each kind goes
// together with its count, so many small skills read as the 10k they are.
// Never a bare number under 1k.
test('heaviestOf: small items go together by kind, with their count; nothing under 1k printed bare', () => {
  expect(HEAVY).toEqual(['claude-artifacts tools 7k', 'skills 10k (about 14 skills, each under 1k)'])
  // Beside a named skill, the rest are "other skills"; the small tools go together too.
  const mixed = {
    ...CTX_SETUP,
    mcpTools: [
      { name: 'a', serverName: 'linear', tokens: 1_500, isLoaded: true },
      { name: 'b', serverName: 'notes-app', tokens: 1_200, isLoaded: true },
    ],
    skills: { totalSkills: 4, includedSkills: 4, tokens: 0, skillFrontmatter: [
      { name: 'pdf', source: 'userSettings', tokens: 5_500 },
      { name: 'a', source: 'userSettings', tokens: 1_400 },
      { name: 'b', source: 'userSettings', tokens: 1_300 },
    ] },
  } as unknown as SessionContextBreakdown
  expect(heaviestOf(mixed)).toEqual(['pdf skill 6k', 'other skills 3k (about 2 skills, each under 2k)', 'connected tools 3k (about 2 apps, each under 2k)'])
  // One small item alone: named, its size never a bare number under 1k.
  const one = { ...CTX_SETUP, mcpTools: [], skills: { totalSkills: 1, includedSkills: 1, tokens: 0, skillFrontmatter: [{ name: 'tiny', source: 'userSettings', tokens: 400 }] } } as unknown as SessionContextBreakdown
  expect(heaviestOf(one)).toEqual(['tiny skill <1k'])
})

const RULE = '─'.repeat(61)

test('the why band, multi-step: the approved layout with the live run\'s numbers', () => {
  expect(whyText(buildWhy({ ...LIVE }, CTX_LIVE), 'Check what changed in the backend since yesterday', HEAVY, 100)).toEqual([
    'yescoach · why ≈67k tokens (294k before cache)?',
    RULE,
    ' "Check what changed in the backend since yesterday"',
    '',
    ' Claude worked in 6 steps (it ran 5 commands).',
    ' Before each step it re-read the whole chat (~42k), so most of',
    ' the 294k is the same text read 6 times. Claude keeps a saved',
    ' copy of text it already read, so each re-read counts as about',
    ' 1/10.',
    '',
    '    252k  re-reading the chat (6 × ~42k, cached)',
    '     39k  new text: command results it read',
    '      2k  Claude\'s answer',
    '    ≈67k  after cache: re-reading the same chat counts at about 1/10',
    '',
    '    Each re-read (~42k) is mostly fixed setup:',
    '    tools 13k · skills 10k · connected tools 10k · instructions 5k · chat 4k',
    '',
    ' To make it smaller',
    '  ✓  Turn off skills or tools you don\'t use: cuts every step.',
    '     Biggest: claude-artifacts tools 7k · skills 10k (about 14 skills, each under 1k)',
    '  ✓  Ask for one thing at a time: fewer steps, fewer re-reads.',
  ])
})

test('the why band, one step: no "N ×", "Claude answered in one step"; a long chat part brings the fresh-chat tip', () => {
  const b = buildWhy({ input: 6 * K, cacheCreate: 1 * K, cacheRead: 52 * K, output: 1 * K, mainSteps: 1, mainTools: 0, shellTools: 0 }, CTX)
  expect(whyText(b, 'ok how are you', ['pdf skill 6k', 'linear tools 4k'], 100)).toEqual([
    'yescoach · why ≈13k tokens (60k before cache)?',
    RULE,
    ' "ok how are you"',
    '',
    ' Claude answered in one step. It first re-read the whole chat',
    ' (~52k). It keeps a saved copy of text it already read, so',
    ' that re-read counts as about 1/10.',
    '',
    '     52k  re-reading the chat (cached)',
    '      7k  new text it read',
    '      1k  Claude\'s answer',
    '    ≈13k  after cache: re-reading the same chat counts at about 1/10',
    '',
    '    The re-read (~52k) is mostly fixed setup:',
    '    tools 12k · skills 9k · connected tools 6k · notes 4k · chat 21k',
    '',
    ' To make it smaller',
    '  ✓  Turn off skills or tools you don\'t use: cuts every step.',
    '     Biggest: pdf skill 6k · linear tools 4k',
    '  ✓  Start a fresh chat for new work once the chat gets long.',
  ])
})

test('the why band with no breakdown: no setup split, no skills tip; still at least one tip', () => {
  const b = buildWhy({ input: 6 * K, cacheCreate: 1 * K, cacheRead: 52 * K, output: 1 * K, mainSteps: 1, mainTools: 0, shellTools: 0 }, null)
  expect(whyText(b, 'ok how are you', [], 100).slice(4)).toEqual([
    ' Claude answered in one step. It first re-read the whole chat',
    ' (~52k). It keeps a saved copy of text it already read, so',
    ' that re-read counts as about 1/10.',
    '',
    '     52k  re-reading the chat (cached)',
    '      7k  new text it read',
    '      1k  Claude\'s answer',
    '    ≈13k  after cache: re-reading the same chat counts at about 1/10',
    '',
    ' To make it smaller',
    '  ✓  Start a fresh chat for new work once the chat gets long.',
  ])
  // Many steps, no breakdown: the one-thing tip alone.
  const many = buildWhy({ ...LIVE }, null)
  expect(whyText(many, 'x', [], 100).slice(-2)).toEqual([' To make it smaller', '  ✓  Ask for one thing at a time: fewer steps, fewer re-reads.'])
  // Past half the window: the fresh-chat tip too.
  const full = buildWhy({ ...LIVE }, { ...CTX_LIVE, percentage: 55 } as SessionContextBreakdown)
  expect(whyText(full, 'x', [], 100).at(-1)).toBe('  ✓  Start a fresh chat for new work once the chat gets long.')
})

test('the why band, tools other than shell: "used N tools", tool results', () => {
  const lines = whyText(buildWhy({ ...LIVE, mainTools: 1, shellTools: 0 }, null), 'x', [], 100)
  expect(lines).toContain(' Claude worked in 6 steps (it used 1 tool).')
  expect(lines).toContain('     39k  new text: tool results it read')
})

test('the why band at 40 columns: prose and tips wrap with a hanging indent, lists break between items, nothing wider', () => {
  const lines = whyText(buildWhy({ ...LIVE }, CTX_LIVE), 'Check what changed in the backend since yesterday', HEAVY, 40)
  for (const l of lines) expect(Array.from(l).length).toBeLessThanOrEqual(40)
  expect(lines).toEqual([
    'yescoach · why ≈67k tokens?',
    '─'.repeat(40),
    ' "Check what changed in the backend si…"',
    '',
    ' Claude worked in 6 steps (it ran 5',
    ' commands).',
    ' Before each step it re-read the whole',
    ' chat (~42k), so most of the 294k is the',
    ' same text read 6 times. Claude keeps a',
    ' saved copy of text it already read, so',
    ' each re-read counts as about 1/10.',
    '',
    '    252k  re-reading the chat (6 × ~42k,',
    '          cached)',
    '     39k  new text: command results it',
    '          read',
    '      2k  Claude\'s answer',
    '    ≈67k  after cache: re-reading the',
    '          same chat counts at about 1/10',
    '',
    '    Each re-read (~42k) is mostly fixed',
    '    setup:',
    '    tools 13k · skills 10k',
    '    connected tools 10k',
    '    instructions 5k · chat 4k',
    '',
    ' To make it smaller',
    '  ✓  Turn off skills or tools you don\'t',
    '     use: cuts every step.',
    '     Biggest: claude-artifacts tools 7k',
    '     skills 10k (about 14 skills, each',
    '     under 1k)',
    '  ✓  Ask for one thing at a time: fewer',
    '     steps, fewer re-reads.',
  ])
})

test('the why band quotes a Hindi prompt short, its links hidden', () => {
  const lines = whyText(buildWhy({ ...LIVE }, null), 'कृपया https://example.com/a देखो और बताओ कि लॉगिन पेज में क्या गड़बड़ है और साइनअप पेज में भी', [], 100)
  expect(lines[2]).toBe(' "कृपया ‹link› देखो और बताओ कि लॉगिन पेज में क्या गड़बड़ है और…"')
})

// The title leads with the score's own number: after cache, the before-cache
// count in brackets where caching made a real difference; else one number.
test('the why title: the score\'s number; one number where caching changed little', () => {
  const none = buildWhy({ input: 50 * K, cacheCreate: 0, cacheRead: 5 * K, output: 5 * K, mainSteps: 1, mainTools: 0, shellTools: 0 }, null)
  expect(whyText(none, 'x', [], 100)[0]).toBe('yescoach · why 60k tokens?')
  expect(whyText(none, 'x', [], 40)[0]).toBe('yescoach · why 60k tokens?')
  // One number there, so no ≈ row under the figures either.
  expect(whyText(none, 'x', [], 100).some(l => l.includes('≈'))).toBe(false)
  expect(whyText(buildWhy({ ...LIVE }, null), 'x', [], 41)[0]).toBe('yescoach · why ≈67k tokens?')
  expect(whyText(buildWhy({ ...LIVE }, null), 'x', [], 48)[0]).toBe('yescoach · why ≈67k tokens (294k before cache)?')
})

test('the why band never says money words', () => {
  const all = [...whyText(buildWhy({ ...LIVE }, CTX_LIVE), 'x', HEAVY, 100), ...whyText(buildWhy({ ...LIVE }, null), 'x', [], 40)].join('\n')
  expect(all).not.toMatch(/real cost|paid|pay|\$|cost/i)
})
