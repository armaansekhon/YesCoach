import { cleanText } from './clean'
// Words that name a secret, with any suffix (`password_hash`, `token_value`); a
// prefix (`access_`, `OPENAI_`) is allowed by not anchoring the start.
const KEY = '(?:password|passwd|pwd|pass|secret|token|api[_-]?key|auth)[A-Za-z0-9_-]*'
// A quoted value runs to its closing quote, or to the end of the line if none.
const VALUE = '("[^"\\n]*"?|\'[^\'\\n]*\'?|\\S+)'
// Names that count or bound something (`my_token_count`), not secrets.
const NOT_SECRET = /(count|len|length|limit|max|min|size)$/i

const hide = (m: string, k: string, sep: string, v: string): string => {
  if (NOT_SECRET.test(k) || /^bearer$/i.test(v) || v.startsWith('[secret]')) return m
  const q = v[0]
  if (q !== '"' && q !== "'") return k + sep + '[secret]'
  return k + sep + q + '[secret]' + (v.length > 1 && v.endsWith(q) ? q : '')
}

// Specific patterns first, generic long-token rule last, so labels stay intact.
const RULES: Array<[RegExp, string | ((...a: string[]) => string)]> = [
  // Security (audit L6): private keys, Basic auth, passwords in URLs, more token shapes, long hex keys.
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[secret]'],
  [/\b(Basic\s+)[A-Za-z0-9+/=]{8,}/gi, '$1[secret]'],
  [/\b([a-z][a-z0-9+.-]*:\/\/[^\s:/@]*:)[^\s@/]+@/gi, '$1[secret]@'],
  [/\b(?:xox[abposr]-|gh[opsur]_|github_pat_|glpat-|npm_|hf_|sk-ant-)[A-Za-z0-9_-]{10,}/g, '[secret]'],
  [/AIza[0-9A-Za-z_-]{35}/g, '[secret]'],
  [/\b[rs]k_(live|test)_[A-Za-z0-9]{16,}/g, '[secret]'],
  [/\bsk-[A-Za-z0-9_-]{16,}/g, '[secret]'],
  [/ghp_[A-Za-z0-9]{20,}/g, '[secret]'],
  [/AKIA[0-9A-Z]{16}/g, '[secret]'],
  [/eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[secret]'],
  [/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{7,}/gi, '$1[secret]'],
  // key = value, key: value (also quoted, as in JSON)
  [new RegExp(`(${KEY})(["']?\\s*[:=]\\s*)${VALUE}`, 'gi'), hide],
  // a command-line flag and its value: --password hunter2
  [new RegExp(`(--[A-Za-z0-9_-]*?${KEY})([ \\t]+)(?![-\\[])${VALUE}`, 'gi'), hide],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g, '[email]'],
  [/\b[0-9a-f]{32,}\b/gi, '[secret]'],
  [/[A-Za-z0-9+/=_-]{40,}/g, '[secret]'],
]

export function scrub(text: string): string {
  let out = text
  for (const [re, rep] of RULES) out = out.replace(re, rep as string)
  return out
}

export function excerpt(text: string, max = 160): string {
  const chars = Array.from(cleanText(scrub(text)).replace(/\s+/g, ' ').trim())
  if (chars.length <= max) return chars.join('')
  return chars.slice(0, max - 1).join('') + '…'
}
