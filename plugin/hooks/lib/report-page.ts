// 5b: the report page (approved prototype report-v5): bento tiles — today at a
// glance, tokens used, today's pro move or principle with a terminal replay,
// second tries, coach tips, good days — and a calendar rail with the full
// history behind "Open full history". Self-contained: no network; data in one
// escaped JSON block; every person/library text set with textContent.
import type { Move } from './moves'
import type { SignalId } from './signals'

export type DayRow = { d: string; asks: number; first: number | null; help: number; ac: number; fx: number; fxc: number; used: string[]; firsts: string[] }
export type ReportInput = {
  days: DayRow[]; today: string; open: 'day' | 'week' | 'month'; ladder: Record<string, { state: string; triedAt?: string; habitAt?: string }>
  names: Record<string, string>; pick: Move; why: SignalId; tomorrow?: Move; studyHref: string
}

export const WHY_YOU: Record<SignalId, { en: string; hi: string }> = {
  fixup_chains: { en: 'your asks often need several fix-ups in a row.', hi: 'tumhare asks ko aksar lagataar kai fix-ups lagte hain.' },
  ui_work: { en: 'a lot of your work is screen changes.', hi: 'tumhara kaafi kaam screen changes ka hai.' },
  bugfix_work: { en: 'a lot of your work is fixing bugs.', hi: 'tumhara kaafi kaam bugs fix karna hai.' },
  build_checks: { en: 'you often ask whether a build or test passed.', hi: 'tum aksar poochte ho ki build ya test pass hua ya nahi.' },
  long_chats: { en: 'your chats often run very long.', hi: 'tumhari chats aksar bahut lambi chalti hain.' },
  big_changes: { en: 'you often ask for big changes across many files.', hi: 'tum aksar kai files mein bade changes maangte ho.' },
  no_plan_big: { en: 'your big changes usually start without a plan.', hi: 'tumhare bade changes aksar bina plan ke shuru hote hain.' },
  parallel_sessions: { en: 'you often run two chats at the same time.', hi: 'tum aksar do chats ek saath chalate ho.' },
  repeated_asks: { en: 'you ask the same thing again in new chats.', hi: 'tum naye chats mein wahi cheez dobara poochte ho.' },
  shell_heavy: { en: 'Claude runs a lot of shell commands for you.', hi: 'Claude tumhare liye bahut saare shell commands chalata hai.' },
  test_runs: { en: 'your work runs tests a lot.', hi: 'tumhare kaam mein tests bahut chalte hain.' },
  research_heavy: { en: 'you look a lot of things up.', hi: 'tum kaafi cheezein dhoondte aur padhte ho.' },
  no_done_line: { en: 'your asks rarely say what “done” looks like.', hi: 'tumhare asks mein kam hi likha hota hai ki “done” kaisa dikhega.' },
  no_why: { en: 'your asks rarely say why you want the change.', hi: 'tumhare asks mein kam hi likha hota hai ki change kyun chahiye.' },
  short_prompts: { en: 'many of your asks are very short.', hi: 'tumhare kaafi asks bahut chhote hote hain.' },
  vague_refs: { en: 'your asks often say “it” or “same as before” without naming the thing.', hi: 'tumhare asks mein aksar “it” ya “same as before” hota hai, cheez ka naam nahi.' },
  many_corrections: { en: 'you often correct Claude after its first answer.', hi: 'tum aksar pehle jawaab ke baad Claude ko correct karte ho.' },
  pastes: { en: 'you paste very long logs or files into the chat.', hi: 'tum chat mein bahut lambe logs ya files paste karte ho.' },
  git_pr: { en: 'a lot of your work is git and pull requests.', hi: 'tumhara kaafi kaam git aur pull requests ka hai.' },
  docs_work: { en: 'a lot of your work is writing docs.', hi: 'tumhara kaafi kaam docs likhna hai.' },
  general: { en: 'it helps in almost any work, and it is new for you.', hi: 'yeh lagbhag har kaam mein madad karta hai, aur tumhare liye naya hai.' },
}

// The replay: a feature shows its command and what follows; a principle shows the prompt before and after.
export function termLines(m: Move): [string, string, string, string][] {
  if (m.track === 'principle') return [['dm', '❯ ', m.example.before, 'before: what most people type'], ['p1', '❯ ', m.example.after, 'after: the same ask, done right'], ['ok', '  ✓ ', 'Fewer second tries, less back-and-forth.', '']]
  return [['p1', '❯ ', m.try_now, 'you type this'], ['dm', '  ⎿ ', m.example.after, 'what happens']]
}

const safe = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

export function buildReportPage(i: ReportInput): string {
  const data = {
    days: i.days, today: i.today, open: i.open, ladder: i.ladder, names: i.names, studyHref: i.studyHref,
    tomorrow: i.tomorrow?.hook ?? null,
    pick: { id: i.pick.id, track: i.pick.track, name: i.pick.name, hook: i.pick.hook, whyYou: WHY_YOU[i.why].en, steps: i.pick.steps, tryNow: i.pick.try_now, term: termLines(i.pick) },
  }
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>Coach · your report</title>
<style>${CSS}</style></head><body>
${BODY}<script type="application/json" id="data">${safe(data)}</script>
<script>
${JS}</script></body></html>`
}

const CSS = `
:root{--ink:#1d1b18;--soft:#57514a;--dim:#8a837b;--line:rgba(29,27,24,.08);--acc:#c4531f;--good:#1f7a48;--g0:#e9e8e4;--g1:#c9e6d3;--g2:#8fcca5;--g3:#4fa874;--g4:#1f7a48;
--sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;--mono:ui-monospace,"SF Mono",Menlo,monospace}
*{box-sizing:border-box;margin:0;padding:0}
body{font:15px/1.55 var(--sans);color:var(--ink);min-height:100vh;-webkit-font-smoothing:antialiased;
background:radial-gradient(900px 520px at 6% 0%,rgba(244,206,184,.5),transparent 65%),radial-gradient(800px 600px at 96% 25%,rgba(196,222,210,.5),transparent 65%),radial-gradient(900px 600px at 40% 108%,rgba(205,208,232,.5),transparent 65%),linear-gradient(160deg,#f7f3ef,#eff2f0 55%,#eef0f5);background-attachment:fixed}
.mascot{position:fixed;right:3vw;bottom:4vh;width:min(34vw,460px);opacity:.07;pointer-events:none;z-index:0}
.glass{background:rgba(255,255,255,.6);-webkit-backdrop-filter:blur(22px) saturate(150%);backdrop-filter:blur(22px) saturate(150%);border:1px solid rgba(255,255,255,.95);box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(0,0,0,.03),0 12px 36px rgba(29,27,24,.06)}
.page{position:relative;z-index:1;max-width:1560px;margin:0 auto;padding:20px 28px 40px;display:grid;grid-template-columns:1fr 330px;gap:18px;align-items:start}
header{grid-column:1/-1;display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:20px}
header .t{flex:1}header b{font:650 15px var(--sans)}
.meta{font-size:13px;color:var(--dim)}
.seg{display:flex;background:rgba(29,27,24,.05);border-radius:12px;padding:3px}
.seg button{border:0;background:none;font:600 13px var(--sans);color:var(--soft);padding:7px 13px;border-radius:9px;cursor:pointer}
.seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.bento{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;grid-template-areas:"hero hero tok" "pro pro pro" "sec tips good"}
.tile{border-radius:28px;padding:22px 24px;min-width:0}
.k{font:650 12px/1 var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin-bottom:12px}
.hd{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:10px}
.hd b{font:650 16px var(--sans)}.hd span{font-size:12.5px;color:var(--dim)}
.big{font:600 40px/1.05 var(--sans);letter-spacing:-.02em}
.tile p{font-size:13.5px;color:var(--soft);margin-top:8px}
code{font:12.5px var(--mono);background:rgba(29,27,24,.06);padding:2px 6px;border-radius:6px;color:var(--ink)}
/* hero */
.hero{grid-area:hero;display:grid;grid-template-columns:1.3fr 1fr;gap:28px;align-items:center}
.hero .say{font-size:23px;line-height:1.35;letter-spacing:-.01em}.say b{font-weight:650;color:var(--good)}.say b.down{color:var(--acc)}
.facts{display:flex;gap:18px;flex-wrap:wrap;margin-top:14px;font-size:13.5px;color:var(--soft)}.facts i{font-style:normal;font-weight:650;color:var(--ink)}
.cmp .big{font-size:60px}
.row{display:grid;grid-template-columns:76px 1fr 42px;align-items:center;gap:10px;margin:9px 0;font-size:13px;color:var(--soft)}
.bar{height:12px;border-radius:7px;background:var(--g0);overflow:hidden}.bar i{display:block;height:100%;border-radius:7px;background:var(--g3);width:0;transition:width .9s cubic-bezier(.2,.8,.2,1)}.bar.u i{background:#b9b3aa}
.row .v{font-weight:650;color:var(--ink);text-align:right}
/* charts */
.tok{grid-area:tok;display:flex;flex-direction:column}.sec{grid-area:sec;display:flex;flex-direction:column}
.bars{display:flex;align-items:flex-end;gap:5px;flex:1;min-height:92px}
.bars i{flex:1;border-radius:4px 4px 2px 2px;background:#cfd8d3;min-height:3px;position:relative;transition:height .8s cubic-bezier(.2,.8,.2,1)}
.bars i.now{background:var(--g3)}.bars.w i{background:#efd2c3}.bars.w i.now{background:#e0845a}
.bars i:hover::after{content:attr(data-t);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#1d1b18;color:#fff;font:12px var(--sans);padding:4px 8px;border-radius:7px;white-space:nowrap;z-index:3}
.axis{display:flex;justify-content:space-between;font-size:11.5px;color:var(--dim);margin-top:6px}
.sec .big{font-size:28px;margin-bottom:10px}.sec .big.up{color:var(--acc)}.sec .big.dn{color:var(--good)}
.tips{grid-area:tips}.tips .big,.good .big{margin-top:4px}.good{grid-area:good}.good .big{color:var(--good)}
/* pro move */
.pro{grid-area:pro;padding:30px;display:grid;grid-template-columns:1fr 1.15fr;gap:34px;align-items:center}
.pro h2{font:650 30px/1.15 var(--sans);letter-spacing:-.015em;margin-bottom:10px}
.pro .hook{font-size:16.5px;color:var(--soft);max-width:52ch}
.why{margin:18px 0;display:flex;gap:10px;align-items:flex-start;font-size:14px;background:rgba(31,122,72,.07);border-radius:14px;padding:12px 14px}
.why b{color:var(--good)}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px}
.step{background:rgba(255,255,255,.7);border:1px solid var(--line);border-radius:16px;padding:12px 14px;font-size:13.5px}
.step i{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:#fff;font:700 12px var(--sans);font-style:normal;margin-bottom:8px}
.acts{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.btn{border:0;cursor:pointer;text-decoration:none;display:inline-block;font:600 14px var(--sans);padding:10px 16px;border-radius:12px;white-space:nowrap}
.btn.p{background:var(--ink);color:#fff}.btn.s{background:rgba(29,27,24,.06);color:var(--ink)}
.tmr{margin-top:14px;font-size:13px;color:var(--dim)}.tmr b{color:var(--ink);font-weight:600}
.term{background:#16130f;border-radius:18px;overflow:hidden;box-shadow:0 18px 40px rgba(0,0,0,.18);font:13.5px/1.75 var(--mono);color:#e9e4dc;display:flex;flex-direction:column}
.term .tb{display:flex;gap:7px;padding:11px 14px;background:#211d18;align-items:center}.term .tb i{width:11px;height:11px;border-radius:50%;background:#4a433b}.term .tb span{margin-left:10px;font:12px var(--sans);color:#8f877c;flex:1}.term .tb em{font:600 11px var(--sans);letter-spacing:.08em;color:#8f877c;font-style:normal}
.term .body{padding:18px 20px;flex:1}
.ln{opacity:0;transform:translateY(4px);transition:opacity .35s,transform .35s;white-space:pre-wrap}.ln.on{opacity:1;transform:none}
.ln .note{display:block;font:12px var(--sans);color:#8f877c;margin:2px 0 6px 18px}
.p1{color:#ef7d50}.dm{color:#8f877c}.ok{color:#7fd19b}.y{color:#e2c06d}
.caret::after{content:"▋";color:#ef7d50;animation:b 1s steps(1) infinite}@keyframes b{50%{opacity:0}}
/* calendar rail */
.rail{position:sticky;top:20px;border-radius:28px;padding:22px}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:8px}
.cal .dw{font-size:11px;color:var(--dim);text-align:center}
.cal .d{aspect-ratio:1;border-radius:9px;display:grid;place-items:center;font-size:12px;color:var(--soft);background:var(--g0);position:relative;cursor:default}
.cal .d.l1{background:var(--g1)}.cal .d.l2{background:var(--g2);color:#fff}.cal .d.l3{background:var(--g3);color:#fff}.cal .d.l4{background:var(--g4);color:#fff}
.cal .d.x{background:transparent}.cal .d.now{outline:2px solid var(--ink);outline-offset:1px}
.cal .d.new::after{content:"";position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
.mo{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}.mo b{font:650 15px var(--sans)}
.mo button{border:0;background:rgba(29,27,24,.05);border-radius:8px;width:28px;height:28px;cursor:pointer;font-size:14px}
.legend{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--dim);margin-top:12px;flex-wrap:wrap}.legend s{width:11px;height:11px;border-radius:3px;display:inline-block;text-decoration:none}
.rail .sum{display:flex;gap:16px;margin:14px 0 4px;padding-top:14px;border-top:1px solid var(--line)}.rail .sum div{flex:1}.rail .sum b{font:650 22px var(--sans);display:block}.rail .sum span{font-size:12px;color:var(--dim)}
.rail .btn{width:100%;margin-top:14px}
/* expanded view */
.over{position:fixed;inset:0;z-index:10;background:rgba(29,27,24,.18);display:none;place-items:center;padding:24px}
.over.on{display:grid}
.panel{border-radius:28px;padding:26px;max-width:980px;width:100%;max-height:88vh;overflow:auto;background:rgba(255,255,255,.92)}
.panel .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}
.pg{display:grid;grid-template-columns:auto 1fr;gap:26px}
.grid{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,14px);grid-auto-columns:14px;gap:4px}
.cell{width:14px;height:14px;border-radius:4px;background:var(--g0);position:relative}.cell.l1{background:var(--g1)}.cell.l2{background:var(--g2)}.cell.l3{background:var(--g3)}.cell.l4{background:var(--g4)}.cell.new::after{content:"";position:absolute;inset:4px;border-radius:50%;background:#fff}.cell.now{outline:2px solid var(--ink);outline-offset:1px}
.months{position:relative;height:16px;font-size:12px;color:var(--dim)}
.miles{display:flex;flex-direction:column;gap:8px}
.mile{display:flex;align-items:center;gap:10px;font-size:13.5px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 12px}
.mile i{width:20px;height:20px;border-radius:50%;background:var(--g4);color:#fff;font:700 11px/20px var(--sans);text-align:center;font-style:normal;flex:none}.mile.t i{background:#d9a441}.mile span{margin-left:auto;color:var(--dim);font-size:12.5px}
.tip{position:fixed;z-index:20;pointer-events:none;background:#1d1b18;color:#f4f1ec;border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.5;width:230px;opacity:0;transition:opacity .12s}
.tip .n{color:#9fe0b6}.tip .x{color:#c9c2b8}
footer{grid-column:1/-1;text-align:center;font-size:12.5px;color:var(--dim)}
@media (max-width:1180px){.page{grid-template-columns:1fr}.rail{position:static}}
@media (max-width:860px){.bento{grid-template-columns:1fr 1fr;grid-template-areas:"hero hero" "tok tok" "pro pro" "sec sec" "tips good"}.hero,.pro{grid-template-columns:1fr}.steps{grid-template-columns:1fr}}
@media (max-width:560px){.page{padding:12px}.bento{grid-template-columns:1fr;grid-template-areas:"hero" "tok" "pro" "sec" "tips" "good"}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`
const BODY = `
<svg class="mascot" viewBox="-5 -5 130 90" aria-hidden="true"><g fill="#d97757" shape-rendering="crispEdges"><rect x="20" y="0" width="10" height="10"/><rect x="30" y="0" width="10" height="10"/><rect x="40" y="0" width="10" height="10"/><rect x="50" y="0" width="10" height="10"/><rect x="60" y="0" width="10" height="10"/><rect x="70" y="0" width="10" height="10"/><rect x="80" y="0" width="10" height="10"/><rect x="90" y="0" width="10" height="10"/><rect x="20" y="10" width="10" height="10"/><rect x="30" y="10" width="10" height="10"/><rect x="40" y="10" width="10" height="10"/><rect x="50" y="10" width="10" height="10"/><rect x="60" y="10" width="10" height="10"/><rect x="70" y="10" width="10" height="10"/><rect x="80" y="10" width="10" height="10"/><rect x="90" y="10" width="10" height="10"/><rect x="0" y="20" width="10" height="10"/><rect x="10" y="20" width="10" height="10"/><rect x="20" y="20" width="10" height="10"/><rect x="30" y="20" width="10" height="10"/><rect x="50" y="20" width="10" height="10"/><rect x="60" y="20" width="10" height="10"/><rect x="80" y="20" width="10" height="10"/><rect x="90" y="20" width="10" height="10"/><rect x="100" y="20" width="10" height="10"/><rect x="110" y="20" width="10" height="10"/><rect x="0" y="30" width="10" height="10"/><rect x="10" y="30" width="10" height="10"/><rect x="20" y="30" width="10" height="10"/><rect x="30" y="30" width="10" height="10"/><rect x="40" y="30" width="10" height="10"/><rect x="50" y="30" width="10" height="10"/><rect x="60" y="30" width="10" height="10"/><rect x="70" y="30" width="10" height="10"/><rect x="80" y="30" width="10" height="10"/><rect x="90" y="30" width="10" height="10"/><rect x="100" y="30" width="10" height="10"/><rect x="110" y="30" width="10" height="10"/><rect x="20" y="40" width="10" height="10"/><rect x="30" y="40" width="10" height="10"/><rect x="40" y="40" width="10" height="10"/><rect x="50" y="40" width="10" height="10"/><rect x="60" y="40" width="10" height="10"/><rect x="70" y="40" width="10" height="10"/><rect x="80" y="40" width="10" height="10"/><rect x="90" y="40" width="10" height="10"/><rect x="20" y="50" width="10" height="10"/><rect x="30" y="50" width="10" height="10"/><rect x="40" y="50" width="10" height="10"/><rect x="50" y="50" width="10" height="10"/><rect x="60" y="50" width="10" height="10"/><rect x="70" y="50" width="10" height="10"/><rect x="80" y="50" width="10" height="10"/><rect x="90" y="50" width="10" height="10"/><rect x="20" y="60" width="10" height="10"/><rect x="40" y="60" width="10" height="10"/><rect x="70" y="60" width="10" height="10"/><rect x="90" y="60" width="10" height="10"/><rect x="20" y="70" width="10" height="10"/><rect x="40" y="70" width="10" height="10"/><rect x="70" y="70" width="10" height="10"/><rect x="90" y="70" width="10" height="10"/></g></svg>
<div class="page">
<header class="glass">
  <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="13" fill="#f2c9a5"/><path d="M7 18c1-9 25-9 26 0z" fill="#1d1b18"/><rect x="18" y="12" width="17" height="4" rx="2" fill="#1d1b18"/><circle cx="15" cy="22" r="2" fill="#1d1b18"/><circle cx="25" cy="22" r="2" fill="#1d1b18"/><path d="M14 28q6 3 12 0" stroke="#7a4b2a" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>
  <div class="t"><b>Your coach report</b><div class="meta" id="date"></div></div>
  <div class="seg" id="per"><button data-p="1">Today</button><button data-p="7">7 days</button><button data-p="30">30 days</button></div>
</header>
<main class="bento">
  <section class="glass tile hero">
    <div>
      <div class="k" id="heroK">Today at a glance</div>
      <p class="say" id="say"></p>
      <div class="facts" id="facts"></div>
    </div>
    <div class="cmp">
      <div class="big" id="pct"></div><div class="meta">worked on the first try</div>
      <div class="row"><span id="labA">Today</span><div class="bar"><i id="barA"></i></div><span class="v" id="vA"></span></div>
      <div class="row"><span>Your usual</span><div class="bar u"><i id="barU"></i></div><span class="v" id="vU"></span></div>
    </div>
  </section>
  <section class="glass tile tok"><div class="hd"><b>Tokens used</b><span id="tokCap"></span></div><div class="bars" id="tokBars"></div><div class="axis"><span id="ax1"></span><span id="ax2"></span></div><p style="margin-top:10px">Tokens are the words Claude reads and writes for you. Fewer = cheaper.</p></section>
  <section class="glass tile pro">
    <div>
      <div class="k" id="proK"></div>
      <h2 id="proT"></h2>
      <p class="hook" id="proHook"></p>
      <div class="why"><span>🎯</span><span><b>Why you:</b> <span id="proWhy"></span></span></div>
      <div class="steps" id="proSteps"></div>
      <div class="acts"><button class="btn p" id="copy">Copy command</button><a class="btn s" id="learn" href="#" target="_blank" rel="noopener noreferrer">Learn it →</a><button class="btn s" id="replay">▶ Watch again</button></div>
      <div class="tmr" id="tmr"></div>
    </div>
    <div class="term" aria-label="How it looks in Claude Code"><div class="tb"><i></i><i></i><i></i><span>claude — your project</span><em>EXAMPLE</em></div><div class="body" id="term"></div></div>
  </section>
  <section class="glass tile sec"><div class="hd"><b>Second tries</b><span id="secCap"></span></div><div class="big" id="secBig"></div><div class="bars w" id="secBars"></div><div class="axis"><span id="ax3"></span><span id="ax4"></span></div></section>
  <section class="glass tile tips"><div class="hd"><b>Coach tips used</b></div><div class="big" id="tipsN"></div><p id="tipsT"></p></section>
  <section class="glass tile good"><div class="hd"><b>Good days in a row</b></div><div class="big" id="goodN"></div><p>A good day: 8 in 10 prompts worked on the first try.</p></section>
</main>
<aside class="glass rail">
  <div class="k">Your calendar</div>
  <div class="mo"><button id="prevM" aria-label="Previous month">‹</button><b id="monthName"></b><button id="nextM" aria-label="Next month">›</button></div>
  <div class="cal" id="cal"></div>
  <div class="legend"><s style="background:var(--g0)"></s><s style="background:var(--g1)"></s><s style="background:var(--g2)"></s><s style="background:var(--g4)"></s> fewer → more first tries · <s style="background:var(--g3);border-radius:50%;box-shadow:inset 0 0 0 3px var(--g3),inset 0 0 0 6px #fff"></s> tried something new</div>
  <div class="sum"><div><b id="workDays"></b><span>work days</span></div><div><b id="learnt"></b><span>things learnt</span></div></div>
  <button class="btn s" id="expand">Open full history →</button>
</aside>
<footer>Made from your Claude Code history on this computer. Nothing was sent anywhere.</footer>
</div>
<div class="over" id="over"><div class="panel">
  <div class="top"><div><div class="k">Your history</div><b style="font:650 20px var(--sans)">Every day you worked with Claude</b></div><button class="btn s" id="close">Close</button></div>
  <div class="pg"><div><div class="months" id="months"></div><div class="grid" id="grid"></div><div class="legend" style="margin-top:10px">Hover a day to see what you did</div></div>
  <div><div class="k">What you've learnt</div><div class="miles" id="miles"></div></div></div>
</div></div>
<div class="tip" id="tip"></div>
`
const JS = `const D=JSON.parse(document.getElementById('data').textContent)
const NAMES={...D.names},LADDER={subagents:'Subagents',background:'Background runs','choose-model':'A model per job',skills:'Skills',mcp:'MCP tools','claude-md':'CLAUDE.md',worktrees:'Worktrees',screenshots:'Screenshots',compact:'/compact'}
const days=D.days.filter(x=>x.first!==null),byDate=Object.fromEntries(D.days.map(x=>[x.d,x]))
const pct=x=>Math.round(100*x.first/x.asks),fmtD=s=>new Date(s+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null}
const M=v=>v>=1e6?(Math.round(v/1e5)/10)+'M':v>=1e3?Math.round(v/1e3)+'k':String(Math.round(v))
const lvl=x=>{if(!x||!x.asks)return'';if(x.first===null)return'l2';const p=pct(x);return p>=95?'l4':p>=90?'l3':p>=80?'l2':'l1'}
const $=id=>document.getElementById(id),last=days[days.length-1]||{d:D.today}
$('date').textContent=fmtD(last.d)
function bars(el,list,val,n,fmt){el.innerHTML='';const max=Math.max(1,...list.map(val));list.forEach((x,i)=>{const b=document.createElement('i');if(i>=list.length-n)b.className='now';b.dataset.t=fmtD(x.d)+' · '+fmt(val(x));b.style.height='0';el.append(b);requestAnimationFrame(()=>requestAnimationFrame(()=>b.style.height=Math.max(4,100*val(x)/max)+'%'))})}
function show(n){
  const cur=days.slice(-n),before=days.slice(0,-n),word=n===1?'Today':n===7?'These 7 days':'These 30 days'
  $('heroK').textContent=n===1?'Today at a glance':n===7?'Your week at a glance':'Your month at a glance'
  const asks=cur.reduce((s,x)=>s+x.asks,0),first=cur.reduce((s,x)=>s+x.first,0),p=Math.round(100*first/asks),usual=med(before.map(pct))
  $('pct').textContent=p+'%';$('vA').textContent=p+'%';$('barA').style.width=p+'%';$('labA').textContent=n===1?'Today':'This period'
  $('vU').textContent=usual===null?'—':usual+'%';$('barU').style.width=(usual??0)+'%'
  const say=$('say');say.innerHTML='';const b1=document.createElement('b');b1.textContent=p+'%';const b2=document.createElement('b')
  const d=usual===null?0:p-usual;if(d<-2)b2.className='down'
  b2.textContent=usual===null?'':d>2?\`Better than your usual by \${d} points.\`:d<-2?\`Below your usual by \${-d} points.\`:'Same as your usual.'
  say.append(\`\${word}, \`,b1,\` of your prompts worked on the first try. \`,b2)
  const f=$('facts');f.innerHTML='';for(const [v,l] of [[asks,'prompts'],[first,'worked first try'],[asks-first,'needed a second try']]){const s=document.createElement('span'),i=document.createElement('i');i.textContent=v.toLocaleString('en');s.append(i,' '+l);f.append(s)}
  const list=days.slice(-Math.max(14,n)),edge=(a,b)=>{$(a).textContent=fmtD(list[0].d).replace(/^\\w+ /,'');$(b).textContent=n===1?'today':fmtD(list[list.length-1].d).replace(/^\\w+ /,'')}
  const tok=x=>x.ac,sec=x=>x.fx*x.fxc
  bars($('tokBars'),list,tok,n,v=>M(v)+' tokens');edge('ax1','ax2')
  const curTok=cur.reduce((s,x)=>s+tok(x),0)/cur.length;$('tokCap').textContent=\`\${M(curTok)}\${n===1?' today':' a day'} · usual \${M(med(before.map(tok)))}\`
  bars($('secBars'),list,sec,n,v=>M(v)+' tokens on second tries');edge('ax3','ax4')
  const rate=med(before.filter(x=>x.asks).map(x=>x.fx/x.asks)),cost=med(before.filter(x=>x.fxc).map(x=>x.fxc)),fixes=cur.reduce((s,x)=>s+x.fx,0)
  const extra=(fixes-rate*asks)*cost,sb=$('secBig')
  sb.className='big '+(extra>0?'up':'dn');sb.textContent=Math.abs(extra)<cost/2?'Same as usual':extra>0?\`\${M(extra)} more than usual\`:\`\${M(-extra)} saved\`
  $('secCap').textContent=\`\${fixes} second \${fixes===1?'try':'tries'} · est.\`
  const help=cur.reduce((s,x)=>s+x.help,0),t=$('tipsT');$('tipsN').textContent=help;t.innerHTML=''
  if(help)t.textContent='Hints you took, prompts you checked with ??, pastes you trimmed.';else{t.append('Tips are off. Turn them on: ');const c=document.createElement('code');c.textContent='/coach hints on';t.append(c)}
}
document.querySelectorAll('#per button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#per button').forEach(x=>x.classList.toggle('on',x===b));show(+b.dataset.p)})
// good days
let good=0;for(let i=days.length-1;i>=0;i--){if(pct(days[i])>=80)good++;else break}$('goodN').textContent=good+' days'
// calendar rail
const tip=$('tip')
function hover(el,key){el.onmouseenter=()=>{const x=byDate[key];tip.innerHTML='';const h=document.createElement('b');h.textContent=fmtD(key);tip.append(h,document.createElement('br'))
  if(!x||!x.asks)tip.append(Object.assign(document.createElement('span'),{className:'x',textContent:'No work this day'}))
  else{tip.append(\`\${x.asks} prompts\`+(x.first!==null?\` · \${pct(x)}% first try\`:''),document.createElement('br'))
    if(x.firsts.length){const s=document.createElement('span');s.className='n';s.textContent=(x.d===D.days[0].d?'Already using: ':'New: ')+x.firsts.map(i=>NAMES[i]||i).join(', ');tip.append(s,document.createElement('br'))}
    const u=x.used.filter(i=>!x.firsts.includes(i));if(u.length)tip.append(Object.assign(document.createElement('span'),{className:'x',textContent:'Used: '+u.map(i=>NAMES[i]||i).slice(0,4).join(', ')}))}
  tip.style.opacity=1;const r=el.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-246,r.left-100))+'px';tip.style.top=(r.top-tip.offsetHeight-10)+'px'};el.onmouseleave=()=>tip.style.opacity=0}
let mOff=0
function cal(){const c=$('cal');c.innerHTML='';const base=new Date(last.d+'T12:00:00');const m=new Date(base.getFullYear(),base.getMonth()+mOff,1)
  $('monthName').textContent=m.toLocaleDateString('en-GB',{month:'long',year:'numeric'});$('nextM').disabled=mOff>=0
  for(const w of ['M','T','W','T','F','S','S'])c.append(Object.assign(document.createElement('div'),{className:'dw',textContent:w}))
  for(let i=0;i<(m.getDay()+6)%7;i++)c.append(Object.assign(document.createElement('div'),{className:'d x'}))
  const n=new Date(m.getFullYear(),m.getMonth()+1,0).getDate()
  for(let dd=1;dd<=n;dd++){const k=\`\${m.getFullYear()}-\${String(m.getMonth()+1).padStart(2,'0')}-\${String(dd).padStart(2,'0')}\`,x=byDate[k],e=document.createElement('div');e.className='d '+lvl(x)+(x&&x.firsts.length&&x.d!==D.days[0].d?' new':'')+(k===D.today?' now':'');e.textContent=dd;hover(e,k);c.append(e)}}
$('prevM').onclick=()=>{mOff--;cal()};$('nextM').onclick=()=>{if(mOff<0){mOff++;cal()}};cal()
$('workDays').textContent=D.days.length
const miles=Object.entries(D.ladder).filter(([,v])=>v.state!=='unseen').sort((a,b)=>(a[1].habitAt||a[1].triedAt).localeCompare(b[1].habitAt||b[1].triedAt));$('learnt').textContent=miles.length
// expanded history
$('expand').onclick=()=>$('over').classList.add('on');$('close').onclick=()=>$('over').classList.remove('on');$('over').onclick=e=>{if(e.target.id==='over')$('over').classList.remove('on')}
{const end=new Date(D.today+'T12:00:00'),start=new Date(end);start.setDate(end.getDate()-7*15-((end.getDay()+6)%7));const g=$('grid'),mo=$('months');let col=0,lm=-1,lc=-9
for(let dt=new Date(start);dt<=end;dt.setDate(dt.getDate()+1)){const k=dt.toISOString().slice(0,10),x=byDate[k],c=document.createElement('div');c.className='cell '+lvl(x)+(x&&x.firsts.length&&x.d!==D.days[0].d?' new':'')+(k===D.today?' now':'');hover(c,k)
  if(dt.getDay()===1){if(dt.getMonth()!==lm&&col-lc>=3){const s=document.createElement('span');s.style.cssText=\`position:absolute;left:\${col*18}px\`;s.textContent=dt.toLocaleDateString('en-GB',{month:'short'});mo.append(s);lm=dt.getMonth();lc=col}col++}g.append(c)}}
for(const [k,v] of miles){const m=document.createElement('div');m.className='mile'+(v.state==='habit'?'':' t');const i=document.createElement('i');i.textContent=v.state==='habit'?'✓':'•';const t=document.createElement('b');t.style.fontWeight=600;t.textContent=LADDER[k]||k;const s=document.createElement('span');s.textContent=(v.state==='habit'?'habit since ':'tried ')+fmtD(v.habitAt||v.triedAt).replace(/^\\w+ /,'');m.append(i,t,s);$('miles').append(m)}
// today's pick
const P=D.pick
$('proK').textContent=P.track==='principle'?"Today's principle · works with any AI":"Today's pro move · new for you"
$('proT').textContent=P.name;$('proHook').textContent=P.hook;$('proWhy').textContent=P.whyYou
P.steps.slice(0,3).forEach((t,i)=>{const s=document.createElement('div');s.className='step';const n=document.createElement('i');n.textContent=i+1;s.append(n,document.createElement('br'),t);$('proSteps').append(s)})
$('learn').href=D.studyHref+'#'+P.id
const tm2=$('tmr');if(D.tomorrow){tm2.append('Tomorrow: ');const b=document.createElement('b');b.textContent=D.tomorrow;tm2.append(b)}
let tm=[];function play(){tm.forEach(clearTimeout);tm=[];const b=$('term');b.innerHTML=''
  P.term.forEach(([c,a,t,note],i)=>{const l=document.createElement('div');l.className='ln';const s=document.createElement('span');s.className=c;s.textContent=a;l.append(s,t);if(note){const nn=document.createElement('span');nn.className='note';nn.textContent='← '+note;l.append(nn)}b.append(l);tm.push(setTimeout(()=>l.classList.add('on'),400+i*1000))})
  const k=document.createElement('div');k.className='ln caret';k.textContent='❯ ';b.append(k);tm.push(setTimeout(()=>k.classList.add('on'),400+P.term.length*1000))}
play();$('replay').onclick=play
$('copy').onclick=e=>{const done=()=>{e.target.textContent='Copied ✓';setTimeout(()=>e.target.textContent='Copy command',1500)};if(navigator.clipboard)navigator.clipboard.writeText(P.tryNow).then(done,()=>{});else done()}
const OPEN={day:1,week:7,month:30}[D.open]||1
document.querySelectorAll('#per button').forEach(x=>x.classList.toggle('on',+x.dataset.p===OPEN))
if(!days.length){$('say').textContent='No prompts yet. Work a little, then check back.';$('goodN').textContent='0 days'}else show(OPEN)
`
