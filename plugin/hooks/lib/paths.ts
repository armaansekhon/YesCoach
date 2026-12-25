type Env = (name: string) => Promise<string | undefined>

// A Windows path (C:\work\a.ts) with forward slashes; any other as it is.
export const slashed = (p: string): string => (/^[A-Za-z]:\\/.test(p) ? p.replace(/\\/g, '/') : p)

export async function configDir(env: Env): Promise<string> {
  const cfg = await env('CLAUDE_CONFIG_DIR')
  const own = await env('HOME')
  const win = await env('USERPROFILE')
  // On Windows Claude Code uses USERPROFILE; HOME there may be another drive
  // (H:\) or Git Bash's spelling (/c/Users/a).
  const home = win && /^[A-Za-z]:/.test(win) && own && /^([A-Za-z]:|\/[a-z]\/)/.test(own) ? win : own ?? win
  const base = cfg || `${home ?? ''}/.claude`
  return base.replace(/\\/g, '/')
}

export async function dataDir(env: Env): Promise<string> {
  return `${await configDir(env)}/yescoach`
}
