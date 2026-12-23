// Live refine v3 §2: the ghost. A suggestion is dim text after the draft
// (`ghost`) and one faint line under it; → puts `take` in the box. What an
// edit does to a standing ghost (keep, shrink as its own characters are
// typed, drop), whether → may take it now, and how it is drawn. Pure.
import type { PromptDecoration } from 'claude-code'
import { contentWords, wordsOf } from './text'

export type Take = { text: string; mode: 'append' | 'replace' }

// One offer, from any lane: `ghost` is drawn after the draft ('' for a line
// alone); `take` is what → puts in (absent: nothing to take, the line only).
export type Offer = {
  kind: string
  lane: 'local' | 'model' | 'cache'
  ghost: string
  take?: Take
  line: string
  ref: string
  gain?: number
  path?: string
  word?: string
  // v4: the whole prompt rewritten (Ctrl+→ replaces the draft with it) and the habits it added.
  best?: { text: string; adds: string[] }
}

// An offer standing over a draft: the draft as it was when shown (`base`).
export type Ghost = Offer & { base: string }

// Words typed past the suggestion before it is dropped as ignored.
export const KEEP_WORDS = 2

export type AfterEdit =
  | { keep: Ghost; draw: string }
  | { done: 'typed' }
  | { drop: 'paste' | 'review' | 'caret' | 'backspace' | 'ignored' }

const pending = (g: Ghost, text: string): string => {
  const rest = text.slice(g.base.length)
  return g.take?.mode === 'append' && g.take.text.startsWith(rest) ? g.take.text.slice(rest.length) : g.ghost
}

// §2.2: what an edit leaves of a standing ghost. A paste, the `??` trigger,
// the caret off the end or a backspace past where it was made drops it.
// Typing its own next characters shrinks it (all of it typed counts as
// taken: `typed`); anything else keeps it at the new end for 2 more words
// while its content is still not in the draft.
export function afterEdit(g: Ghost, box: { text: string; cursor: number }, o: { paste: boolean; trigger: string }): AfterEdit {
  if (o.paste) return { drop: 'paste' }
  if (o.trigger !== '' && box.text.trimEnd().endsWith(o.trigger)) return { drop: 'review' }
  if (box.cursor !== box.text.length) return { drop: 'caret' }
  if (!box.text.startsWith(g.base)) return { drop: 'backspace' }
  const rest = box.text.slice(g.base.length)
  if (g.take?.mode === 'append' && rest !== '') {
    if (rest === g.take.text) return { done: 'typed' }
    if (g.take.text.startsWith(rest)) return { keep: g, draw: g.take.text.slice(rest.length) }
    const content = contentWords(g.take.text)
    if (content.length > 0 && content.every(w => contentWords(box.text).includes(w))) return { done: 'typed' }
  }
  if (wordsOf(rest).length > KEEP_WORDS) return { drop: 'ignored' }
  return { keep: g, draw: pending(g, box.text) }
}

// §2.2: → takes it only with the caret at the end of the draft the ghost was
// drawn for; what goes in is what is still dim (an append), or the whole
// text (a replace).
export function acceptable(g: Ghost | undefined, box: { text: string; cursor: number } | undefined): Take | null {
  if (!g?.take || !box || box.cursor !== box.text.length || !box.text.startsWith(g.base)) return null
  if (g.take.mode === 'replace') return g.take
  const text = pending(g, box.text)
  return text === '' ? null : { text, mode: 'append' }
}

// The ghost and the line under it as one dim run at the draft's end (the
// line on its own line). Nothing in an empty box.
// Layout 2026-12-18: each piece of the hint in its own style (titles bold,
// the best version at full brightness, keys bold, the rest dim). All pieces
// sit at the end of the draft, one after another, in order.
type Style = Omit<PromptDecoration, 'start' | 'end' | 'virtualText'>
const DIM: Style = { dimColor: true }
const TITLE_STYLE: Style = { bold: true, color: 'text-accent' }
const LABEL_STYLE: Style = { bold: true, dimColor: true }
const KEY_STYLE: Style = { bold: true }

export function hintPieces(draw: string, line: string): { text: string; style: Style }[] {
  const out: { text: string; style: Style }[] = []
  const put = (text: string, style: Style) => {
    if (!text) return
    const last = out[out.length - 1]
    if (last && JSON.stringify(last.style) === JSON.stringify(style)) last.text += text
    else out.push({ text, style })
  }
  put(draw, DIM)
  if (!line) return out
  let inBest = false
  for (const row of line.split('\n')) {
    put('\n  ', DIM)
    if (row === '✦ Suggested prompt') { put(row, TITLE_STYLE); inBest = true; continue }
    if (row === '') { inBest = false; continue }
    const label = /^(  )(Added|Why|Tip)( +)(.*)$/.exec(row)
    if (label) {
      inBest = false
      put(label[1]!, DIM)
      put(label[2]!, LABEL_STYLE)
      put(label[3]!, DIM)
      put(label[4]!, label[2] === 'Added' ? { color: 'text-success' } : { italic: true, dimColor: true })
      continue
    }
    if (inBest) { put(row, {}); continue }
    if (/^  tab use it /.test(row)) {
      inBest = false
      for (const part of row.split(/(tab|→|\?\?)(?= )/)) put(part, part === 'tab' || part === '→' || part === '??' ? KEY_STYLE : DIM)
      continue
    }
    const mark = /^([◆✦◇])( .*)$/s.exec(row)
    if (mark) { put(mark[1]!, TITLE_STYLE); put(mark[2]!, DIM); continue }
    put(row, DIM)
  }
  return out
}

export function ghostDecorations(text: string, draw: string, line: string): PromptDecoration[] {
  if (text === '') return []
  const end = text.length
  return hintPieces(draw, line).map(p => ({ start: end, end, virtualText: p.text, ...p.style }))
}

// §2.1: the indicator while a call runs past 250 ms, and the test profile's ✓.
export const REFINING = '◇ refining…'
export const FINE = '✓'
export const markDecorations = (text: string, mark: string): PromptDecoration[] => ghostDecorations(text, '', mark)
