// Live refine v3 §2: the ghost after the draft. What an edit keeps, shrinks
// or drops; when → may take it; how it is drawn. Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { acceptable, afterEdit, FINE, ghostDecorations, hintPieces, markDecorations, REFINING } from './lib/hints/ghost'
import type { Ghost } from './lib/hints/ghost'

const add = ' — done when the badge shows'
const g: Ghost = { kind: 'done', lane: 'model', ghost: add, take: { text: add, mode: 'append' }, line: '◆ → add · names the finish line', ref: 'done', base: 'fix the verify badge' }
const at = (text: string) => ({ text, cursor: text.length })
const o = { paste: false, trigger: '??' }

test('typing the ghost\'s own next characters shrinks it; all of it typed counts as typed', () => {
  expect(afterEdit(g, at('fix the verify badge —'), o)).toEqual({ keep: g, draw: ' done when the badge shows' })
  expect(afterEdit(g, at(`fix the verify badge${add}`), o)).toEqual({ done: 'typed' })
})

test('typing something else keeps it at the new end for 2 more words, then drops it as ignored', () => {
  expect(afterEdit(g, at('fix the verify badge please'), o)).toEqual({ keep: g, draw: add })
  expect(afterEdit(g, at('fix the verify badge on the'), o)).toEqual({ keep: g, draw: add })
  expect(afterEdit(g, at('fix the verify badge on the home'), o)).toEqual({ drop: 'ignored' })
  // Its content typed in other words: taken.
  expect(afterEdit(g, at('fix the verify badge so it shows the badge'), o)).toEqual({ done: 'typed' })
})

test('a paste, the ?? trigger, the caret off the end or a backspace past where it was made drop it', () => {
  expect(afterEdit(g, at('fix the verify badge x'), { ...o, paste: true })).toEqual({ drop: 'paste' })
  expect(afterEdit(g, at('fix the verify badge ??'), o)).toEqual({ drop: 'review' })
  expect(afterEdit(g, { text: 'fix the verify badge', cursor: 3 }, o)).toEqual({ drop: 'caret' })
  expect(afterEdit(g, at('fix the verify badg'), o)).toEqual({ drop: 'backspace' })
  // Back to exactly where it was made: still there.
  expect(afterEdit(g, at('fix the verify badge'), o)).toEqual({ keep: g, draw: add })
})

test('→ takes what is still dim, only with the caret at the end of its draft; a replace takes the whole text', () => {
  expect(acceptable(g, at('fix the verify badge'))).toEqual({ text: add, mode: 'append' })
  expect(acceptable(g, at('fix the verify badge — done'))).toEqual({ text: ' when the badge shows', mode: 'append' })
  expect(acceptable(g, { text: 'fix the verify badge', cursor: 2 })).toBeNull()
  expect(acceptable(g, at('fix the other thing'))).toBeNull()
  expect(acceptable(undefined, at('fix the verify badge'))).toBeNull()
  expect(acceptable({ ...g, take: undefined }, at('fix the verify badge'))).toBeNull()
  const steps: Ghost = { ...g, kind: 'steps', take: { text: 'Do these:\n1. a b\n2. c d\n3. e f', mode: 'replace' } }
  expect(acceptable(steps, at('fix the verify badge'))).toEqual(steps.take!)
})

const joined = (d: { virtualText?: string }[]) => d.map(x => x.virtualText ?? '').join('')

test('drawn at the end in pieces, in order: the ghost dim, the mark bold, the line dim; nothing in an empty box', () => {
  const d = ghostDecorations('fix it', add, '◆ → add · x')
  expect(joined(d)).toBe(`${add}\n  ◆ → add · x`)
  expect(d.every(x => x.start === 6 && x.end === 6)).toBe(true)
  expect(d[0]).toEqual({ start: 6, end: 6, virtualText: `${add}\n  `, dimColor: true })
  expect(d[1]).toEqual({ start: 6, end: 6, virtualText: '◆', bold: true, color: 'text-accent' })
  expect(ghostDecorations('', add, '◆ x')).toEqual([])
  expect(joined(markDecorations('fix it', REFINING))).toBe('\n  ◇ refining…')
  expect(joined(markDecorations('fix it', FINE))).toBe('\n  ✓')
})

test('layout 2026-12-18: the best block — title bold, the prompt at full brightness, labels bold, keys bold', () => {
  const block = '\n✦ Suggested prompt\n  Fix the badge.\n  Added  finish line\n  Why    say when to stop\n\n  tab use it (still editable)  ·  ?? + enter for a deeper check'
  const p = hintPieces('', block)
  expect(p.map(x => x.text).join('')).toBe(block.split('\n').map(r => `\n  ${r}`).join(''))
  expect(p.find(x => x.text === '✦ Suggested prompt')!.style).toEqual({ bold: true, color: 'text-accent' })
  expect(p.find(x => x.text === '  Fix the badge.')!.style).toEqual({})
  expect(p.find(x => x.text === 'Added')!.style).toEqual({ bold: true, dimColor: true })
  expect(p.find(x => x.text === 'finish line')!.style).toEqual({ color: 'text-success' })
  expect(p.find(x => x.text === 'tab')!.style).toEqual({ bold: true })
  expect(p.find(x => x.text === '??')!.style).toEqual({ bold: true })
})
