import { expect, test } from 'claude-code/testing'
import { configDir, dataDir } from './lib/paths'

test('data dir prefers CLAUDE_CONFIG_DIR', async () => {
  const env = async (n: string) => ({ CLAUDE_CONFIG_DIR: '/cfg', HOME: '/h' } as Record<string,string>)[n]
  expect(await dataDir(env)).toBe('/cfg/yescoach')
})
test('data dir falls back to HOME then USERPROFILE', async () => {
  expect(await dataDir(async n => (n === 'HOME' ? '/h' : undefined))).toBe('/h/.claude/yescoach')
  expect(await dataDir(async n => (n === 'USERPROFILE' ? 'C:\\Users\\a' : undefined))).toBe('C:/Users/a/.claude/yescoach')
})
test('config dir: CLAUDE_CONFIG_DIR, else <home>/.claude', async () => {
  expect(await configDir(async n => (n === 'CLAUDE_CONFIG_DIR' ? 'C:\\cfg' : '/h'))).toBe('C:/cfg')
  expect(await configDir(async n => (n === 'HOME' ? '/h' : undefined))).toBe('/h/.claude')
})
