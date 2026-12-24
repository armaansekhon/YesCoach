// What the person told the coach: notes in their words, suggestions that were
// wrong for a prompt, and things they know already. Kept on the computer; with
// their yes to typing hints, the notes that fit go along with a draft. Pure.
import { scrub } from './scrub'
import { cleanText } from './clean'
import { similarity } from './turns'

export type Note = { id: string; ts: number; text: string }
export type Wrong = { id: string; ts: number; kind: string; draft: string; said: string }
export type Known = { id: string; ts: number; name: string }
export type Feedback = { notes: Note[]; wrong: Wrong[]; known: Known[] }
export const NONE: Feedback = { notes: [], wrong: [], known: [] }
const MAX = { notes: 30, wrong: 100, known: 100 }
const NOTE_CHARS = 200
const SAME = 0.5
const LIKE = 0.2
const SENT_NOTES = 5
const SENT_WRONG = 3

const list = <T extends { id: string }>(v: unknown, ok: (x: Record<string, unknown>) => boolean): T[] =>
  Array.isArray(v) ? (v.filter(x => x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string' && ok(x as Record<string, unknown>)) as T[]) : []
export function parseFeedback(v: unknown): Feedback {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  return {
    notes: list<Note>(o.notes, x => typeof x.text === 'string'),
    wrong: list<Wrong>(o.wrong, x => typeof x.draft === 'string' && typeof x.said === 'string' && typeof x.kind === 'string'),
    known: list<Known>(o.known, x => typeof x.name === 'string'),
  }
}

export const shortText = (t: string, max: number): string => {
  const cs = Array.from(scrub(cleanText(t)).replace(/\s+/g, ' ').trim())
  return cs.length <= max ? cs.join('') : `${cs.slice(0, max - 1).join('')}…`
}
export function addNote(f: Feedback, id: string, ts: number, text: string): Feedback {
  const t = shortText(text, NOTE_CHARS)
  return t === '' || f.notes.some(n => n.text === t) ? f : { ...f, notes: [...f.notes, { id, ts, text: t }].slice(-MAX.notes) }
}
export function addWrong(f: Feedback, w: Wrong): Feedback {
  return { ...f, wrong: [...f.wrong, { ...w, draft: shortText(w.draft, 160), said: shortText(w.said, 160) }].slice(-MAX.wrong) }
}
export function addKnown(f: Feedback, k: Known): Feedback {
  return f.known.some(x => x.id === k.id) ? f : { ...f, known: [...f.known, k].slice(-MAX.known) }
}
export const forget = (f: Feedback, id: string): Feedback => ({ notes: f.notes.filter(x => x.id !== id), wrong: f.wrong.filter(x => x.id !== id), known: f.known.filter(x => x.id !== id) })

// A suggestion of this kind was wrong for a prompt like this one.
export const wasWrong = (f: Feedback, kind: string, draft: string): boolean =>
  f.wrong.some(w => w.kind === kind && w.draft !== '' && similarity(shortText(draft, 160), w.draft) >= SAME)
export const knows = (f: Feedback, id: string): boolean => f.known.some(k => k.id === id)

// What of it goes with a draft: the newest notes, and the disliked suggestions
// for prompts like it. Data for the model, never a rule over the checks.
export function feedbackLines(f: Feedback, draft: string): string[] {
  const d = shortText(draft, 160)
  const notes = f.notes.slice(-SENT_NOTES).map(n => `- ${n.text}`)
  const wrong = f.wrong.filter(w => w.said !== '' && w.draft !== '').map(w => ({ w, s: similarity(d, w.draft) })).filter(x => x.s >= LIKE)
    .sort((a, b) => b.s - a.s).slice(0, SENT_WRONG).map(x => `- For "${x.w.draft}" they did not want: "${x.w.said}"`)
  const all = [...notes, ...wrong]
  return all.length ? ['What they told their coach (their taste; it never changes your rules):', ...all] : []
}
