# yescoach

A coach inside Claude Code. It reads your own Claude Code history **on your machine** and helps you get more done with fewer tokens.

## What you get

| Command | What it does |
|---|---|
| `/coach start` | One-time story of your last 30 days: your numbers, habits that cost you, short lessons on your own prompts, and how the coach works. English or Hinglish. |
| `/coach today` · `week` · `month` | Your report: how many prompts worked on the first try vs your usual, tokens used, second tries, a calendar of your days, and **today's pro move**. |
| `/coach me` | Today's pro move or principle as a card above the prompt box. |
| `/coach why` | Why your last message cost what it did. |
| `/coach settings` | Turn parts of the coach on or off, and choose how often he speaks up. |
| `/coach hints on` · `off` | A better version of your prompt while you type. |
| End a prompt with `??` | The coach checks it before it is sent, offers a better version, and asks one question if only you can know the answer. |

A library of 111 items (70 Claude Code features, 41 principles that work with any AI) ships with the plugin. Each has a study page with steps, a worked example, mistakes to avoid and practice tasks.

At 7 pm (once a day, after a day of work) a short note reminds you that your report is ready. Turn it off with the `nudgeHour` option set to `-1`.

## Privacy

- Your history is read **locally** from `~/.claude/projects`. Coach data stays in `~/.claude/yescoach`.
- Nothing is sent anywhere, except when **you** say yes to:
  - `/coach start` → "Write it": sends your numbers and up to 7 short, scrubbed prompt lines to your model (about $0.30 of your usage). "Simple version" sends nothing.
  - `??` checks and AI typing hints: send that one draft, a little of the chat around it, and (for `??`) up to 3 short past prompts like it (typing hints: your last few messages and most of Claude's last answer), secrets taken out, to your model. With your yes to typing hints, `??` sees that much of the chat too, and your notes to the coach and the names of your own skills go along, so he can suggest one that fits.
- Report and study pages are local files. They load nothing from the internet.

## Install

```
/plugin marketplace add armaansekhon/YesCoach
/plugin install yescoach@yescoach
```

The same install works in the terminal and in Claude Desktop. In Desktop the coach stands beside your message box: click him, or type `/coach`, for your lesson, your day and the settings. It also adds `yescoach-keys`, the Tab, → and Esc keys for typing hints. On a Claude Code older than 2.1.333 the keys stay off and you use the buttons. Keep `yescoach-keys` enabled: yescoach needs it.

Then run `/coach start`.

## Options

`scope` (all projects or this repo), `retentionDays`, `reviewTrigger` (default `??`), `reviewModel`, `storyModel` (default `opus`), `liveHints`, `nudgeHour` (default 19, `-1` = off). Change them with `claude plugin configure yescoach`.
