<div align="center">

# 🏋️ YesCoach

### A coach that lives inside Claude Code and makes you better at working with AI — using your own history.

[![License: MIT](https://img.shields.io/badge/License-MIT-1f7a48.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757.svg)](https://code.claude.com/docs/en/plugins)
[![Runs locally](https://img.shields.io/badge/your%20data-stays%20local-1f7a48.svg)](#-privacy-first)
[![Library](https://img.shields.io/badge/library-70%20features%20%2B%2041%20principles-4fa874.svg)](#-the-library)
[![English · Hinglish](https://img.shields.io/badge/language-English%20%C2%B7%20Hinglish-c4531f.svg)](#-coach-start--your-story-so-far)

**More prompts that work on the first try. Fewer tokens. One new pro move every day.**

[Install](#-install-in-30-seconds) · [What you get](#-what-you-get) · [How it works](#-how-it-works) · [Privacy](#-privacy-first) · [FAQ](#-faq)

<img src="docs/report.png" alt="The YesCoach daily report: today at a glance, tokens used, today's pro move with a terminal replay, and a calendar of your days" width="100%">

<sub>All screenshots use made-up demo data.</sub>

</div>

---

## ⚡ Install in 30 seconds

Inside Claude Code:

```text
/plugin marketplace add armaansekhon/YesCoach
/plugin install yescoach@yescoach
```

Then start your story:

```text
/coach start
```

> [!TIP]
> Nothing is read until you say **Read now**, and nothing is sent anywhere unless you say yes to it. See [Privacy](#-privacy-first).

---

## 🎯 What you get

| | Command | What happens |
|---|---|---|
| 🎬 | `/coach start` | A one-time, interactive story of your last 30 days: your numbers, the habits that cost you tokens, lessons built on **your own prompts**, and how the coach helps. |
| 📊 | `/coach today` · `week` · `month` | Your report: how many prompts worked on the **first try** vs your usual, tokens used, second tries, your streak, a calendar of your days — and **today's pro move**. |
| 🃏 | `/coach me` | Today's pro move or principle, as a card right above your prompt box. |
| 🔍 | end a prompt with `??` | The coach checks your draft **before** it is sent and offers a better version. |
| ✍️ | typing hints | A short dim hint while you type, when one small addition would help (the file, the error, a finish line). |
| 🛡️ | guards | A quick heads-up before you paste a huge log or start a big change in a very long chat. |
| 🤔 | `/coach why` | Why your last message cost what it did, in plain words. |
| 🌙 | 7 pm nudge | Once a day, after a day of work: *your day is ready*. |

<details>
<summary><b>🎬 <code>/coach start</code> — your story so far</b> (click to see)</summary>
<br>

A coach walks you through your own history, one step at a time — **you** set the pace (Space / → / Next). Fun but strict, with numbers everywhere. Choose **English or Hinglish** at the start.

<img src="docs/story-numbers.png" alt="Story: your numbers" width="49%"> <img src="docs/story-lesson.png" alt="Story: a lesson built on your own prompt" width="49%">
<img src="docs/story-hinglish.png" alt="Story in Hinglish" width="49%">

- Your prompts, tokens and what was wasted — in pages you can picture.
- What you do well, and what costs you.
- Lessons on **your own prompts**: what Claude had to guess → the better version → the measured effect.
- The product shown exactly as it looks in your terminal.

Opus can write the story in the coach's voice (about $0.30 of your usage, only if you choose **Write it**). Every number is checked against your real data; any line that fails the check falls back to a safe built-in line.

</details>

<details>
<summary><b>📊 The daily report</b> (click to see)</summary>
<br>

A light, bento-style page that opens in your browser:

- **Today at a glance** — *"94% of your prompts worked on the first try. Better than your usual by 10 points."*
- **Tokens used** and **second tries**, day by day, with what that cost.
- **Today's pro move** — a feature or principle picked for **your** work, with a terminal replay, three steps, and a copy button.
- **Your calendar** — every day you worked, coloured by first tries; hover a day to see what you did; open your full history.

</details>

<details>
<summary><b>📚 The study page</b> (click to see)</summary>
<br>

<img src="docs/study.png" alt="The study page" width="100%">

Every item has: what it is · why it works · how to do it · a worked example · common mistakes · easy / medium / stretch practice · links to go deeper.

</details>

---

## 📚 The library

YesCoach ships with **111 things worth learning**, all from trusted sources (official docs first), every link checked:

<table>
<tr>
<td width="50%" valign="top">

**🛠️ 70 Claude Code pro moves**

`/goal` · `/loop` & `/schedule` · Claude in Chrome · `/fork` · worktrees · subagents · skills · hooks · MCP · `/code-review` · `/ship` · background sessions · plan mode · headless `claude -p` · GitHub Actions · and more.

</td>
<td width="50%" valign="top">

**🧠 41 principles that work with *any* AI**

Say what "done" looks like · give the goal and the *why* · give it a way to check its own work · plan before big changes · show one good example · correct early · new job, new chat · and more.

</td>
</tr>
</table>

Each day you get **one** pick, chosen from your own history: principle days and feature days take turns, and nothing you already use is ever suggested.

---

## 🔧 How it works

```mermaid
flowchart LR
    A[Your Claude Code history<br/>~/.claude/projects] -->|read locally| B(YesCoach)
    B --> C[Numbers per day<br/>first tries · tokens · second tries]
    B --> D[Patterns<br/>long chats · repeated checks · big changes]
    C --> E[📊 Daily report]
    D --> F[🎯 Today's pick<br/>from 111 items]
    F --> E
    F --> G[🃏 /coach me]
    B --> H[✍️ Hints · 🔍 ?? check · 🛡️ guards<br/>while you type]
```

---

## 🔒 Privacy first

| | |
|---|---|
| 📁 **Reads** | Your Claude Code history, **on your machine**. Coach data lives in `~/.claude/yescoach`. |
| 🚫 **Never** | Writes into your project · sends data to any server of ours (there is none) · loads anything from the internet in its pages. |
| ✅ **Only with your yes** | `/coach start` → *Write it*: your numbers and up to 7 short, scrubbed prompt lines go to **your own** model. `??` checks and AI hints: that one draft, scrubbed. |
| 🧽 **Scrubbed** | Keys, tokens, passwords, private keys and emails are removed before anything is sent. |

<details>
<summary><b>🛡️ Security</b></summary>
<br>

- Text from a model or your history is cleaned of hidden characters (zero-width, bidi, Unicode tags) and terminal escapes before it is shown, filled or sent.
- A suggested prompt can never start with a command (`/`, `!`, `#`, or look-alikes), add new actions, links or "ignore instructions" — it is held back instead.
- Local pages carry a strict Content-Security-Policy: no network loads, only links you click.
- Saved pastes are deleted after 7 days.

Found a problem? Please open an issue.

</details>

---

## ⚙️ Options

Change with `claude plugin configure yescoach`:

| Option | Default | What it does |
|---|---|---|
| `scope` | `all` | Coach from all your projects, or only the current repo. |
| `retentionDays` | `30` | How many days of history to keep. |
| `reviewTrigger` | `??` | End a prompt with this to have it checked before it is sent. |
| `reviewModel` | `claude-sonnet-5-5` | The model that checks a prompt. |
| `storyModel` | `opus` | The model that writes your `/coach start` story (only after your yes). |
| `liveHints` | `true` | Short hints while you type. |
| `nudgeHour` | `19` | When the daily "your day is ready" note appears. `-1` turns it off. |

---

## ❓ FAQ

<details><summary><b>Does it cost anything?</b></summary><br>
No. Reading your history and every page is free and local. The only model calls are the ones you say yes to (the story, about $0.30 once; <code>??</code> checks and AI hints, a small call each) — and they use your own Claude account.
</details>

<details><summary><b>Will it slow Claude Code down?</b></summary><br>
No. Reading and the daily report run in the background after your session starts; nothing waits for them.
</details>

<details><summary><b>Can I turn parts off?</b></summary><br>
Yes: <code>/coach hints off</code>, <code>/coach guards off</code>, <code>/coach quiet</code> (no hints until tomorrow), and <code>nudgeHour = -1</code> for the evening note.
</details>

<details><summary><b>Why "first try"?</b></summary><br>
A prompt "worked on the first try" when you didn't have to correct or re-ask right after. It is the simplest honest measure of a good prompt — and the one that saves the most tokens.
</details>

---

<div align="center">

Made with ☕ by **Armaan Sekhon** · [MIT License](LICENSE)

<sub>YesCoach is an independent project and is not affiliated with Anthropic.</sub>

</div>
