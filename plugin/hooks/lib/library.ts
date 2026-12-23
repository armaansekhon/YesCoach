// Plan 4c: the library — one official page for each thing the coach teaches,
// by ladder item (spec §6.3, §6.4). Official pages only (Claude Code's docs
// and Anthropic's own docs), each fetched and read by the builder on
// `checked`; every `source` is held by a test to the verified list
// (playbook-sources.fixture.ts). Shipped with the plugin; never fetched at run
// time: the walkthrough only links to them. `link` is the page a person opens
// (the source minus .md). Each `oneLine` rests on a phrase in its page.

export type LadderItem =
  | 'done-when' | 'specific' | 'at-files' | 'screenshots' | 'tests'
  | 'clear' | 'compact' | 'plan-mode' | 'rewind'
  | 'subagents' | 'background' | 'choose-model'
  | 'skills' | 'hooks' | 'mcp' | 'claude-md'
  | 'worktrees' | 'headless' | 'schedule'
  | 'tokens' | 'context' | 'cache' | 'costs'

export type Ref = { id: string; ladderItem: LadderItem; level: 1 | 2 | 3 | 4 | 5; title: string; oneLine: string; link: string; source: string; checked: string }

const CHECKED = '2026-12-22'
const CODE = 'https://code.claude.com/docs/en/'
const PLATFORM = 'https://platform.claude.com/docs/en/'

const ref = (ladderItem: LadderItem, level: Ref['level'], title: string, oneLine: string, page: string, host = CODE): Ref =>
  ({ id: ladderItem, ladderItem, level, title, oneLine, source: `${host}${page}.md`, link: `${host}${page}`, checked: CHECKED })

export const LIBRARY: readonly Ref[] = [
  // 1. Clear asks
  ref('done-when', 1, 'Say what “done” looks like', 'Claude stops when the work looks done. Give it a check to run, like a test.', 'best-practices'),
  ref('specific', 1, 'Be clear up front', 'Name the file, say what the problem is, and what fixed looks like. It saves rounds of fixes.', 'best-practices'),
  ref('at-files', 1, 'Point at files with @', 'Type @ and a file path, so Claude reads that file without searching for it.', 'common-workflows'),
  ref('screenshots', 1, 'Show a picture', 'Paste a screenshot when words would be unclear, like a UI design or an error.', 'common-workflows'),
  ref('tests', 1, 'Ask for a test', 'When you ask for tests, say exactly what they should check.', 'common-workflows'),
  // 2. Tidy chats
  ref('clear', 2, 'Start fresh for new work', 'Type /clear between unrelated tasks, so new work stops paying for the old chat.', 'best-practices'),
  ref('compact', 2, 'Shrink a long chat', 'Type /compact to swap a long chat for a short summary of what matters.', 'context-window'),
  ref('plan-mode', 2, 'Plan big changes first', 'Plan mode: Claude reads and suggests a plan before it changes anything.', 'permission-modes'),
  ref('rewind', 2, 'Undo and try again', 'Type /rewind to undo Claude’s file changes and go back to an earlier point.', 'checkpointing'),
  // 3. Helpers
  ref('subagents', 3, 'Let a helper do the search', 'A helper (subagent) works in its own space and sends back only a short summary.', 'sub-agents'),
  ref('background', 3, 'Run long commands in the background', 'Long commands, like tests or a server, can run while you keep working with Claude.', 'interactive-mode'),
  ref('choose-model', 3, 'Pick the model for the job', 'Opus for big, many-step work; Sonnet costs less for smaller, clear tasks.', 'costs'),
  // 4. Your own tools
  ref('skills', 4, 'Save a prompt you repeat', 'A skill (saved instructions) runs with /its-name, instead of pasting the same text again.', 'skills'),
  ref('hooks', 4, 'Run a command at set times', 'Hooks are your own commands that Claude Code runs at set points, like after each edit.', 'hooks-guide'),
  ref('mcp', 4, 'Connect your tools', 'MCP (a plug for tools) lets Claude use your other tools and data.', 'mcp'),
  ref('claude-md', 4, 'Keep project rules in CLAUDE.md', 'CLAUDE.md holds your project rules. Keep it short: under 200 lines.', 'memory'),
  // 5. Running many
  ref('worktrees', 5, 'Work on two things at once', 'Git worktrees let two Claude chats change code at the same time without clashing.', 'common-workflows'),
  ref('headless', 5, 'Run Claude from a script', 'Add -p to run Claude once, without the chat screen, for scripts.', 'headless'),
  ref('schedule', 5, 'Run a prompt on a timer', 'Use /loop to run a prompt again and again, or at a set time.', 'scheduled-tasks'),
  // The token guide
  ref('tokens', 1, 'What a token is', 'Tokens are the small pieces of text Claude reads and writes.', 'about-claude/glossary', PLATFORM),
  ref('context', 1, 'What Claude keeps in mind', 'The context window (Claude’s working memory) holds your chat, files it read and command output.', 'how-claude-code-works'),
  ref('cache', 3, 'Why re-reading costs less', 'Claude Code reuses what it already read, so a re-read costs less. Each model has its own copy.', 'prompt-caching'),
  ref('costs', 2, 'Where your tokens go', 'Claude Code sends your whole chat with every request, so long chats cost more.', 'costs'),
]

export const refFor = (item: LadderItem): Ref | undefined => LIBRARY.find(r => r.ladderItem === item)
