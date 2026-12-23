type Env = (name: string) => Promise<string | undefined>

export async function configDir(env: Env): Promise<string> {
  const cfg = await env('CLAUDE_CONFIG_DIR')
  const home = (await env('HOME')) ?? (await env('USERPROFILE'))
  const base = cfg || `${home ?? ''}/.claude`
  return base.replace(/\\/g, '/')
}

export async function dataDir(env: Env): Promise<string> {
  return `${await configDir(env)}/yescoach`
}
