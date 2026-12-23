// 5a: `/coach start`'s story. After the read: the person's numbers (worked
// out here), then, with their yes, their model rewrites the story's lines in
// the coach's voice (English and Hinglish, one call); every line is checked,
// and the template stands in for any that fails. The page opens in the browser.
// A story already written for the same numbers is kept: no second question,
// no second call.
import type { EngineInterface } from 'claude-code'
import { dirs } from '../lib/ingest'
import { openPage } from '../lib/open'
import { startFacts, type StartFacts } from '../lib/start-facts'
import { buildStartPage } from '../lib/start-page'
import { finalScripts, scriptRequest, type Scripts } from '../lib/start-script'
import type { Turn } from '../lib/types'
import { readProfile } from './brain'
import { guardsOn } from './guards'
import { hintsOn, reviewTrigger } from './hints'

export const DEFAULT_STORY_MODEL = 'opus'
export const WRITE_IT = 'Write it'
export const SIMPLE = 'Simple version'
// Below this the story has too little to say about the person: the template, unasked.
const MIN_PROMPTS = 20
export const STORY_ASK =
  'Write your story with Opus? It sends your numbers and up to 7 short prompt lines (scrubbed) to the model. About $0.30 of your usage.'
export const NEXT_LINE = "Next: just work. I'll speak up when it matters · /coach today anytime"

const askFor = (model: string): string => (model === DEFAULT_STORY_MODEL ? STORY_ASK : STORY_ASK.replace('with Opus', `with ${model}`))

type Saved = { hash: string; scripts: Scripts }

// The key a saved story is kept under: every number and line of FACTS (FNV-1a over the full JSON).
export function factsHash(f: StartFacts): string {
  let h = 0x811c9dc5
  for (const ch of JSON.stringify(f)) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

async function readSaved($: EngineInterface, path: string): Promise<Saved | null> {
  try {
    const v = JSON.parse(String(await $.fs.read(path))) as Saved
    return typeof v.hash === 'string' && v.scripts?.en && v.scripts?.hi ? v : null
  } catch {
    return null
  }
}

// The scripts for these facts: kept, written by the model, or the template.
async function scriptsFor($: EngineInterface, f: StartFacts, model: string, savedPath: string): Promise<Scripts> {
  const hash = factsHash(f)
  const saved = await readSaved($, savedPath)
  // Checked again before it is shown: a saved story from an older shape goes back to the template.
  if (saved?.hash === hash) return finalScripts(JSON.stringify({ en: saved.scripts.en, hi: saved.scripts.hi }), f)
  if (f.prompts < MIN_PROMPTS) return finalScripts(null, f)
  const answer = await $.ui.ask(askFor(model), { options: [WRITE_IT, SIMPLE], header: 'Story' }).catch(() => undefined)
  if (answer !== WRITE_IT) return finalScripts(null, f)
  $.ui.log('Coach is writing your story… (up to 2 minutes)')
  const r = await $.model.complete(scriptRequest(f, model)).catch(err => ($.ui.log(`yescoach story: ${err}`, { to: 'debug' }), null))
  if (r && !r.isAnswered) $.ui.log(`yescoach story: no answer (${r.reason})`, { to: 'debug' })
  const scripts = finalScripts(r?.isAnswered ? r.text : null, f)
  // Kept only when the model wrote it: a simple version is free to make again.
  if (scripts.source.en === 'model' || scripts.source.hi === 'model') {
    await $.fs.write(savedPath, JSON.stringify({ hash, scripts } satisfies Saved)).catch(err => $.ui.log(`yescoach story save: ${err}`, { to: 'debug' }))
  }
  return scripts
}

// Writes start.html from the turns; answers its path, whether it opened, and
// whether it is the simple version.
export async function showStory($: EngineInterface, turns: Turn[], model: string): Promise<{ path: string; opened: boolean; simple: boolean }> {
  const { data } = await dirs($)
  const profile = await readProfile($).catch(() => null)
  const on = { hints: await hintsOn($).catch(() => false), guards: await guardsOn($).catch(() => false), trigger: reviewTrigger() }
  const f = startFacts(turns, profile, on, await $.clock.now())
  const scripts = await scriptsFor($, f, model, `${data}/start-script.json`)
  const path = `${data}/start.html`
  await $.fs.write(path, buildStartPage(f, scripts))
  const opened = await openPage($, path)
  return { path, opened, simple: scripts.source.en === 'template' && scripts.source.hi === 'template' }
}
