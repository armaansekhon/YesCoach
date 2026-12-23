// yescoach's pages (~/.claude/yescoach): their links, and opening them in the
// person's browser where the session runs on their machine.
import type { EngineInterface } from 'claude-code'

// `file:///Users/me/.claude/yescoach/report.html`: a link a terminal can open.
export function fileUrl(path: string): string {
  const p = path.replace(/\\/g, '/')
  return `file://${p.startsWith('/') ? '' : '/'}${encodeURI(p)}`
}

// The path as the chat shows it: the home folder (it names the person) as `~`:
// `~/.claude/yescoach/report.html`.
export function shownPath(path: string, home: string | undefined): string {
  const p = path.replace(/\\/g, '/')
  const h = home?.replace(/\\/g, '/').replace(/\/+$/, '')
  if (!h) return p
  return p === h ? '~' : p.startsWith(`${h}/`) ? `~${p.slice(h.length)}` : p
}

// The opener for each system, run with no shell.
export function opener(platform: string | undefined, target: string): string[] | null {
  if (platform === 'macos') return ['open', target]
  if (platform === 'linux' || platform === 'wsl') return ['xdg-open', target]
  // Security (audit L3): never through cmd, which parses the line again.
  if (platform === 'windows') return ['rundll32', 'url.dll,FileProtocolHandler', target]
  return null
}

// Opens a page of ours (the story, the daily page) in the
// browser; answers whether it did. Never where the session's machine is not
// the person's (hosted, or a remote workspace), and never throws.
export async function openPage($: EngineInterface, target: string): Promise<boolean> {
  try {
    const info = await $.session.info()
    if (info.isHosted || info.isWorkspaceRemote) return false
    // Only our own pages (an absolute path) or an https link; a page with an
    // anchor opens as a file:// URL (a path with # is not a file).
    if (!/^https:\/\//.test(target) && !/^(\/|[A-Za-z]:[\\/])/.test(target)) return false
    const url = /^https:/.test(target) || !target.includes('#') ? target : fileUrl(target)
    const argv = opener(info.platform, url)
    if (!argv) return false
    const r = await $.process.run(argv, { timeoutMs: 10_000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}
