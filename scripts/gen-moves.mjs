// Generates plugin/hooks/lib/moves-data.ts from the researched catalogue
// (pro-moves.json: public sources, verified links; no user data).
// Usage: node scripts/gen-moves.mjs <path/to/pro-moves.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SIGNALS = readFileSync(fileURLToPath(new URL('../plugin/hooks/lib/signals.ts', import.meta.url)), 'utf8')
const vocab = new Set([...SIGNALS.matchAll(/'([a-z_]+)'/g)].map(m => m[1]))
const src = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const str = (v, what) => { if (typeof v !== 'string' || !v.trim()) throw new Error(`${what}: missing`); return v }
const list = (v, what) => { if (!Array.isArray(v) || !v.length) throw new Error(`${what}: empty`); return v.map((x, i) => str(x, `${what}[${i}]`)) }
const moves = src.moves.map(m => {
  const id = str(m.id, 'id')
  for (const s of m.signals ?? []) if (!vocab.has(s)) throw new Error(`${id}: unknown signal ${s}`)
  if (!m.signals?.length) throw new Error(`${id}: no signals`)
  for (const u of m.sources) if (!/^https:\/\//.test(u)) throw new Error(`${id}: bad source ${u}`)
  const st = m.study
  return {
    id, track: m.track === 'principle' ? 'principle' : 'feature', name: str(m.name, `${id}.name`), category: str(m.category, `${id}.category`), level: m.level,
    hook: str(m.hook, `${id}.hook`), hook_hi: str(m.hinglish_hook, `${id}.hinglish_hook`), why: str(m.why_amazing, `${id}.why_amazing`),
    example: { before: str(m.example.before, `${id}.example.before`), after: str(m.example.after, `${id}.example.after`) },
    steps: list(m.steps, `${id}.steps`), try_now: str(m.try_now, `${id}.try_now`), challenge: str(m.challenge, `${id}.challenge`),
    sources: list(m.sources, `${id}.sources`), min_version: m.min_version ?? null, works_with: Array.isArray(m.works_with) ? m.works_with : [String(m.works_with ?? 'any AI')],
    signals: m.signals, uses: m.uses ?? [],
    study: {
      what: str(st.what, `${id}.study.what`), why_it_works: str(st.why_it_works, `${id}.study.why`), how: list(st.how, `${id}.study.how`),
      walkthrough: list(st.walkthrough, `${id}.study.walkthrough`), pitfalls: (st.pitfalls ?? []).map((p, i) => ({ mistake: str(p.mistake, `${id}.pitfalls[${i}].mistake`), avoid: str(p.avoid, `${id}.pitfalls[${i}].avoid`) })),
      practice: ['easy', 'medium', 'stretch'].map(k => ({ level: k, task: str(st.practice?.[k], `${id}.practice.${k}`) })),
      go_deeper: (st.go_deeper ?? []).map(g => ({ url: str(g.url, `${id}.go_deeper.url`), note: str(g.why ?? g.note, `${id}.go_deeper.why`) })), minutes: Number(st.minutes) || 5,
    },
    study_hi: str(m.study_hi, `${id}.study_hi`),
  }
})
const ids = new Set()
for (const m of moves) { if (ids.has(m.id)) throw new Error(`duplicate ${m.id}`); ids.add(m.id) }
const out = `// Generated from pro-moves.json v${src.version} by scripts/gen-moves.mjs — do not edit by hand.
// ${moves.length} entries: Claude Code features and principles that work with any AI; public, verified sources.
import type { Move } from './moves'

export const LIBRARY_VERSION = ${JSON.stringify(src.version)}
export const MOVES: readonly Move[] = ${JSON.stringify(moves, null, 1)}
`
writeFileSync(fileURLToPath(new URL('../plugin/hooks/lib/moves-data.ts', import.meta.url)), out)
console.log(`moves-data.ts: ${moves.length} entries, v${src.version}`)
