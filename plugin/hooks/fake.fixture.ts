// 4b: a fake engine for the brain's and the check-up's `$` functions — files
// with versions, the store, a clock, toasts. Synthetic data only.
import type { EngineInterface } from 'claude-code'

export const FDATA = '/cfg/yescoach'
export function fake$(o: { now: number; store?: Record<string, unknown>; files?: Record<string, string>; denyWrite?: RegExp }) {
  let now = o.now
  const files = new Map<string, { text: string; v: number }>()
  for (const [p, t] of Object.entries(o.files ?? {})) files.set(p, { text: t, v: 1 })
  const store = new Map<string, unknown>(Object.entries(o.store ?? {}))
  const logs: string[] = []
  const toasts: string[] = []
  const $ = {
    env: { get: async (k: string) => (k === 'CLAUDE_CONFIG_DIR' ? '/cfg' : k === 'HOME' ? '/h' : undefined) },
    clock: { now: async () => now },
    ui: { log: (t: string) => { logs.push(t) }, toast: async (t: string) => { toasts.push(t) } },
    session: { id: async () => 's1' },
    store: {
      get: async (k: string) => store.get(k),
      set: async (k: string, v: unknown) => { store.set(k, JSON.parse(JSON.stringify(v))) },
      keys: async () => [...store.keys()],
    },
    fs: {
      stat: async (p: string) => {
        const f = files.get(p)
        if (!f) throw new Error(`${p} failed: ENOENT`)
        return { kind: 'file', size: new TextEncoder().encode(f.text).length, mtimeMs: now, isLink: false, version: f.v }
      },
      read: async (p: string) => {
        const f = files.get(p)
        if (!f) throw new Error(`${p} failed: ENOENT`)
        return f.text
      },
      write: async (p: string, text: string, opt?: { ifVersion?: number }) => {
        if (o.denyWrite?.test(p)) throw new Error(`${p} failed: EACCES`)
        const cur = files.get(p)?.v ?? 0
        if (opt?.ifVersion !== undefined && opt.ifVersion !== cur) return { isSet: false, version: cur }
        files.set(p, { text, v: cur + 1 })
        return opt?.ifVersion === undefined ? undefined : { isSet: true, version: cur + 1 }
      },
      list: async (dir: string) => {
        const pre = dir.replace(/\/$/, '') + '/'
        const names = new Set([...files.keys()].filter(p => p.startsWith(pre)).map(p => p.slice(pre.length).split('/')[0]!))
        return [...names].map(name => ({ name, kind: 'file', size: files.get(pre + name)?.text.length ?? 0, mtimeMs: now, isLink: false }))
      },
    },
  } as unknown as EngineInterface
  return {
    $, files, store, logs, toasts,
    text: (p: string) => files.get(p)?.text,
    lines: (p: string) => (files.get(p)?.text ?? '').split('\n').filter(Boolean).map(l => JSON.parse(l) as Record<string, unknown>),
    at(ms: number) { now = ms },
  }
}
