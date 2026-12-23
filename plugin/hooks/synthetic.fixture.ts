// A made-up history for the report's tests and its review render: no real
// prompt of anyone's. 30 days; UI goes well, plain questions need fix-ups more
// often, and short replies typed into very long chats cost the most.
import type { Kind, Turn } from './lib/types'

const START = Date.parse('2026-11-17T09:00:00.000Z')
const DAY = 86_400_000

export function syntheticHistory(): Turn[] {
  let seq = 0
  const out: Turn[] = []
  const mk = (day: number, o: Partial<Turn>): Turn => {
    const i = seq++
    return {
      id: `t${i}`, sessionId: `s${day % 9}`, project: `p${day % 3}`, ts: new Date(START + day * DAY + (i % 600) * 60_000).toISOString(),
      excerpt: `prompt ${i}`, promptChars: 60, ctxAtSend: 120_000, tokens: 600_000, toolCalls: 3, agents: 0, kind: 'chat',
      files: [], interrupted: false, fixup: false, model: 'm', ...o,
    }
  }
  // One task: its own chat, with a fix-up right after when `fix`.
  const task = (day: number, kind: Kind, fix: boolean, o: Partial<Turn>) => {
    const t = mk(day, { kind, sessionId: `task${seq}`, ...o })
    out.push(t)
    if (fix) out.push(mk(day, { kind, sessionId: t.sessionId, ts: new Date(Date.parse(t.ts) + 30_000).toISOString(), fixup: true, excerpt: 'no, put it back the way it was' }))
  }
  const ctxs = [30_000, 90_000, 200_000, 420_000, 700_000]
  for (let i = 0; i < 200; i++) {
    const ctx = ctxs[i % 5]!
    task(i % 30, 'ui', i % 30 === 0, { excerpt: `make the save button in src/Settings.tsx full width on mobile, done when it fits ${i}`, ctxAtSend: ctx, tokens: Math.round(ctx * 4 + i * 1_000) })
  }
  for (let i = 0; i < 100; i++) {
    const ctx = ctxs[(i + 2) % 5]!
    task(i % 30, 'chat', i % 5 === 0, { excerpt: `explain how the token refresh works in this app ${i}`, ctxAtSend: ctx, tokens: Math.round(ctx * 3 + i * 2_000) })
  }
  for (let i = 0; i < 40; i++) task(i % 30, 'git', i % 8 === 0, { excerpt: `commit the settings work on a new branch ${i}`, tokens: 300_000 + i * 1_000 })
  for (let i = 0; i < 20; i++) task(i, 'docs', i === 3, { excerpt: `update the readme with the new setup steps ${i}`, tokens: 200_000 + i * 1_000 })
  for (let i = 0; i < 6; i++) task(i * 4, 'feature', false, { excerpt: `add a pause option to the account page ${i}` })
  // Short replies in very long chats: dear, some with helper agents.
  const replies = ['continue', 'yes', 'continue', 'go on', 'continue']
  for (let i = 0; i < 20; i++) {
    out.push(mk(i + 5, { kind: 'ui', excerpt: replies[i % 5]!, promptChars: replies[i % 5]!.length, ctxAtSend: 450_000 + i * 5_000, tokens: 6_000_000 + i * 400_000, agents: i === 19 ? 12 : 0 }))
  }
  // Words a page must escape, and a link it must hide.
  out.push(mk(29, { kind: 'chat', excerpt: 'why does <b>&amp; "quote" \'x\' break? see https://example.com/a?b=1' }))
  return out
}
