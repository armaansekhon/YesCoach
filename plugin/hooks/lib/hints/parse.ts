// Live refine v4 §4.6: the model's answer, `{ k, add, best, adds, why, gain }`,
// read by field. A ```json fence or prose around the JSON is fine; unknown keys are
// ignored; a missing or wrong-typed field reads as empty. Pure.
import { cleanText } from '../clean'
import { MODEL_KINDS } from './pack'
import type { ModelKind } from './pack'
import { HABITS } from './teach'
import type { Habit } from './teach'

export type ModelAnswer = { k: ModelKind | 'none'; add: string; why: string; gain: number; best: string; adds: Habit[] }

const KINDS = new Set<string>([...MODEL_KINDS, 'none'])

// The first `{` to its matching `}` (strings and escapes respected).
export function objectIn(text: string): string | null {
  const start = text.indexOf('{')
  if (start < 0) return null
  let depth = 0
  let inString = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1)
  }
  return null
}

const str = (v: unknown): string => (typeof v === 'string' ? cleanText(v) : '')

export function parseAnswer(text: string): ModelAnswer | null {
  const body = objectIn(text)
  if (body === null) return null
  let v: unknown
  try {
    v = JSON.parse(body)
  } catch {
    return null
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  if (typeof o.k !== 'string' || !KINDS.has(o.k)) return null
  const gain = typeof o.gain === 'number' && Number.isFinite(o.gain) ? Math.round(o.gain) : typeof o.gain === 'string' && /^\d$/.test(o.gain) ? Number(o.gain) : 0
  const adds = Array.isArray(o.adds) ? o.adds.filter((h): h is Habit => typeof h === 'string' && (HABITS as readonly string[]).includes(h)) : []
  return { k: o.k as ModelAnswer['k'], add: str(o.add), why: str(o.why), gain, best: str(o.best), adds }
}
