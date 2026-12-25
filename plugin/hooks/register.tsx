import type { EngineInterface, Next, PromptSubmitInput, Register, UiKeyInput } from 'claude-code'
import type { KeyPress } from '../types'
import { scheduleNudge } from './ui/nudge'
import { prunePastes } from './ui/guards'
import { clearSlot } from './ui/slot'
import { closeGuard, coachGuards, drawGuard, guardBeforeSend, guardHistory, guardStepTokens, guardToolRun, guardTurnDone, guardTurnEnd, guardTurnStart, guardTries, takeNextModel, turnFailed } from './ui/guards'
import { drawPlaceholder, noteTyped, offerTip, primeMoment } from './ui/moment'
import { afterRead, coachToday, noteSent } from './ui/notebook'
import { configureBrain } from './ui/brain'
import { coachCheckup, configureCheckup } from './ui/checkup'
import type { Submitted } from './ui/hints'
import { closeHintsBand, coachHints, coachQuiet, configureHints, drawHintsBand, hintChange, drawLiveHint, hintEdit, hintKey, hintSubmit, hintTurnDone, holdHints, liveOn, primeHints } from './ui/hints'
import { ingest } from './lib/ingest'
import { forgetApp, noteApp, typedBy } from './lib/typed'
import { sayUpdate } from './ui/update'
import { greet, readyToGreet } from './ui/greet'
import { coachDoctor, doctorPrompt, doctorSaw, drawDoctor, drawDoctorCoach, drawDoctorPane } from './ui/doctor'
import { addStep, startLive } from './lib/live'
import { mentionsCoach } from './lib/words'
import type { LiveTurn } from './lib/live'
import { ABOUT, closeBand, closeBandLine, coachHelp, coachStart, drawBand, drawHint, drawStory, FULL_MOVED, offerFirstRun, TOUR_MOVED } from './ui/brief'
import { drawMeter, drawStatusMeter, recordContext, recordStatusLine, refreshContext } from './ui/meter'
import { coachWhy, drawTurnScore, drawUserScore, finishTurn, historyFor, linkPromptRow, rowBound } from './ui/score'
import { closeWhy, drawWhy } from './ui/why'
import { closeLesson, drawLesson } from './ui/lesson'
import { closeCard, coachCard, drawCard } from './ui/coachcard'
import { closeFeedback, drawFeedback, importMisses } from './ui/feedback'
import { showMood } from './ui/mood'
import { closeOffer, drawOffer, offerFrom, offerLine, openFromCoach } from './ui/offer'
import { clearWays } from './ui/way'
import { notePlan } from './ui/plan'
import { coachAsk, coachSettings, drawPanel, openPanel } from './ui/panel'
import { askMessageSent, configureAsk, drawAsk } from './ui/ask'
import { configureSettings, isOn, showLook } from './ui/settings'
import { inApp } from './lib/typed'
import { CANCELLED, cancelReview, configureReview, drawReview, DROPPED, failReview, hasRefs, holdReview, noteBox, startReview, takeSent } from './ui/review'
import type { Held } from './ui/review'
import { takeEdited } from './lib/coach'
import type { Draft } from './ui/review'
import { DEFAULT_REVIEW_MODEL, isReviewRequest } from './lib/review'

// History is read only after the person has agreed to it once (firstRunDone).
async function ingestIfAllowed($: EngineInterface, cwd: string, scope: 'all' | 'repo', retentionDays: number): Promise<void> {
  if ((await $.store.get('firstRunDone')) !== true) return
  await ingest($, { scope, cwd, retentionDays })
}

// 4a: prompts sent on a press whose ledger line prompt.submit already wrote.
const noted = new Set<string>()

export const register: Register = (on, options) => {
  const scope = options.scope === 'repo' ? 'repo' : 'all'
  const days = options.retentionDays
  const retentionDays = typeof days === 'number' && days > 0 ? days : 30
  const companionFace = options.companionFace === true
  const liveHints = options.liveHints !== false
  // Live refine v3: the small model writes the additions (aiHints), the local lane where it may not.
  const aiHints = options.aiHints !== false
  // `test` while the author tries it: no gap, nothing held back, higher call caps.
  const hintProfile = options.hintProfile === 'test' ? 'test' : 'normal'
  const hintModel = typeof options.hintModel === 'string' && options.hintModel.trim() !== '' ? options.hintModel.trim() : 'sonnet'
  const hintDailyCalls = typeof options.hintDailyCalls === 'number' && options.hintDailyCalls > 0 ? options.hintDailyCalls : 150
  // Check before you send: a prompt of the person's ending with this is reviewed, not sent.
  const reviewTrigger = typeof options.reviewTrigger === 'string' ? options.reviewTrigger : '??'
  // 5b: the evening nudge's hour (local), −1 = off.
  const nudgeHour = typeof options.nudgeHour === 'number' ? options.nudgeHour : 19
  // 5a: the model that writes the /coach start story (with the person's yes).
  const storyModel = typeof options.storyModel === 'string' && options.storyModel.trim() !== '' ? options.storyModel.trim() : 'opus'
  const reviewModel = typeof options.reviewModel === 'string' && options.reviewModel.trim() !== '' ? options.reviewModel.trim() : DEFAULT_REVIEW_MODEL
  configureHints({ style: 'clear', liveHints, aiHints, hintModel, dailyCalls: hintDailyCalls, trigger: reviewTrigger, profile: hintProfile })
  // Plan 3: guards, on by default.
  configureSettings({ live: liveHints, warnings: options.guards !== false })
  configureReview({ model: reviewModel, trigger: reviewTrigger })
  configureAsk({ model: reviewModel })
  // 4b: playbook ideas are held back on the hints' schedule, except in the test profile.
  configureBrain({ holdBack: hintProfile !== 'test' })
  configureCheckup({ scope, liveHints, holdBack: hintProfile !== 'test', dailyCalls: hintDailyCalls })
  // The person's own typed prompt; and, when it ends with the trigger, what
  // the review is about.
  const reviewOf = (e: PromptSubmitInput, typed: boolean): Draft | null => {
    const text = typed ? isReviewRequest(e.text, reviewTrigger) : null
    return text === null ? null : { text, hasRefs: hasRefs(text, e.attachments?.length ?? 0), trigger: reviewTrigger }
  }
  // Per session: the main loop's turn that the person's own Enter started,
  // while it runs.
  const live = new Map<string, LiveTurn>()
  // The meter's figure (the engine's percent) is read at session.measure and
  // after each main step (a plugin above may continue past session.measure):
  // one at a time, in the order raised, so the last reading wins.
  let measuring: Promise<void> = Promise.resolve()
  const inOrder = (job: () => Promise<void>): Promise<void> => (measuring = measuring.then(job, job))
  on('session.start', async ($, e, next) => {
    forgetApp()
    await $.command.register({ name: 'coach', description: 'yescoach: read your history and coach from it', argumentHint: 'ask <a task> | settings | start | me | today | week | month | why | checkup | doctor | hints | guards | quiet' })
    await offerFirstRun($, e.isInteractive)
    await recordStatusLine($)
    offerFrom(await $.clock.now())
    void showLook($).catch(() => undefined)
    void importMisses($).catch(err => $.ui.log(`yescoach feedback import: ${err}`, { to: 'debug' }))
    void sayUpdate($).catch(err => $.ui.log(`yescoach update note failed: ${err}`, { to: 'debug' }))
    void prunePastes($).catch(err => $.ui.log(`yescoach paste cleanup: ${err}`, { to: 'debug' }))
    await scheduleNudge($, e.isInteractive, nudgeHour).catch(err => $.ui.log(`yescoach nudge failed: ${err}`, { to: 'debug' }))
    primeMoment($).catch(err => $.ui.log(`yescoach moment failed: ${err}`, { to: 'debug' }))
    primeHints($, e.cwd).catch(err => $.ui.log(`yescoach:hint vocabulary failed: ${err}`, { to: 'debug' }))
    // Runs beside the session's start, never holding it up; a failure stays quiet.
    // 4a: then the day cards, the daily page and the once-a-day recap.
    const ingested = ingestIfAllowed($, e.cwd, scope, retentionDays)
    readyToGreet(e.isInteractive, ingested)
    ingested
      .catch(err => $.ui.log(`yescoach ingest failed: ${err}`, { to: 'debug' }))
      .then(() => afterRead($, retentionDays, e.isInteractive))
      .catch(err => $.ui.log(`yescoach notebook failed: ${err}`, { to: 'debug' }))
    return next(e)
  })
  const APPS = ['desktop', 'vscode']
  on('session.attach', async ($, e, next) => {
    const r = await next(e)
    if (!APPS.includes(e.surface)) return r
    noteApp()
    await greet($, retentionDays, nudgeHour)
    return r
  })
  on('command.run', { command: 'coach' }, async ($, e, next) => {
    // Any case: a Desktop keyboard may start a word with a capital ("/coach Doctor").
    const arg = e.args.trim().toLowerCase()
    // 5a: any /coach command clears the slot above the box first.
    await clearSlot($)
    if (arg === '' && (await inApp($)) && (await openPanel($, 'now', retentionDays))) return { text: 'Your coach is open.', isTextDisplayOnly: true }
    // The question keeps its own capitals.
    if (/^ask(\s|$)/.test(arg)) return coachAsk($, e.args.trim().slice(3).trim(), retentionDays)
    if (arg === 'settings' || arg.startsWith('settings ')) return coachSettings($, arg.slice('settings'.length).trim(), retentionDays)
    if (arg === 'start') return coachStart($, { scope, retentionDays, storyModel })
    // 4a: the daily page; the 30-day report is /coach full.
    if (arg === 'today' || arg === 'report') return coachToday($, retentionDays, 'day')
    if (arg === 'week') return coachToday($, retentionDays, 'week')
    if (arg === 'month') return coachToday($, retentionDays, 'month')
    // 5a: the full report is /coach today; the tour is part of /coach start.
    if (arg === 'full') return { text: FULL_MOVED, isTextDisplayOnly: true }
    if (arg === 'tour' || arg === 'brief') return { text: TOUR_MOVED, isTextDisplayOnly: true }
    if (arg === 'why') return coachWhy($)
    // 4d: one lesson at your step, in the band.
    // 5b: today's pick as a coach card.
    if (arg === 'me') return coachCard($, retentionDays)
    if (arg === 'doctor') return coachDoctor($)
    if (arg === 'checkup') return coachCheckup($, retentionDays)
    if (arg === 'hints' || arg.startsWith('hints ')) return coachHints($, arg.slice('hints'.length).trim())
    if (arg === 'quiet') return coachQuiet($)
    if (arg === 'guards' || arg.startsWith('guards ')) return coachGuards($, arg.slice('guards'.length).trim())
    return coachHelp()
  })
  // One short line so Claude knows the plugin's surfaces are not its own and
  // not broken; never any of the person's data. --bare keeps its one section.
  // Sessions where that line went out at prompt.compose: a plugin above may
  // continue past this hook (the live run's cc-plugin-sec-default did).
  const composed = new Set<string>()
  // Plan 3: a model chosen on the guard band, per turn.
  const turnModel = new Map<string, string>()
  // Sessions told beside a prompt: that context row stays in the transcript
  // and goes with every request, so neither way says it again.
  const told = new Set<string>()
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    if (e.traits.includes('bare')) return r
    const sid = await $.session.id()
    if (told.has(sid)) return r
    composed.add(sid)
    return { sections: [...r.sections, { id: 'yescoach:about', text: ABOUT, scope: 'session' as const }] }
  })

  // Only the person's own Enter starts a scored turn; any other prompt that
  // starts a turn (a notification, a peer, a plugin, a meta row) clears it.
  // The newest row before the prompt enters bounds where its row is looked for.
  // The live turn is set before next(e): next(e) resolves only once the prompt
  // entered and its turn started (PromptSubmitResult), so turn.start, which
  // takes the turn's id, has already run by then.
  on('prompt.submit', async ($, raw, next) => {
    let e = raw
    let held: Held | undefined
    // The person's own prompt ending with the trigger: dropped before next(e),
    // so no turn starts and nothing is scored; the review takes the band. Any
    // other prompt of theirs cancels a review still running and closes it.
    const typed = !e.isMeta && !e.command && (await typedBy($, e.origin))
    const draft = (await isOn($, 'review')) ? reviewOf(e, typed) : null
    void doctorPrompt($, e.origin.kind).catch(() => undefined)
    if (draft !== null) {
      await closeWhy($)
      await closeBandLine($)
      await holdHints($).catch(() => undefined)
      // With pictures or files it waits here instead, and goes on with them.
      if (e.attachments?.length) {
        const go = await holdReview($, draft, reviewModel, e.attachments)
        if (!go) return { drop: CANCELLED }
        held = go
        e = { ...raw, text: go.text }
      } else {
        await startReview($, draft, reviewModel)
        return { drop: DROPPED }
      }
    }
    // Plan 3: a guard may hold the person's typed prompt before it goes (a
    // band offers the choice; a failure sends it as typed).
    if (typed) {
      const held = await guardBeforeSend($, e.text, hasRefs(e.text, e.attachments?.length ?? 0), historyFor($), e.attachments?.length ?? 0)
      if (held) {
        await closeBandLine($)
        return { drop: held }
      }
    }
    let submitted: Submitted | undefined
    if (typed) {
      await cancelReview($)
      noteTyped(await $.session.id())
      // Read again: an idea muted a moment ago is no tip.
      void offerTip($).catch(() => undefined)
      submitted = await hintSubmit($, draft?.text ?? e.text).catch(err => { $.ui.log(`yescoach:hint submit failed: ${err}`, { to: 'debug' }); return undefined })
    }
    // Also the person's: a prompt this plugin sent on their press (Use better,
    // Use mine), as the engine attests it.
    // Sent on the person's press: undefined when not ours; null for Use mine.
    const pressed = e.origin.kind === 'plugin' && next.origin.isByPerson === true && !e.isMeta && !e.command ? takeSent(e.text) : undefined
    const byPerson = pressed !== undefined
    // From the coach's better prompt: sent with Use better, or put in the box with Edit and sent.
    const coach = held?.coach ?? pressed ?? (typed ? takeEdited(e.text, await $.clock.now()) : undefined) ?? undefined
    const maybeMine = e.turnId === undefined && (typed || byPerson)
    const bound = maybeMine ? await rowBound($) : undefined
    const sid = e.turnId === undefined ? await $.session.id() : undefined
    let pending: LiveTurn | undefined
    if (sid !== undefined) {
      if (maybeMine) live.set(sid, (pending = { ...startLive(await $.clock.now(), e.text), rowBound: bound, history: historyFor($), ...(coach ? { coach } : {}) }))
      else live.delete(sid)
    }
    // Where the system line did not go out, the same fixed line goes beside a
    // prompt of the person's that mentions the coach; never any of their data.
    const tellSid = typed && mentionsCoach(e.text) ? await $.session.id() : undefined
    const tell = tellSid !== undefined && !composed.has(tellSid) && !told.has(tellSid)
    const r = await next(tell ? { ...e, context: [...(e.context ?? []), ABOUT] } : e)
    const dropped = 'drop' in r && r.drop
    // Told only once the prompt went on with the line.
    if (tell && !dropped) told.add(tellSid)
    if (sid === undefined || pending === undefined) return r
    const current = live.get(sid) === pending
    if (dropped) {
      if (current) live.delete(sid)
      return r
    }
    // 4a: the ledger line of a prompt of theirs that went in.
    if (pressed !== undefined) noted.add(`${sid}\n${e.text}`)
    // Final review I6: never awaited, so a slow disk never holds the prompt; M2: the text as it went in.
    void noteSent($, sid, 'text' in r && typeof r.text === 'string' ? r.text : e.text, submitted, coach, pressed === null).catch(err => $.ui.log(`yescoach ledger failed: ${err}`, { to: 'debug' }))
    // The text that entered is what its row holds.
    if (current && 'text' in r && typeof r.text === 'string') pending.promptText = r.text
    // The person's own next message closes the band's line, the welcome and the why.
    await closeBand($)
    await closeWhy($)
    await closeLesson($)
    await closeCard($)
    await closeHintsBand($)
    await closeFeedback($)
    await clearWays($)
    await askMessageSent($)
    return r
  }).catch(async ($, e, next) => {
    // The hook failed. Past next(e), what it settled to stands. Before it, a
    // prompt that asked for a review is still held back (the band offers it
    // back); every other prompt goes on as typed.
    if (next.called) return next(e)
    const draft = reviewOf(e, !e.isMeta && !e.command && (await typedBy($, e.origin).catch(() => false)))
    if (draft === null) return next(e)
    $.ui.log(`yescoach review hook failed: ${next.error}`, { to: 'debug' })
    // Its pictures would be lost: it goes on as typed, without the trigger.
    if (e.attachments?.length) return next({ ...e, text: draft.text })
    await failReview($, draft).catch(() => undefined)
    return { drop: DROPPED }
  })
  // The prompt's row id, for the score under it. A plugin above may continue
  // past this hook, so the first step looks the row up too (linkPromptRow).
  on('session.append', async ($, e, next) => {
    const isPrompt = e.door === 'prompt' && e.agentId === undefined && !e.message.isMeta
    if (isPrompt && live.size > 0 && (await typedBy($, e.origin))) {
      const l = live.get(await $.session.id())
      if (l && l.messageId === undefined) l.messageId = e.uuid
    }
    return next(e)
  })
  on('turn.start', async ($, e, next) => {
    // Plan 3: the live alarms watch the main loop's turn.
    if (e.agentId === undefined) {
      guardTurnStart(e.turnId, e.text, [])
      const m = takeNextModel()
      if (m) turnModel.set(e.turnId, m)
      historyFor($).then(h => guardHistory(h)).catch(() => undefined)
    }
    if (e.agentId === undefined && live.size > 0) {
      const l = live.get(await $.session.id())
      if (l && l.turnId === undefined) l.turnId = e.turnId
    }
    // A prompt sent on the person's press (Use better, Use mine) whose
    // prompt.submit this plugin did not hear: their turn, scored from here.
    // Its row is looked for among the chat's latest rows (no bound was read
    // before it entered); a text found more than once there finds none.
    const pressed = e.agentId === undefined ? takeSent(e.text) : undefined
    if (pressed !== undefined) {
      const sid = await $.session.id()
      if (!live.has(sid)) live.set(sid, { ...startLive(await $.clock.now(), e.text), turnId: e.turnId, rowBound: null, history: historyFor($), ...(pressed ? { coach: pressed } : {}) })
      // 4a: its ledger line, unless prompt.submit heard it and wrote it.
      if (!noted.delete(`${sid}\n${e.text}`)) void noteSent($, sid, e.text, undefined, pressed ?? undefined, pressed === null).catch(err => $.ui.log(`yescoach ledger failed: ${err}`, { to: 'debug' }))
    }
    return next(e)
  })
  // The main loop's steps of the turn, and every subagent's step while it runs
  // (a subagent's run has turn ids of its own): history counts both.
  on('turn.step', async function* ($, e, next) {
    // The model the person chose on the guard band, for this turn only.
    const m = e.agentId === undefined ? turnModel.get(e.turnId) : undefined
    const r = yield* next(m ? { ...e, model: m } : e)
    if (e.agentId === undefined && r.usage) guardStepTokens(e.turnId, r.usage.input_tokens + r.usage.cache_read_input_tokens + r.usage.cache_creation_input_tokens + r.usage.output_tokens)
    // The main loop's fill after this response: the engine's own figure, read
    // again (the measure after the turn may be skipped by a plugin above).
    if (e.agentId === undefined) inOrder(() => refreshContext($)).catch(() => undefined)
    if (live.size > 0) {
      const l = live.get(await $.session.id())
      const fromAgent = e.agentId !== undefined
      if (l && l.turnId !== undefined && (fromAgent || l.turnId === e.turnId)) {
        addStep(l, r.usage, r.toolUses, fromAgent)
        if (!fromAgent && e.index === 0) await linkPromptRow($, l).catch(() => undefined)
      }
    }
    return r
  })
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      guardTurnEnd($, e.turnId)
      turnModel.delete(e.turnId)
    }
    if (e.agentId === undefined && live.size > 0) {
      const sid = await $.session.id()
      const l = live.get(sid)
      if (l && l.turnId === e.turnId) {
        const failed = turnFailed()
        live.delete(sid)
        guardTurnDone(sid, l.promptText, l.tokens, await $.clock.now(), e.isAborted === true)
        // Awaited, so the score is kept before the closing line is first
        // drawn; the history was read while the turn ran.
        await finishTurn($, l, e.durationMs, e.isAborted).catch(err => $.ui.log(`yescoach score failed: ${err}`, { to: 'debug' }))
        await hintTurnDone($, l, e.isAborted).catch(err => $.ui.log(`yescoach:hint turn failed: ${err}`, { to: 'debug' }))
        const tries = guardTries(sid)
        void offerLine($, retentionDays, { tries, text: l.promptText, ok: !failed && !e.isAborted }).catch(err => $.ui.log(`yescoach offer failed: ${err}`, { to: 'debug' }))
      } else {
        $.ui.log(`yescoach:score turn.complete not scored: ${l ? (l.turnId === undefined ? 'its turn.start was not seen' : 'another turn') : 'no live turn'}`, { to: 'debug' })
      }
    }
    return r
  })
  on('session.measure', async ($, e, next) => {
    void notePlan($, e.rateLimits).catch(() => undefined)
    await inOrder(() => recordContext($, e.context).catch(err => $.ui.log(`yescoach meter failed: ${err}`, { to: 'debug' })))
    return next(e)
  })

  // While typing (liveHints on): live refine v3. The edit cuts a running
  // call, restarts the pause, and keeps, shrinks or drops the ghost.
  on('prompt.edit', async ($, e, next) => {
    const r = await next(e)
    void noteBox($, r.text, reviewTrigger).catch(() => undefined)
    void doctorSaw($, 'typing', r.text).catch(() => undefined)
    noteApp()
    await greet($, retentionDays, nudgeHour)
    void closeOffer($).catch(() => undefined)
    if (r.text.trim() !== '' && (await inApp($))) void showMood($, 'read').catch(() => undefined)
    if (!liveOn()) return r
    const ours = await hintEdit($, e, r).catch(err => ($.ui.log(`yescoach:hint edit failed: ${err}`, { to: 'debug' }), []))
    return ours.length ? { ...r, decorations: [...(r.decorations ?? []), ...ours] } : r
  })
  // Never stale: a clear, a recall, an undo, a fill drops the ghost and aborts the call.
  on('prompt.change', async ($, e, next) => {
    const r = await next(e)
    void noteBox($, e.text, reviewTrigger).catch(() => undefined)
    void doctorSaw($, 'change', e.text).catch(() => undefined)
    if (liveOn()) await hintChange($, e).catch(err => $.ui.log(`yescoach:hint change failed: ${err}`, { to: 'debug' }))
    return r
  })
  // Terminal keys (Tab, →, Esc) come from the yescoach-keys plugin, installed
  // with this one: an older Claude Code refuses a module that names `ui.key`.
  // It writes each press it took here; hintKey acts on it.
  on('state.set', { plugin: 'yescoach-keys', key: 'press' }, async ($, e, next) => {
    const r = await next(e)
    const p = e.value as KeyPress
    // A click on the coach beside the box (yescoach-keys draws him).
    if (p.key === 'coach') {
      void openFromCoach($, retentionDays).catch(err => $.ui.log(`yescoach panel: ${err}`, { to: 'debug' }))
      return r
    }
    if (p.key === 'escape') {
      // Esc also dismisses an open ?? review and a guard.
      void cancelReview($).catch(() => undefined)
      void closeGuard($).catch(() => undefined)
    }
    if (liveOn()) void hintKey($, { key: p.key, ctrl: p.ctrl, shift: false, meta: false } as unknown as UiKeyInput, (async () => ({})) as unknown as Next<'ui.key', UiKeyInput>)
    return r
  })
  // The spinner's tip between turns is drawn by yescoach-keys too (`ui.tip` is
  // as new as `ui.key`), from the value offerTip keeps.
  on('ui.render', { component: 'Placeholder' }, ($, e, next) => drawPlaceholder($, e, next))
  on('ui.render', { component: 'PromptHint' }, ($, e, next) => drawHint($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.surface !== 'terminal') noteApp()
    return drawBand($, e, next)
  })
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawWhy($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawLesson($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawCard($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawReview($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawHintsBand($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => (liveOn() ? drawLiveHint($, e, next) : next(e)))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawFeedback($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawOffer($, e, next, retentionDays))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawAsk($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawGuard($, e, next))
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => drawDoctor($, e, next))
  on('ui.render', { component: 'BesidePrompt' }, ($, e, next) => drawDoctorCoach($, e, next))
  on('ui.render', { component: 'Pane' }, ($, e, next) => drawDoctorPane($, e, next))
  on('ui.render', { component: 'Pane' }, ($, e, next) => drawPanel($, e, next, retentionDays))
  // Plan 3: every tool call feeds the live alarms (they may show a band). Not
  // `tool.run`: an older Claude Code refuses the plugin over it.
  on('tool.call', ($, e, next) => guardToolRun($, String(e.tool), e, () => next(e)) as ReturnType<typeof next>)
  on('ui.render', { component: 'CommandOutput', props: { command: 'coach' } }, ($, e, next) => drawStory($, e, next))
  on('ui.render', { component: 'BesidePrompt' }, ($, e, next) => drawMeter($, e, next, companionFace))
  on('ui.render', { component: 'StatusLine' }, ($, e, next) => drawStatusMeter($, e, next, companionFace))
  on('ui.render', { component: 'UserMessage' }, ($, e, next) => drawUserScore($, e, next))
  on('ui.render', { component: 'TurnDuration' }, ($, e, next) => drawTurnScore($, e, next))
}
