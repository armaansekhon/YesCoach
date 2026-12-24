// Live refine v3 §4.3 (v2 §3.2): the project vocabulary. Which of this project's files a
// draft is about, ranked locally (rare path words count most), so the model
// can only pick among files we listed. Pure: the wiring reads the history, the
// repo listing and the changed files and hands them in.
import type { Turn } from '../types'
import { contentWords } from './text'

const DAY = 86_400_000
const HISTORY_DAYS = 90
export const TOP_FILES = 5
export const LAST_TURN_FILES = 3

// One file the project knows: repo-relative path, how often Claude edited it
// and when last, whether it is changed now, whether the last turn edited it.
export type FileFact = { path: string; edits: number; lastEdit?: number; changed?: boolean; lastTurn?: boolean }
export type VocabFile = FileFact & { words: string[]; tail: string }
export type Vocab = { files: VocabFile[]; idf: Map<string, number>; words: Set<string> }
// A ranked candidate: a file, or a folder (`folder`: how many of the
// project's files are under it, its path ending in `/`); `share`: its score
// over the top score.
export type Ranked = { file: VocabFile; score: number; word?: string; tail: string; folder?: number; share?: number }

// §4.3: a file matched by one draft word only counts when that word is rare
// (IDF ≥ 2.0); candidates under 40% of the top score are dropped.
export const RARE_IDF = 2.0
export const SCORE_FLOOR = 0.4

// `src/features/verify/VerifyScreen.tsx` → src, features, verify, screen:
// folders and the name split at CamelCase, kebab, snake and dots; the
// extension dropped; each word once.
export function pathWords(path: string): string[] {
  const segs = path.split('/').filter(Boolean)
  const last = segs.pop() ?? ''
  const name = last.includes('.') && !last.startsWith('.') ? last.slice(0, last.lastIndexOf('.')) : last
  const out: string[] = []
  for (const seg of [...segs, name]) {
    for (const part of seg.split(/[-_.\s]+/)) {
      for (const w of part.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/)) {
        const lw = w.toLowerCase()
        if (lw.length >= 2 && /\p{L}/u.test(lw) && !out.includes(lw)) out.push(lw)
      }
    }
  }
  return out
}

// Each path by its shortest tail that no other path ends with: the folder
// and the file at least (`verify/VerifyScreen.tsx`), more where two read alike.
export function shortestTails(paths: readonly string[]): Map<string, string> {
  const segs = paths.map(p => p.split('/').filter(Boolean))
  const out = new Map<string, string>()
  segs.forEach((s, i) => {
    let k = Math.min(2, s.length)
    const tail = (x: string[], n: number) => x.slice(-n).join('/')
    while (k < s.length && segs.some((o, j) => j !== i && tail(o, k) === tail(s, k))) k++
    out.set(paths[i]!, tail(s, k))
  })
  return out
}

export function buildVocab(facts: readonly FileFact[]): Vocab {
  const tails = shortestTails(facts.map(f => f.path))
  const files = facts.map(f => ({ ...f, words: pathWords(f.path), tail: tails.get(f.path) ?? f.path }))
  const df = new Map<string, number>()
  for (const f of files) for (const w of f.words) df.set(w, (df.get(w) ?? 0) + 1)
  const n = files.length
  const idf = new Map<string, number>()
  for (const [w, d] of df) idf.set(w, Math.log((n + 1) / d))
  return { files, idf, words: new Set(df.keys()) }
}

// A draft word matches a path word: the same, one a prefix of the other with
// the shorter 4+ letters, or a plain plural.
export function wordMatches(draft: string, path: string): boolean {
  if (draft === path) return true
  if (draft === `${path}s` || path === `${draft}s` || draft === `${path}es` || path === `${draft}es`) return true
  const [short, long] = draft.length <= path.length ? [draft, path] : [path, draft]
  return short.length >= 4 && long.startsWith(short)
}

const recency = (f: FileFact, now: number): number => {
  if (f.lastEdit === undefined) return 0.75
  const days = (now - f.lastEdit) / DAY
  if (days < 7) return 1
  if (days >= HISTORY_DAYS) return 0.5
  return 1 - (0.5 * (days - 7)) / (HISTORY_DAYS - 7)
}

// Score = Σ IDF of the draft's words that match a path word × (1 + 0.3·ln(1 +
// edits)) × recency × 1.5 when changed now; a file matched by one common
// word only is left out. Folders roll up their files (folderRollup), the
// floor drops the weak, and the top 5 go, then up to 3 of the last turn's
// files (what "this" and "isko" usually mean), score 0.
// Hint study 2026-12-18: the filler of real run-on drafts ("first",
// "properly", "slight", "once", "better") named files like useFirstRun.ts.
// They say how, never where.
const NOT_WHERE = new Set([
  'first', 'properly', 'proper', 'really', 'slight', 'slightly', 'very', 'little', 'bit', 'better', 'best', 'good', 'great', 'nice', 'quick', 'quickly',
  'fast', 'once', 'today', 'tomorrow', 'yesterday', 'later', 'already', 'currently', 'current', 'recent', 'recently', 'earlier', 'before', 'after', 'well',
  'going', 'think', 'thing', 'things', 'something', 'anything', 'everything', 'issue', 'issues', 'working', 'work', 'done', 'complete', 'completely',
  'need', 'needs', 'want', 'check', 'look', 'looks', 'seems', 'feel', 'feels', 'kind', 'sort', 'way', 'ways', 'other', 'another', 'more', 'less', 'much',
  'many', 'every', 'each', 'whole', 'entire', 'research', 'implement', 'impliment', 'integrate', 'should', 'would', 'could', 'their', 'there', 'them',
])
export function rankFiles(draft: string, vocab: Vocab, now: number): Ranked[] {
  const words = [...new Set(contentWords(draft))].filter(w => !NOT_WHERE.has(w))
  const matched: Ranked[] = []
  const rare = new Set<string>()
  for (const f of vocab.files) {
    let sum = 0
    let hits = 0
    let best: { word: string; idf: number } | undefined
    for (const w of words) {
      let top = 0
      for (const p of f.words) if (wordMatches(w, p)) top = Math.max(top, vocab.idf.get(p) ?? 0)
      if (top > 0) {
        sum += top
        hits++
        if (!best || top > best.idf) best = { word: w, idf: top }
      }
    }
    if (sum <= 0) continue
    if (hits > 1 || best!.idf >= RARE_IDF) rare.add(f.path)
    const score = sum * (1 + 0.3 * Math.log(1 + f.edits)) * recency(f, now) * (f.changed ? 1.5 : 1)
    matched.push({ file: f, score, tail: f.tail, ...(best ? { word: best.word } : {}) })
  }
  // A folder rolls up every matched file; a file alone stands only on a rare word.
  const all = [...folderRollup(matched, vocab, words), ...matched.filter(r => rare.has(r.file.path))]
  all.sort((a, b) => b.score - a.score || (b.folder ?? 0) - (a.folder ?? 0) || b.file.edits - a.file.edits || (b.file.lastEdit ?? 0) - (a.file.lastEdit ?? 0))
  const topScore = all[0]?.score ?? 0
  const top = all.filter(r => r.score >= SCORE_FLOOR * topScore).slice(0, TOP_FILES).map(r => ({ ...r, share: r.score / topScore }))
  const last = vocab.files.filter(f => f.lastTurn && !top.some(t => t.file.path === f.path)).slice(0, LAST_TURN_FILES)
  return [...top, ...last.map(f => ({ file: f, score: 0, tail: f.tail }))]
}

// §4.3 folder roll-up: 2 or more matched files under one folder whose own
// name matches a draft word become one candidate, `src/features/verify/`,
// scored as its files together, so it ranks above each of them.
export function folderRollup(scored: readonly Ranked[], vocab: Vocab, words: readonly string[]): Ranked[] {
  const by = new Map<string, Ranked[]>()
  for (const r of scored) {
    const segs = r.file.path.split('/').slice(0, -1)
    for (let i = segs.length; i >= 1; i--) {
      const name = segs[i - 1]!
      const hit = words.find(w => pathWords(name).some(p => wordMatches(w, p)))
      if (!hit) continue
      const dir = `${segs.slice(0, i).join('/')}/`
      by.set(dir, [...(by.get(dir) ?? []), r])
      break
    }
  }
  const out: Ranked[] = []
  for (const [dir, members] of by) {
    if (members.length < 2) continue
    const under = vocab.files.filter(f => f.path.startsWith(dir))
    const lastEdit = Math.max(0, ...under.map(f => f.lastEdit ?? 0))
    const file: VocabFile = { path: dir, edits: under.reduce((n, f) => n + f.edits, 0), ...(lastEdit > 0 ? { lastEdit } : {}), ...(under.some(f => f.changed) ? { changed: true } : {}), words: pathWords(dir), tail: dir }
    const word = words.find(w => pathWords(dir.split('/').slice(-2, -1)[0] ?? '').some(p => wordMatches(w, p)))
    out.push({ file, score: members.reduce((n, m) => n + m.score, 0), tail: dir, folder: under.length, ...(word ? { word } : {}) })
  }
  return out
}

// The draft already names one of the project's files: its path or file name.
export function namesKnownPath(draft: string, vocab: Vocab): boolean {
  const d = draft.toLowerCase()
  return vocab.files.some(f => {
    const base = f.path.split('/').pop() ?? ''
    return d.includes(f.path.toLowerCase()) || (base.includes('.') && new RegExp(`(^|[^\\w.])${escape(base.toLowerCase())}\\b`).test(d))
  })
}
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// This project's files from the person's history: each path Claude edited in
// the last 90 days under `cwd`, repo-relative, with its edits and last edit.
export function historyFacts(turns: readonly Turn[], cwd: string, now: number): FileFact[] {
  const root = cwd.endsWith('/') ? cwd : `${cwd}/`
  const by = new Map<string, FileFact>()
  for (const t of turns) {
    const at = Date.parse(t.ts)
    if (!(now - at <= HISTORY_DAYS * DAY)) continue
    for (const file of t.files) {
      if (!file.startsWith(root)) continue
      const path = file.slice(root.length)
      // A tool's own folder (.superpowers/…): never what "the login box" means.
      if (/(^|\/)\./.test(path)) continue
      const cur = by.get(path)
      if (cur) {
        cur.edits++
        cur.lastEdit = Math.max(cur.lastEdit ?? 0, at)
      } else by.set(path, { path, edits: 1, lastEdit: at })
    }
  }
  return [...by.values()]
}

// Facts about the same file from several sources, merged into one.
export function mergeFacts(...lists: readonly FileFact[][]): FileFact[] {
  const by = new Map<string, FileFact>()
  for (const list of lists) {
    for (const f of list) {
      const cur = by.get(f.path)
      if (!cur) by.set(f.path, { ...f })
      else {
        cur.edits = Math.max(cur.edits, f.edits)
        if (f.lastEdit !== undefined) cur.lastEdit = Math.max(cur.lastEdit ?? 0, f.lastEdit)
        if (f.changed) cur.changed = true
        if (f.lastTurn) cur.lastTurn = true
      }
    }
  }
  return [...by.values()]
}

const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', 'out', 'target', 'coverage', 'Pods', 'vendor', 'DerivedData', '__pycache__', 'venv'])
const LOCKS = /(^|-)lock\.(json|ya?ml)$|\.lock$|^package-lock\.json$|^npm-shrinkwrap\.json$/i
const BINARY = /\.(png|jpe?g|gif|webp|ico|icns|bmp|tiff?|pdf|zip|gz|tgz|tar|rar|7z|mp4|mov|avi|mp3|wav|ogg|woff2?|ttf|otf|eot|so|dylib|dll|exe|bin|jar|class|o|a|pyc|db|sqlite|wasm|map|min\.js)$/i

// The repo walk leaves out build and vendor folders, hidden folders, lock files and binaries.
export function skipEntry(name: string, isDir: boolean): boolean {
  if (isDir) return name.startsWith('.') || SKIP_DIRS.has(name)
  return LOCKS.test(name) || BINARY.test(name)
}

// The simple part of a .gitignore: names, globs, `dir/`, a leading `/`.
// Negations are left out (a file they bring back is simply not offered).
export function ignoreRules(gitignore: string): (rel: string, isDir: boolean) => boolean {
  // Security (audit M2): a hostile .gitignore cannot freeze the hints — 64 KB,
  // 300 short rules, at most 4 stars each, runs of ** collapsed.
  const rules = gitignore
    .slice(0, 64 * 1024)
    .split('\n')
    .map(l => l.trim())
    .filter(l => l !== '' && !l.startsWith('#') && !l.startsWith('!') && l.length <= 200 && (l.match(/\*/g)?.length ?? 0) <= 4)
    .slice(0, 300)
    .map(l => l.replace(/\*{3,}/g, '**').replace(/(\*\*\/)+/g, '**/'))
    .map(l => {
      const dirOnly = l.endsWith('/')
      const body = l.replace(/\/$/, '')
      const anchored = body.startsWith('/') || body.slice(0, -1).includes('/')
      const glob = body.replace(/^\//, '')
      const re = new RegExp(`^${glob.split('**').map(p => p.split('*').map(q => q.split('?').map(escape).join('[^/]')).join('[^/]*')).join('.*')}$`)
      return { dirOnly, anchored, re }
    })
  return (rel, isDir) =>
    rules.some(r => {
      if (r.dirOnly && !isDir) return false
      if (r.anchored) return r.re.test(rel)
      return rel.split('/').some(seg => r.re.test(seg))
    })
}
