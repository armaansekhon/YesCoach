<p align="center">
  <img src="docs/roast-slow.gif" width="100%" alt="A pixel cartoon. Someone types lazy prompts and an angry coach answers. 'make it better': Better than what? Your ex? 'fix it': Fix what? Your life? 'not working': Neither are you. 'pls bro last time': Drop and give me 20 words. Then a clear prompt, 'Make the header fit phones', and the coach says: Finally.">
</p>

<h1 align="center">YesCoach</h1>
<h3 align="center">You will talk to AI for thousands of hours. Get good at it.</h3>

<p align="center">
  <b>A coach that lives inside Claude Desktop and Claude Code.</b><br>
  He fixes your prompt while you type, asks when it isn't clear, and teaches you one habit at a time.
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/install-30_seconds-e8743f?style=for-the-badge" alt="Install in 30 seconds"></a>
  <a href="#whats-new"><img src="https://img.shields.io/badge/version-0.7.1-8df0a8?style=for-the-badge" alt="Version 0.7.1"></a>
  <a href="#your-data"><img src="https://img.shields.io/badge/no_servers-your_own_Claude_only-1f1c1a?style=for-the-badge" alt="No servers, only your own Claude"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-8df0a8?style=for-the-badge" alt="MIT license"></a>
</p>

<br>

<p align="center">
  <img src="docs/live-mint.gif" width="100%" alt="A rough prompt is typed in Claude Desktop. The coach reads it, then offers a better version with three added lines in green. One click puts it in the message box.">
</p>

## Why this matters

You already talk to AI every day. You will do it for the rest of your working life.

Most people never get better at it. They type, get the wrong thing, and type again. **The second try is where your time goes.**

YesCoach stands next to your message box and closes that gap, one prompt at a time. After a while you write the good version yourself. That is the point: he is trying to lose his job.

## Install

```text
/plugin marketplace add armaansekhon/YesCoach
/plugin install yescoach@yescoach
```

Restart Claude, open a chat and start typing. He will be there.

Then say hello properly with `/coach start`.

**What you need**

| | Version |
|---|---|
| Claude Desktop (Mac, Windows, or Linux beta) | The newest one. Tested on Mac with Desktop 19.56994 |
| Claude Code in the terminal | 2.1.333 or newer for everything, 2.1.300 or newer for the basics |

To see your Desktop version: **Claude > About Claude** on Mac, **Help > About Claude** on Windows. To update it, use **Check for Updates** in the same menu. On Linux the app doesn't update itself: run `sudo apt update && sudo apt upgrade`, then restart it. In doubt, type `/coach doctor`: it shows your version and what works.

## Update

Already have YesCoach? Run these two in a terminal, in this order, then restart Claude:

```text
claude plugin marketplace update yescoach
claude plugin update yescoach@yescoach
```

**Never want to do this again?** In Claude Code, type `/plugin`, open **Marketplaces**, choose **yescoach** and turn on auto-update.

<details>
<summary><b>The update isn't working</b></summary>
<br>

- **"Already at the latest version", but it's old:** run the first command, then the second again. Without the first, Claude looks at an old list.
- **"yescoach-keys is not installed":** finish with the second command. If it still says so, run `claude plugin install yescoach-keys@yescoach`.
- **Check your version:** `claude plugin list` should show yescoach 0.7.1.

</details>

## What's new

**0.7.1**
- Linux and Windows fixes: `/coach start` works on older versions, and pages open in your browser
- `/coach doctor` now says why live suggestions are quiet

**0.7.0**
- **Ask Coach**: say what you want to do, and he finds the best way to do it with Claude

**0.6.0**
- The coach now stands on your message box in Claude Desktop
- Better prompts while you type
- `??` asks you a question when only you know the answer
- A side panel: Now, Learn, My week, Settings
- Funny lines, in English and Hinglish

## When you are vague, he asks

End any prompt with **`??`** and he checks it before it is sent. If only you can know the answer, he asks one short question. If he can work it out, he doesn't bother you.

<p align="center">
  <img src="docs/asks-mint.gif" width="100%" alt="The prompt 'make the header better ??' is checked. The coach asks what bugs you about the header. Choosing 'Cramped on phones' changes the prompt at once.">
</p>

## Don't know if Claude can do it? Ask him

Press **Ask Coach** in the side panel, or type `/coach ask` and your task in the terminal.

<p align="center">
  <img src="docs/ask-coach.gif" width="100%" alt="Someone asks the coach: Why do payments fail in my Stripe account? He checks their tools, searches the web and reads docs.stripe.com/mcp. His answer: Yes, with Stripe's own connector, with why, the first step, the official link and a prompt. One click puts the prompt in the message box.">
</p>

He looks at the skills and connectors you already have, Claude's own docs, Claude's official plugin list, and the web when he needs it. Every suggestion says why. He links the official page, or tells you he found none. If Claude is the wrong tool, he says that too.

Nothing is added to your chat. One question usually uses 10,000 to 40,000 tokens of your plan.

## He is funny. And strict.

He speaks rarely, when you don't expect it, in English or Hinglish.

<p align="center">
  <img src="docs/jokes-mint.gif" width="100%" alt="The coach's lines: 'Better how? I'm a coach, not a mind reader.' 'Third time. The bug is winning.' 'Raat ke 1 baj gaye. Bug kal bhi yahin milega. So jao.'">
</p>

## Click him

<p align="center">
  <img src="docs/panel-mint.png" width="100%" alt="The side panel. Now: chat space left, tokens used today, tokens saved and a better way for this task. My week: redos against last week and the habits you are building. Why: what one message used, in three parts.">
</p>

| Where | What it tells you |
|---|---|
| **Now** | Space left in this chat, today's tokens, and a better way to do this task: plan mode, the right model, or a skill you already have |
| **Learn** | One plain tip that fits how you work |
| **My week** | Are you getting better? Fewer redos, new habits, and what your prompts were missing |
| **Why?** | What a message cost, in one sentence and one bar |

He also learns from you. Press **Not helpful?**, say why, and he changes.

## Where it works

| | Claude Desktop | Terminal |
|---|:-:|:-:|
| Better prompt while you type | ✓ | ✓ |
| `??` check and questions | ✓ | ✓ |
| Ask Coach | ✓ | ✓ |
| Warnings: full chat, huge paste, going in circles | ✓ | ✓ |
| The coach himself, his jokes | ✓ | |
| Side panel | ✓ | ✓ |

Write in English, Hindi or Hinglish. He answers the same way.

## Reports

`/coach start` tells the story of your last 30 days. `/coach today` and `/coach week` show how it is going. They are pages on your own computer.

<details>
<summary><b>See the story</b></summary>
<br>
<img src="docs/story.gif" width="100%" alt="The /coach start story, with demo data">
</details>

## Your data

**There is no YesCoach server.** Your history is read on your computer and kept in `~/.claude/yescoach`. What the AI needs goes only to your own Claude account, after he tries to take out keys, passwords and emails. Ask Coach is the only part that goes online by itself.

| When | What is sent |
|---|---|
| You type, **after you say yes once** | Your draft, your last few messages, most of Claude's last answer, your notes to the coach, and the names of your skills |
| You end a prompt with `??` | That prompt, a little of the chat, and up to 3 short past prompts like it |
| You use **Ask Coach** | Your question, and the names of your skills and connectors, to your own Claude. He opens public pages, such as Claude's docs. If you said yes to searching, his search words go to the web |
| You pick *Write it* in `/coach start` | Your numbers and up to 7 short prompt lines |

It uses a little of your Claude plan. Say no, and you still get the free tips.

<details>
<summary><b>How he keeps suggestions safe</b></summary>
<br>

- He never sends a prompt by himself. It goes when you press the button.
- A suggestion is dropped if it adds a new action, invents a file or a fact, loses something you said, or tells Claude to ignore instructions.
- Text from a model or your history is cleaned of hidden characters before it is shown.
- He never writes into your project.

Found a problem? Please [open an issue](https://github.com/armaansekhon/YesCoach/issues).

</details>

<details>
<summary><b>All commands</b></summary>
<br>

| Command | |
|---|---|
| `??` | End a prompt with it to get a better one |
| `/coach` | Open the side panel in Desktop |
| `/coach ask` and a task | The best way to do it with Claude |
| `/coach start` | Your story so far |
| `/coach today` · `week` · `month` | Your reports |
| `/coach me` | One tip for today |
| `/coach why` | What your last message used |
| `/coach settings` | Turn parts on or off, and choose how often he speaks |
| `/coach quiet` | No suggestions until tomorrow |
| `/coach doctor` | Check what works on your computer |

</details>

<details>
<summary><b>Something not working?</b></summary>
<br>

- **Check your version** in [What you need](#install). An old Claude Desktop won't show the coach.
- **You don't see him:** he appears once a chat has started, in the Code tab, in chats that run on your own computer.
- **Still nothing:** type `/coach doctor`.

</details>

## Support YesCoach

It is free and open source, made by one person.

- **[Star it](https://github.com/armaansekhon/YesCoach)** so more people find it
- **[Share an idea or a bug](https://github.com/armaansekhon/YesCoach/issues)**
- Send it to one friend who types "make it better"

<br>

<p align="center">
  <img src="docs/coach.svg" width="64" alt=""><br>
  Made by <b>Armaan Sekhon</b> · <a href="LICENSE">MIT</a><br>
  <sub>The pictures use demo data. An independent project, not affiliated with Anthropic.</sub>
</p>
