// 5a: the story script. The person's model rewrites the template (built from
// FACTS by lib/start-template) in the coach's voice, both languages in one
// call; every line is checked here before the page shows it. A line that fails
// goes back to its template line; a reply whose shape differs (the page binds
// its pictures to the beats) goes back to the whole template for that language.
import type { ModelCompleteRequest } from 'claude-code'
import { allowedNumbers, type StartFacts } from './start-facts'
import { templateScript } from './start-template'

export type Lang = 'en' | 'hi'
export type Card = { kind: 'file_refs' | 'used' | 'longest_chat' | 'short_in_long' | 'multi_ask'; tag: string; line: string }
export type Lock = { id: 'clear' | 'plan' | 'loop' | 'subagents' | 'worktrees'; what: string; why: string }
export type Lesson = {
  id: 'done' | 'one-job' | 'new-chat' | 'loop'; ex: string; tab: string; guess_title: string; guesses: string[]; knows: string[]
  effect: string; before: number; after: number; fmt: 'tok' | 'num' | 'pct'; more: string; beats: string[]
}
export type Step = { id: 'hint' | 'review' | 'guard' | 'score' | 'me' | 'today'; t: string; tag: string; beats: string[] }
export type Script = {
  s0: { beats: string[] }
  s1: { label: string; headline: string; stats: string[]; beats: string[] }
  s2: { label: string; l_prompts: string; l_tokens: string; l_waste: string; l_page: string; bk: string[]; show: string[]; beats: string[] }
  s3: { label: string; cards: Card[]; beats: string[] }
  s4: { label: string; l_score: string; locks: Lock[]; beats: string[] }
  s5: { label: string; h_today: string; h_with: string; today: string; withit: string; more_btn: string; lessons: Lesson[] }
  s6: { label: string; steps: Step[] }
  s7: { label: string; cards: string[]; tips: string[]; kept: string; removed: string; checks: string[]; ladder: string[]; beats: string[] }
  s8: { headline: string; reward_line: string; road: string[][]; beats: string[] }
}
export type Scripts = { en: Script; hi: Script; source: { en: 'model' | 'template'; hi: 'model' | 'template' } }

// Keys the page reads as ids or numbers: never the model's to change.
const FIXED = new Set(['id', 'ex', 'kind', 'fmt', 'show', 'before', 'after'])
const MAX_WORDS: Record<Lang, number> = { en: 15, hi: 18 }
const MAX_CHARS = 260
const RUDE = /\b(stupid|idiot|lazy|dumb|useless|waste of money|fuck\w*|shit|bakwas|bewakoof|chutiya|gadha|pagal ho)\b/i
// Fixed product facts the page may say: Day 7, Day 30.
const PRODUCT_NUMBERS = [7, 30]

type Problem = { path: string; why: string }

// The shape of `got` against the template: same keys, same list lengths, the
// ids and numbers the page reads unchanged.
function shapeProblems(got: unknown, want: unknown, path: string, out: Problem[]): void {
  if (typeof want === 'string') {
    if (typeof got !== 'string') out.push({ path, why: 'not text' })
    return
  }
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) return void out.push({ path, why: 'list length' })
    want.forEach((w, i) => shapeProblems(got[i], w, `${path}.${i}`, out))
    return
  }
  if (want && typeof want === 'object') {
    if (!got || typeof got !== 'object' || Array.isArray(got)) return void out.push({ path, why: 'not an object' })
    const g = got as Record<string, unknown>
    const w = want as Record<string, unknown>
    if (Object.keys(g).length !== Object.keys(w).length) out.push({ path, why: 'keys' })
    for (const k of Object.keys(w)) {
      const p = path ? `${path}.${k}` : k
      if (FIXED.has(k)) {
        if (JSON.stringify(g[k]) !== JSON.stringify(w[k])) out.push({ path: p, why: 'changed a fixed field' })
      } else shapeProblems(g[k], w[k], p, out)
    }
    return
  }
  if (got !== want) out.push({ path, why: 'changed a number' })
}

// The numbers a line says (1,284 · 480k · 41.2M · 2.4 · 33%), each with how
// near a FACTS number it must be to count as that number.
function numbersIn(s: string): { v: number; within: number; raw: string; rate: boolean }[] {
  return [...s.matchAll(/\d[\d,]*(?:\.\d+)?\s*[kKM]?/g)].map(m => {
    const raw = m[0].trim()
    const unit = /k$/i.test(raw) ? 1e3 : /M$/.test(raw) ? 1e6 : 1
    const num = raw.replace(/[kKM]$/, '').replace(/,/g, '').trim()
    const dec = num.includes('.') ? num.split('.')[1]!.length : 0
    // A share or a ratio (10%, 3×, 5x, 4 times) must be a FACTS number, never a counting word.
    const after = s.slice((m.index ?? 0) + m[0].length)
    const rate = /^\s*(%|×|x\b|times\b|guna\b)/i.test(after) || /[%×]$/.test(raw)
    return { v: parseFloat(num) * unit, within: (unit * 10 ** -dec) / 2, raw, rate }
  })
}

const words = (s: string): number => s.replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length

function lineProblems(s: Script, f: StartFacts, lang: Lang): Problem[] {
  const out: Problem[] = []
  const exTexts = f.examples.map(e => e.text).sort((a, b) => b.length - a.length)
  // The person's own prompt inside a line is theirs: it is checked as one word, never as ours.
  const unquote = (str: string) => exTexts.reduce((x, t) => x.split(t).join('PROMPT'), str)
  const exampleNumbers = f.examples.flatMap(e => numbersIn(e.text).map(x => x.v))
  const allowed = [...allowedNumbers(f), ...PRODUCT_NUMBERS, ...exampleNumbers]
  const strict = [...allowedNumbers(f, false), ...exampleNumbers]
  const walk = (v: unknown, path: string, isBeat: boolean): void => {
    if (typeof v === 'string') {
      const str = unquote(v)
      for (const x of numbersIn(str)) if (!(x.rate ? strict : allowed).some(a => Math.abs(a - x.v) <= x.within)) out.push({ path, why: `number ${x.raw} is not in FACTS` })
      if (/[<>]/.test(str)) out.push({ path, why: 'markup' })
      if ((str.match(/\*\*/g) ?? []).length > 4 || (str.match(/\*\*/g) ?? []).length % 2) out.push({ path, why: 'highlights' })
      if (RUDE.test(str)) out.push({ path, why: 'tone' })
      if (Array.from(v).length > MAX_CHARS) out.push({ path, why: 'too long' })
      if (isBeat && words(str) > MAX_WORDS[lang]) out.push({ path, why: `over ${MAX_WORDS[lang]} words` })
      return
    }
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${path}.${i}`, isBeat))
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) if (!FIXED.has(k)) walk(x, path ? `${path}.${k}` : k, k === 'beats' || isBeat)
    }
  }
  walk(s, '', false)
  // A lesson opens with the person's own prompt, word for word.
  s.s5.lessons.forEach((l, i) => {
    const e = f.examples.find(x => x.id === l.ex)
    if (!e) return void out.push({ path: `s5.lessons.${i}.ex`, why: 'no such example' })
    const quoted = [...(l.beats[0] ?? '').matchAll(/“([^”]*)”/g)].map(m => m[1])
    if (!quoted.includes(e.text)) out.push({ path: `s5.lessons.${i}.beats.0`, why: 'their prompt is not quoted word for word' })
  })
  return out
}

export function validateScript(s: unknown, f: StartFacts, lang: Lang): { ok: true; script: Script } | { ok: false; why: string[] } {
  const shape: Problem[] = []
  shapeProblems(s, templateScript(f, lang), '', shape)
  const all = shape.length ? shape : lineProblems(s as Script, f, lang)
  return all.length ? { ok: false, why: all.map(p => `${p.path}: ${p.why}`) } : { ok: true, script: s as Script }
}

export function parseScripts(text: string): { en?: unknown; hi?: unknown } {
  const fenced = /^\s*```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/i.exec(text)
  try {
    const v = JSON.parse(fenced ? fenced[1]! : text) as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as { en?: unknown; hi?: unknown }) : {}
  } catch {
    return {}
  }
}

const getAt = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((x, k) => (x as Record<string, unknown>)?.[k], o)
function setAt(o: unknown, path: string, v: unknown): void {
  const keys = path.split('.')
  const parent = keys.slice(0, -1).reduce<unknown>((x, k) => (x as Record<string, unknown>)[k], o) as Record<string, unknown>
  parent[keys.at(-1)!] = v
}

function oneLanguage(got: unknown, f: StartFacts, lang: Lang): { script: Script; source: 'model' | 'template' } {
  const tpl = templateScript(f, lang)
  const shape: Problem[] = []
  shapeProblems(got, tpl, '', shape)
  // A changed id or number is put back from the template; any other shape change loses the language.
  const fixable = (p: Problem) => p.why === 'changed a fixed field' || p.why === 'changed a number'
  if (got === undefined || shape.some(p => !fixable(p))) return { script: tpl, source: 'template' }
  const s = JSON.parse(JSON.stringify(got)) as Script
  for (const p of shape) {
    // An id changed inside a list item: the model moved items, so its text there is about another one — the item comes back whole.
    const item = p.why === 'changed a fixed field' ? /^(.*\.\d+)\.[^.]+$/.exec(p.path)?.[1] : undefined
    setAt(s, item ?? p.path, getAt(tpl, item ?? p.path))
  }
  // A line that fails goes back to its template line (a lesson's ex is fixed by shape).
  for (const p of lineProblems(s, f, lang)) setAt(s, p.path, getAt(tpl, p.path))
  return { script: s, source: 'model' }
}

export function finalScripts(text: string | null, f: StartFacts): Scripts {
  const v = text === null ? {} : parseScripts(text)
  const en = oneLanguage(v.en, f, 'en')
  const hi = oneLanguage(v.hi, f, 'hi')
  return { en: en.script, hi: hi.script, source: { en: en.source, hi: hi.source } }
}

const SYSTEM = `You are Coach, a funny but strict coach for one person who uses Claude Code.
You get their FACTS (numbers from their own history, worked out on their machine, plus a few
of their own prompts, already scrubbed) and a TEMPLATE: the script of their one-time story page
in English (en) and Hinglish (hi). Rewrite every text line of the TEMPLATE in your voice, for
this person. Return JSON only: {"en": <script>, "hi": <script>}, the same shape as the TEMPLATE.

Shape rules:
- Keep every key and every list exactly as long as in the TEMPLATE. The page shows one picture per line.
- Never change "id", "ex", "kind", "fmt", "show", "before" or "after".
- A lesson's first line quotes the person's prompt word for word, inside “ ”. Keep it exactly.

Voice:
- A strict coach who cares. Each line: a clear verdict with the number, stern when it cost them,
  warm ("you can fix this"), and a firm "do this". Tease the habit, never the person.
- Funny only through plain, simple exaggeration ("Even I got tired."). No idioms, wordplay,
  sports metaphors or sarcasm. A non-native English speaker must get it at once.
- One line per beat: at most 15 words (Hinglish at most 18). At most two **highlights** a line;
  the number goes in a highlight.
- en: simple English, short sentences.
- hi: natural Roman-script Hinglish, the way Indian developers write in chat
  ("Bhai, 612 messages ek hi chat mein? Claude bhi thak gaya hoga. Bas karo."). Write it fresh,
  never word by word from the English. Equally funny and strict. Keep code, commands, file
  names and the person's own prompts exactly as they are.

Hard rules:
- NEVER invent a number. Every number you write must be in FACTS, written exactly or rounded
  the same way the TEMPLATE rounds it (480000 → 480k, 41234567 → 41.2M). Counting words up to
  12 are fine. Do no math to get new numbers.
- No insults, no swearing, no shame about money.
- No HTML, no < or >.`

export function scriptRequest(f: StartFacts, model: string): ModelCompleteRequest {
  const prompt = `FACTS:\n${JSON.stringify(f)}\n\nTEMPLATE:\n${JSON.stringify({ en: templateScript(f, 'en'), hi: templateScript(f, 'hi') })}`
  return { model, system: SYSTEM, prompt, maxTokens: 16_000, effort: 'high', timeoutMs: 120_000 }
}
