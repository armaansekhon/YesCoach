// 4b: a small engine world for the notebook and the brain: files with
// versions, the store, a clock, toasts. Synthetic data only.
import { mock } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Turn } from './lib/types'

export const DATA = '/cfg/yescoach'
const enc = new TextEncoder()
const dec = new TextDecoder()

export function nbWorld(t: Engine, on: On, opts: { now: number; turns?: Turn[]; store?: Record<string, unknown>; denyWrite?: RegExp; ownModel?: true; files?: Record<string, string> }) {
  const clock = mock.clock(on, { now: opts.now })
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg', HOME: '/h' })
  const files = new Map<string, { b: Uint8Array; v: number }>()
  const put = (p: string, text: string) => files.set(p, { b: enc.encode(text), v: (files.get(p)?.v ?? 0) + 1 })
  for (const [p, x] of Object.entries(opts.files ?? {})) put(p, x)
  if (opts.turns) {
    const byMonth = new Map<string, Turn[]>()
    for (const x of opts.turns) byMonth.set(x.ts.slice(0, 7), [...(byMonth.get(x.ts.slice(0, 7)) ?? []), x])
    for (const [m, ts] of byMonth) put(`${DATA}/turns-${m}.jsonl`, ts.map(x => JSON.stringify(x) + '\n').join(''))
  }
  const store = new Map<string, unknown>(Object.entries({ firstRunDone: true, welcomeShown: true, ...(opts.store ?? {}) }))
  const toasts: string[] = []
  const logs: string[] = []
  let deny = opts.denyWrite
  on('fs.list', (_, e) => {
    const dir = e.path.replace(/\/$/, '') + '/'
    const seen = new Map<string, { name: string; kind: 'file' | 'dir'; size: number; mtimeMs: number; isLink: boolean }>()
    for (const [p, f] of files) {
      if (!p.startsWith(dir)) continue
      const rest = p.slice(dir.length)
      const name = rest.split('/')[0] ?? ''
      const isDir = rest.includes('/')
      seen.set(name, { name, kind: isDir ? 'dir' : 'file', size: isDir ? 0 : f.b.length, mtimeMs: opts.now, isLink: false })
    }
    return seen.size ? { value: [...seen.values()] } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.stat', (_, e) => {
    const f = files.get(e.path)
    return f ? { value: { kind: 'file', size: f.b.length, mtimeMs: opts.now, isLink: false, version: f.v } } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.exists', (_, e) => ({ value: files.has(e.path) }))
  on('fs.read', (_, e) => {
    const f = files.get(e.path)
    if (!f) return { deny: `${e.path} failed: ENOENT` }
    const off = e.offset ?? 0
    const part = f.b.subarray(off, e.length === undefined ? f.b.length : off + e.length)
    return { value: e.as === 'bytes' ? { base64: (part as any).toBase64() } : dec.decode(part) }
  })
  on('fs.write', (_, e) => {
    if (deny && deny.test(e.path)) return { deny: `${e.path} failed: EACCES` }
    const cur = files.get(e.path)?.v ?? 0
    if (e.ifVersion !== undefined && e.ifVersion !== cur) return { value: { isSet: false, version: cur } }
    put(e.path, e.text)
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: files.get(e.path)!.v } }
  })
  on('fs.remove', (_, e) => {
    files.delete(e.path)
    return { value: e.ifVersion === undefined ? undefined : { isDeleted: true, version: 0 } }
  })
  on('store.get', (_, e) => (e.isVersioned ? { value: store.get(e.key), version: store.has(e.key) ? 1 : 0 } : { value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: 2 } }
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: '/work/app' }))
  on('session.id', () => ({ value: 's1' }))
  on('session.usage', () => ({ value: { startedAt: opts.now, context: { window: 200_000, breakdown: { isPersistedOffBox: false } as never }, rateLimits: [] } }))
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'macos', isHosted: false, isWorkspaceRemote: false } }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('ui.log', (_, e) => { logs.push(e.text); return { value: undefined } })
  on('ui.toast', (_, e) => { toasts.push(e.text); return { value: undefined } })
  // `ownModel`: the test answers the model itself.
  if (!opts.ownModel) on('model.complete', () => ({ deny: 'no model in this test' }))
  return {
    files, store, toasts, logs, clock,
    put,
    allowWrites() { deny = undefined },
    text: (p: string): string | undefined => { const f = files.get(p); return f ? dec.decode(f.b) : undefined },
    json: <T>(p: string): T | undefined => { const f = files.get(p); return f ? (JSON.parse(dec.decode(f.b)) as T) : undefined },
    async start(isInteractive = true) {
      await t.session.start({ cwd: '/work/app', surface: 'desktop', isInteractive })
      await this.settle()
    },
    async settle() {
      for (let i = 0; i < 30; i++) await clock.settle()
    },
  }
}

let n = 0
// A synthetic stored turn.
export const turnAt = (at: number, text: string, more: Partial<Turn> = {}): Turn =>
  ({ id: `x${n++}`, sessionId: 's', project: 'p', ts: new Date(at).toISOString(), excerpt: text.slice(0, 160), promptChars: text.length, ctxAtSend: 0, tokens: 1000, afterCache: 800, toolCalls: 0, agents: 0, kind: 'feature', files: [], interrupted: false, fixup: false, model: 'm', ...more })
