<p align="center">
  <img src="docs/coach.svg" width="130" alt="The YesCoach coach, waving">
</p>

<h1 align="center">YesCoach</h1>

<p align="center">
  A coach that lives inside Claude Code.<br>
  It reads how you actually work, then shows you — with your own prompts — how to get more done with less back-and-forth.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1f7a48" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/your%20history-never%20leaves%20your%20Mac-1f7a48" alt="Your history never leaves your machine">
</p>

<p align="center">
  <img src="docs/story.gif" width="100%" alt="The /coach start story: the coach walks through your numbers, what you do well, what costs you, and a lesson built on your own prompt">
</p>

<p align="center"><sub>That's <code>/coach start</code>. Every number and prompt in it is yours — the one above is demo data.</sub></p>

---

## Try it

```text
/plugin marketplace add armaansekhon/YesCoach
/plugin install yescoach@yescoach
/coach start
```

It asks before it reads anything, and it never sends your history anywhere.

---

## Why

Most of the time lost with AI isn't the model being wrong. It's the second try:

> **you:** fix the login page, same as before
> **Claude:** *(guesses which page, which bug, what "before" means)*
> **you:** no, the other one…

YesCoach counts how often your prompts work on the **first try**, finds the habits behind the misses, and teaches you one fix at a time — using the exact prompts you wrote.

---

## What it does

<table>
<tr>
<td width="50%" valign="top">

### `/coach start`
A one-time story of your last 30 days, in English or Hinglish. Your numbers, the habits that cost you, and short lessons built on your own prompts. You move through it at your own pace.

</td>
<td width="50%" valign="top">

### `/coach today`
A daily report in your browser: how many prompts worked first try against your usual, tokens used, second tries, a calendar of your days, and **today's pro move**.

</td>
</tr>
<tr>
<td valign="top">

### While you type
A short hint above your prompt box when one detail would help — the file, the error, what "done" means — with an **Add** button. Works in the terminal, Claude Desktop and your IDE. End a prompt with **`??`** and the coach checks it before it's sent.

</td>
<td valign="top">

### `/coach me`
Today's pick as a card above your prompt box: one thing to try, why it fits you, and the exact command to copy.

</td>
</tr>
</table>

<details>
<summary><b>See the daily report</b></summary>
<br>
<img src="docs/report.png" width="100%" alt="The daily report: today at a glance, tokens used, today's pro move with a terminal replay, and a calendar of your days">
</details>

<details>
<summary><b>See a lesson up close</b></summary>
<br>
<img src="docs/story-lesson.png" width="100%" alt="A lesson: your prompt on the left, what Claude had to guess, and the better version on the right">
<p>Left: what you wrote and what Claude had to guess. Right: the same ask, done right.</p>
</details>

<details>
<summary><b>See it in Hinglish</b></summary>
<br>
<img src="docs/story-hinglish.png" width="100%" alt="The story in Hinglish">
</details>

---

## One new thing a day

YesCoach ships with a library of **111 things worth learning**, each with a short study page — what it is, why it works, steps, a worked example, mistakes to avoid, and practice.

| Claude Code features (70) | Habits that work with any AI (41) |
|---|---|
| `/goal` — keep going until it's really done | Say what "done" looks like |
| `/fork` — split the work, keep your focus | Give the goal *and* the why |
| Claude in Chrome — let it test its own fix | Give it a way to check its own work |
| `/loop`, `/schedule` — let Claude do the waiting | Plan before big changes |
| worktrees, subagents, hooks, skills, MCP… | Correct early, and be specific… |

Each day you get **one** pick, chosen from your own history. It never suggests something you already use.

<details>
<summary><b>See the study page</b></summary>
<br>
<img src="docs/study.png" width="100%" alt="The study page">
</details>

---

## How it works

```mermaid
flowchart LR
  H[Your Claude Code history<br/>on your machine] --> Y((YesCoach))
  Y --> N[First tries · tokens · second tries<br/>per day]
  Y --> P[Your patterns<br/>long chats · repeat checks · big changes]
  N --> R[Daily report]
  P --> T[Today's pick]
  T --> R
  T --> M["/coach me"]
```

---

## Your data

- **Read locally.** Your history stays on your machine. Coach data lives in `~/.claude/yescoach`.
- **Sent only when you say yes** — and only to your own Claude account:
  - `/coach start` → *Write it*: your numbers and up to 7 short prompt lines, so Opus can write the story in the coach's voice (about $0.30). *Simple version* sends nothing.
  - `??` checks and AI hints: that one draft.
- **Secrets removed first** — keys, tokens, passwords, private keys and emails.
- **Never writes into your project.** Pages are local files that load nothing from the internet.

<details>
<summary><b>Security details</b></summary>
<br>

- Text from a model or your history is cleaned of hidden characters (zero-width, bidi, Unicode tags) and terminal codes before it's shown, put in your box, or sent.
- A suggested prompt is held back if it would start a command (`/`, `!`, `#` or look-alikes), add new actions, add links, or say "ignore instructions".
- Local pages carry a strict Content-Security-Policy.
- Pastes saved by a guard are deleted after 7 days.

Found a problem? Please open an issue.

</details>

---

## Settings

`claude plugin configure yescoach`

| Option | Default | |
|---|---|---|
| `scope` | `all` | All your projects, or only the current repo |
| `retentionDays` | `30` | How much history to keep |
| `reviewTrigger` | `??` | End a prompt with this to have it checked |
| `storyModel` | `opus` | Writes your story, only after your yes |
| `liveHints` | `true` | Hints while you type |
| `nudgeHour` | `19` | When "your day is ready" appears; `-1` turns it off |

Turn things off any time: `/coach hints off`, `/coach guards off`, `/coach quiet`.

---

<p align="center">
  <img src="docs/coach.svg" width="56" alt=""><br>
  Made by <b>Armaan Sekhon</b> · <a href="LICENSE">MIT</a><br>
  <sub>An independent project, not affiliated with Anthropic.</sub>
</p>
