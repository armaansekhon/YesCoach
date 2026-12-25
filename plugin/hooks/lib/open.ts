// yescoach's pages (~/.claude/yescoach): their links, and opening them in the
// person's browser where the session runs on their machine.
import type { EngineInterface } from 'claude-code'
import { attempt } from './compat'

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

// Linux: `xdg-open` may be the browser itself and stay for hours, and a command
// here is waited for, then stopped with all it started. So a small script starts
// it on its own, and answers after at most 3 seconds: how it ended, or 0 while it
// runs. An app's PATH can be short: the usual folders are added at its end.
const LINUX_OPEN = `PATH="$PATH:/usr/local/bin:/usr/bin:/bin:/snap/bin"; export PATH
for o in xdg-open wslview; do
  command -v "$o" >/dev/null 2>&1 || continue
  if command -v setsid >/dev/null 2>&1; then setsid "$o" "$1" </dev/null >/dev/null 2>&1 & else nohup "$o" "$1" </dev/null >/dev/null 2>&1 & fi
  p=$!; n=0
  while [ $n -lt 6 ] && kill -0 $p 2>/dev/null; do sleep 0.5; n=$((n+1)); done
  kill -0 $p 2>/dev/null && exit 0
  wait $p && exit 0
done
exit 1`

// The opener for each system. The page is always an argument of its own.
export function opener(platform: string | undefined, target: string): string[] | null {
  if (platform === 'macos') return ['open', target]
  if (platform === 'linux' || platform === 'wsl') return ['sh', '-c', LINUX_OPEN, 'yescoach', target]
  // Security (audit L3): never through cmd, which parses the line again.
  if (platform === 'windows') return ['rundll32', 'url.dll,FileProtocolHandler', target]
  return null
}

// The system, where the engine cannot say (2.1.300 has no `session.info`).
export function systemOf(uname: string | undefined, userProfile: string | undefined): string | undefined {
  if (uname && /^Darwin/.test(uname)) return 'macos'
  if (uname && /^Linux/.test(uname)) return /microsoft|wsl/i.test(uname) ? 'wsl' : 'linux'
  return /^[A-Za-z]:/.test(userProfile ?? '') ? 'windows' : undefined
}
export async function platformOf($: EngineInterface): Promise<string | undefined> {
  const said = (await attempt(() => $.session.info()))?.platform
  if (said) return said
  const u = await attempt(() => $.process.run(['uname', '-sr'], { timeoutMs: 5000 }))
  return systemOf(u?.exitCode === 0 ? u.stdout.trim() : undefined, await $.env.get('USERPROFILE'))
}

// Opens a page of ours (the story, the daily page) in the
// browser; answers whether it did. Never where the session's machine is not
// the person's (hosted, or a remote workspace), and never throws.
export async function openPage($: EngineInterface, target: string): Promise<boolean> {
  try {
    const info = await attempt(() => $.session.info())
    if (info?.isHosted || info?.isWorkspaceRemote) return false
    const platform = await platformOf($)
    // Only our own pages (an absolute path) or an https link; a page with an
    // anchor opens as a file:// URL (a path with # is not a file).
    if (!/^https:\/\//.test(target) && !/^(\/|[A-Za-z]:[\\/])/.test(target)) return false
    // On Windows always: a path with / or a space is not opened there.
    const url = /^https:/.test(target) || (!target.includes('#') && platform !== 'windows') ? target : fileUrl(target)
    const argv = opener(platform, url)
    if (!argv) return false
    const r = await $.process.run(argv, { timeoutMs: 10_000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}
