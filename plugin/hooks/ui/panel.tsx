// The coach's panel, in four small tabs: Now (what is left, what was saved, a
// better way for this task), Learn (one tip, skills rarely used), My week, and
// Settings. Opened by a click on him, `/coach`, or `/coach settings`.
import { atom, read, update } from 'claude-code'
import type { CommandRunResult, EngineInterface, Next, RenderInput } from 'claude-code'
import type { PanelPage, PanelState, WayShown } from '../../types'
import { FACE } from '../lib/coach-art'
import { addKnown } from '../lib/feedback'
import { attempt } from '../lib/compat'
import { MOVES } from '../lib/moves-data'
import { bar, battery, chart, dots, INK, meter, spark } from '../lib/pics'
import { OFTEN, SWITCHES, type Often, type SwitchId } from '../lib/settings'
import { fmtTokens } from '../lib/stats'
import type { Command } from '../lib/ways'
import { rareSkills, wayText } from '../lib/ways'
import type { HintRow } from '../lib/hints/learn'
import { buildWeek, REASON, savedOf, todayUse } from '../lib/week'
import { fillOwn } from './box'
import { readProfile } from './brain'
import { isApp } from './card'
import { openStudy } from './coachcard'
import { readFeedback, removeKnown } from './feedback'
import { chatDo } from './guards'
import { coachToday, refreshNotebook } from './notebook'
import { logMove, todayPick } from './picks'
import { checkBox } from './review'
import { isOn, saveSettings, setSwitch, settings } from './settings'
import { useWay } from './way'
import { askBody, askButton, askLine, readAsk, startAsk } from './ask'

const panel = atom({ plugin: 'yescoach', key: 'panel' } as const, { page: 'now' } as PanelState)
const ways = atom({ plugin: 'yescoach', key: 'ways' } as const, { draft: '', list: [] } as { draft: string; list: WayShown[] })
const contextPct = atom({ plugin: 'yescoach', key: 'contextPct' } as const, null as number | null)
export const PANEL = 'coach'
const TABS: readonly { id: PanelPage; name: string }[] = [{ id: 'now', name: 'Now' }, { id: 'learn', name: 'Learn' }, { id: 'week', name: 'My week' }, { id: 'settings', name: 'Settings' }]
const OFTEN_NAME: Record<Often, string> = { quiet: 'Quiet', normal: 'Normal', more: 'More' }
const GUIDE: readonly { say: string; what: string; run?: string }[] = [
  { say: '??', what: 'End a prompt with it to get a better one' },
  { say: '/coach ask', what: 'The best way to do a task', run: 'ask' },
  { say: '/coach start', what: 'Your story so far', run: 'start' },
  { say: '/coach today', what: 'Your day', run: 'today' },
  { say: '/coach week', what: 'Your week, in your browser', run: 'week' },
  { say: '/coach me', what: 'One tip for today', run: 'me' },
  { say: '/coach why', what: 'What your last message used', run: 'why' },
  { say: '/coach settings', what: 'Turn parts on or off', run: 'settings' },
  { say: '/coach quiet', what: 'No suggestions until tomorrow', run: 'quiet' },
]

export async function openPanel($: EngineInterface, page: PanelPage, retentionDays: number): Promise<boolean> {
  // Open at once; what is worked out follows.
  await update($, panel, (): PanelState => ({ page, loading: true }))
  const r = await attempt(() => $.ui.open({ id: PANEL, title: 'Coach' }))
  await go($, page, retentionDays)
  return r?.isPlaced === true
}
let turnNo = 0
async function go($: EngineInterface, page: PanelPage, retentionDays: number): Promise<void> {
  const mine = ++turnNo
  await update($, panel, (p): PanelState => (p.page === page && !p.loading ? p : { page, loading: true }))
  const next = await pageOf($, page, retentionDays)
  // A tab pressed meanwhile wins.
  if (mine === turnNo) await update($, panel, (): PanelState => next)
}
async function pageOf($: EngineInterface, page: PanelPage, retentionDays: number): Promise<PanelState> {
  if (page === 'settings') return settingsPage($)
  if (page === 'know') return knowPage($)
  if (page === 'guide' || page === 'ask') return { page }
  if ((await $.store.get('firstRunDone').catch(() => undefined)) !== true) return { page, fresh: true }
  if (page === 'learn') return learnPage($, retentionDays)
  const nb = await refreshNotebook($, retentionDays).catch(() => null)
  if (!nb) return { page }
  const now = await $.clock.now()
  const cards = [...nb.past, nb.today]
  if (page === 'now') return { page, saved: savedOf(cards, now), today: todayUse(cards, now) }
  const rows = await $.store.get('hintLog').catch(() => undefined)
  const skills = (await readProfile($).catch(() => null))?.skills
  return { page, show: 'redos', at: 6, week: buildWeek({ cards, turns: nb.turns, rows: (Array.isArray(rows) ? rows : []) as HintRow[], lines: nb.lines, ...(skills ? { skills } : {}), now }) }
}

async function learnPage($: EngineInterface, retentionDays: number): Promise<PanelState> {
  const got = await todayPick($, retentionDays).catch(() => null)
  const commands = ((await attempt(() => $.command.list())) ?? []) as readonly Command[]
  // The panel teaches ways of working in plain words; features come as better ways.
  const known = new Set((await readFeedback($)).known.map(k => k.id))
  const plain = [got?.pick, got?.tomorrow].find(x => x?.move.track === 'principle' && !known.has(`move:${x.move.id}`))
  const first = MOVES.find(m => m.track === 'principle' && !known.has(`move:${m.id}`))
  const l = plain ?? (first ? { move: first } : undefined)
  return {
    page: 'learn',
    ...(l ? { lesson: { id: l.move.id, title: l.move.hook, tryNow: l.move.try_now, ...('example' in l && l.example ? { example: l.example.excerpt } : {}) } } : {}),
    skills: rareSkills(commands, (got?.turns ?? []).slice(-60).map(t => t.excerpt), await readFeedback($)),
  }
}
// The next tip in the library that fits a different day: never the same twice in a row.
async function nextTip($: EngineInterface, id: string): Promise<void> {
  const i = MOVES.findIndex(m => m.id === id)
  const known = new Set((await readFeedback($)).known.map(k => k.id))
  const list = [...MOVES.slice(i + 1), ...MOVES.slice(0, i)].filter(m => m.track === 'principle' && !known.has(`move:${m.id}`))
  const m = list[0]
  if (m) await update($, panel, (p): PanelState => ({ ...p, lesson: { id: m.id, title: m.hook, tryNow: m.try_now } }))
}

async function settingsPage($: EngineInterface): Promise<PanelState> {
  const on: Partial<Record<SwitchId, boolean>> = {}
  for (const s of SWITCHES) on[s.id] = await isOn($, s.id)
  return { page: 'settings', often: (await settings($)).often, on }
}
async function knowPage($: EngineInterface): Promise<PanelState> {
  const f = await readFeedback($)
  return {
    page: 'know',
    rows: [
      ...f.notes.map(n => ({ id: n.id, ts: n.ts, text: n.text, from: 'You told me' })),
      ...f.known.map(k => ({ id: k.id, ts: k.ts, text: `You know this: ${k.name}`, from: 'You said so' })),
      ...f.wrong.map(w => ({ id: w.id, ts: w.ts, text: `Not wanted for “${w.draft || w.said}”`, from: 'Not helpful' })),
    ].sort((a, b) => b.ts - a.ts).slice(0, 40).map(({ ts: _, ...r }) => r),
  }
}

async function set($: EngineInterface, part: Partial<PanelState>): Promise<void> {
  await update($, panel, (p): PanelState => ({ ...p, ...part }))
}
async function flip($: EngineInterface, id: SwitchId, on: boolean): Promise<void> {
  await setSwitch($, id, on)
  await update($, panel, (p): PanelState => ({ ...p, on: { ...p.on, [id]: on } }))
}
async function pace($: EngineInterface, often: Often): Promise<void> {
  await saveSettings($, { often })
  await set($, { often })
}
async function drop($: EngineInterface, id: string): Promise<void> {
  await removeKnown($, id)
  await update($, panel, (p): PanelState => ({ ...p, rows: (p.rows ?? []).filter(r => r.id !== id) }))
}
async function known($: EngineInterface, l: { id: string; title: string }): Promise<void> {
  const now = await $.clock.now()
  await logMove($, { at: now, id: l.id, said: 'not-for-me' })
  await $.store.set('coachFeedback', addKnown(await readFeedback($), { id: `move:${l.id}`, ts: now, name: l.title }))
  await nextTip($, l.id)
}
async function run($: EngineInterface, args: string): Promise<void> {
  await $.command.run({ command: 'coach', args }).catch(() => $.ui.log(`yescoach: type /coach ${args} in the message box.`))
}
async function report($: EngineInterface, retentionDays: number): Promise<void> {
  const r = await coachToday($, retentionDays, 'week')
  if (r.text) await $.ui.log(r.text)
}
async function freshChat($: EngineInterface): Promise<void> {
  if (!(await chatDo($, 'clear'))) await $.ui.log("yescoach: couldn't start a new chat. Type /clear in the message box.")
}
async function takeWay($: EngineInterface, w: WayShown, draft: string): Promise<void> {
  const box = await attempt(() => $.prompt.read())
  await useWay($, w, box?.text.trim() ? box.text : draft)
}
// A prompt of theirs back in the box, and the full check on it.
async function improve($: EngineInterface, text: string): Promise<void> {
  if (await fillOwn($, text)) await checkBox($)
}

// `/coach ask <a task>`: in the panel, or above the box where it has no room.
export async function coachAsk($: EngineInterface, question: string, retentionDays: number): Promise<CommandRunResult> {
  const placed = await openPanel($, 'ask', retentionDays)
  if (question === '') return { text: placed ? 'Ask me in the panel.' : 'Say the task after it, like this: /coach ask check a website every morning and tell me what changed', isTextDisplayOnly: true }
  await startAsk($, question, !placed)
  return { isTextDisplayOnly: true }
}

// `/coach settings [part on|off | quiet|normal|more]`: the same by words.
export async function coachSettings($: EngineInterface, arg: string, retentionDays: number): Promise<CommandRunResult> {
  const [name, value] = arg.split(/\s+/)
  if (OFTEN.includes(name as Often)) await saveSettings($, { often: name as Often })
  else if (name) {
    const s = SWITCHES.find(x => x.id === name)
    if (!s || (value !== 'on' && value !== 'off')) return { text: `Use: /coach settings quiet, normal or more, or one of ${SWITCHES.map(x => x.id).join(', ')} with on or off.`, isTextDisplayOnly: true }
    await setSwitch($, s.id, value === 'on')
  } else if (await openPanel($, 'settings', retentionDays)) return { text: 'Your coach settings are open.', isTextDisplayOnly: true }
  const rows: string[] = [`How often I speak up: ${OFTEN_NAME[(await settings($)).often]} · /coach settings quiet, normal or more`]
  for (const s of SWITCHES) rows.push(`${(await isOn($, s.id)) ? 'on ' : 'off'}  ${s.name} (${s.what.toLowerCase()}) · /coach settings ${s.id} ${(await isOn($, s.id)) ? 'off' : 'on'}`)
  return { text: rows.join('\n'), isTextDisplayOnly: true }
}

export async function drawPanel($: EngineInterface, e: RenderInput<'Pane'>, next: Next<'ui.render', RenderInput<'Pane'>>, retentionDays: number) {
  if (e.requestId !== PANEL) return next(e)
  const p = await read($, panel)
  const el = $.ui.resolve(e)
  const { Box, Button, Text } = el
  const Svg = isApp(e.surface) ? ((el as { Svg?: unknown }).Svg as ((x: { source: string; alt: string; width?: number }) => never) | undefined) : undefined
  // A picture where the app draws them, else its words.
  const pic = (source: string, alt: string, width?: number) => (Svg ? <Svg source={source} alt={alt} {...(width ? { width } : {})} /> : <Text dimColor>{alt}</Text>)
  // Read so the panel draws again after each answer.
  await read($, contextPct)
  const usage = await attempt(() => $.session.usage())
  const fill = usage?.context.percent
  const left = typeof fill === 'number' ? Math.max(0, 100 - Math.round(fill)) : null
  const state = left !== null && left <= 25 ? 'This chat is almost full' : 'Ready when you are'
  const tabOf = (id: PanelPage): PanelPage => (id === 'know' ? 'settings' : id === 'guide' ? 'now' : id)
  const a = p.page === 'ask' ? await readAsk($) : null
  const head = [
    <Box flexDirection="row" gap="sm" alignItems="center">
      {Svg ? <Svg source={FACE} alt="The coach" width={48} /> : null}
      <Box flexDirection="column"><Text weight="semibold" size="heading">Coach</Text><Text dimColor>{a ? askLine(a) : state}</Text></Box>
      <Box flexGrow={1} />
      {a ? askButton($, Button as never, a, () => go($, 'now', retentionDays)) : <Button key="panel-ask" label="Ask Coach" variant="primary" onPress={() => go($, 'ask', retentionDays)} />}
    </Box>,
    a ? null : <Box flexDirection="row" gap="xs">
      {TABS.map(t => <Button key={`tab-${t.id}`} label={t.name} {...(tabOf(p.page) === t.id ? { variant: 'primary' as const } : {})} onPress={() => go($, t.id, retentionDays)} />)}
    </Box>,
  ]
  const wrap = (kids: unknown[]) => <Box flexDirection="column" gap="md" padding={1}>{[...head, ...kids].filter(k => k !== null && k !== false) as never[]}</Box>
  const title = (t: string) => <Text weight="semibold">{t}</Text>
  const line = (name: string, what: string, right: unknown) => (
    <Box flexDirection="row" gap="sm" alignItems="center">
      <Box flexDirection="column" flexGrow={1} flexShrink={1}><Text>{name}</Text>{what ? <Text dimColor size="footnote">{what}</Text> : null}</Box>
      {right as never}
    </Box>
  )
  if (p.loading) return wrap([<Text dimColor>One moment…</Text>])

  if (a) return wrap(askBody($, el as never, e.surface, a))
  if (p.page === 'guide') {
    return wrap([
      <Box flexDirection="row" alignItems="center"><Box flexGrow={1}>{title('Guide')}</Box><Button key="guide-back" label="Back" onPress={() => go($, 'now', retentionDays)} /></Box>,
      ...GUIDE.map(g => line(g.say, g.what, g.run ? <Button key={`guide-${g.run}`} label="Try it" onPress={() => run($, g.run!)} /> : null)),
    ])
  }
  if (p.page === 'settings') {
    return wrap([
      <Box flexDirection="column" gap="xs">
        {title('How often should I speak up?')}
        <Box flexDirection="row" gap="xs">
          {OFTEN.map(o => <Button key={`often-${o}`} label={OFTEN_NAME[o]} {...(o === p.often ? { variant: 'primary' as const } : {})} onPress={() => pace($, o)} />)}
        </Box>
      </Box>,
      ...SWITCHES.map(s => line(s.name, s.what, <Button key={`switch-${s.id}`} label={p.on?.[s.id] ? 'On' : 'Off'} {...(p.on?.[s.id] ? { variant: 'primary' as const } : {})} onPress={() => flip($, s.id, !p.on?.[s.id])} />)),
      <Box flexDirection="row"><Button key="panel-know" label="What I know about you" onPress={() => go($, 'know', retentionDays)} /></Box>,
    ])
  }
  if (p.page === 'know') {
    const rows = p.rows ?? []
    return wrap([
      <Box flexDirection="row" alignItems="center"><Box flexGrow={1}>{title('What I know about you')}</Box><Button key="know-back" label="Back" onPress={() => go($, 'settings', retentionDays)} /></Box>,
      ...(rows.length === 0 ? [<Text dimColor>Nothing yet. Press “Not helpful?” on a suggestion and tell me why.</Text>] : rows.map(r => line(r.text, r.from, <Button key={`forget-${r.id}`} label="Remove" onPress={() => drop($, r.id)} />))),
      <Text dimColor size="footnote">Kept on this computer. Sent to the AI only with your suggestions, if you said yes to them.</Text>,
    ])
  }

  const start = (
    <Box flexDirection="column" gap="sm">
      <Text>Let me read your past chats on this computer. Then I can show this for you.</Text>
      <Box flexDirection="row"><Button key="panel-start" label="Read my chats" variant="primary" onPress={() => run($, 'start')} /></Box>
    </Box>
  )
  if (p.page === 'now') {
    const w = await read($, ways)
    const level = (name: string, v: number) => (
      <Box flexDirection="row" gap="sm" alignItems="center">
        <Box width={6} flexShrink={0}><Text>{name}</Text></Box>
        {pic(battery(v), `${v}% left`, 170)}
        {Svg ? <Text weight="semibold" tabular>{`${v}% left`}</Text> : null}
      </Box>
    )
    return wrap([
      <Box flexDirection="column" gap="sm">
        {left !== null ? level('Chat', left) : null}
        {p.today ? (
          <Box flexDirection="row" gap="sm" alignItems="center">
            <Box width={6} flexShrink={0}><Text>Today</Text></Box>
            {p.today.usual ? pic(meter(p.today.n / p.today.usual), `${Math.round((p.today.n / p.today.usual) * 100)}% of a usual day`, 170) : null}
            <Text weight="semibold" tabular>{`${fmtTokens(p.today.n)} tokens`}</Text>
          </Box>
        ) : null}
        {p.today?.usual ? <Text dimColor size="footnote">{`Your usual day: ${fmtTokens(p.today.usual)}`}</Text> : null}
        {left !== null && left <= 25 ? <Box flexDirection="row"><Button key="now-fresh" label="Start a new chat" variant="primary" onPress={() => freshChat($)} /></Box> : null}
      </Box>,
      p.fresh ? start : p.saved ? (
        <Box flexDirection="row" gap="md" alignItems="flex-end">
          <Box flexDirection="column" flexGrow={1}><Text dimColor size="footnote">Saved this week, about</Text><Text weight="semibold" size="title">{`${fmtTokens(p.saved.total)} tokens`}</Text></Box>
          {pic(spark(p.saved.days), '', 104)}
        </Box>
      ) : <Box flexDirection="column"><Text dimColor size="footnote">Saved this week</Text><Text>Not enough yet to say. Use a few of my suggestions first.</Text></Box>,
      <Box flexDirection="column" gap="sm">
        {title('Better for this task')}
        {w.list.length === 0 ? <Text dimColor>Nothing special needed right now.</Text> : w.list.map(x => line(x.title, wayText(x, true), x.act.kind === 'tell' ? null : <Button key={`now-way-${x.id}`} label="Use it" onPress={() => takeWay($, x, w.draft)} />))}
      </Box>,
      <Box flexDirection="row"><Button key="now-guide" label="Guide: all commands" onPress={() => go($, 'guide', retentionDays)} /></Box>,
    ])
  }
  if (p.fresh) return wrap([start])
  if (p.page === 'learn') {
    const l = p.lesson
    return wrap([
      l ? (
        <Box flexDirection="column" gap="sm">
          <Text weight="semibold" size="heading">{l.title}</Text>
          {l.example ? <Text dimColor>{`Why you: you wrote “${l.example}”`}</Text> : null}
          <Text>{`Try: ${l.tryNow}`}</Text>
          <Box flexDirection="row" flexWrap="wrap" gap="xs">
            <Button key="lesson-show" label="Show me how" variant="primary" onPress={() => { void openStudy($, l.id).catch(err => $.ui.log(`yescoach study: ${err}`, { to: 'debug' })) }} />
            <Button key="lesson-known" label="I know this" onPress={() => known($, l)} />
            <Button key="lesson-next" label="Next tip" onPress={() => nextTip($, l.id)} />
          </Box>
        </Box>
      ) : null,
      p.skills?.length ? (
        <Box flexDirection="column" gap="sm">
          {title('Skills you have but rarely use')}
          {p.skills.map(k => line(k.name.split(':').pop()!.replace(/[-_]/g, ' '), k.what, <Button key={`skill-${k.name}`} label="Try it" onPress={() => fillOwn($, `/${k.name} `)} />))}
        </Box>
      ) : null,
    ])
  }
  const w = p.week
  if (!w) return wrap([<Text dimColor>I could not read your week just now. Try again in a moment.</Text>])
  const show = p.show ?? 'redos'
  const at = p.at ?? 6
  const day = w.days[at]!
  const redos = show === 'redos'
  const nowN = redos ? w.redos : w.tokens
  const oldN = redos ? w.oldRedos : w.oldTokens
  const less = oldN !== null ? oldN - nowN : 0
  const compare = oldN === null ? 'Nothing to compare with yet' : less === 0 ? 'Same as last week'
    : redos ? `${Math.abs(less)} ${less > 0 ? 'fewer' : 'more'} than last week` : `${Math.round((Math.abs(less) / Math.max(1, oldN)) * 100)}% ${less > 0 ? 'less' : 'more'} than last week`
  const count = (n: number) => (redos ? (n === 0 ? 'no redos' : `${n} ${n === 1 ? 'redo' : 'redos'}`) : `${fmtTokens(n)} tokens`)
  const most = Math.max(1, ...w.reasons.map(r => r.n))
  return wrap([
    <Box flexDirection="row" gap="xs">
      {(['redos', 'tokens'] as const).map(m => <Button key={`week-${m}`} label={m === 'redos' ? 'Redos' : 'Tokens'} {...(m === show ? { variant: 'primary' as const } : {})} onPress={() => set($, { show: m })} />)}
    </Box>,
    <Box flexDirection="column">
      <Text weight="bold" size="title">{count(nowN)}</Text>
      {redos ? <Text dimColor size="footnote">Prompts you had to ask again, last 7 days</Text> : <Text dimColor size="footnote">Last 7 days</Text>}
      <Text color={oldN === null || less === 0 ? undefined : less > 0 ? 'success' : 'warning'} weight="medium">{`${less > 0 ? '▼ ' : less < 0 ? '▲ ' : ''}${compare}`}</Text>
    </Box>,
    <Box flexDirection="column" gap="xs">
      {pic(chart(w.days.map(d => (redos ? d.redos : d.tokens)), w.days.map(d => (redos ? d.oldRedos : d.oldTokens)), at), w.days.map(d => `${d.name} ${redos ? d.redos : fmtTokens(d.tokens)}`).join(', '))}
      <Box flexDirection="row" justifyContent="space-between">
        {w.days.map((d, i) => <Button key={`day-${i}`} label={d.name} plain {...(i === at ? {} : { dimColor: true })} onPress={() => set($, { at: i })} />)}
      </Box>
      <Text><Text weight="semibold">{`${day.name}: ${count(redos ? day.redos : day.tokens)}`}</Text><Text dimColor>{`   - - last week ${redos ? day.oldRedos : fmtTokens(day.oldTokens)}`}</Text></Text>
      {redos ? <Text dimColor>{day.note}</Text> : null}
    </Box>,
    w.reasons.length ? (
      <Box flexDirection="column" gap="sm">
        {title('What those prompts were missing')}
        {w.reasons.map(r => (
          <Box flexDirection="column" gap="xs">
            <Box flexDirection="row" gap="sm" alignItems="center">
              <Box flexGrow={1} flexShrink={1}><Button key={`why-${r.id}`} label={`${p.open === r.id ? '▾' : '▸'} ${REASON[r.id].name}`} plain onPress={() => set($, { open: p.open === r.id ? '' : r.id })} /></Box>
              {pic(bar([{ n: r.n, color: r.id === 'other' ? INK.grey : INK.orange }], Math.max(8, Math.round((r.n / most) * 80)), 9), '')}
              <Text weight="semibold" tabular>{String(r.n)}</Text>
            </Box>
            {p.open === r.id ? (
              <Box flexDirection="column" gap="xs" paddingX={1}>
                <Text dimColor>{`You wrote: ${r.example}`}</Text>
                <Text color="success">{REASON[r.id].tip}</Text>
                {r.id === 'other' || r.example.endsWith('…') ? null : <Box flexDirection="row"><Button key={`improve-${r.id}`} label="Make it better" onPress={() => improve($, r.example)} /></Box>}
              </Box>
            ) : null}
          </Box>
        ))}
      </Box>
    ) : null,
    w.habits.length ? (
      <Box flexDirection="column" gap="sm">
        {title('Habits you are building')}
        {w.habits.map(h => line(h.name, h.say, pic(dots(h.dots), `${h.dots} of 5`)))}
      </Box>
    ) : null,
    w.used + w.skipped > 0 ? (
      <Box flexDirection="column" gap="xs">
        {title('My suggestions')}
        {pic(bar([{ n: w.used, color: INK.green }, { n: w.skipped, color: INK.grey }], 336, 11), '')}
        <Text>{`${w.used} used, ${w.skipped} skipped`}</Text>
      </Box>
    ) : null,
    <Box flexDirection="row"><Button key="panel-report" label="Full report" onPress={() => report($, retentionDays)} /></Box>,
  ])
}
