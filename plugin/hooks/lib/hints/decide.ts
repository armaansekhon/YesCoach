// What becomes of one model answer (fresh or cached): the addition and the
// best version each held to their checks, the best version kept only when
// clearly better and when it fits the block, and the one offer to show — or
// none, or the check that held it back. Pure: the wiring (hints.tsx) logs
// `log`, paints the offer, keeps the rows.
import { concreteAdds } from './concrete'
import type { Offer } from './ghost'
import type { Intent } from './gate'
import type { Lang } from './lang'
import type { Pack } from './pack'
import type { ModelAnswer } from './parse'
import { NO_WHERE, PIECE, piecesAdded, piecesIn } from './tasks'
import type { Piece, TaskType } from './tasks'
import { bestBlock } from './teach'
import type { Habit } from './teach'
import { addsThatFit, sentencesOf, strongFile, validateAnswer, validateBest } from './validate'
import type { BestDrop, Check, Muted } from './validate'
import { wordsOf } from './text'

export type DecideCtx = {
  typed: string
  intent: Intent
  lang: Lang
  busy: boolean
  hasPaste: boolean
  quiet: Muted
  prefix: string
  recent: readonly { kind: string; ref?: string }[]
  sameDraft: boolean
  // The F ids whose path exists.
  existing: ReadonlySet<string>
  taskType: TaskType
  missing: readonly Piece[]
  // Habits the person now writes themselves.
  skip: readonly Habit[]
  lesson: (adds: readonly Habit[]) => string | null
  columns: number
  lane: 'model' | 'cache'
  // The answer was written for this very draft (a prefix cache hit was not).
  bestFor: boolean
}
export type Decision =
  | { offer: Offer & { plain?: string }; log: string[] }
  | { none: true; log: string[] }
  | { drop: Check | BestDrop | 'B-weak'; kind: string; log: string[] }

export function decide(a: ModelAnswer, pack: Pack, c: DecideCtx): Decision {
  const log: string[] = []
  const v = validateAnswer(a, {
    draft: c.typed, intent: c.intent, lang: c.lang, busy: c.busy, pack, muted: c.quiet, recent: c.recent, sameDraft: c.sameDraft,
    existing: c.existing, columns: c.columns, prefix: c.prefix, ...(pack.stat?.short ? { stat: pack.stat.short } : {}), taskType: c.taskType, missing: c.missing,
  })
  log.push(`answer: ${a.k} · gain ${a.gain}${a.add ? ` · ${wordsOf(a.add).length} words` : ''}${a.best ? ` · best ${wordsOf(a.best).length} words` : ''} (${c.lane})`)
  // v4: the best version, checked on its own; it can stand even where the
  // addition is held back. Never where it would lose part of the box: a
  // paste or image, a draft cut for length or a secret scrubbed out, a
  // draft other than the one it was written for.
  const whyNot = !a.best ? null : !c.bestFor ? 'B-other-draft' : c.hasPaste ? 'B-paste' : pack.lossy ? 'B-lossy' : null
  if (whyNot) log.push(`best held back: ${whyNot}`)
  const bv = a.best && !whyNot ? validateBest(a.best, { draft: c.typed, lang: c.lang, pack, gain: a.gain, existing: c.existing, muted: c.quiet, taskType: c.taskType }) : null
  // --debug only (the person's own log): the text held back, to judge the rule.
  if (bv && 'drop' in bv) log.push(`best held back: ${bv.drop} · "${a.best}"`)
  if (bv && 'ok' in bv && bv.cut) log.push(`best repaired: cut ${bv.cut.join(',')}`)
  // Only pieces this draft lacked (the learned ones left out too).
  const adds = addsThatFit(a.adds, c.missing).filter(h => !c.skip.includes(h))
  // Only when clearly better: confident, and real facts added (each once;
  // a guessed file is none). Counted on the text that shows (after any cut),
  // checklist pieces included for every type.
  const strongId = (id: string) => {
    const file = pack.files.find(x => x.id === id)
    return file !== undefined && strongFile(file, a.gain)
  }
  const cutBest = bv && 'ok' in bv && bv.cut ? bv.ok : undefined
  const facts = cutBest === undefined
    ? concreteAdds(a.best, c.typed, strongId)
    : concreteAdds(cutBest, c.typed) + pack.files.filter(x => cutBest.includes(`@${x.path}`) && strongId(x.id)).length
  const added = piecesAdded(cutBest ?? a.best, c.typed)
  const real = Math.max(facts, added)
  // Live run 2026-12-18: one real piece the draft lacked is enough for a
  // text answer (the block names it). A change with files: two at gain 2, one at gain 3.
  // Hint study 2026-12-18: where the ending is held back too, the person
  // would see the generic line instead: one real addition is enough then.
  const alone = !('ok' in v)
  const strong = a.gain >= 2 && (NO_WHERE.has(c.taskType) || alone ? real >= 1 : real >= 2 || (a.gain >= 3 && real >= 1))
  if (bv && 'ok' in bv && !strong) log.push(`best held back: B-weak (gain ${a.gain}, ${real} real additions, ${c.taskType})`)
  // The block shows all of what Tab would put in, or the best version is
  // not offered: too many rows, its last sentences go first (the ask itself always stays).
  const block = (ghost: string, text: string, list: readonly Habit[] = adds) => bestBlock({ best: text, adds: list, lesson: c.lesson(list), ghost: ghost !== '', width: c.columns })
  let bestText = bv && 'ok' in bv && strong ? bv.ok : undefined
  while (bestText !== undefined && block('', bestText) === null && sentencesOf(bestText).length > 1) bestText = sentencesOf(bestText).slice(0, -1).join(' ')
  if (bestText !== undefined && block('', bestText) === null) {
    log.push('best held back: B-rows (more than the block shows)')
    bestText = undefined
  }
  // "Added" names only what the text that shows still adds.
  const trimmed = cutBest !== undefined || (bv !== null && 'ok' in bv && bestText !== undefined && bestText !== bv.ok)
  const shownAdds = trimmed ? adds.filter(h => !(h in PIECE) || piecesIn(bestText ?? '').includes(h as Piece)) : adds
  const best = bestText !== undefined ? { text: bestText, adds: shownAdds } : undefined
  const bestOffer = (ghost: string, take: Offer['take'], base: { kind: string; ref: string; gain?: number; path?: string; word?: string }, plain?: string): Offer & { plain?: string } => ({
    ...base, lane: c.lane, ghost, ...(take ? { take } : {}), line: block(ghost, best!.text, best!.adds)!, best, ...(plain !== undefined ? { plain } : {}),
  })
  if (best && ('none' in v || 'drop' in v)) {
    if ('drop' in v) log.push(`reject ${v.drop}: ${v.kind} (gain ${a.gain}, ${c.lane}) · best version shown alone`)
    return { offer: bestOffer('', undefined, { kind: a.k === 'none' ? 'best' : a.k, ref: 'best', gain: a.gain }), log }
  }
  // Hint study 2026-12-18: a best version written and held back is no "the
  // draft is fine": the draft may be asked again once it says a little more.
  if ('none' in v && bv && 'drop' in bv) return { drop: bv.drop, kind: 'best', log }
  if ('none' in v && a.best && !best) return { drop: 'B-weak', kind: 'best', log }
  if ('none' in v) return { none: true, log }
  if ('drop' in v) {
    log.push(`reject ${v.drop}: ${v.kind} (gain ${a.gain}, ${c.lane}) · "${a.add}" · why "${a.why ?? ''}"`)
    return { drop: v.drop, kind: v.kind, log }
  }
  const ok = v.ok
  const offer: Offer & { plain?: string } = best
    ? bestOffer(ok.add, { text: ok.add, mode: 'append' }, { kind: ok.kind, ref: ok.ref, gain: ok.gain, ...(ok.path ? { path: ok.path } : {}), ...(ok.word ? { word: ok.word } : {}) }, ok.line)
    : { kind: ok.kind, lane: c.lane, ghost: ok.add, take: { text: ok.add, mode: 'append' }, line: ok.line, ref: ok.ref, gain: ok.gain, ...(ok.path ? { path: ok.path } : {}), ...(ok.word ? { word: ok.word } : {}) }
  return { offer, log }
}
