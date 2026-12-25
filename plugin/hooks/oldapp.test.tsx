// Claude Code 2.1.300 to 2.1.332 and Linux or Windows, as really seen when the
// plugin was run on them (2026-12-25): no versioned store or files, a browser
// opener that stays running, and a message that kept live suggestions quiet.
import { expect, test } from 'claude-code/testing'
import { ingest } from './lib/ingest'
import { opener, systemOf } from './lib/open'
import { configDir } from './lib/paths'
import { updateLine } from './ui/update'
import { talksOver } from './ui/brief'

const enc = (s: string) => (new TextEncoder().encode(s) as unknown as { toBase64(): string }).toBase64()

// What 2.1.300 answers: the bare value, and nothing after a write.
function oldEngine(files: Map<string, string>, store: Map<string, unknown>) {
  const list = async (dir: string) => {
    const seen = new Map<string, object>()
    for (const [p, t] of files) if (p.startsWith(`${dir}/`)) {
      const rest = p.slice(dir.length + 1)
      const name = rest.split('/')[0]!
      seen.set(name, { name, kind: rest.includes('/') ? 'dir' : 'file', size: t.length, mtimeMs: Date.now(), isLink: false })
    }
    if (!seen.size) throw new Error('ENOENT')
    return [...seen.values()]
  }
  return {
    env: { get: async (k: string) => (k === 'HOME' ? '/home/a' : undefined) },
    clock: { now: async () => Date.now() },
    ui: { log: async () => undefined },
    store: { get: async (k: string) => store.get(k), set: async (k: string, v: unknown) => { store.set(k, v) } },
    fs: {
      list,
      stat: async (p: string) => { if (!files.has(p)) throw new Error('ENOENT'); return { kind: 'file', size: files.get(p)!.length, mtimeMs: Date.now() } },
      read: async (p: string, o?: { as?: string; offset?: number; length?: number }) => {
        const t = files.get(p)
        if (t === undefined) throw new Error('ENOENT')
        return o?.as === 'bytes' ? { base64: enc(t.slice(o.offset ?? 0, (o.offset ?? 0) + (o.length ?? t.length))) } : t
      },
      write: async (p: string, t: string) => { files.set(p, t) },
      remove: async (p: string) => { files.delete(p) },
    },
  } as never
}
const chat = (text: string) => {
  const ts = new Date(Date.now() - 3_600_000).toISOString()
  const b = { sessionId: 's1', cwd: '/w', version: '2.1.300', userType: 'external', isSidechain: false, timestamp: ts }
  return [
    { ...b, uuid: 'u1', parentUuid: null, type: 'user', message: { role: 'user', content: text } },
    { ...b, uuid: 'a1', parentUuid: 'u1', type: 'assistant', requestId: 'r', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content: [{ type: 'text', text: 'Done.' }], stop_reason: 'end_turn', usage: { input_tokens: 9, output_tokens: 4 } } },
  ].map(x => `${JSON.stringify(x)}\n`).join('')
}

test('the first read works where the store keeps no versions (2.1.300), and the next one too', async () => {
  const files = new Map([['/home/a/.claude/projects/-w/11111111-1111-4111-8111-111111111111.jsonl', chat('fix the login page')]])
  const store = new Map<string, unknown>()
  const $ = oldEngine(files, store)
  const opts = { scope: 'all', cwd: '/w', retentionDays: 30 } as const
  expect((await ingest($, opts)).added).toBe(1)
  expect(Object.keys(store.get('offsets') as object).length).toBe(1)
  expect((await ingest($, opts)).added).toBe(0)
})

test('Linux: the browser is started and left running, never waited for', () => {
  const argv = opener('linux', '/home/a/x y.html')!
  expect(argv[0]).toBe('sh')
  // The page is an argument of its own, never part of the script.
  expect(argv[argv.length - 1]).toBe('/home/a/x y.html')
  expect(argv[2]).not.toContain('x y.html')
  expect(opener('wsl', '/a.html')![0]).toBe('sh')
})

test('Windows: the home folder is the one Claude Code uses, whatever HOME says', async () => {
  const env = (HOME: string) => async (n: string) => ({ HOME, USERPROFILE: 'C:\\Users\\a' } as Record<string, string>)[n]
  expect(await configDir(env('H:\\'))).toBe('C:/Users/a/.claude')
  expect(await configDir(env('/c/Users/a'))).toBe('C:/Users/a/.claude')
  // Linux under Windows keeps its own home.
  expect(await configDir(env('/home/a'))).toBe('/home/a/.claude')
})

test('the update line says how to update on this system', () => {
  expect(updateLine('2.1.300', 'linux')).toContain('sudo apt update')
  expect(updateLine('2.1.300', 'windows')).toContain('Help menu')
  expect(updateLine('2.1.300', 'macos')).toContain('Check for Updates')
})

test('only a read in progress keeps live suggestions quiet', () => {
  expect(talksOver({ phase: 'reading', done: 0, total: 0, startedAt: 1 }, true)).toBe(true)
  expect(talksOver({ phase: 'failed' }, true)).toBe(false)
  expect(talksOver({ phase: 'failed' }, false)).toBe(false)
  expect(talksOver({ phase: 'brief', opened: true }, true)).toBe(false)
  // A terminal keeps its line until the next message, as before.
  expect(talksOver({ phase: 'brief', opened: true }, false)).toBe(true)
  expect(talksOver({ phase: 'idle' }, true)).toBe(false)
})

test('the system is found where the engine cannot say it (2.1.300)', () => {
  expect(systemOf('Darwin 25.3.0', undefined)).toBe('macos')
  expect(systemOf('Linux 6.8.0-45-generic', undefined)).toBe('linux')
  expect(systemOf('Linux 5.15.0-microsoft-standard-WSL2', undefined)).toBe('wsl')
  expect(systemOf(undefined, 'C:\\Users\\a')).toBe('windows')
  // Git Bash on Windows.
  expect(systemOf('MINGW64_NT-10.0 3.4', 'C:\\Users\\a')).toBe('windows')
  expect(systemOf(undefined, undefined)).toBe(undefined)
})
