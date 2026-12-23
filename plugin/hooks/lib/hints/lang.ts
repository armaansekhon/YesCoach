// Live hints v2 §3.4: the draft's language, found locally, and whether a
// hint is written in it (check V12). Pure.
import { HINGLISH, wordsOf } from './text'

export type Lang = 'en' | 'hinglish' | 'hi' | `other:${string}`

const SCRIPTS: [string, RegExp][] = [
  ['arabic', /\p{Script=Arabic}/u],
  ['cyrillic', /\p{Script=Cyrillic}/u],
  ['han', /\p{Script=Han}/u],
  ['hiragana', /\p{Script=Hiragana}/u],
  ['katakana', /\p{Script=Katakana}/u],
  ['hangul', /\p{Script=Hangul}/u],
  ['bengali', /\p{Script=Bengali}/u],
  ['tamil', /\p{Script=Tamil}/u],
  ['telugu', /\p{Script=Telugu}/u],
  ['gujarati', /\p{Script=Gujarati}/u],
  ['gurmukhi', /\p{Script=Gurmukhi}/u],
  ['kannada', /\p{Script=Kannada}/u],
  ['malayalam', /\p{Script=Malayalam}/u],
  ['thai', /\p{Script=Thai}/u],
  ['hebrew', /\p{Script=Hebrew}/u],
  ['greek', /\p{Script=Greek}/u],
]
const LATIN = /\p{Script=Latin}/u
const DEVANAGARI = /\p{Script=Devanagari}/u

// Letters by script: Latin, Devanagari, and each other script by name.
function letters(text: string): { total: number; latin: number; deva: number; other: Map<string, number> } {
  const out = { total: 0, latin: 0, deva: 0, other: new Map<string, number>() }
  for (const ch of text) {
    if (!/\p{L}/u.test(ch)) continue
    out.total++
    if (LATIN.test(ch)) out.latin++
    else if (DEVANAGARI.test(ch)) out.deva++
    else {
      const name = SCRIPTS.find(([, re]) => re.test(ch))?.[0] ?? 'other'
      out.other.set(name, (out.other.get(name) ?? 0) + 1)
    }
  }
  return out
}

const otherCount = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0)

export function detectLang(text: string): Lang {
  const l = letters(text)
  if (l.total === 0) return 'en'
  if (l.deva / l.total >= 0.3) return 'hi'
  const other = otherCount(l.other)
  if (other / l.total > 0.5) {
    const top = [...l.other.entries()].sort((a, b) => b[1] - a[1])[0]![0]
    return `other:${top}`
  }
  const hinglish = wordsOf(text).filter(w => HINGLISH.has(w)).length
  return hinglish >= 2 ? 'hinglish' : 'en'
}

// V12: `en` under 5% non-Latin letters; `hi` 30%+ Devanagari; `hinglish`
// Latin script (Hinglish or plain English); `other:<script>` that script
// 30%+, or plain English. Never a third language.
export function langOk(hint: string, lang: Lang): boolean {
  const l = letters(hint)
  if (l.total === 0) return true
  const nonLatin = (l.total - l.latin) / l.total
  const english = nonLatin < 0.05
  if (lang === 'en' || lang === 'hinglish') return english
  if (lang === 'hi') return l.deva / l.total >= 0.3 && otherCount(l.other) === 0
  const script = lang.slice('other:'.length)
  if (english) return true
  const mine = l.other.get(script) ?? 0
  return mine / l.total >= 0.3 && l.deva === 0 && otherCount(l.other) === mine
}
