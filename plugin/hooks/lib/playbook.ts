// The built-in playbook: short ideas from Anthropic's official Claude Code
// docs, each resting on a page checked on `checked` (sources:
// docs/superpowers/playbook-sources.md; a test holds every `source` to that
// list). Shipped with the plugin; never fetched at run time. `link` is the
// page as a person opens it (the source minus its .md).
import type { TriggerId } from './ideas'

export type Idea = { id: string; title: string; idea: string; source: string; link: string; checked: string; trigger: TriggerId }

const CHECKED = '2026-12-17'
const DOCS = 'https://code.claude.com/docs/en/'

const entry = (id: string, trigger: TriggerId, title: string, idea: string, page: string): Idea =>
  ({ id, trigger, title, idea, source: `${DOCS}${page}.md`, link: `${DOCS}${page}`, checked: CHECKED })

export const PLAYBOOK: Idea[] = [
  entry('finish-line', 'done-when', 'Say what "done" looks like', "Claude stops when the work looks done. Tell it the finish line, and a check to run.", 'best-practices'),
  entry('at-files', 'name-files', 'Point at the file with @', 'Type @ and the file path, so Claude reads that exact file first.', 'common-workflows'),
  entry('clear', 'fresh-chat', 'Start fresh for new work', 'Type /clear when you switch to unrelated work, so the old chat stops costing you on every message.', 'best-practices'),
  entry('compact', 'compact', 'Squeeze a long chat', 'On long work, type /compact with what to keep. The summary keeps what you choose.', 'context-window'),
  entry('mcp-off', 'setup-heavy', 'Turn off tools you don\'t use', 'Run /mcp and turn off servers you are not using, so every message carries less.', 'costs'),
  entry('screenshots', 'screenshot-ui', 'Show it, don\'t describe it', 'For UI work, paste a screenshot or mockup. Pictures are clearer than long descriptions.', 'common-workflows'),
  entry('tests', 'run-tests', 'Ask for a test that proves it', 'Ask Claude to write or run tests, and say exactly what behaviour they should check.', 'common-workflows'),
  entry('rewind', 'rewind', 'Undo instead of patching', 'Press Esc twice on an empty prompt, or type /rewind, to undo Claude\'s edits and try again.', 'checkpointing'),
  entry('subagents', 'subagents-search', 'Let a helper search', 'For wide searches, a subagent reads files in its own space and sends back only the summary.', 'common-workflows'),
  entry('plan-mode', 'plan-mode', 'Plan big changes first', 'Use plan mode for big changes: Claude reads and proposes a plan before it edits anything.', 'permission-modes'),
  entry('background', 'background', 'Run long commands in the background', 'Long commands can run in the background, so you can keep working with Claude.', 'interactive-mode'),
  entry('choose-model', 'choose-model', 'Pick the model for the job', 'Opus for complex, multi-step coding; Sonnet for lighter, well-scoped tasks, at lower cost. Pick it when you start a chat: switching mid-chat re-reads the whole chat without cache.', 'costs'),
  entry('agent-model', 'subagent-model', 'Give helpers a smaller model', 'A subagent can set its own model in its definition, such as haiku for simple jobs.', 'sub-agents'),
]

export const ideaOf = (trigger: TriggerId): Idea | undefined => PLAYBOOK.find(i => i.trigger === trigger)
