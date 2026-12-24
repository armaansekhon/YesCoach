// What a message used, for someone who never heard of a cache: one sentence,
// at most four parts, one tip. The parts add up to the figure in the sentence
// (re-reads at a tenth, as they are counted). Pure.
import type { WhyBreakdown } from '../../types'
import { INK } from './pics'
import { fmtTokens } from './stats'

type Score = { cheaperThanPct: number }

export type Part = { name: string; n: number; color: string }
export type WhyShort = { title: string; parts: Part[]; tip: string }
export const size = (n: number): string => (n < 1000 ? 'under 1k' : fmtTokens(n))

export function verdict(s: Score | null | undefined): string | null {
  if (!s) return null
  return s.cheaperThanPct >= 70 ? 'less than usual for you' : s.cheaperThanPct >= 30 ? 'normal for you' : 'more than usual for you'
}
// Under the person's message: "19k tokens, normal for you".
export const costLine = (s: Score | null, tokens: number): string => [`${size(tokens)} tokens`, verdict(s)].filter(Boolean).join(', ')

export function whyShort(b: WhyBreakdown, s?: Score | null): WhyShort {
  const reread = b.reread * 0.1
  const total = b.afterCache ?? reread + b.fresh + b.output
  const helpers = b.agents ? Math.max(0, total - reread - b.fresh - b.output) : 0
  const parts = ([
    { name: 'Re-reading this chat, your instructions and tools', n: reread, color: INK.orange },
    { name: 'Reading new files and tool results', n: b.fresh, color: INK.amber },
    { name: 'Writing the answer', n: b.output, color: INK.blue },
    { name: 'Helpers working on their own', n: helpers, color: INK.green },
  ] satisfies Part[]).filter(p => p.n >= 1)
  const top = [...parts].sort((a, z) => z.n - a.n)[0]?.name ?? ''
  const v = verdict(s)
  const setup = b.setup ? Object.values(b.setup).reduce((x, y) => x + y, 0) : 0
  const mostlySetup = b.setup !== undefined && b.conversation !== undefined && setup > b.conversation
  const tip = v === 'less than usual for you' ? 'Nothing to change. Keep working like this.'
    : top.startsWith('Reading new') ? 'Name the file with @, so Claude does not read others to find it.'
      : top.startsWith('Writing') ? 'Ask for a short answer when you need only the main point.'
        : top.startsWith('Helpers') ? 'Keep helpers for wide searches. Small jobs cost less without them.'
          : mostlySetup && (b.fill ?? 0) < 50 ? 'Turn off connected tools and skills you do not use. They are read with every message.'
            : 'Start a new chat when you change topic. Claude then has less to re-read.'
  return { title: `This message used ${size(total)} tokens.${v ? ` That is ${v}.` : ''}`, parts, tip }
}
