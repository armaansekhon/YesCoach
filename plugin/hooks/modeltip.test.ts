import { expect, test } from 'claude-code/testing'
import { modelTipForDraft, modelTipForTurn, predictKind } from './lib/modeltip'
import type { Turn } from './lib/types'

const t = (kind: Turn['kind']): Turn => ({ id: 'x', sessionId: 's', project: 'p', ts: '2026-12-01T00:00:00Z', excerpt: '', promptChars: 1, ctxAtSend: 0, tokens: 1, toolCalls: 0, agents: 0, kind, files: [], interrupted: false, fixup: false, model: 'm' })

test('the kind of a draft: the most common kind of its similar past prompts, with 8 or more', () => {
  expect(predictKind([...Array(6).fill(t('git')), t('ui'), t('ui')])).toBe('git')
  expect(predictKind(Array(7).fill(t('git')))).toBeUndefined()
})

test('a simple task on the largest model: suggest Sonnet; never for ui, bugfix, feature; never on Sonnet', () => {
  expect(modelTipForDraft('research', 'claude-opus-5-5', 8_000)).toBe('looks like a quick lookup · Sonnet is likely enough · /model sonnet')
  // A big chat (or unknown size): never switch here — the cache is the model's own.
  expect(modelTipForDraft('research', 'claude-opus-5-5', 150_000)).toBe('looks like a quick lookup · next time, start asks like this in a new chat on Sonnet (switching here re-reads this chat without cache)')
  expect(modelTipForDraft('research', 'claude-opus-5-5')).toContain('next time, start asks like this in a new chat')
  expect(modelTipForDraft('git', 'claude-fable-5-2', 8_000)).toBe('looks like a git task · Sonnet is likely enough · /model sonnet')
  for (const k of ['ui', 'bugfix', 'feature'] as const) expect(modelTipForDraft(k, 'claude-opus-5-5')).toBeNull()
  expect(modelTipForDraft('research', 'claude-sonnet-5-5')).toBeNull()
  expect(modelTipForDraft(undefined, 'claude-opus-5-5')).toBeNull()
})

test('helper agents on the largest model taking half or more of a turn: suggest a smaller model for them', () => {
  const b = { total: 100_000, reread: 0, fresh: 0, output: 0, agents: 70_000 }
  expect(modelTipForTurn(b, 'claude-opus-5-5')).toBe('Your helper agents used 70% of this. If they run on Opus, a smaller model fits searches.')
  expect(modelTipForTurn({ ...b, agents: 30_000 }, 'claude-opus-5-5')).toBeNull()
  expect(modelTipForTurn(b, 'claude-sonnet-5-5')).toBeNull()
})
