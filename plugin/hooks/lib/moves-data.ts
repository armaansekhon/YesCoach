// Generated from pro-moves.json v1.3.0 by scripts/gen-moves.mjs — do not edit by hand.
// 111 entries: Claude Code features and principles that work with any AI; public, verified sources.
import type { Move } from './moves'

export const LIBRARY_VERSION = "1.3.0"
export const MOVES: readonly Move[] = [
 {
  "id": "goal",
  "track": "feature",
  "name": "/goal: work until it's true",
  "category": "automation",
  "level": 4,
  "hook": "Give Claude a finish line; it keeps going until it's really there.",
  "hook_hi": "Finish line batao, Claude wahan tak khud pahunchega.",
  "why": "After every turn a second model checks your condition, and if it isn't met Claude simply starts the next turn. You stop typing 'continue' and 'now fix the rest'.",
  "example": {
   "before": "You: 'fix the auth tests' … 'still 3 failing' … 'continue' … 'one more' (5 turns).",
   "after": "/goal all tests in test/auth pass and npm run lint is clean → Claude loops on its own and stops when both are green."
  },
  "steps": [
   "Type /goal followed by a condition a test or command can prove",
   "Let it run; watch the elapsed timer",
   "/goal clear to stop early"
  ],
  "try_now": "/goal every test in the test/ folder passes",
  "challenge": "Pick one flaky or failing test file. Set a /goal that it passes 3 runs in a row. Don't type anything else for 10 minutes.",
  "sources": [
   "https://code.claude.com/docs/en/goal",
   "https://code.claude.com/docs/en/best-practices"
  ],
  "min_version": "2.1.139",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "fixup_chains",
   "test_runs",
   "bugfix_work"
  ],
  "uses": [
   "/goal"
  ],
  "study": {
   "what": "/goal sets a finish line for the session. You write a condition, such as 'all tests in test/auth pass'. Claude keeps taking turns until a checker model says the condition is true, says it is impossible, or an error stops it.",
   "why_it_works": "After each turn, Claude Code sends your condition and the conversation to a small, fast model. That model answers 'not yet', 'met' or 'impossible', with a short reason. If the answer is 'not yet', the reason becomes guidance for the next turn. The checker only reads what is in the transcript. It does not run commands itself, so the condition must be something Claude's own output can prove.",
   "how": [
    "1. Write a condition that a command can prove: '/goal all tests in test/auth pass and npm run lint exits 0'.",
    "2. Add a limit and any rules: '... no other test file is changed, or stop after 20 turns'.",
    "3. For unattended runs, switch to auto mode first (Shift+Tab). In manual mode Claude still asks before tool calls.",
    "4. Type /goal with no text to see the condition, turns, token spend and the last reason.",
    "5. Type /goal clear to stop early."
   ],
   "walkthrough": [
    "Before: 5 failing tests in test/auth after a library upgrade. You usually type 'continue' many times.",
    "During: You type '/goal all tests in test/auth pass (npm test -- test/auth exits 0) and no snapshot files are deleted, or stop after 15 turns'.",
    "During: Turn 1 fixes 3 tests. The checker says 'not yet: 2 tests still fail in session.test.ts'.",
    "During: Claude reads that reason and fixes the token expiry test next.",
    "During: Turn 4 shows npm test exiting 0. The checker says 'met' and the goal clears.",
    "After: You read the diff once. You typed one line instead of five follow-ups."
   ],
   "pitfalls": [
    {
     "mistake": "A vague condition like 'make auth better'.",
     "avoid": "Use one measurable end state and say how to prove it, such as 'npm test exits 0'."
    },
    {
     "mistake": "No limit, so the goal runs for a long time and spends tokens.",
     "avoid": "Add 'or stop after N turns'. Checker tokens are billed on top of normal turns."
    },
    {
     "mistake": "Expecting the checker to run the tests itself.",
     "avoid": "Ask Claude to run the check and show the result, because the checker only reads the conversation."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Set a goal that one failing test passes, with 'or stop after 5 turns'."
    },
    {
     "level": "medium",
     "task": "Set a goal for a lint-clean folder with a rule that no file outside it changes."
    },
    {
     "level": "stretch",
     "task": "Run a goal without the terminal open: claude -p \"/goal CHANGELOG.md has an entry for every PR merged this week\" --permission-mode auto."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/goal",
     "note": "Official page: conditions, checker, limits and errors."
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "How to give Claude checks it can verify."
    }
   ],
   "minutes": 10
  },
  "study_hi": "/goal matlab Claude ko ek finish line de do, jaise 'test/auth ke saare tests pass ho jayein'. Har turn ke baad ek chhota fast model check karta hai ki condition poori hui ya nahi. Agar nahi hui, to woh reason batata hai aur Claude agla turn khud shuru kar deta hai. Bas dhyan rakho, checker khud tests nahi chalata, sirf conversation padhta hai, isliye condition aisi likho jo command ke output se prove ho sake."
 },
 {
  "id": "loop",
  "track": "feature",
  "name": "/loop: babysit on a timer",
  "category": "automation",
  "level": 4,
  "hook": "Claude checks the deploy every 5 minutes so you don't have to.",
  "hook_hi": "Har 5 minute 'build green hua?' poochna band — /loop pooch lega.",
  "why": "/loop re-runs a prompt or slash command on an interval inside your session. It's perfect for watching a build, a PR, or a queue while you do something else.",
  "example": {
   "before": "Every few minutes: 'is CI green yet?'",
   "after": "/loop 5m check CI on my PR; if it fails, read the log and fix it"
  },
  "steps": [
   "/loop <interval> <prompt>",
   "Keep working; Claude reports each run",
   "Ask 'list my scheduled tasks' or cancel when done"
  ],
  "try_now": "/loop 5m check whether CI on my current branch passed; if it failed, show the failing step",
  "challenge": "Start a /loop on your open PR's checks. Close it once it turns green.",
  "sources": [
   "https://code.claude.com/docs/en/scheduled-tasks"
  ],
  "min_version": "2.1.71",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "build_checks",
   "git_pr"
  ],
  "uses": [
   "/loop",
   "Skill:loop"
  ],
  "study": {
   "what": "/loop runs a prompt again and again on a timer inside your open session. Use it to watch a deploy, a CI run or a pull request while you do other work.",
   "why_it_works": "/loop creates a session-scoped scheduled task. When the time comes and Claude is idle, the prompt runs like a new message from you. If you give no interval, Claude picks a sensible wait each time. Tasks run only while the session is open, and a recurring task ends by itself after 30 days.",
   "how": [
    "1. Fixed interval: '/loop 5m check if the deploy finished and tell me what happened'.",
    "2. Let Claude choose the wait: '/loop check whether CI passed and address any review comments'.",
    "3. Run a skill on repeat: '/loop 20m /review-pr 1234'.",
    "4. See or stop tasks by asking: 'list my scheduled tasks' or 'cancel the deploy check loop'.",
    "5. For a self-paced loop, press Esc on an empty prompt while it waits to stop it."
   ],
   "walkthrough": [
    "Before: Your PR's CI takes 25 minutes. You keep asking 'is CI green yet?'.",
    "During: You type '/loop 5m check CI on my current branch with gh; if a job failed, show the failing step and fix it'.",
    "During: First run: 2 jobs still running. Claude reports and waits.",
    "During: Third run: the lint job failed on an unused import. Claude removes it and pushes.",
    "During: Fifth run: all checks pass. You type 'cancel the CI loop'.",
    "After: You worked on another task the whole time and only read short reports."
   ],
   "pitfalls": [
    {
     "mistake": "Pressing Esc to stop a fixed '/loop 5m' task. It keeps running.",
     "avoid": "Ask Claude to cancel it by name, for example 'cancel the CI loop'."
    },
    {
     "mistake": "Closing the terminal and expecting the loop to continue.",
     "avoid": "Loops need the session open. Use /schedule for cloud tasks that run with the laptop closed."
    },
    {
     "mistake": "A very short interval on a slow job, which wastes turns.",
     "avoid": "Match the interval to the job, or leave it out and let Claude choose."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Set a 10-minute loop that reports git status and cancel it after two runs."
    },
    {
     "level": "medium",
     "task": "Loop on your PR checks until they pass, then cancel it."
    },
    {
     "level": "stretch",
     "task": "Write .claude/loop.md with your own default maintenance prompt and run a bare /loop."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/scheduled-tasks",
     "note": "Official page: /loop, intervals, stopping and expiry."
    },
    {
     "url": "https://code.claude.com/docs/en/routines",
     "note": "Cloud tasks for work that must run without your machine."
    }
   ],
   "minutes": 8
  },
  "study_hi": "/loop ek timer jaisa hai jo tumhare open session ke andar ek prompt ko baar baar chalata hai. Jaise '/loop 5m CI check karo', to har 5 minute Claude khud check karke bata dega. Interval nahi doge to Claude khud decide karega kitna wait karna hai. Bas yaad rakho, session band kiya to loop bhi band, aur fixed loop ko Esc se nahi, Claude ko 'cancel karo' bol ke rokna padta hai."
 },
 {
  "id": "cloud-schedule",
  "track": "feature",
  "name": "/schedule: cloud tasks with the laptop closed",
  "category": "automation",
  "level": 5,
  "hook": "A Claude that runs every morning in the cloud, even with your laptop shut.",
  "hook_hi": "Laptop band, phir bhi Claude subah ka kaam kar dega.",
  "why": "A scheduled cloud task is a saved prompt + repo + connectors that runs on a cron, an API call, or a GitHub event. Your morning issue triage or weekly dependency check simply happens.",
  "example": {
   "before": "Every morning you open Claude and ask it to summarise new issues.",
   "after": "/schedule daily at 9am: label new GitHub issues and post a 5-line summary"
  },
  "steps": [
   "/schedule <what> <when>",
   "/schedule list to see them",
   "/schedule run to test one now"
  ],
  "try_now": "/schedule every weekday at 9am summarise yesterday's merged PRs in this repo",
  "challenge": "Turn one chore you did twice this week into a /schedule. Run it once now with /schedule run.",
  "sources": [
   "https://code.claude.com/docs/en/routines",
   "https://code.claude.com/docs/en/desktop-scheduled-tasks"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [
   "/schedule",
   "Skill:schedule"
  ],
  "study": {
   "what": "A cloud scheduled task (earlier called a routine) is a saved prompt, repository and set of connectors that runs on Anthropic's cloud. It can run on a schedule, from an API call, or on a GitHub event, even when your laptop is closed. It is in research preview on Pro, Max, Ultra, Team and Enterprise plans.",
   "why_it_works": "Each run starts a fresh cloud session that clones your repo and follows the saved prompt. Because nothing runs on your machine, the work happens on time even when you are offline. Runs use auto mode by default, so a clear prompt with clear limits matters more than usual.",
   "how": [
    "1. In a Claude Code session in your repo, type: '/schedule every weekday at 9:07 summarise yesterday's merged PRs in this repo'.",
    "2. Answer Claude's questions about repo access and connectors. The repo needs GitHub access.",
    "3. Test it now with '/schedule run' instead of waiting for tomorrow.",
    "4. Check tasks with '/schedule list' and change one with '/schedule update'.",
    "5. Ask about history: '/schedule why did my nightly review do nothing this morning?'."
   ],
   "walkthrough": [
    "Before: Each morning you open Claude and ask it to sort new GitHub issues. It takes 15 minutes.",
    "During: You type '/schedule weekdays at 8:50, label issues opened since the last run by area and post a 5-line summary to Slack'.",
    "During: Claude sets the schedule and asks you to add the Slack connector.",
    "During: You run '/schedule run'. The test run labels 7 issues and posts the summary.",
    "During: You notice it labelled one docs issue as 'backend', so you add a rule with '/schedule update'.",
    "After: Next morning the summary is waiting in Slack before you start work."
   ],
   "pitfalls": [
    {
     "mistake": "Scheduling exactly at 9:00 and wondering why it starts late.",
     "avoid": "Pick a few minutes past the hour, such as 9:07."
    },
    {
     "mistake": "Writing cron hours in local time.",
     "avoid": "Plain five-field cron uses UTC. Convert India time (UTC+5:30) or use a CRON_TZ= prefix."
    },
    {
     "mistake": "A vague prompt that runs unattended in auto mode.",
     "avoid": "Say exactly what to touch, what not to touch, and where to report."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Schedule a one-off: '/schedule tomorrow at 9am, summarize yesterday's merged PRs'."
    },
    {
     "level": "medium",
     "task": "Turn a chore you did twice this week into a weekly task and run it once now."
    },
    {
     "level": "stretch",
     "task": "Add a GitHub trigger so a review task also runs on every new pull request."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/routines",
     "note": "Official page: triggers, limits, connectors and plans."
    },
    {
     "url": "https://code.claude.com/docs/en/scheduled-tasks",
     "note": "Compare cloud tasks, Desktop tasks and /loop."
    },
    {
     "url": "https://crontab.guru",
     "note": "Check what a cron expression means before you save it."
    }
   ],
   "minutes": 12
  },
  "study_hi": "/schedule se tum ek cloud task bana sakte ho jo Anthropic ke cloud pe chalta hai, laptop band ho tab bhi. Isme ek saved prompt, repo aur connectors hote hain, aur yeh time pe, API call pe ya GitHub event pe chal sakta hai. Har run ek fresh cloud session hai jo tumhara repo clone karke kaam karta hai. Abhi yeh research preview mein hai, aur cron ka time UTC mein hota hai, India ka time convert karna mat bhoolna."
 },
 {
  "id": "headless",
  "track": "feature",
  "name": "claude -p in scripts",
  "category": "automation",
  "level": 5,
  "hook": "Use Claude like grep or jq: one line in any script.",
  "hook_hi": "Claude ko script mein daalo, grep jaisa ek line ka tool.",
  "why": "Print mode runs one task and exits, so it fits in shell scripts, git hooks and CI. With --output-format json or --json-schema you get machine-readable answers.",
  "example": {
   "before": "You paste git diff into chat to get a summary.",
   "after": "git diff main | claude -p 'write a 3-line PR summary' > pr.txt"
  },
  "steps": [
   "Pipe input: cat x | claude -p 'question'",
   "Add --output-format json for scripts",
   "Add --max-turns / --max-budget-usd as a safety cap"
  ],
  "try_now": "git log --since=yesterday --oneline | claude -p 'turn this into a standup update in 3 bullets'",
  "challenge": "Write a 1-line alias that summarises your current diff with claude -p.",
  "sources": [
   "https://code.claude.com/docs/en/headless",
   "https://code.claude.com/docs/en/cli-reference"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "shell_heavy"
  ],
  "uses": [],
  "study": {
   "what": "claude -p (print mode) runs one task and exits, with no chat window. You can pipe text in and get text or JSON out, so Claude works inside shell scripts, git hooks and CI jobs like any other command-line tool.",
   "why_it_works": "In print mode Claude still uses tools and takes several turns, but it prints only the final answer. Flags control the risk: --allowedTools limits what it may do, --max-turns and --max-budget-usd cap the work, and --output-format json or --json-schema give output a script can parse. In CI, --bare skips loading project hooks, skills and MCP servers, which makes runs faster and safer.",
   "how": [
    "1. Pipe input: git diff main | claude -p 'write a 3-line PR summary'.",
    "2. Get JSON for scripts: claude -p 'Summarize this project' --output-format json | jq -r '.result'.",
    "3. Force a shape: add --json-schema '{\"type\":\"object\",\"properties\":{\"risks\":{\"type\":\"array\",\"items\":{\"type\":\"string\"}}},\"required\":[\"risks\"]}'.",
    "4. Add safety caps: --max-turns 3 --max-budget-usd 0.50 --allowedTools \"Read\".",
    "5. In CI, add --bare so local hooks and MCP servers are not loaded."
   ],
   "walkthrough": [
    "Before: Every evening you paste git log into chat to write a standup note.",
    "During: You add an alias: alias standup='git log --since=yesterday --oneline | claude -p \"turn this into a standup update in 3 bullets\"'.",
    "During: You run standup. Claude reads 9 commit lines and prints 3 bullets.",
    "During: You want it in a dashboard, so you add --output-format json and read .result with jq.",
    "During: You add --max-turns 2 so a strange input cannot make it run long.",
    "After: The note takes 5 seconds, and the same command runs in a nightly CI job."
   ],
   "pitfalls": [
    {
     "mistake": "Running claude -p in an untrusted folder without --bare.",
     "avoid": "Without --bare it runs the project's hooks and MCP servers with no trust prompt. Use --bare for scripts and CI."
    },
    {
     "mistake": "Parsing plain text output in a script.",
     "avoid": "Use --output-format json, or --json-schema for a fixed shape."
    },
    {
     "mistake": "No limits in an automated job.",
     "avoid": "Set --max-turns and --max-budget-usd. Both work in print mode only."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Make an alias that summarises your current diff with claude -p."
    },
    {
     "level": "medium",
     "task": "Get a JSON list of TODO comments in one folder using --json-schema."
    },
    {
     "level": "stretch",
     "task": "Add a CI step that runs claude --bare -p on the diff and fails the job if the JSON 'risks' list is not empty."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/headless",
     "note": "Official page: print mode, JSON output, bare mode."
    },
    {
     "url": "https://code.claude.com/docs/en/cli-reference",
     "note": "Every CLI flag with examples."
    }
   ],
   "minutes": 10
  },
  "study_hi": "claude -p matlab Claude ko ek normal command-line tool ki tarah use karna, jaise grep ya jq. Tum input pipe karo, woh kaam karke answer print karta hai aur exit ho jata hai. --output-format json se script ko parse karne layak output milta hai, aur --max-turns, --max-budget-usd se kharcha control mein rehta hai. CI mein --bare lagao, taaki project ke hooks aur MCP servers bina pooche na chalein."
 },
 {
  "id": "github-actions",
  "track": "feature",
  "name": "@claude in GitHub",
  "category": "automation",
  "level": 5,
  "hook": "Write '@claude fix this' on a PR and it pushes the fix.",
  "hook_hi": "PR pe '@claude fix kar' likho, fix khud push ho jayega.",
  "why": "The Claude GitHub Action runs Claude inside your CI on issues and PRs. Teammates can ask for fixes or reviews without opening a terminal.",
  "example": {
   "before": "Reviewer leaves 4 nit comments; you open Claude locally to fix each.",
   "after": "Reviewer comments '@claude address these nits' and the action pushes a commit."
  },
  "steps": [
   "/install-github-app in Claude Code",
   "Pick the repo and let it add the workflow + secret",
   "Comment @claude <task> on an issue or PR"
  ],
  "try_now": "/install-github-app",
  "challenge": "Install the app on a side repo and ask @claude to add a README badge in an issue.",
  "sources": [
   "https://code.claude.com/docs/en/github-actions",
   "https://github.com/anthropics/claude-code-action"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr"
  ],
  "uses": [],
  "study": {
   "what": "The Claude Code GitHub Action runs Claude inside your GitHub workflows. Anyone with access can write '@claude' in an issue or pull request comment, and Claude answers, reviews or pushes a fix, with no local terminal needed.",
   "why_it_works": "The action is a normal GitHub Actions job. A comment that mentions @claude starts the workflow, which runs Claude Code on a GitHub runner with your repo checked out. It uses a secret you store in the repo: an API key or a subscription token. Claude then replies in the thread or pushes commits to a branch.",
   "how": [
    "1. Open Claude Code in the repo and run /install-github-app (github.com repos only).",
    "2. Install the Claude GitHub App on the repo when the browser opens.",
    "3. Choose the workflows you want (@claude mentions, PR review). It saves ANTHROPIC_API_KEY or CLAUDE_CODE_OAUTH_TOKEN as a repo secret.",
    "4. It opens a pull request with the workflow files. Merge it to switch the workflows on.",
    "5. Test with a comment: '@claude add a build status badge to the README'."
   ],
   "walkthrough": [
    "Before: A reviewer leaves 4 small comments on your PR. You open your laptop to fix each one.",
    "During: You ran /install-github-app last week, so the workflow is already merged.",
    "During: The reviewer writes '@claude please address the 4 review comments above'.",
    "During: The action starts on a runner. Claude reads the comments and edits 3 files.",
    "During: Claude pushes one commit and replies with a list of what it changed.",
    "After: You check the commit from your phone and approve. No local session was needed."
   ],
   "pitfalls": [
    {
     "mistake": "Running the command on a GitLab or Bitbucket repo.",
     "avoid": "/install-github-app works only for github.com. Use manual CI setup for other hosts."
    },
    {
     "mistake": "Forgetting to merge the setup PR, so @claude does nothing.",
     "avoid": "Merge the workflow PR first, then test with a comment."
    },
    {
     "mistake": "Letting anyone trigger runs that spend your API budget.",
     "avoid": "Check 'Who can trigger runs' in the docs and limit it to trusted users."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install the app on a side repo and ask @claude a question in an issue."
    },
    {
     "level": "medium",
     "task": "Ask @claude in an issue to implement a small feature and open a PR."
    },
    {
     "level": "stretch",
     "task": "Add a scheduled workflow that runs a skill every week, using the docs' 'Run on a schedule' example."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/github-actions",
     "note": "Official setup guide and workflow examples."
    },
    {
     "url": "https://github.com/anthropics/claude-code-action",
     "note": "Source code, inputs and example workflow files."
    }
   ],
   "minutes": 10
  },
  "study_hi": "GitHub Action lagane ke baad tum issue ya PR mein '@claude fix karo' likhoge aur Claude GitHub ke runner pe chal ke kaam kar dega. Isme terminal kholne ki zaroorat hi nahi, teammates bhi comment karke use kar sakte hain. Setup ke liye Claude Code mein /install-github-app chalao, woh secret aur workflow file bana deta hai. Bas jo setup PR banta hai usko merge karna mat bhoolna, warna @claude kuch nahi karega."
 },
 {
  "id": "ship",
  "track": "feature",
  "name": "/ship: PR to merge-ready on autopilot",
  "category": "automation",
  "level": 5,
  "hook": "One command: opens the PR, reviews it, fixes CI and comments.",
  "hook_hi": "Ek command: PR khulega, review hoga, CI bhi fix.",
  "why": "/ship commits, pushes, opens the pull request, reviews it with /code-review, then keeps watching and fixing failing checks and review comments. /steward does the watching part for a PR that's already open.",
  "example": {
   "before": "push → open PR in browser → wait → CI red → back to Claude → fix → push…",
   "after": "/ship → Claude opens the PR, reviews it, and fixes the red check while you start the next task."
  },
  "steps": [
   "Finish the change on a branch",
   "Type /ship",
   "/ship stop when you want it to stop watching"
  ],
  "try_now": "/ship",
  "challenge": "Use /ship on your next small branch and don't touch it until it's green.",
  "sources": [
   "https://code.claude.com/docs/en/ship-command",
   "https://code.claude.com/docs/en/code-review-local"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr",
   "fixup_chains"
  ],
  "uses": [
   "/ship",
   "/steward"
  ],
  "study": {
   "what": "/ship takes a finished change to a merge-ready pull request. It commits, pushes and opens the PR, reviews it with /code-review, and then 'watches' it: it fixes failing checks, merge conflicts and review comments. /steward starts only the watch, for a PR that is already open.",
   "why_it_works": "The watch is a scheduled task in your own session. It checks the PR again and again, and when something fails it reads the log and pushes a fix using your git sign-in. It stops when the PR is merged or closed, after seven days, or when you stop it. You always merge yourself.",
   "how": [
    "1. Finish your change on a branch (not main). Make sure you are signed in to your code host. It works on GitHub, GitLab, Bitbucket and Azure DevOps.",
    "2. Type /ship. Read the review findings it posts.",
    "3. Keep working in the same session. Type /tasks to see that the watch is running.",
    "4. Save repo rules for watches in .claude/skills/steward/SKILL.md, for example which checks matter.",
    "5. Type /ship stop to end the watch, or /steward to start it again."
   ],
   "walkthrough": [
    "Before: Your 'add CSV export' branch is done. Usually you push, open a PR, wait, see red CI, and go back to fix it.",
    "During: You type /ship. Claude commits, pushes and opens the PR.",
    "During: /code-review finds a missing null check. Claude fixes it in the watch.",
    "During: CI fails on a type error in a test. Claude reads the log and pushes a fix.",
    "During: A teammate asks for a clearer variable name. Claude renames it and replies.",
    "After: Checks are green and comments are answered. You merge the PR yourself."
   ],
   "pitfalls": [
    {
     "mistake": "Pressing Esc while a watch runs and ending it by mistake.",
     "avoid": "One Esc or Ctrl+C can end the watch with no confirmation. Check with /tasks."
    },
    {
     "mistake": "Running a watch on a repo where untrusted people can push.",
     "avoid": "The docs warn: anyone who can push can make code run with your credentials. Use it only where you trust them."
    },
    {
     "mistake": "Running /clear or switching branch during a watch.",
     "avoid": "Both end the watch. Start a new session or a worktree for other work."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /code-review alone on your current branch to see what /ship's review looks like."
    },
    {
     "level": "medium",
     "task": "Use /ship on a small branch and do not touch it until it is ready."
    },
    {
     "level": "stretch",
     "task": "Write .claude/skills/steward/SKILL.md with your test command, then run /steward on an open PR."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/ship-command",
     "note": "Official page: /ship, /steward, what ends a watch."
    },
    {
     "url": "https://code.claude.com/docs/en/code-review-local",
     "note": "The review step that /ship runs."
    }
   ],
   "minutes": 10
  },
  "study_hi": "/ship ek command hai jo tumhara finished change PR tak le jaata hai: commit, push, PR open, phir /code-review se review. Uske baad woh 'watch' karta hai, yaani CI fail ho ya koi comment aaye to khud fix push karta hai. Merge hamesha tum khud karte ho. /steward sirf watch wala part karta hai, jab PR pehle se khula ho."
 },
 {
  "id": "autofix-pr",
  "track": "feature",
  "name": "/autofix-pr: a cloud watcher for your PR",
  "category": "automation",
  "level": 5,
  "hook": "A cloud Claude watches your PR and fixes CI while you sleep.",
  "hook_hi": "Raat ko CI fail? Cloud wala Claude subah tak fix kar dega.",
  "why": "/autofix-pr spawns a cloud session that watches the current branch's PR and pushes fixes when checks fail or reviewers comment. Your laptop can go to sleep.",
  "example": {
   "before": "CI fails at 11pm; you fix it next morning.",
   "after": "/autofix-pr → fixed and pushed overnight."
  },
  "steps": [
   "Push your branch with an open PR",
   "/autofix-pr",
   "Check the PR in the morning"
  ],
  "try_now": "/autofix-pr only fix lint and type errors, never change behaviour",
  "challenge": "Run /autofix-pr on an open PR with a known lint failure.",
  "sources": [
   "https://code.claude.com/docs/en/commands",
   "https://code.claude.com/docs/en/claude-code-on-the-web"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr",
   "build_checks"
  ],
  "uses": [
   "/autofix-pr"
  ],
  "study": {
   "what": "/autofix-pr starts a cloud session that watches the pull request for your current branch. When CI fails or a reviewer comments, the cloud session pushes a fix. Your laptop can sleep while it works.",
   "why_it_works": "The command finds your open PR with the gh CLI, starts a Claude Code session on Anthropic's cloud, and turns on auto-fix for that PR. The session keeps watching the PR for new check results and review comments, and reacts when they arrive. By default it tries to fix every CI failure and comment; a prompt narrows that.",
   "how": [
    "1. Make sure you have the gh CLI, access to cloud sessions, and the Claude GitHub App on the repo.",
    "2. Check out the branch of the open PR.",
    "3. Run /autofix-pr, or give rules: '/autofix-pr only fix lint and type errors, never change behaviour'.",
    "4. Close the laptop. Follow the session at claude.ai/code or in the mobile app.",
    "5. Review the pushed commits before you merge."
   ],
   "walkthrough": [
    "Before: You open a PR at 10:30 pm. CI usually fails on lint, and you fix it the next morning.",
    "During: On the PR branch you run '/autofix-pr only fix lint, formatting and type errors'.",
    "During: A cloud session starts and auto-fix turns on for the PR.",
    "During: At 11:10 pm CI fails on two lint errors. The cloud session fixes and pushes them.",
    "During: A reviewer asks to change an API design. The rules say no behaviour changes, so it leaves a note instead.",
    "After: In the morning CI is green. You only need to decide on the design comment."
   ],
   "pitfalls": [
    {
     "mistake": "Running it on a branch with no open PR.",
     "avoid": "Open the PR first. The command finds the PR from your checked-out branch."
    },
    {
     "mistake": "Letting it change behaviour to make a test pass.",
     "avoid": "Add rules in the prompt, such as 'never change behaviour; only lint and types'."
    },
    {
     "mistake": "Merging without reading the night's commits.",
     "avoid": "Read each commit. Auto-fix helps, but you are still the reviewer."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /autofix-pr on a PR that has one known lint error and watch the fix arrive."
    },
    {
     "level": "medium",
     "task": "Give it a narrow prompt and see how it handles a comment outside its rules."
    },
    {
     "level": "stretch",
     "task": "Compare /autofix-pr with /steward on two PRs: which is better when you will be offline?"
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/claude-code-on-the-web",
     "note": "Cloud sessions and the 'Auto-fix pull requests' section."
    },
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "The /autofix-pr entry and its requirements."
    }
   ],
   "minutes": 7
  },
  "study_hi": "/autofix-pr ek cloud session start karta hai jo tumhare current branch ke PR pe nazar rakhta hai. Raat ko CI fail hua ya kisi ne review comment diya, to cloud wala Claude fix push kar dega, laptop band ho tab bhi. Iske liye gh CLI, cloud sessions ka access aur Claude GitHub App chahiye. Prompt mein rules de do, jaise 'sirf lint aur type errors fix karo', taaki woh behaviour na badle."
 },
 {
  "id": "channels",
  "track": "feature",
  "name": "Channels: push alerts into your session",
  "category": "automation",
  "level": 5,
  "hook": "CI failures and alerts land straight in your open Claude session.",
  "hook_hi": "Alert aaya? Seedha tumhare Claude session mein.",
  "why": "A channel is an MCP server that pushes events (CI results, chat messages, webhooks) into the session you already have open. Claude can react and even reply back.",
  "example": {
   "before": "You copy a Sentry alert into chat by hand.",
   "after": "claude --channels plugin:<name>@<marketplace> → the alert arrives in the session and Claude starts digging."
  },
  "steps": [
   "/plugin install fakechat@claude-plugins-official (demo channel)",
   "Restart with claude --channels plugin:fakechat@claude-plugins-official",
   "Send a test message and watch Claude react; then try a real channel plugin"
  ],
  "try_now": "/plugin marketplace add anthropics/claude-plugins-official",
  "challenge": "Set up a test channel and send one fake alert into your session.",
  "sources": [
   "https://code.claude.com/docs/en/channels",
   "https://code.claude.com/docs/en/channels-reference"
  ],
  "min_version": "2.1.80",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "build_checks",
   "bugfix_work"
  ],
  "uses": [],
  "study": {
   "what": "A channel is an MCP server, installed as a plugin, that pushes events into the Claude Code session you already have open. Messages from Telegram, Discord or iMessage, or your own CI or webhook events, arrive in the session and Claude can react and reply. Channels are in research preview.",
   "why_it_works": "Normally Claude only acts when you type. A channel adds a second way in: the plugin listens to an outside service and injects each event into the session as a message. Claude reads it like a prompt, works on it, and can answer back through the same channel. You choose which channels a session listens to when you start it with --channels.",
   "how": [
    "1. Check access: you need a claude.ai login or a Console API key. Team and Enterprise admins must enable channels first. Channel plugins need Bun installed.",
    "2. Try the demo: /plugin install fakechat@claude-plugins-official.",
    "3. Exit and restart with: claude --channels plugin:fakechat@claude-plugins-official.",
    "4. Open http://localhost:8787 and type a message. It arrives in the session and Claude replies there.",
    "5. For real use, install telegram, discord or imessage from the same marketplace, or build your own with the channels reference."
   ],
   "walkthrough": [
    "Before: CI fails on main and you copy the error from the CI page into Claude by hand.",
    "During: A teammate has built a small channel plugin that forwards CI failure webhooks.",
    "During: You start your day with claude --channels plugin:ci-alerts@team-tools.",
    "During: At 2 pm a message arrives: 'main failed: test_payments timeout'. Claude reads the log and finds a slow fixture.",
    "During: Claude proposes a fix and posts a short status back through the channel.",
    "After: You reviewed one diff. You never copied an alert by hand."
   ],
   "pitfalls": [
    {
     "mistake": "Installing the plugin but starting Claude without --channels.",
     "avoid": "Events only arrive while the session runs with --channels and that plugin."
    },
    {
     "mistake": "Letting anyone message your bot.",
     "avoid": "Use the pairing and allowlist commands, such as /telegram:access policy allowlist."
    },
    {
     "mistake": "Expecting it on Bedrock, Vertex or Foundry.",
     "avoid": "Channels need Anthropic authentication. They are not available on those providers."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run the fakechat demo and send two messages from the browser."
    },
    {
     "level": "medium",
     "task": "Connect the Telegram plugin and ask Claude a question about your repo from your phone."
    },
    {
     "level": "stretch",
     "task": "Read the channels reference and sketch a channel that forwards your CI failures."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/channels",
     "note": "Official page: setup, supported channels, fakechat demo."
    },
    {
     "url": "https://code.claude.com/docs/en/channels-reference",
     "note": "How to build your own channel plugin."
    },
    {
     "url": "https://github.com/anthropics/claude-plugins-official",
     "note": "Source of the official channel plugins."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Channel ek plugin hai jo bahar ke events ko seedha tumhare open Claude session mein bhej deta hai. Jaise Telegram ka message, Discord, ya tumhare CI ka alert, sab session mein aa jaata hai aur Claude uspe kaam karke reply bhi kar sakta hai. Session ko 'claude --channels plugin:naam@marketplace' se start karna padta hai. Abhi yeh research preview hai, pehle fakechat demo se try karo."
 },
 {
  "id": "deep-links",
  "track": "feature",
  "name": "Deep links in runbooks",
  "category": "automation",
  "level": 5,
  "hook": "One click in a runbook opens Claude in the right repo, prompt ready.",
  "hook_hi": "Runbook mein ek link — click karo, Claude sahi jagah ready.",
  "why": "A claude-cli:// link opens a terminal session in a chosen folder with a prompt pre-filled. Put them in runbooks, dashboards and alerts.",
  "example": {
   "before": "Runbook says: 'cd payments && ask Claude to check the queue'.",
   "after": "Runbook button: claude-cli://open?cwd=/Users/me/payments&q=check%20why%20the%20queue%20is%20stuck (cwd must be an absolute path)"
  },
  "steps": [
   "Send one prompt in an interactive session (registers the handler)",
   "Build a claude-cli:// URL with cwd and prompt",
   "Paste it in your runbook"
  ],
  "try_now": "Ask Claude: 'make me a claude-cli:// deep link that opens this repo with the prompt: check failing tests'",
  "challenge": "Add one deep link to your team's README for the most common debug task.",
  "sources": [
   "https://code.claude.com/docs/en/deep-links"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "docs_work",
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "A deep link is a claude-cli:// URL. When someone clicks it, Claude Code opens in a new terminal window, in a chosen folder, with a prompt already typed. The prompt is not sent until the person presses Enter.",
   "why_it_works": "Claude Code registers the claude-cli:// scheme with your operating system, like mailto: opens your email app. The link carries the folder (cwd or repo) and the prompt text (q). So a runbook, alert or dashboard can start the right investigation in one click. A warning line shows the prompt came from an external link, so the person reads it before sending.",
   "how": [
    "1. On each machine, send one prompt in a normal interactive Claude Code session. This registers the link handler.",
    "2. Build the link: claude-cli://open?repo=acme/payments&q=Check%20why%20the%20queue%20is%20stuck. Use %20 for spaces and %0A for new lines.",
    "3. Or use cwd with an absolute path: claude-cli://open?cwd=/Users/me/payments&q=...",
    "4. Test it by pasting it into the browser address bar.",
    "5. Put it in your runbook, alert or dashboard. On GitHub pages, put it in a code block, because GitHub removes custom links."
   ],
   "walkthrough": [
    "Before: The on-call runbook says 'cd payments and ask Claude to check the stuck queue'. New team members get the steps wrong.",
    "During: You write a link with repo=acme/payments and a two-line prompt about queue depth and recent deploys.",
    "During: You test it in the browser. A terminal opens in the payments clone with the prompt filled in.",
    "During: You add it to the runbook in Confluence as a button labelled 'Investigate queue'.",
    "During: At night an engineer clicks it, reads the prompt, and presses Enter.",
    "After: Every investigation starts the same way, in the right repo, in one click."
   ],
   "pitfalls": [
    {
     "mistake": "Using ~/payments as cwd.",
     "avoid": "cwd must be an absolute path. Paths with '..' are rejected."
    },
    {
     "mistake": "Putting the link in a GitHub README and finding it is not clickable.",
     "avoid": "GitHub strips claude-cli:// links. Put the URL in a code block so people can copy it."
    },
    {
     "mistake": "The link opens in the home folder.",
     "avoid": "repo= only works for a clone where you have run claude before. Run claude there once, or use cwd."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Make a claude-cli:// link that opens this repo with 'run the tests and explain failures' and test it."
    },
    {
     "level": "medium",
     "task": "Add a deep link to your team's README (in a code block) for the most common debug task."
    },
    {
     "level": "stretch",
     "task": "Make your CI failure message include a deep link with the failing job name in the prompt."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/deep-links",
     "note": "Official page: parameters, platforms, troubleshooting."
    },
    {
     "url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent",
     "note": "How to URL-encode the prompt text."
    }
   ],
   "minutes": 7
  },
  "study_hi": "Deep link ek claude-cli:// URL hota hai. Click karte hi Claude Code nayi terminal window mein sahi folder mein khulta hai aur prompt pehle se type hua hota hai, bas Enter dabana hai. Isko runbook, alert ya dashboard mein daal do, to on-call wale ko steps yaad nahi rakhne padenge. Dhyan rakho, GitHub aise links ko clickable nahi rehne deta, wahan code block mein daalo."
 },
 {
  "id": "monitor",
  "track": "feature",
  "name": "Monitor: Claude watches your logs",
  "category": "automation",
  "level": 4,
  "hook": "Claude tails the dev server and pings you the moment an error shows.",
  "hook_hi": "Logs Claude dekhega, error aate hi bolega.",
  "why": "The Monitor tool streams events from a background script, so Claude can react to log lines as they happen. No more copy-pasting stack traces.",
  "example": {
   "before": "Run server, reproduce, copy the stack trace into chat.",
   "after": "'start npm run dev in the background and watch the log; when an error appears, find the cause'"
  },
  "steps": [
   "Ask Claude to start the server in the background",
   "Ask it to monitor the output for errors",
   "Reproduce the bug in your browser"
  ],
  "try_now": "Start the dev server in the background and monitor its output; tell me and fix the cause when an error shows up",
  "challenge": "Reproduce one bug while Claude watches the log; don't paste anything.",
  "sources": [
   "https://code.claude.com/docs/en/tools-reference",
   "https://code.claude.com/docs/en/interactive-mode"
  ],
  "min_version": "2.1.98",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "pastes",
   "bugfix_work",
   "shell_heavy"
  ],
  "uses": [
   "Monitor"
  ],
  "study": {
   "what": "The Monitor tool lets Claude watch something in the background, such as a log, a dev server or a CI job, and react to each new line as it appears. You ask in plain words; Claude writes a small watch script and keeps talking with you while it runs.",
   "why_it_works": "Claude runs a command in the background, and every line it prints comes back to Claude as an event. So Claude sees an error the moment it happens, with the stack trace, instead of waiting for you to copy it. Each watch has a deadline (5 minutes by default, 30 at most), and it follows the same permission rules as Bash commands.",
   "how": [
    "1. Ask Claude to start the server in the background: 'start npm run dev in the background'.",
    "2. Ask it to watch: 'monitor the server output; when an error or stack trace appears, tell me and find the cause'.",
    "3. Reproduce the bug in your browser. Do not paste anything.",
    "4. If the watch times out, ask Claude to start it again.",
    "5. Stop it by asking Claude to cancel the monitor, or by ending the session."
   ],
   "walkthrough": [
    "Before: You run the dev server, click until it breaks, then copy a 60-line stack trace into chat.",
    "During: You type 'start npm run dev in the background and monitor its output for errors; when one appears, find the cause'.",
    "During: Claude starts the server and a watch that filters for 'Error' and 'Unhandled'.",
    "During: You click 'Save profile'. A TypeError appears in the log, and Claude gets it at once.",
    "During: Claude traces it to a missing await in profile.ts and proposes a one-line fix.",
    "After: You found and fixed the bug without copying any log text."
   ],
   "pitfalls": [
    {
     "mistake": "Expecting the watch to run all day.",
     "avoid": "Each watch ends at its deadline (max 30 minutes). Ask Claude to restart it when needed."
    },
    {
     "mistake": "Watching very noisy output so Claude gets flooded.",
     "avoid": "Ask Claude to filter lines, for example only 'ERROR' or stack traces."
    },
    {
     "mistake": "A Bash deny rule that blocks Monitor too.",
     "avoid": "Monitor uses Bash permission rules. Allow the commands you want it to run."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask Claude to tail one log file and tell you when the word ERROR appears."
    },
    {
     "level": "medium",
     "task": "Reproduce one real bug while Claude watches the dev server."
    },
    {
     "level": "stretch",
     "task": "Ask Claude to poll your PR's CI with a watch and report only when status changes."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/tools-reference",
     "note": "Official 'Monitor tool' section: deadlines, permissions, WebSocket watches."
    },
    {
     "url": "https://code.claude.com/docs/en/scheduled-tasks",
     "note": "When to use /loop polling instead of a watch."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Monitor tool se Claude background mein log ya dev server dekhta rehta hai, aur jaise hi error ki line aati hai, use turant pata chal jaata hai. Tumhe stack trace copy-paste nahi karna padta, bas bolo 'server background mein chalao aur errors pe nazar rakho'. Har watch ki ek deadline hoti hai, default 5 minute, max 30 minute. Noisy logs ho to Claude ko sirf ERROR wali lines filter karne bolo."
 },
 {
  "id": "custom-subagent",
  "track": "feature",
  "name": "Your own specialist subagent",
  "category": "parallel",
  "level": 4,
  "hook": "Hire a reusable specialist: a reviewer or debugger with its own clean head.",
  "hook_hi": "Apna specialist banao — reviewer jo har baar same quality de.",
  "why": "A subagent file in .claude/agents/ gives a helper its own prompt, tools and model, and it works in a separate context. Your main chat stays small and the specialist is the same every time.",
  "example": {
   "before": "Every PR you type the same 6-line review checklist.",
   "after": ".claude/agents/reviewer.md holds the checklist; 'use the reviewer agent on my diff'."
  },
  "steps": [
   "Ask Claude: 'create a project subagent in .claude/agents/ called reviewer …' (or write the .md file yourself)",
   "Check its frontmatter: name, description (when to use), tools, model",
   "Call it: 'use the reviewer agent on my diff' or @agent-reviewer"
  ],
  "try_now": "Create a read-only project subagent in .claude/agents/ called reviewer that checks my diff for missing tests and unclear names",
  "challenge": "Turn your most repeated review or debug prompt into a subagent and use it once.",
  "sources": [
   "https://code.claude.com/docs/en/sub-agents",
   "https://claude.com/blog/how-and-when-to-use-subagents-in-claude-code",
   "https://github.com/VoltAgent/awesome-claude-code-subagents"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [
   "/agents"
  ],
  "study": {
   "what": "A custom subagent is a specialist you define once in a Markdown file in .claude/agents/ (one project) or ~/.claude/agents/ (all projects). It has its own instructions, allowed tools and model, and it works in its own separate context window.",
   "why_it_works": "When Claude hands a task to the subagent, the subagent starts fresh. It reads files and searches in its own context, then sends back only a short result. Your main chat stays small and focused. Because the instructions live in a file, the specialist works the same way every time, and your team can share it through git.",
   "how": [
    "1. Ask Claude to write it: 'Create a project subagent in .claude/agents/ called reviewer that checks diffs for missing tests, unsafe SQL and unclear names. Read-only. Use Sonnet.'",
    "2. Open the file and check the frontmatter: name, description, tools (for example Read, Grep, Glob), model.",
    "3. Make the description say when to use it, for example 'Use after code changes, before a PR'.",
    "4. Call it: 'Use the reviewer agent on my current diff', or type @agent-reviewer.",
    "5. If Claude cannot find it, restart Claude Code."
   ],
   "walkthrough": [
    "Before: Before each PR you paste the same 6-point review checklist into chat.",
    "During: You ask Claude to create .claude/agents/reviewer.md with the 6 points, read-only tools and model: sonnet.",
    "During: You open the file and add 'Report as file:line plus one sentence'.",
    "During: You type '@agent-reviewer review my diff against main'.",
    "During: The subagent reads 12 files in its own context and returns 4 findings.",
    "After: Your main chat holds 4 lines, not 12 files. You commit the agent file so teammates get it."
   ],
   "pitfalls": [
    {
     "mistake": "A vague description, so Claude never chooses the agent.",
     "avoid": "Say what it does and when to use it in the description."
    },
    {
     "mistake": "Giving a reviewer write tools.",
     "avoid": "List only the tools it needs, such as Read, Grep, Glob."
    },
    {
     "mistake": "Expecting /agents to open a creation wizard.",
     "avoid": "In current versions /agents prints a reminder. Ask Claude or edit the file directly."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Create a personal subagent that explains error messages in simple words."
    },
    {
     "level": "medium",
     "task": "Turn your most repeated review prompt into a project subagent and use it once."
    },
    {
     "level": "stretch",
     "task": "Give the subagent memory and ask it to save patterns it sees across reviews."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/sub-agents",
     "note": "Official page: file format, scope, tools, models."
    },
    {
     "url": "https://claude.com/blog/how-and-when-to-use-subagents-in-claude-code",
     "note": "When subagents help and when they do not."
    },
    {
     "url": "https://github.com/VoltAgent/awesome-claude-code-subagents",
     "note": "Community examples of subagent files to copy and adapt."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Custom subagent ek specialist helper hai jo tum ek baar .claude/agents/ folder mein Markdown file likh ke banate ho. Uske apne instructions, tools aur model hote hain, aur woh alag context mein kaam karta hai, sirf short result wapas bhejta hai. Isse main chat chhota aur saaf rehta hai, aur reviewer har baar same tarike se review karta hai. File git mein commit karo to poori team use kar sakti hai."
 },
 {
  "id": "cheap-scout",
  "track": "feature",
  "name": "A fast model for searching",
  "category": "parallel",
  "level": 3,
  "hook": "Send a quick, cheap helper to search; keep the big model for thinking.",
  "hook_hi": "Dhoondhne ka kaam chhote model ko do, sochne ka bade ko.",
  "why": "Subagents can run on a smaller, faster model. Searching 200 files with Haiku costs a fraction and keeps your main context clean.",
  "example": {
   "before": "Main chat reads 40 files to find where tokens are refreshed.",
   "after": "'use a haiku subagent to find every place we refresh tokens, report file:line only'"
  },
  "steps": [
   "Ask for a subagent and name the model",
   "Ask for a short report (file:line)",
   "Continue in the main chat with the answer"
  ],
  "try_now": "Use a haiku subagent to find every place we call the payments API and list file:line only",
  "challenge": "Do your next 'where is X' question with a haiku subagent and compare context with /context.",
  "sources": [
   "https://code.claude.com/docs/en/sub-agents",
   "https://code.claude.com/docs/en/model-config"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "research_heavy",
   "long_chats"
  ],
  "uses": [
   "Agent:model",
   "Task:model"
  ],
  "study": {
   "what": "A cheap scout is a subagent you run on a small, fast model such as Haiku, just for searching and reading. It finds things and reports back briefly. Your main session, on the bigger model, keeps its context for thinking and deciding.",
   "why_it_works": "Searching a codebase means reading many files, and most of that text is not useful later. If the main session does it, all that text fills its context window and costs big-model tokens. A subagent does the reading in its own context on a cheaper model and returns only file:line results. Note: the built-in Explore agent uses your main model, so name the model if you want it cheap.",
   "how": [
    "1. Ask with the model named: 'Use a haiku subagent to find every place we refresh auth tokens. Report file:line and one line each.'",
    "2. Ask for a short format, such as a list or a table, so the result stays small.",
    "3. Continue in the main chat using the list.",
    "4. To make it permanent, create a subagent file with model: haiku and read-only tools (Read, Grep, Glob).",
    "5. Compare context use before and after with /context."
   ],
   "walkthrough": [
    "Before: You ask the main session 'where do we call the payments API?'. It reads 40 files and your context jumps.",
    "During: Next time you type 'Use a haiku subagent to find every call to the payments API; list file:line and the function name only'.",
    "During: The subagent searches with Grep and reads the matching files in its own context.",
    "During: It returns 11 lines, for example 'src/checkout/pay.ts:42 chargeCard'.",
    "During: In the main session you ask Claude to plan a retry wrapper for those 11 places.",
    "After: /context shows the main session grew by a few hundred tokens, not thousands."
   ],
   "pitfalls": [
    {
     "mistake": "Using a small model for hard reasoning.",
     "avoid": "Use the scout for finding and listing. Keep design and tricky bugs on the main model."
    },
    {
     "mistake": "Asking for a full explanation, so the report is long.",
     "avoid": "Ask for file:line and one line each."
    },
    {
     "mistake": "Assuming Explore is already cheap.",
     "avoid": "Explore follows your main model. Say 'haiku subagent' or define your own with model: haiku."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Do your next 'where is X?' question with a haiku subagent."
    },
    {
     "level": "medium",
     "task": "Create .claude/agents/scout.md with model: haiku and tools Read, Grep, Glob, and use it twice."
    },
    {
     "level": "stretch",
     "task": "Run the same search in the main session and with the scout, and compare /context numbers."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/sub-agents",
     "note": "Official page: built-in agents and the model field."
    },
    {
     "url": "https://code.claude.com/docs/en/model-config",
     "note": "Model aliases like haiku and what they cost."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Cheap scout ka matlab hai search ka kaam ek chhote, fast model wale subagent ko dena, jaise Haiku. Woh apne alag context mein 40 files padhta hai aur tumhe sirf file:line ki chhoti list deta hai. Isse main session ka context saaf rehta hai aur bade model ke tokens bachte hain. Built-in Explore tumhare main model pe chalta hai, isliye 'haiku subagent' naam leke bolo."
 },
 {
  "id": "worktrees",
  "track": "feature",
  "name": "Worktrees: two Claudes, zero collisions",
  "category": "parallel",
  "level": 5,
  "hook": "Run two Claudes on two features without them touching each other's files.",
  "hook_hi": "Do Claude, do branch, koi takkar nahi.",
  "why": "claude -w makes an isolated git worktree and starts Claude inside it. One works on the bug, another on the feature, each with its own branch.",
  "example": {
   "before": "git stash, switch branch, fix bug, switch back, stash pop.",
   "after": "claude -w hotfix-login in a second terminal while your feature session keeps going."
  },
  "steps": [
   "claude -w <name> in a new terminal",
   "Work as usual; it's its own branch",
   "Merge or open a PR when done"
  ],
  "try_now": "claude -w quick-fix",
  "challenge": "Next time you need a hotfix mid-feature, do it in claude -w instead of stashing.",
  "sources": [
   "https://code.claude.com/docs/en/worktrees",
   "https://code.claude.com/docs/en/agents"
  ],
  "min_version": "2.1.49",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "parallel_sessions"
  ],
  "uses": [
   "worktree",
   "EnterWorktree"
  ],
  "study": {
   "what": "A git worktree is a second working folder of the same repo, on its own branch. claude -w <name> creates one under .claude/worktrees/<name> and starts Claude inside it. Two Claude sessions can then work in parallel without editing the same files.",
   "why_it_works": "Git lets one repository have several checked-out folders that share history but have separate files and branches. Each Claude session writes only in its own folder, so there are no surprise edits and no git stash. When you exit, Claude removes a clean worktree by itself, or asks whether to keep one that has changes.",
   "how": [
    "1. In a new terminal, in your repo: claude -w hotfix-login.",
    "2. Install dependencies there, because it is a fresh checkout: ask Claude 'install dependencies'.",
    "3. To copy gitignored files like .env, add a .worktreeinclude file (gitignore syntax) at the repo root.",
    "4. Work as usual, then commit and open a PR from that branch.",
    "5. Exit. Choose keep or remove when Claude asks."
   ],
   "walkthrough": [
    "Before: You are halfway through a 'reports' feature when a login bug is reported.",
    "During: Your feature session keeps running in terminal 1. In terminal 2 you run claude -w hotfix-login.",
    "During: Claude installs packages in the new worktree. Your .worktreeinclude copies .env.local.",
    "During: Claude fixes the bug, runs tests and opens a PR from the hotfix-login branch.",
    "During: Terminal 1 never saw these changes, so the feature work is untouched.",
    "After: You exit terminal 2. The PR is open, and Claude asks whether to keep the worktree."
   ],
   "pitfalls": [
    {
     "mistake": "Tests fail in the worktree because node_modules or .env are missing.",
     "avoid": "Install dependencies there and use .worktreeinclude for gitignored files."
    },
    {
     "mistake": "Running claude -w outside a git repo.",
     "avoid": "It needs a git repository (or a WorktreeCreate hook for other version control)."
    },
    {
     "mistake": "Two worktrees editing the same lines, then a merge conflict.",
     "avoid": "Split work by area. Worktrees stop collisions while working, not at merge time."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Start claude -w quick-fix, change one line, and exit to see the cleanup prompt."
    },
    {
     "level": "medium",
     "task": "Next time you need a hotfix mid-feature, use a worktree instead of git stash."
    },
    {
     "level": "stretch",
     "task": "Run claude -w feature-auth --tmux and keep two sessions side by side."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/worktrees",
     "note": "Official page: -w flag, cleanup, .worktreeinclude."
    },
    {
     "url": "https://git-scm.com/docs/git-worktree",
     "note": "How git worktrees work underneath."
    },
    {
     "url": "https://code.claude.com/docs/en/agents",
     "note": "Compare worktrees with other ways to run agents in parallel."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Worktree matlab same repo ka ek alag folder, apni alag branch ke saath. 'claude -w naam' chalao to Claude ek naya worktree banake usme kaam karta hai, aur tumhara purana session apne folder mein chalta rehta hai. Do Claude ek saath kaam karenge bina ek doosre ki files chhue, git stash ki zaroorat nahi. Bas naya folder fresh checkout hai, to dependencies install karo aur .env ke liye .worktreeinclude use karo."
 },
 {
  "id": "agent-view",
  "track": "feature",
  "name": "Agent view: a control room for sessions",
  "category": "parallel",
  "level": 5,
  "hook": "Dispatch three tasks, watch one screen, step in only when asked.",
  "hook_hi": "Ek screen, teen kaam — sirf zaroorat pe beech mein aao.",
  "why": "claude agents shows every background session: working, needs input, or done. You dispatch tasks as rows and attach only when one needs you.",
  "example": {
   "before": "Three terminal tabs, flipping between them to see who's stuck.",
   "after": "claude agents → 'fix flaky test', 'review PR 812', 'update deps' as three rows."
  },
  "steps": [
   "claude agents",
   "Type a task to dispatch a new session",
   "Attach to a row that says 'needs input'"
  ],
  "try_now": "claude --bg 'run the test suite and fix any failures'",
  "challenge": "Dispatch two small tasks from agent view and finish both without opening their transcripts.",
  "sources": [
   "https://code.claude.com/docs/en/agent-view",
   "https://code.claude.com/docs/en/agents"
  ],
  "min_version": "2.1.139",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "parallel_sessions"
  ],
  "uses": [
   "/background",
   "Bash:bg"
  ],
  "study": {
   "what": "Agent view (claude agents) is one screen for all your background Claude Code sessions. Each row shows if a session is working, needs your input, or is done. You type a task to start a new session, and you step in only when one needs you. It is in research preview.",
   "why_it_works": "Each row is a full Claude Code session that keeps running even after you close the view. You watch states, not long transcripts. Before editing files, a dispatched session moves into its own git worktree, so parallel sessions do not overwrite each other. Each session uses your plan's quota on its own.",
   "how": [
    "1. From your shell: claude agents.",
    "2. Type a task and press Enter. Each Enter starts a new session row.",
    "3. Select a row with the arrow keys and press Space to peek and reply without leaving the view.",
    "4. Press Enter or → to attach to the full conversation. Press ← on an empty prompt to go back.",
    "5. From the shell, start one directly: claude --bg 'run the test suite and fix any failures'. Inside a session, /bg sends it to the background."
   ],
   "walkthrough": [
    "Before: Three terminal tabs: a flaky test, a PR review and a dependency update. You keep switching to see which is stuck.",
    "During: You open claude agents and type the three tasks as three rows.",
    "During: You keep coding in your editor. The header shows 1 needs input.",
    "During: You peek with Space. The dependency row asks 'major version of axios: upgrade or pin?'. You type 'pin' and press Enter.",
    "During: The flaky test row shows done with a short summary. You attach to read the fix.",
    "After: Three tasks finished. You spent about five minutes with them."
   ],
   "pitfalls": [
    {
     "mistake": "Typing a follow-up in the input and starting a new session by mistake.",
     "avoid": "The input always starts a new session. Use Space (peek) to reply to an existing row."
    },
    {
     "mistake": "Dispatching many sessions and hitting usage limits.",
     "avoid": "Each session uses quota separately. Start with 2 or 3."
    },
    {
     "mistake": "Expecting a backgrounded session to use a worktree.",
     "avoid": "Sessions you move with ← or /bg keep editing where they were. Only dispatched ones move into a worktree."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Dispatch one small task from claude agents and reply to it with peek."
    },
    {
     "level": "medium",
     "task": "Dispatch two tasks and finish both without attaching."
    },
    {
     "level": "stretch",
     "task": "Use claude --bg from a script, then read session state as JSON (see 'Manage sessions from the shell')."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/agent-view",
     "note": "Official page: dispatch, peek, attach, isolation."
    },
    {
     "url": "https://code.claude.com/docs/en/agents",
     "note": "When to use agent view, subagents, teams or worktrees."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Agent view ek control room jaisa hai: 'claude agents' chalao aur saare background sessions ek screen pe dikhenge, kaun kaam kar raha hai, kaun tumhara jawab maang raha hai, kaun done hai. Task type karke Enter dabao to naya session shuru, Space se jhaank ke reply kar sakte ho. Har dispatch kiya session files edit karne se pehle apne worktree mein chala jaata hai. Har session alag quota use karta hai, isliye 2-3 se shuru karo."
 },
 {
  "id": "fork",
  "track": "feature",
  "name": "/fork: clone the chat, split the work",
  "category": "parallel",
  "level": 4,
  "hook": "Copy this conversation into a background session and keep going here.",
  "hook_hi": "Chat ki copy banao, ek mein tests, doosre mein design.",
  "why": "/fork copies everything you've built up so far into a new background session. One copy writes tests while you keep designing in the other.",
  "example": {
   "before": "'also write tests for this' — and your design chat derails into test fixes.",
   "after": "/fork write tests for the new parser → tests happen in the background copy."
  },
  "steps": [
   "Get a session to a good shared understanding",
   "/fork <task for the copy>",
   "Keep working; check the copy in agent view"
  ],
  "try_now": "/fork write unit tests for what we just built",
  "challenge": "Fork once mid-feature to have tests written in parallel.",
  "sources": [
   "https://code.claude.com/docs/en/agent-view",
   "https://code.claude.com/docs/en/commands"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "long_chats",
   "parallel_sessions"
  ],
  "uses": [
   "/fork"
  ],
  "study": {
   "what": "/fork copies your current conversation into a new background session and lets you keep working here. The copy knows everything you discussed so far, so you can give it a side task, like writing tests, without explaining again.",
   "why_it_works": "Building shared understanding takes many turns. /fork reuses it instead of starting a fresh session. After the fork, the two conversations are independent: the copy works on its own task, usually in its own worktree, and nothing it does enters your conversation. This keeps your main chat on one topic.",
   "how": [
    "1. Reach a point where Claude understands the design well.",
    "2. Type /fork with a task: '/fork write unit tests for the new parser and open a draft PR'.",
    "3. Keep working in the original session.",
    "4. Check the copy in claude agents. Without a prompt, the copy waits there for its first instruction.",
    "5. Know the neighbours: /branch switches you into a copy; /subtask sends a forked subagent whose result comes back to this chat."
   ],
   "walkthrough": [
    "Before: You spent 40 minutes designing a new CSV parser with Claude. Now you need tests too.",
    "During: If you ask for tests here, the chat will fill with test failures and lose the design thread.",
    "During: You type '/fork write unit tests for the CSV parser covering quotes, empty lines and BOM'.",
    "During: The copy starts in the background with the full design context and creates its own worktree.",
    "During: You keep working on error messages in the main session.",
    "After: The fork row shows done with 14 tests. You review them and merge both lines of work."
   ],
   "pitfalls": [
    {
     "mistake": "Forking too early, so the copy lacks context.",
     "avoid": "Fork after the key decisions are made in the chat."
    },
    {
     "mistake": "Expecting the copy's results to appear in your chat.",
     "avoid": "They stay separate. Use /subtask if you want the result back in this chat."
    },
    {
     "mistake": "Forking into the same files you are editing.",
     "avoid": "Give the copy a different area, such as tests or docs."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Fork once with no prompt and send the copy a task from agent view."
    },
    {
     "level": "medium",
     "task": "Mid-feature, fork a copy to write tests while you continue."
    },
    {
     "level": "stretch",
     "task": "Fork two copies with two different approaches and compare their results."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/agent-view",
     "note": "Official section 'Copy the session with /fork'."
    },
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "Compare /fork, /branch, /subtask and /background."
    }
   ],
   "minutes": 6
  },
  "study_hi": "/fork tumhari current conversation ki poori copy ek background session mein bana deta hai, aur tum yahin kaam karte rehte ho. Copy ko sab context pata hota hai, to usse tests likhwa lo bina dobara samjhaye. Fork ke baad dono alag chalte hain, copy ka kaam tumhare chat mein nahi aata. Result wapas isi chat mein chahiye to /subtask use karo."
 },
 {
  "id": "batch",
  "track": "feature",
  "name": "/batch: big changes in parallel",
  "category": "parallel",
  "level": 5,
  "hook": "Change 200 files at once: Claude splits it into 5–30 parallel jobs.",
  "hook_hi": "200 files ka kaam — /batch parallel mein nipta dega.",
  "why": "/batch researches the codebase, splits a big change into independent units, shows you a plan, then runs them in parallel. Migrations stop taking a week.",
  "example": {
   "before": "Migrating moment → date-fns one folder at a time over 6 sessions.",
   "after": "/batch migrate all moment usages to date-fns and keep tests passing"
  },
  "steps": [
   "/batch <instruction>",
   "Read and approve the plan",
   "Review the combined result"
  ],
  "try_now": "/batch replace console.log with our logger across src",
  "challenge": "Pick a boring repo-wide cleanup and do it with /batch.",
  "sources": [
   "https://code.claude.com/docs/en/commands",
   "https://code.claude.com/docs/en/skills"
  ],
  "min_version": "2.1.63",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes"
  ],
  "uses": [
   "/batch"
  ],
  "study": {
   "what": "/batch is a bundled skill for big, repetitive changes across a codebase. It studies the code, splits the change into 5 to 30 independent units, shows you a plan, and after you approve runs one background agent per unit in its own worktree.",
   "why_it_works": "Large migrations are slow because one session does every file in turn and its context fills up. /batch splits the work so each unit has a small, clear job and a clean context. Each agent works in an isolated worktree, runs tests, and opens a PR or reports back. Parallel work finishes faster, and smaller PRs are easier to review.",
   "how": [
    "1. Be in a git repo with tests that run.",
    "2. Type: '/batch migrate all moment usages to date-fns and keep tests passing'.",
    "3. Read the plan. Check that units do not overlap and that each has a clear test step.",
    "4. Approve. Watch progress with /tasks.",
    "5. Review the PRs or reports one by one and merge."
   ],
   "walkthrough": [
    "Before: 180 files use moment. Doing it by hand would take about a week of sessions.",
    "During: You type '/batch replace moment with date-fns across src; keep behaviour; run npm test per unit'.",
    "During: Claude researches and proposes 12 units, one per top-level folder.",
    "During: You notice two units share src/utils/date.ts, so you ask Claude to do that file first as its own unit.",
    "During: You approve. 12 agents work in worktrees; 11 open PRs and 1 reports a timezone test it could not fix.",
    "After: You merge 11 small PRs and fix the timezone case by hand."
   ],
   "pitfalls": [
    {
     "mistake": "Approving a plan without reading it.",
     "avoid": "Check unit boundaries. Shared files cause conflicts between PRs."
    },
    {
     "mistake": "Using it on a task that is not really parallel.",
     "avoid": "Use /batch for many similar, independent edits, not for one deep change."
    },
    {
     "mistake": "No working tests, so agents cannot check their work.",
     "avoid": "Make sure the test command runs before you start."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Start /batch on a small cleanup, read the plan, and only approve if the split looks right."
    },
    {
     "level": "medium",
     "task": "Run '/batch replace console.log with our logger across src'."
    },
    {
     "level": "stretch",
     "task": "Run a real migration with /batch and write down how long review took."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "The /batch entry: units, worktrees, requirements."
    },
    {
     "url": "https://code.claude.com/docs/en/skills",
     "note": "How bundled skills like /batch work."
    },
    {
     "url": "https://code.claude.com/docs/en/worktrees",
     "note": "The isolation each /batch unit runs in."
    }
   ],
   "minutes": 8
  },
  "study_hi": "/batch bade repetitive changes ke liye hai, jaise 200 files mein ek library replace karna. Claude pehle code padhta hai, kaam ko 5 se 30 alag units mein todta hai aur plan dikhata hai. Tum approve karo to har unit ek alag background agent apne worktree mein karta hai, tests chalata hai aur PR banata hai. Plan dhyan se padho, do units same file chhuein to conflict hoga."
 },
 {
  "id": "workflows",
  "track": "feature",
  "name": "Dynamic workflows (ultracode)",
  "category": "parallel",
  "level": 5,
  "hook": "Claude writes a script that runs dozens of helpers, and you can rerun it.",
  "hook_hi": "Claude khud script likhega jo darjanon helpers chalaye.",
  "why": "A dynamic workflow is a JavaScript script Claude writes to coordinate many subagents in the background. Great for codebase audits, huge migrations, and cross-checked research.",
  "example": {
   "before": "Asking for a security audit; one agent skims 30 of 400 files.",
   "after": "'ultracode: audit every route handler for missing auth checks and verify each finding'"
  },
  "steps": [
   "Add the word ultracode to your prompt (or 'use a workflow')",
   "Watch the workflow status row",
   "Rerun the saved script later"
  ],
  "try_now": "ultracode: find every API route without input validation and list them with a proof for each",
  "challenge": "Run one audit as a workflow and compare with a normal prompt.",
  "sources": [
   "https://code.claude.com/docs/en/workflows",
   "https://code.claude.com/docs/en/model-config"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes",
   "research_heavy"
  ],
  "uses": [
   "Workflow"
  ],
  "study": {
   "what": "A dynamic workflow is a JavaScript script that Claude writes to run many subagents at once, in the background. It is made for very big jobs: codebase audits, 500-file migrations, and research where sources must be cross-checked. You can save the script and run it again later.",
   "why_it_works": "With normal subagents, Claude decides each step turn by turn and every result lands in its context. A workflow moves the plan into code: the script holds the loops and results, so Claude's context holds only the final answer. The script can also add quality steps, such as a second agent checking each finding before it is reported.",
   "how": [
    "1. Check access: all paid plans; on Pro, turn on the 'Dynamic workflows' row in /config.",
    "2. Ask for one: 'ultracode: audit every route handler under src/routes for missing auth checks and verify each finding'.",
    "3. Approve the planned phases when asked.",
    "4. Watch progress with /workflows. Open a phase to see what each agent found.",
    "5. To reuse it, open /workflows, select the run, press s, and save to .claude/workflows/."
   ],
   "walkthrough": [
    "Before: You ask one session to audit 400 route files for auth checks. It skims 30 and stops.",
    "During: You type 'ultracode: check every route handler in src/routes for a missing requireAuth call; have a second agent confirm each finding'.",
    "During: Claude shows phases: list routes, check in groups of 20, verify findings, report. You approve.",
    "During: /workflows shows 20 check agents running, then 6 verify agents.",
    "During: 9 possible findings come in; verification rejects 3 false alarms.",
    "After: You get 6 confirmed routes with file:line. You save the workflow to run before each release."
   ],
   "pitfalls": [
    {
     "mistake": "Using a workflow for a small task.",
     "avoid": "Workflows use many more tokens. Use them when one chat cannot cover the work."
    },
    {
     "mistake": "Ignoring the 'Large workflow' warning.",
     "avoid": "When a run plans more than 25 agents or about 1.5M tokens, check the plan and the cost first."
    },
    {
     "mistake": "Writing 'ultracode' by accident in a normal prompt.",
     "avoid": "The keyword starts a workflow. Turn the keyword trigger off in /config if needed."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /deep-research once to see a workflow's phases in /workflows."
    },
    {
     "level": "medium",
     "task": "Use 'ultracode:' for a read-only audit of one folder."
    },
    {
     "level": "stretch",
     "task": "Save a review workflow to .claude/workflows/ and run it on two branches."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/workflows",
     "note": "Official page: when to use, approval, saving, cost."
    },
    {
     "url": "https://www.anthropic.com/engineering/multi-agent-research-system",
     "note": "Anthropic's write-up on why many coordinated agents help on wide tasks."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Dynamic workflow ek JavaScript script hai jo Claude khud likhta hai, jisse woh darjanon subagents ek saath background mein chalata hai. Normal chat mein Claude har step khud decide karta hai aur sab result context mein bharta hai, workflow mein plan script ke andar hota hai, to context mein sirf final answer aata hai. Prompt mein 'ultracode' likho ya bolo 'use a workflow'. Yeh bahut tokens leta hai, isliye sirf bade audit ya migration ke liye use karo."
 },
 {
  "id": "deep-research",
  "track": "feature",
  "name": "/deep-research with checked sources",
  "category": "parallel",
  "level": 4,
  "hook": "Ask a hard question; get a cited answer with every claim cross-checked.",
  "hook_hi": "Mushkil sawaal? Jawab saboot ke saath milega.",
  "why": "/deep-research fans out web searches, fetches and cross-checks sources, and writes a cited report. It's a bundled workflow, so it runs many readers at once.",
  "example": {
   "before": "Five turns of 'search more' on which queue library to pick.",
   "after": "/deep-research BullMQ vs pg-boss for 10k jobs/min on Postgres: limits, failure modes"
  },
  "steps": [
   "/deep-research <question>",
   "Wait for the report",
   "Ask follow-ups on any claim"
  ],
  "try_now": "/deep-research what changed in React 20 that affects data fetching",
  "challenge": "Research your next library choice with /deep-research and keep the report.",
  "sources": [
   "https://code.claude.com/docs/en/workflows",
   "https://code.claude.com/docs/en/commands"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "research_heavy"
  ],
  "uses": [
   "/deep-research"
  ],
  "study": {
   "what": "/deep-research is a workflow that comes with Claude Code. You ask a question; it runs web searches from several angles, fetches the sources, cross-checks claims against each other, and writes a cited report. Claims that fail the cross-check are removed.",
   "why_it_works": "One search often finds one opinion. /deep-research sends many agents to look from different angles, then has agents vote on each claim against the sources. Only claims that survive are kept, and each has a citation you can open. It runs in the background, so you can keep working while it reads.",
   "how": [
    "1. Ask a specific question: '/deep-research BullMQ vs pg-boss for 10k jobs per minute on Postgres: limits and failure modes'.",
    "2. Approve the workflow when Claude Code asks.",
    "3. Watch phases with /workflows while you do other work.",
    "4. Read the report. Open the citations for the 2 or 3 claims your decision depends on.",
    "5. Ask follow-ups in the same session, for example 'which claims had only one source?'."
   ],
   "walkthrough": [
    "Before: You need to pick a job queue library. Five turns of 'search more' gave mixed answers.",
    "During: You type '/deep-research BullMQ vs pg-boss at 10k jobs/min: throughput limits, retry behaviour, what fails first'.",
    "During: You approve. /workflows shows search, fetch, cross-check and write phases.",
    "During: 30 minutes later the report arrives with 18 cited claims; 4 claims were dropped in cross-checking.",
    "During: You open the two sources about Postgres lock contention and confirm them.",
    "After: You write a one-page decision note with the citations attached."
   ],
   "pitfalls": [
    {
     "mistake": "A broad question like 'best queue library?'.",
     "avoid": "Name your scale, stack and what matters, such as limits and failure modes."
    },
    {
     "mistake": "Trusting every line without reading sources.",
     "avoid": "Open the citations for the claims your decision depends on."
    },
    {
     "mistake": "Using it for a fact a single search answers.",
     "avoid": "It spends many agents. Use it for questions that need several sources."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask /deep-research one question about a library you use and read 3 citations."
    },
    {
     "level": "medium",
     "task": "Research your next library choice and save the report in docs/."
    },
    {
     "level": "stretch",
     "task": "Compare its report with your own 20-minute search and list what each missed."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/workflows",
     "note": "Official 'Bundled workflows' section."
    },
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "The /deep-research entry."
    },
    {
     "url": "https://www.anthropic.com/engineering/multi-agent-research-system",
     "note": "How Anthropic built multi-agent research."
    }
   ],
   "minutes": 6
  },
  "study_hi": "/deep-research Claude Code ke saath aata hua ek workflow hai. Tum sawaal poocho, woh alag alag angle se web search karta hai, sources laata hai, aur har claim ko doosre sources se cross-check karta hai. Jo claim check mein fail ho jaata hai woh hata diya jaata hai, baaki sab citation ke saath report mein aata hai. Sawaal specific rakho, jaise apna scale aur stack batao."
 },
 {
  "id": "agent-teams",
  "track": "feature",
  "name": "Agent teams (experimental)",
  "category": "parallel",
  "level": 5,
  "hook": "A lead Claude runs a small team that talks to each other.",
  "hook_hi": "Ek lead Claude, poori team — sab aapas mein baat karte hain.",
  "why": "With agent teams, one session leads and teammates work in their own sessions, messaging each other and sharing a task list. It's for work where helpers must coordinate, not just report back.",
  "example": {
   "before": "One session does frontend, backend and tests in turn.",
   "after": "A lead assigns API, UI and test teammates who coordinate the contract between them."
  },
  "steps": [
   "Set CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1 in settings env",
   "Ask: 'create a team for this feature'",
   "Watch teammates; message one directly if needed"
  ],
  "try_now": "Create an agent team: one teammate builds the API, one the UI, one writes tests; agree on the contract first",
  "challenge": "Try a team on a small 3-part feature and note the token cost.",
  "sources": [
   "https://code.claude.com/docs/en/agent-teams",
   "https://www.anthropic.com/research/building-c-compiler"
  ],
  "min_version": "2.1.32",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes",
   "parallel_sessions"
  ],
  "uses": [],
  "study": {
   "what": "Agent teams let one Claude Code session act as a team lead. It starts teammates, each in its own session, that share a task list and message each other directly. Agent teams are experimental and off by default.",
   "why_it_works": "Subagents only report back to the main agent. Teammates can talk to each other, so they can agree on things like an API contract or challenge each other's ideas. The lead splits the work, assigns tasks and combines the results. This costs much more tokens than one session, so it suits work with truly separate parts.",
   "how": [
    "1. Turn it on: in settings.json add \"env\": {\"CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS\": \"1\"}, then restart.",
    "2. In an interactive session, describe the team: 'Create an agent team: one teammate builds the API, one the UI, one writes tests. Agree on the API contract first.'",
    "3. Watch teammates in the agent panel. Select one and press Enter to message it directly.",
    "4. For split panes, run inside tmux or iTerm2.",
    "5. End cleanly: 'Ask the api teammate to shut down'."
   ],
   "walkthrough": [
    "Before: One session builds an 'export to CSV' feature: backend, then UI, then tests. The UI waits for the backend.",
    "During: You enable agent teams and ask for 3 teammates: api, ui and tests, with the contract agreed first.",
    "During: The api teammate posts a contract: GET /exports/:id returns status and url. The ui teammate asks for a 'progress' field.",
    "During: They agree, update the task list, and build at the same time.",
    "During: The tests teammate finds the url is missing on failure and messages api, which fixes it.",
    "After: The lead sums up the work. You note the token cost was about 3 times a single session."
   ],
   "pitfalls": [
    {
     "mistake": "Using a team for a simple or sequential task.",
     "avoid": "Use one session or subagents. Teams help only when parts are independent."
    },
    {
     "mistake": "Teammates editing the same files.",
     "avoid": "Give each teammate its own area."
    },
    {
     "mistake": "Expecting teams in claude -p or across resumes.",
     "avoid": "Teams need an interactive session. After a resume, in-process teammates are stopped; ask the lead to spawn new ones."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Enable teams and ask for 3 teammates to review one design from different angles."
    },
    {
     "level": "medium",
     "task": "Build a small 3-part feature with a team and note the token cost."
    },
    {
     "level": "stretch",
     "task": "Use a team for debugging with competing ideas: each teammate tests one theory."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/agent-teams",
     "note": "Official page: setup, controls, limits."
    },
    {
     "url": "https://www.anthropic.com/engineering/building-c-compiler",
     "note": "A real case of many Claude agents building a large project together."
    },
    {
     "url": "https://code.claude.com/docs/en/agents",
     "note": "Compare teams with subagents and agent view."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Agent teams mein ek Claude session team lead banta hai aur teammates start karta hai, har ek apne session mein. Subagents sirf lead ko report karte hain, par teammates aapas mein seedha baat karte hain, jaise API contract pe agree karna. Yeh experimental hai, CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1 se on hota hai. Tokens kaafi zyada lagte hain, isliye sirf tab use karo jab kaam ke hisse sach mein alag ho."
 },
 {
  "id": "cross-session",
  "track": "feature",
  "name": "Sessions that message each other",
  "category": "parallel",
  "level": 5,
  "hook": "Your API session warns your UI session when it changes the contract.",
  "hook_hi": "Backend wala session frontend wale ko khud bata dega.",
  "why": "Claude can list and message your other Claude Code sessions, even on other machines or in the cloud. When one session breaks what another builds on, it can say so right away.",
  "example": {
   "before": "Backend session renames a field; frontend session breaks an hour later.",
   "after": "Backend Claude messages the frontend session: 'userId is now accountId'."
  },
  "steps": [
   "Run two sessions on related parts",
   "Ask: 'tell my other session about this change'",
   "Check the inbound message there"
  ],
  "try_now": "List my other Claude Code sessions and tell the one working on the frontend that the /users response changed",
  "challenge": "Run two sessions and make one hand a finding to the other.",
  "sources": [
   "https://code.claude.com/docs/en/cross-session-messaging"
  ],
  "min_version": "2.1.224",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "parallel_sessions"
  ],
  "uses": [
   "SendMessage"
  ],
  "study": {
   "what": "Cross-session messaging lets one Claude Code session send a short text message to another of your sessions. When your backend session changes something the frontend session depends on, Claude can warn it right away. It is on by default from Claude Code v2.1.224 on macOS and Linux (v2.1.234 on native Windows).",
   "why_it_works": "Claude finds your other sessions with a ListAgents tool and sends with SendMessage. Only text goes across, never the whole conversation or files. The receiving session reads it like a prompt and can reply. Sessions on other machines or in the cloud can be reached when this session is connected to Remote Control.",
   "how": [
    "1. Run two sessions on related parts, for example one in api/ and one in web/ (worktrees work well).",
    "2. In one session, ask: 'List my other Claude Code sessions'.",
    "3. Ask it to pass a finding: 'Tell the session working on the frontend that /users now returns accountId instead of userId'.",
    "4. In the other session, read the inbound message and let Claude update the code.",
    "5. To reach cloud sessions or other machines, start /remote-control in the sending session first."
   ],
   "walkthrough": [
    "Before: Your backend session renames userId to accountId. An hour later the frontend breaks, and you find out by surprise.",
    "During: You run api and web sessions in two worktrees.",
    "During: In the api session Claude renames the field and then says it will notify the web session.",
    "During: The web session gets: 'GET /users now returns accountId (was userId). Update callers.'",
    "During: The web session finds 6 usages and updates them before you switch windows.",
    "After: Both sides match. You did not copy anything between terminals."
   ],
   "pitfalls": [
    {
     "mistake": "Expecting the other session to see the whole conversation.",
     "avoid": "A message is text only. Ask Claude to include the key facts in it."
    },
    {
     "mistake": "A cloud session does not show in the list.",
     "avoid": "Connect the sender to Remote Control and ask Claude to list sessions again."
    },
    {
     "mistake": "Too many small messages.",
     "avoid": "Each delivered message counts toward usage like a prompt. Send findings, not chatter."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Open two sessions and ask one to say hello to the other."
    },
    {
     "level": "medium",
     "task": "Ask one session to tell you when the other one goes idle after a long test run."
    },
    {
     "level": "stretch",
     "task": "Run api and web in worktrees and let Claude warn about one contract change."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/cross-session-messaging",
     "note": "Official page: sending, replies, availability."
    },
    {
     "url": "https://code.claude.com/docs/en/remote-control",
     "note": "Needed to reach cloud sessions and other machines."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Cross-session messaging se tumhara ek Claude session doosre session ko chhota text message bhej sakta hai. Jaise backend session ne field ka naam badla, to woh turant frontend session ko bata dega, tumhe copy-paste nahi karna padega. Sirf text jaata hai, poori conversation ya files nahi. Cloud ya doosri machine ke sessions tak pahunchne ke liye Remote Control on hona chahiye."
 },
 {
  "id": "cloud-sessions",
  "track": "feature",
  "name": "Cloud sessions and /teleport",
  "category": "parallel",
  "level": 5,
  "hook": "Start a task in the cloud, pull it into your terminal later.",
  "hook_hi": "Kaam cloud mein shuru, terminal mein khatam.",
  "why": "claude --cloud runs a session on Anthropic's machines, so it keeps going when you close the laptop. /teleport pulls a cloud session into your terminal to finish locally.",
  "example": {
   "before": "A 40-minute refactor stops when you close the lid.",
   "after": "claude --cloud 'refactor the billing module to the new API' → /teleport in the morning."
  },
  "steps": [
   "claude --cloud '<task>'",
   "Check it from claude.ai/code or your phone",
   "/teleport to continue locally"
  ],
  "try_now": "claude --cloud 'upgrade our test runner and fix what breaks'",
  "challenge": "Send one long task to the cloud before lunch; teleport it after.",
  "sources": [
   "https://code.claude.com/docs/en/claude-code-on-the-web",
   "https://code.claude.com/docs/en/cli-reference"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "long_chats"
  ],
  "uses": [
   "/teleport"
  ],
  "study": {
   "what": "claude --cloud starts a Claude Code session on Anthropic's cloud machines for one repository. It keeps running when you close your laptop, and you can check it from the web or your phone. /teleport (or claude --teleport) pulls a cloud session into your terminal to continue locally.",
   "why_it_works": "The cloud session gets its own machine that clones your repo, so your laptop is not needed. Usage counts toward your plan like other Claude Code use. Moving is one way from the CLI: you can pull a cloud session down with teleport, but you cannot push a running local session up. Available on Pro, Max, Ultra and Team plans, and Enterprise seats that include Claude Code.",
   "how": [
    "1. Push your branch so the cloud can clone it (GitHub with the Claude GitHub App works best).",
    "2. Start: claude --cloud \"upgrade our test runner and fix what breaks\".",
    "3. Follow it at claude.ai/code or in the Claude mobile app.",
    "4. Send a follow-up from the shell: claude -p \"also update the README\" --cloud <session-id>.",
    "5. Continue locally: commit or stash your work, then run claude --teleport, or /teleport inside a session."
   ],
   "walkthrough": [
    "Before: A 40-minute refactor stops each evening when you close the lid.",
    "During: At 6 pm you plan the refactor locally and commit docs/billing-plan.md.",
    "During: You run claude --cloud \"execute the plan in docs/billing-plan.md and keep tests passing\".",
    "During: On the train you check progress on your phone. It asks about one deprecated method; you answer.",
    "During: Next morning you run claude --teleport in a clean checkout and pick the session.",
    "After: The branch and conversation are local. You finish the last edge case and open the PR."
   ],
   "pitfalls": [
    {
     "mistake": "Teleport fails because of uncommitted changes.",
     "avoid": "Commit or stash first; teleport needs a clean git state."
    },
    {
     "mistake": "Running teleport in a fork or another repo.",
     "avoid": "Run it from a checkout of the same repository."
    },
    {
     "mistake": "Expecting --cloud on Bedrock or Vertex.",
     "avoid": "It needs an Anthropic account and is not available with third-party providers."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Send one small task to the cloud with claude --cloud and check it from your phone."
    },
    {
     "level": "medium",
     "task": "Start a long task before lunch and teleport it after."
    },
    {
     "level": "stretch",
     "task": "Run three claude --cloud tasks in parallel for three small tickets."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/claude-code-on-the-web",
     "note": "Official page: --cloud, teleport, requirements."
    },
    {
     "url": "https://code.claude.com/docs/en/cli-reference",
     "note": "The --cloud and --teleport flags."
    }
   ],
   "minutes": 8
  },
  "study_hi": "'claude --cloud' se tumhara task Anthropic ki cloud machine pe chalta hai, laptop band karne pe bhi kaam rukta nahi. Progress web ya phone se dekh sakte ho. Baad mein 'claude --teleport' ya '/teleport' se woh session apne terminal mein le aao aur local mein khatam karo. Teleport ke liye git state clean honi chahiye aur same repo hona chahiye."
 },
 {
  "id": "projects",
  "track": "feature",
  "name": "Projects: one chat, many cloud sessions",
  "category": "parallel",
  "level": 5,
  "hook": "Hand over a stream of tasks; Claude runs them in parallel and keeps track.",
  "hook_hi": "Saare tickets ek jagah do — Claude parallel mein nipta dega.",
  "why": "Projects let one conversation coordinate parallel cloud sessions that share repos, instructions and memory. You manage the outcome, not every session.",
  "example": {
   "before": "Five separate chats for five tickets of the same epic.",
   "after": "One Project: 'here are 5 tickets for the export feature' → Claude runs and tracks them."
  },
  "steps": [
   "Open Projects in claude.ai/code or the desktop app",
   "Add the repo and the task list",
   "Review results as they land"
  ],
  "try_now": "In claude.ai/code → Projects → New: paste this week's tickets for one feature",
  "challenge": "Move one epic into a Project and let it run 2 tasks in parallel.",
  "sources": [
   "https://code.claude.com/docs/en/claude-projects"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "parallel_sessions",
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "A project is one ongoing conversation where Claude runs a stream of related tasks for you. Each task becomes a thread, usually a cloud session, and threads run in parallel. They share the project's repos, instructions and memory. Projects are in public beta on Pro, Max, Ultra, Team and Enterprise plans.",
   "why_it_works": "Instead of opening one chat per ticket, you send all work to one place. Claude starts a thread for each task, or passes it to a thread already working in that area. A rule you set once, such as which branch to target, reaches every thread. The Overview pane shows what finished, which PRs are ready and which thread needs your answer.",
   "how": [
    "1. Open claude.ai/code (or the Code tab of the desktop app) and select Projects in the sidebar. On Pro/Max/Ultra it is rolling out; join the waitlist if missing. On Team/Enterprise an Owner must turn it on.",
    "2. Create a project and add the repo or repos.",
    "3. Set project instructions, for example 'target the develop branch; run npm test before any PR'.",
    "4. Paste the tasks: 'here are 5 tickets for the export feature'.",
    "5. Check the Overview pane and answer threads that wait for you."
   ],
   "walkthrough": [
    "Before: Five chats for five tickets of the 'export' epic. You forget which one is waiting for you.",
    "During: You create a project 'Export feature' with the web and api repos.",
    "During: You set instructions: target develop, keep PRs small, run tests.",
    "During: You paste 5 tickets. Claude starts 4 threads and answers one quick question in place.",
    "During: From your phone you see one thread asking which date format to use, and you reply.",
    "After: Overview shows 4 PRs ready for review. You tell Claude to remember the date format for later threads."
   ],
   "pitfalls": [
    {
     "mistake": "Using a project for a one-off task.",
     "avoid": "Projects suit goals that keep producing tasks. Use a normal session for one task."
    },
    {
     "mistake": "Repeating the same rule in every task.",
     "avoid": "Put it in project instructions or ask Claude to remember it."
    },
    {
     "mistake": "Not finding Projects.",
     "avoid": "Check the More menu, the waitlist (Pro/Max/Ultra) or ask your Owner (Team/Enterprise)."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Create a project for one repo and send it two small tasks."
    },
    {
     "level": "medium",
     "task": "Move one epic into a project and let it run 2 threads in parallel."
    },
    {
     "level": "stretch",
     "task": "Use a project for non-code work: upload documents and ask for a summary report."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/claude-projects",
     "note": "Official page: create, instructions, memory, Overview."
    },
    {
     "url": "https://code.claude.com/docs/en/claude-code-on-the-web",
     "note": "The cloud sessions that run each thread."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Project ek lambi chalne wali conversation hai jisme tum saare related tasks ek jagah do, aur Claude har task ke liye ek thread chalata hai, zyadatar cloud session mein. Saare threads parallel chalte hain aur project ke repo, instructions aur memory share karte hain. Ek baar rule bata do, jaise kaunsi branch target karni hai, to har thread follow karega. Abhi public beta mein hai, claude.ai/code ke sidebar mein Projects dekho."
 },
 {
  "id": "skill",
  "track": "feature",
  "name": "Your own skill",
  "category": "extend",
  "level": 4,
  "hook": "Teach Claude your 5-step routine once; call it with one word forever.",
  "hook_hi": "Apna routine ek baar sikhao, phir ek word mein chalao.",
  "why": "A skill is a folder with SKILL.md that Claude loads only when it's needed. Your release, migration or bug-report routine becomes a /command that behaves the same every time.",
  "example": {
   "before": "Each release you type: bump version, update CHANGELOG, tag, push, draft notes.",
   "after": ".claude/skills/release/SKILL.md → '/release minor'"
  },
  "steps": [
   "mkdir -p .claude/skills/<name>",
   "Write SKILL.md: name, description, the steps",
   "Type /<name>"
  ],
  "try_now": "Turn what I just did into a skill in .claude/skills/ so I can run it with one command next time",
  "challenge": "Turn your most repeated long prompt into a skill and use it once.",
  "sources": [
   "https://code.claude.com/docs/en/skills",
   "https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills",
   "https://github.com/anthropics/skills"
  ],
  "min_version": "2.0.20",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [
   "Skill",
   "/custom"
  ],
  "study": {
   "what": "A skill is a folder with a SKILL.md file that teaches Claude a routine, such as your release steps. Its name becomes a /command, for example /release. Claude can also load it by itself when your request matches its description.",
   "why_it_works": "Claude sees only each skill's short description until it needs the skill, so having many skills costs little context. When the skill runs, its full steps load, so the routine is done the same way every time. A skill can also run shell commands first with !`command`, so it starts with live data such as the current diff.",
   "how": [
    "1. Make the folder: mkdir -p .claude/skills/release (or ~/.claude/skills/ for all projects).",
    "2. Write .claude/skills/release/SKILL.md with frontmatter: a description that says what it does and when to use it.",
    "3. Below it, write the steps in plain words. Use $ARGUMENTS for input, such as 'minor' or 'patch'.",
    "4. For risky actions, add disable-model-invocation: true so it runs only when you type /release.",
    "5. Run it: /release minor. Or ask Claude: 'turn what I just did into a skill in .claude/skills/'."
   ],
   "walkthrough": [
    "Before: Each release you type the same 5 steps: bump version, update CHANGELOG, tag, push, draft notes.",
    "During: You ask Claude to turn the last release into .claude/skills/release/SKILL.md.",
    "During: You edit it: add disable-model-invocation: true and a line '!`git log --oneline $(git describe --tags --abbrev=0)..HEAD`' for the changes.",
    "During: You run /release minor. Claude bumps 2.3.0 to 2.4.0 and writes the CHANGELOG from the log.",
    "During: It tags, pushes and drafts notes, the same steps in the same order.",
    "After: You commit the skill so teammates run releases the same way."
   ],
   "pitfalls": [
    {
     "mistake": "A vague description, so Claude never loads it on its own.",
     "avoid": "Put the main use case first and add trigger words people really type."
    },
    {
     "mistake": "Letting Claude start deploy or release skills on its own.",
     "avoid": "Add disable-model-invocation: true for skills with side effects."
    },
    {
     "mistake": "A very long SKILL.md that tries to do everything.",
     "avoid": "Keep one job per skill. Put long reference text in separate files the skill points to."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Create the 'summarize-changes' skill from the docs and try it with 'what did I change?'."
    },
    {
     "level": "medium",
     "task": "Turn your most repeated long prompt into a project skill and use it once."
    },
    {
     "level": "stretch",
     "task": "Add !`command` context injection and $ARGUMENTS to one skill."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/skills",
     "note": "Official page: SKILL.md format, frontmatter, arguments."
    },
    {
     "url": "https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills",
     "note": "Why skills load only when needed."
    },
    {
     "url": "https://github.com/anthropics/skills",
     "note": "Example skills from Anthropic to copy and adapt."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Skill ek folder hai jisme SKILL.md file hoti hai, jo Claude ko tumhara routine sikhati hai, jaise release ke 5 steps. Folder ka naam /command ban jaata hai, to '/release minor' likho aur Claude har baar same tarike se kaam karega. Claude ko pehle sirf skill ka chhota description dikhta hai, poore steps tab load hote hain jab zaroorat ho, isliye context kam lagta hai. Release ya deploy jaise risky skill mein disable-model-invocation: true lagao."
 },
 {
  "id": "skill-creator",
  "track": "feature",
  "name": "skill-creator: skills that test themselves",
  "category": "extend",
  "level": 5,
  "hook": "Let Claude write your skill and test that it triggers right.",
  "hook_hi": "Skill bhi Claude banayega aur test bhi karega.",
  "why": "The official skill-creator skill drafts a skill, runs evals and tunes its description so it fires when it should. Your skills become reliable, not hopeful.",
  "example": {
   "before": "Your 'deploy' skill never triggers unless you type /deploy.",
   "after": "skill-creator rewrites its description and shows a trigger test passing."
  },
  "steps": [
   "/plugin install skill-creator@claude-plugins-official",
   "Ask it to improve one of your skills",
   "Read its eval results"
  ],
  "try_now": "/plugin install skill-creator@claude-plugins-official",
  "challenge": "Improve one existing skill's description with skill-creator.",
  "sources": [
   "https://github.com/anthropics/skills",
   "https://code.claude.com/docs/en/skills"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "skill-creator is an official plugin that helps you build and test skills. It drafts a skill, runs test prompts with and without it, grades the results, and tunes the description so the skill triggers on the right requests.",
   "why_it_works": "Seeing a skill trigger once does not prove it works. skill-creator runs each test case in a fresh subagent, compares 'with skill' against 'without skill', and records pass rate, time and tokens. It also creates prompts that should and should not trigger the skill, measures how often it fires, and suggests better description text. You improve the skill based on numbers, not guesses.",
   "how": [
    "1. In Claude Code run: /plugin install skill-creator@claude-plugins-official.",
    "2. If it says the marketplace is not found: /plugin marketplace add anthropics/claude-plugins-official, then install again.",
    "3. Ask: 'evaluate my summarize-changes skill with skill-creator'. Help it write a few test cases.",
    "4. Read the results: evals/evals.json (tests), grading.json (pass or fail with evidence), benchmark.json (with vs without skill).",
    "5. Ask it to tune the description, then run the comparison again before you commit."
   ],
   "walkthrough": [
    "Before: Your 'deploy-check' skill only runs when you type /deploy-check. It never triggers from normal requests.",
    "During: You install skill-creator and ask it to evaluate deploy-check.",
    "During: It writes 10 should-trigger prompts like 'is it safe to deploy?' and 10 should-not prompts.",
    "During: The skill fires on 3 of 10 good prompts. The description only says 'Runs deploy checks'.",
    "During: skill-creator suggests: 'Checks if the current branch is safe to deploy. Use when the user asks about deploying, releasing or going live.'",
    "After: The rerun shows 9 of 10, with no false triggers. You commit the new description."
   ],
   "pitfalls": [
    {
     "mistake": "Testing in the same chat where you wrote the skill.",
     "avoid": "Old context hides gaps. skill-creator uses fresh subagents; keep it that way."
    },
    {
     "mistake": "Tuning only for triggering, not for output quality.",
     "avoid": "Add assertions about the output and check grading.json."
    },
    {
     "mistake": "Ignoring the token and time cost in benchmark.json.",
     "avoid": "Keep a skill only if the pass-rate gain is worth its cost."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install skill-creator and ask it to draft a tiny new skill."
    },
    {
     "level": "medium",
     "task": "Evaluate one existing skill and read its benchmark.json."
    },
    {
     "level": "stretch",
     "task": "Run a blind A/B between two versions of a skill's instructions and keep the winner."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/skills",
     "note": "Official 'Evaluate and iterate on a skill' section."
    },
    {
     "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/skill-creator",
     "note": "The plugin's source and instructions."
    },
    {
     "url": "https://claude.com/blog/improving-skill-creator-test-measure-and-refine-agent-skills",
     "note": "Announcement: benchmark and comparison modes explained."
    },
    {
     "url": "https://agentskills.io",
     "note": "The open Agent Skills spec and eval file format."
    }
   ],
   "minutes": 10
  },
  "study_hi": "skill-creator ek official plugin hai jo skill banane aur test karne mein madad karta hai. Woh test prompts ko skill ke saath aur bina skill ke, fresh subagent mein chalata hai, aur pass rate, time aur tokens compare karta hai. Saath hi check karta hai ki skill sahi request pe trigger hoti hai ya nahi, aur better description suggest karta hai. Matlab skill ka sudhaar andaaze se nahi, numbers se hota hai."
 },
 {
  "id": "hook-format",
  "track": "feature",
  "name": "A hook that formats every edit",
  "category": "extend",
  "level": 4,
  "hook": "Your formatter runs after every edit. Automatically, forever.",
  "hook_hi": "Har edit ke baad formatter khud chalega.",
  "why": "A PostToolUse hook runs a command each time Claude edits a file. Formatting and lint fixes happen without anyone asking.",
  "example": {
   "before": "'run prettier' after almost every change.",
   "after": "PostToolUse hook on Edit|Write → npx prettier --write the file."
  },
  "steps": [
   "/hooks",
   "Add PostToolUse, matcher Edit|Write",
   "Command: your formatter on the edited file"
  ],
  "try_now": "Add a PostToolUse hook to .claude/settings.json that runs prettier on every file you edit",
  "challenge": "Add a format hook and make 3 edits without asking for formatting.",
  "sources": [
   "https://code.claude.com/docs/en/hooks-guide",
   "https://code.claude.com/docs/en/hooks"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks",
   "shell_heavy"
  ],
  "uses": [
   "/hooks"
  ],
  "study": {
   "what": "A hook is a shell command that Claude Code runs by itself at a fixed moment. A PostToolUse hook with the matcher Edit|Write runs right after Claude edits or writes a file. If that command is your formatter, every file Claude touches is formatted with no request from you.",
   "why_it_works": "Asking Claude to 'please format' is a request it may forget. A hook is not a request: Claude Code runs it every time, outside the model. The hook receives JSON about the edit on stdin, so it can format only the file that changed. You stop spending turns and tokens on style fixes.",
   "how": [
    "1. Open .claude/settings.json in your project (create it if it does not exist).",
    "2. Add a hooks block: event PostToolUse, matcher Edit|Write, type command.",
    "3. Use this command from the docs: f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\"  (swap in black, gofmt or ruff format for your language). jq must be installed.",
    "4. Or simply ask Claude: 'Add a PostToolUse hook to .claude/settings.json that runs prettier on every file you edit'.",
    "5. Type /hooks to open the hooks browser and check that your hook is listed under PostToolUse."
   ],
   "walkthrough": [
    "Before: In a React project you type 'run prettier' after almost every change. Reviews show noisy diffs with mixed quotes.",
    "During: You ask Claude to add the PostToolUse hook from the docs to .claude/settings.json.",
    "During: You run /hooks and see the hook under PostToolUse with matcher Edit|Write.",
    "During: You ask Claude to add a line with single-quoted strings to src/api.js.",
    "During: The hook runs after the edit; the file now has double quotes, as Prettier's defaults say.",
    "After: You commit .claude/settings.json so every teammate gets the same hook. 'run prettier' disappears from your prompts."
   ],
   "pitfalls": [
    {
     "mistake": "Running the formatter on the whole repo after every edit.",
     "avoid": "Read the file path from the hook input with jq and format only that file. It is faster and keeps diffs small."
    },
    {
     "mistake": "Expecting the hook to catch files changed by a Bash command.",
     "avoid": "Edit|Write only matches Claude's edit tools. The docs suggest a FileChanged hook if you also need to catch shell rewrites."
    },
    {
     "mistake": "Putting the hook in your personal settings only.",
     "avoid": "Put it in .claude/settings.json and commit it, so the whole team formats the same way."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add the Prettier hook and make three edits without asking for formatting."
    },
    {
     "level": "medium",
     "task": "Add a second hook command that runs your linter's auto-fix (for example eslint --fix) on the same file."
    },
    {
     "level": "stretch",
     "task": "Write a small script that picks the formatter by file extension (.py to ruff, .ts to prettier) and use it as the hook command."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/hooks-guide",
     "note": "Official guide with the exact auto-format example."
    },
    {
     "url": "https://code.claude.com/docs/en/hooks",
     "note": "Full reference: every event, the input JSON and exit codes."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Hook ek shell command hai jo Claude Code khud chalata hai, ek fixed moment pe. PostToolUse hook with matcher Edit|Write har file edit ke turant baad chalta hai, toh agar usme prettier ya black daal do, har file apne aap format ho jayegi. Claude ko 'format kar do' bolna ek request hai jo wo bhool sakta hai, par hook model ke bahar chalta hai, har baar. Hook ko edit ki details JSON mein milti hain, toh sirf wahi file format hoti hai jo badli. Style fixes pe turns aur tokens waste hona band."
 },
 {
  "id": "hook-stop-verify",
  "track": "feature",
  "name": "A Stop hook that checks the work",
  "category": "extend",
  "level": 5,
  "hook": "Claude can't say 'done' until the tests actually pass.",
  "hook_hi": "Test pass nahi, toh 'done' bolna allowed nahi.",
  "why": "A Stop hook runs when Claude tries to finish. A command, prompt or agent hook can check tests or rules and send Claude back if something fails.",
  "example": {
   "before": "'Done!' … you run tests … 2 failing.",
   "after": "Stop hook runs npm test; if it fails, Claude keeps fixing before it stops."
  },
  "steps": [
   "/hooks → Stop",
   "Command: npm test (exit 2 blocks and shows the error)",
   "Or use an agent hook to judge 'is it really done'"
  ],
  "try_now": "Add a Stop hook that runs npm test and blocks stopping if it fails",
  "challenge": "Add the hook and do one bugfix; count how many 'still broken' turns you needed.",
  "sources": [
   "https://code.claude.com/docs/en/hooks-guide",
   "https://code.claude.com/docs/en/hooks"
  ],
  "min_version": "2.1.0",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "fixup_chains",
   "test_runs"
  ],
  "uses": [
   "/hooks"
  ],
  "study": {
   "what": "A Stop hook runs when Claude is about to finish its reply. It can check the real state of the work, for example by running the tests, and send Claude back to keep working if the check fails. Claude can no longer say 'done' while tests are red.",
   "why_it_works": "Models often believe their change works without running it. A Stop hook turns 'done' into a checked claim. If a command hook exits with code 2, its error text goes back to Claude as feedback and Claude continues. An agent hook (experimental) can even run npm test itself and return ok or not ok with a reason.",
   "how": [
    "1. Write a small script, for example .claude/hooks/tests-pass.sh, that runs npm test and exits 2 with the error on stderr if tests fail.",
    "2. At the top of the script, read the JSON input and exit 0 if stop_hook_active is true. This stops an endless loop.",
    "3. Register it in .claude/settings.json under the Stop event (Stop takes no matcher).",
    "4. Or use the agent hook from the docs: type agent, prompt 'Verify that all unit tests pass. Run npm test and check the results. $ARGUMENTS', timeout 120.",
    "5. Add an allow rule such as Bash(npm test *) so the hook can run tests without a prompt. Check it with /hooks."
   ],
   "walkthrough": [
    "Before: Claude says 'Fixed the date bug!' You run the tests and two still fail. This happens a few times a week.",
    "During: You add a Stop command hook that runs npm test and exits 2 on failure, with a stop_hook_active check.",
    "During: You ask Claude to fix a timezone bug in formatDate().",
    "During: Claude edits the code and tries to stop. The hook runs the tests; one fails, and the failure text is sent back to Claude.",
    "During: Claude reads the failing case, fixes the DST edge case, and tries to stop again. Tests pass, so the stop is allowed.",
    "After: Your 'still broken' follow-up messages drop, because the reply you read is already tested."
   ],
   "pitfalls": [
    {
     "mistake": "A hook that always blocks, so Claude loops.",
     "avoid": "Exit early when stop_hook_active is true. Claude Code also overrides a Stop hook after it blocks eight times in a row."
    },
    {
     "mistake": "Running a 10-minute test suite on every stop.",
     "avoid": "Run a fast subset (unit tests or only changed packages) in the hook and leave the full suite for CI."
    },
    {
     "mistake": "Using a Stop hook for questions or plain chat turns.",
     "avoid": "Let the script skip quickly when no files changed, for example by checking git diff first."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add the agent Stop hook from the docs to a test project and watch it run once."
    },
    {
     "level": "medium",
     "task": "Write the command version with jq and stop_hook_active, and do one bugfix with it on."
    },
    {
     "level": "stretch",
     "task": "Make the hook run only the tests for files in git diff, so it stays fast in a big repo."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/hooks-guide",
     "note": "Agent-based Stop hook example and the block-cap troubleshooting."
    },
    {
     "url": "https://code.claude.com/docs/en/hooks",
     "note": "Exit code 2, decision fields and the Stop input schema."
    }
   ],
   "minutes": 15
  },
  "study_hi": "Stop hook tab chalta hai jab Claude reply khatam karne wala hota hai. Isme tum npm test chala sakte ho, aur agar test fail hua toh exit 2 karke error Claude ko wapas bhej do, wo kaam continue karega. Matlab tests red hain toh 'done' bolna allowed hi nahi. Agent hook (experimental) khud tests chala ke ok ya not ok bata sakta hai. Bas stop_hook_active check zaroor rakhna, warna loop ban sakta hai."
 },
 {
  "id": "hookify",
  "track": "feature",
  "name": "hookify: hooks from your own complaints",
  "category": "extend",
  "level": 4,
  "hook": "Say 'never do that again' and get a real rule, not a hope.",
  "hook_hi": "'Ye mat karo' bolo — rule ban jayega, wada nahi.",
  "why": "The official hookify plugin reads your conversation and turns patterns you dislike into hooks. 'Don't touch .env' becomes a rule that blocks it.",
  "example": {
   "before": "Third time telling Claude not to edit generated files.",
   "after": "/hookify block edits to src/generated/**"
  },
  "steps": [
   "/plugin install hookify@claude-plugins-official",
   "/hookify <the rule>",
   "Test it with a request that breaks the rule"
  ],
  "try_now": "/plugin install hookify@claude-plugins-official",
  "challenge": "Turn your most repeated correction into a hook.",
  "sources": [
   "https://github.com/anthropics/claude-plugins-official",
   "https://code.claude.com/docs/en/hooks-guide"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "many_corrections",
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "hookify is a plugin in Anthropic's official marketplace. You describe a rule in plain words, like 'never edit files in src/generated', and it writes a hook rule file for you. With no argument, it reads your recent chat and finds things you keep correcting.",
   "why_it_works": "A line in CLAUDE.md is advice; the model can still slip. A hook is checked by Claude Code on every tool call, so the rule holds every time. hookify removes the hard part of hooks: you do not write JSON or shell. Each rule is a small markdown file with a pattern and an action, warn or block.",
   "how": [
    "1. Install it: /plugin install hookify@claude-plugins-official",
    "2. Create a rule in plain words: /hookify Block edits to files under src/generated",
    "3. Or run /hookify with no text to let it scan the conversation for your repeated corrections.",
    "4. Open the new .claude/hookify.*.local.md file. Set action: block for hard rules, or leave the default warn.",
    "5. Test it at once (no restart needed): ask Claude to do the forbidden thing and confirm it is stopped. List rules with /hookify:list."
   ],
   "walkthrough": [
    "Before: For the third time this week you write 'don't touch the generated API client'. Claude agrees, then edits it again two days later.",
    "During: You install hookify and type /hookify Block edits to src/generated/**.",
    "During: hookify creates a rule file with event file, a path pattern, and a short message.",
    "During: You change action to block and ask Claude to 'rename a field in src/generated/client.ts'.",
    "During: The edit is blocked and Claude sees the message: change the OpenAPI spec and regenerate instead.",
    "After: You stop repeating the correction. The rule lives in the repo, not in your memory."
   ],
   "pitfalls": [
    {
     "mistake": "Leaving a serious rule as the default warn.",
     "avoid": "Use action: block for anything that must never happen, like deleting data or editing secrets."
    },
    {
     "mistake": "A regex pattern that is too wide and blocks normal work.",
     "avoid": "Test the rule with one allowed and one forbidden request before you trust it."
    },
    {
     "mistake": "Creating many overlapping rules.",
     "avoid": "Review them with /hookify:list now and then and delete old ones."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Make a warn rule for rm -rf commands and trigger it once."
    },
    {
     "level": "medium",
     "task": "Run /hookify with no argument after a long session and keep the best rule it suggests."
    },
    {
     "level": "stretch",
     "task": "Turn your three most repeated corrections into block rules and commit them for your team."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/hookify",
     "note": "The plugin README: rule format, warn vs block, helper commands."
    },
    {
     "url": "https://code.claude.com/docs/en/hooks-guide",
     "note": "How hooks work underneath, if you want to write one by hand."
    }
   ],
   "minutes": 10
  },
  "study_hi": "hookify official marketplace ka plugin hai. Tum simple English mein rule bolo, jaise 'src/generated mat chhedna', aur ye uska hook rule file bana deta hai. Bina argument ke chalao toh ye tumhari chat padh ke wo cheezein dhoondhta hai jo tum baar baar correct kar rahe ho. CLAUDE.md sirf salah hai, model bhool sakta hai, par hook har tool call pe check hota hai. Rule ko action: block kar do toh wo kaam ho hi nahi payega."
 },
 {
  "id": "mcp-connect",
  "track": "feature",
  "name": "Plug in a real tool with MCP",
  "category": "extend",
  "level": 4,
  "hook": "Let Claude read your issues, DB or designs directly instead of pasting.",
  "hook_hi": "Paste karna band — Claude khud tool se data le aayega.",
  "why": "MCP servers give Claude tools for GitHub, Linear, Sentry, databases, Figma and more. Claude fetches the real data itself.",
  "example": {
   "before": "Copy a Sentry trace and Linear ticket into chat.",
   "after": "'fix LIN-482; check Sentry for the stack trace' — Claude pulls both."
  },
  "steps": [
   "claude mcp add <name> -- <command>  (or --transport http <url>)",
   "/mcp to log in",
   "Mention the tool in your prompt"
  ],
  "try_now": "claude mcp add --transport http github https://api.githubcopilot.com/mcp/",
  "challenge": "Connect one tool you paste from often and do a task without pasting.",
  "sources": [
   "https://code.claude.com/docs/en/mcp",
   "https://code.claude.com/docs/en/mcp-quickstart",
   "https://github.com/modelcontextprotocol/servers"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "pastes"
  ],
  "uses": [
   "mcp__*",
   "/mcp"
  ],
  "study": {
   "what": "MCP (Model Context Protocol) is an open standard that lets an AI tool talk to other services. In Claude Code you add an MCP server with one command, and Claude gets new tools: read GitHub issues, query a database, check Sentry errors, open Figma files. Claude fetches the real data itself instead of you pasting it.",
   "why_it_works": "Pasted text is a copy: it can be old, cut off, or missing the part Claude needs. With a tool, Claude can ask follow-up questions of the source, like 'show me the full stack trace' or 'list related issues'. Your prompts get short, and the context holds only the data the task needs.",
   "how": [
    "1. Pick the service you paste from most often (issues, logs, DB).",
    "2. Remote server: claude mcp add --transport http <name> <url>  (example from the docs: claude mcp add --transport http notion https://mcp.notion.com/mcp).",
    "3. Local server: claude mcp add <name> -- <command>  (everything after -- runs the server).",
    "4. Inside Claude Code run /mcp to see the server, log in with OAuth if asked, and check its tools.",
    "5. Name the tool in your prompt: 'Read issue 482 in GitHub and the matching Sentry error, then fix it.'"
   ],
   "walkthrough": [
    "Before: For each bug you copy the ticket text and a 200-line stack trace into chat. Half the time the key line is cut off.",
    "During: You run claude mcp add --transport http for your issue tracker and for Sentry, using the URLs from their setup pages.",
    "During: In Claude Code, /mcp shows both servers; you log in to each once.",
    "During: You type: 'Fix ticket PAY-212. Look up the Sentry event linked in it.'",
    "During: Claude reads the ticket, pulls the full stack trace, finds the null customer id, and writes a fix with a test.",
    "After: Your prompt was one line instead of a wall of pasted text, and nothing was missed."
   ],
   "pitfalls": [
    {
     "mistake": "Connecting servers you do not trust.",
     "avoid": "Use official or reviewed servers (see the Anthropic Directory). Servers that read outside content can carry prompt injection."
    },
    {
     "mistake": "Adding ten servers 'just in case'.",
     "avoid": "Add what you use weekly. Each server adds tools Claude has to consider."
    },
    {
     "mistake": "Forgetting the -- for local servers.",
     "avoid": "Claude's own flags go before --, the server command and its args go after."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add one remote server and run /mcp to see its tools."
    },
    {
     "level": "medium",
     "task": "Do one full task (read ticket, fix, comment back) without pasting anything."
    },
    {
     "level": "stretch",
     "task": "Share a server with your team through a project .mcp.json file and check it works on a teammate's machine."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/mcp-quickstart",
     "note": "Step-by-step: connect your first server."
    },
    {
     "url": "https://code.claude.com/docs/en/mcp",
     "note": "Full reference: transports, scopes, auth, security."
    },
    {
     "url": "https://github.com/modelcontextprotocol/servers",
     "note": "Large list of reference and community servers."
    }
   ],
   "minutes": 12
  },
  "study_hi": "MCP ek open standard hai jisse AI tool dusri services se baat kar sakta hai. Claude Code mein ek command se MCP server add karo, aur Claude ko naye tools mil jaate hain: GitHub issues, database, Sentry errors, Figma. Paste kiya hua data purana ya adhura ho sakta hai, par tool se Claude khud source se poori aur fresh info laata hai, aur zarurat ho toh aur sawaal bhi pooch leta hai. Prompt chhota, context saaf."
 },
 {
  "id": "context7",
  "track": "feature",
  "name": "Current library docs via Context7",
  "category": "extend",
  "level": 4,
  "hook": "Stop Claude using last year's API: feed it today's docs.",
  "hook_hi": "Purane docs nahi — aaj ke docs se code.",
  "why": "Context7 is a popular MCP server that fetches up-to-date, version-specific docs for libraries. Fewer made-up or outdated calls.",
  "example": {
   "before": "Claude writes Next.js 13 routing in your Next 16 app.",
   "after": "'use context7 for next.js 16 docs, then add the route'"
  },
  "steps": [
   "npx ctx7 setup --claude (or add the remote server: claude mcp add --transport http context7 https://mcp.context7.com/mcp)",
   "Say 'use context7' in the prompt",
   "Check the API matches your version"
  ],
  "try_now": "claude mcp add --transport http context7 https://mcp.context7.com/mcp",
  "challenge": "Do one library task with context7 and compare fix-ups.",
  "sources": [
   "https://code.claude.com/docs/en/mcp",
   "https://github.com/upstash/context7"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "fixup_chains",
   "research_heavy"
  ],
  "uses": [
   "mcp__context7__*"
  ],
  "study": {
   "what": "Context7 is a popular service by Upstash that serves current, version-specific documentation for thousands of libraries. Added to Claude Code (as an MCP server or as a CLI plus skill), it lets Claude read today's docs for Next.js 16 or Supabase before it writes code, instead of relying on what it learned in training.",
   "why_it_works": "A model's training data has a cut-off, and libraries change fast. So the model may write an old API that no longer exists. When the right docs are in the context, Claude copies the current API instead of guessing. You can even name the exact library ID and version to skip the search step.",
   "how": [
    "1. Easiest setup (Node 22.13+): npx ctx7 setup --claude  — it logs you in, creates a free API key and installs the skill or MCP mode.",
    "2. Or add the remote MCP server by hand: claude mcp add --transport http context7 https://mcp.context7.com/mcp (pass your API key as an Authorization header; see the Context7 client guide).",
    "3. Add 'use context7' to a library prompt: 'Add a Next.js 16 proxy for /api. use context7'",
    "4. For a precise hit, name the library ID: 'use library /vercel/next.js for API and docs'.",
    "5. Check the code matches the version in your package.json."
   ],
   "walkthrough": [
    "Before: Claude writes old-style routing code for your Next.js 16 app. The build fails with 'export not found'.",
    "During: You run npx ctx7 setup --claude and restart Claude Code.",
    "During: You prompt: 'Add an auth redirect for /dashboard in Next.js 16. use context7'.",
    "During: Claude calls Context7, gets the current docs for the matching version, and writes code with the new API.",
    "During: You run the build; it passes on the first try.",
    "After: You add a CLAUDE.md line: 'Always use Context7 for library and API docs', so you no longer need to say it."
   ],
   "pitfalls": [
    {
     "mistake": "Trusting docs for the wrong major version.",
     "avoid": "Say the version in the prompt (for example 'Next.js 16') and compare with package.json."
    },
    {
     "mistake": "Skipping the API key and hitting rate limits.",
     "avoid": "Create the free key; the setup command does it for you."
    },
    {
     "mistake": "Using it for your own private code.",
     "avoid": "Context7 is for public libraries. For your own code, let Claude read the repo."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask one library question with 'use context7' and compare with the answer without it."
    },
    {
     "level": "medium",
     "task": "Upgrade one small dependency by a major version with Context7 on, and count build errors."
    },
    {
     "level": "stretch",
     "task": "Add a CLAUDE.md rule so Context7 is used for all library work, and check it triggers on its own."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/upstash/context7",
     "note": "Official README: setup, tips, library IDs."
    },
    {
     "url": "https://context7.com/docs/resources/all-clients",
     "note": "Manual setup for Claude Code and other clients."
    },
    {
     "url": "https://code.claude.com/docs/en/mcp",
     "note": "How MCP servers work in Claude Code."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Context7 Upstash ki service hai jo libraries ke latest, version-wise docs deti hai. Model ki training ek date tak hoti hai aur libraries jaldi badalti hain, isliye Claude kabhi purana API likh deta hai jo ab exist hi nahi karta. Context7 lagao aur prompt mein 'use context7' likho, toh Claude pehle aaj ke docs padhta hai, phir code likhta hai. Guess nahi, copy from current docs."
 },
 {
  "id": "lsp",
  "track": "feature",
  "name": "Code intelligence plugin (LSP)",
  "category": "extend",
  "level": 4,
  "hook": "Give Claude go-to-definition and real type errors, like your IDE.",
  "hook_hi": "Claude ko IDE wali aankhen do — definition, references sab.",
  "why": "Official LSP plugins (TypeScript, Python, Go, Rust…) let Claude jump to definitions, find references and see diagnostics. It stops guessing with grep.",
  "example": {
   "before": "Claude greps 'getUser' and misses 3 aliased imports.",
   "after": "With typescript-lsp, find-references returns all 11 call sites."
  },
  "steps": [
   "/plugin install typescript-lsp@claude-plugins-official (or pyright-lsp, gopls-lsp…)",
   "Make sure the language server binary is installed",
   "Ask for a rename or 'find all references'"
  ],
  "try_now": "/plugin install typescript-lsp@claude-plugins-official",
  "challenge": "Rename one widely used function with the LSP plugin on.",
  "sources": [
   "https://code.claude.com/docs/en/plugins/code-intelligence",
   "https://github.com/anthropics/claude-plugins-official"
  ],
  "min_version": "2.0.74",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes"
  ],
  "uses": [
   "LSP"
  ],
  "study": {
   "what": "A code intelligence plugin connects Claude Code to a language server, the same engine your IDE uses. Claude then gets go-to-definition, find-references and live type errors. Official plugins exist for TypeScript, Python, Go, Rust, Java, C/C++, Swift and more.",
   "why_it_works": "Without it, Claude finds code by text search (grep). Text search misses aliased imports and confuses two functions with the same name. A language server knows the real symbols, so a rename finds every true call site. It also shows type errors right after an edit, before you run the build.",
   "how": [
    "1. Install the language server binary first. TypeScript: npm install -g typescript-language-server typescript. Python: the pyright package. Go: gopls.",
    "2. Check it is on your PATH: which typescript-language-server",
    "3. In Claude Code: /plugin install typescript-lsp@claude-plugins-official  (or pyright-lsp, gopls-lsp, rust-analyzer-lsp…).",
    "4. Ask a symbol task: 'Find all references to getUser and rename it to fetchUser.'",
    "5. Note: it works in terminal sessions; cloud sessions do not start plugin language servers."
   ],
   "walkthrough": [
    "Before: You ask Claude to rename getUser. It greps, edits 8 files, and misses 3 files that import it under another name. The build breaks.",
    "During: You run npm install -g typescript-language-server typescript, then /plugin install typescript-lsp@claude-plugins-official.",
    "During: You ask the same rename again on a clean branch.",
    "During: Claude asks the language server for references and gets all 11 call sites, including the aliased imports.",
    "During: After the edits, the plugin reports zero type errors, so Claude does not need to guess.",
    "After: The build passes first time, and Claude makes fewer grep calls on refactors."
   ],
   "pitfalls": [
    {
     "mistake": "Installing the plugin but not the binary.",
     "avoid": "The plugin only tells Claude Code which command to start. Install the language server and check your PATH."
    },
    {
     "mistake": "Expecting it in a cloud session.",
     "avoid": "Use it in a local terminal session."
    },
    {
     "mistake": "Using it in a project with a broken tsconfig or venv.",
     "avoid": "Fix the project setup first; the server can only be as right as your config."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install the plugin for your main language and ask 'where is X defined?'."
    },
    {
     "level": "medium",
     "task": "Rename one widely used function with the plugin on and check the build."
    },
    {
     "level": "stretch",
     "task": "Add an LSP for a second language in a mixed repo and compare grep calls before and after."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/plugins/code-intelligence",
     "note": "Official list of plugins, binaries and setup steps."
    },
    {
     "url": "https://microsoft.github.io/language-server-protocol/",
     "note": "What LSP is and why every IDE uses it."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Code intelligence plugin Claude Code ko language server se jodta hai, wahi engine jo tumhare IDE mein go-to-definition aur type errors dikhata hai. Iske bina Claude grep se text dhoondhta hai, aur aliased imports ya same naam wale functions miss kar deta hai. LSP ke saath Claude ko real symbols pata hote hain, toh rename har sahi jagah hota hai aur edit ke turant baad type errors bhi dikh jaate hain. Bas pehle language server binary install karna mat bhoolna."
 },
 {
  "id": "statusline",
  "track": "feature",
  "name": "A status line that tells the truth",
  "category": "extend",
  "level": 3,
  "hook": "See context %, model and branch at a glance, always.",
  "hook_hi": "Context kitna bhara — hamesha neeche dikhega.",
  "why": "A custom status line runs a script and shows whatever you want under the prompt. You notice a bloated chat before it gets slow and costly.",
  "example": {
   "before": "You find out the chat is huge when it auto-compacts.",
   "after": "Status line: 'opus · 62% ctx · feat/login'"
  },
  "steps": [
   "/statusline show model, context percent and git branch",
   "Tweak the script it writes",
   "Glance at it during long chats"
  ],
  "try_now": "/statusline show model, context used percent, and current git branch",
  "challenge": "Set it up and /clear once when context passes 60%.",
  "sources": [
   "https://code.claude.com/docs/en/statusline",
   "https://github.com/hesreallyhim/awesome-claude-code"
  ],
  "min_version": "2.0.0",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "long_chats"
  ],
  "uses": [
   "/statusline"
  ],
  "study": {
   "what": "The status line is a bar at the bottom of Claude Code that shows whatever a script prints. Claude Code sends the script JSON about the session: model, folder, context used, cost and more. With /statusline you describe what you want in plain words and Claude writes the script for you.",
   "why_it_works": "Context is the memory of the chat. When it gets full, answers get slower, cost more, and quality can drop. Most people only notice when auto-compact happens. A number you always see, like '62% ctx', lets you /clear or start fresh at the right time, before trouble starts.",
   "how": [
    "1. Run: /statusline show model name, context percentage with a progress bar, and current git branch",
    "2. Claude Code writes a script in ~/.claude/ and adds a statusLine entry to your settings.",
    "3. Optional: edit the script. The context number is in the JSON field context_window.used_percentage; the model name is model.display_name.",
    "4. For time-based data (a clock, git state changed by background work), set refreshInterval in seconds.",
    "5. To remove it: /statusline remove it"
   ],
   "walkthrough": [
    "Before: In a long refactor session you only learn the chat is huge when it auto-compacts and Claude forgets a decision.",
    "During: You run /statusline show model, context percent and git branch.",
    "During: The bar now reads: 'Opus · 41% ctx · feat/billing'.",
    "During: An hour later it shows 68%. You ask Claude to write a short handoff note to NOTES.md.",
    "During: You run /clear and start again with 'read NOTES.md and continue'.",
    "After: The new session starts at a low percent with the key facts, and answers stay sharp."
   ],
   "pitfalls": [
    {
     "mistake": "A slow script (network calls, heavy git commands) that lags the UI.",
     "avoid": "Keep it light: read stdin JSON with jq and print one line."
    },
    {
     "mistake": "Showing so much that you stop reading it.",
     "avoid": "Show 3-4 items you will act on: model, context %, branch, maybe cost."
    },
    {
     "mistake": "Looking at it but never acting.",
     "avoid": "Pick a rule, for example: past 60% on a new topic, write notes and /clear."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Set up a status line with model and context percent."
    },
    {
     "level": "medium",
     "task": "Add the git branch and a color that turns red above 70% context."
    },
    {
     "level": "stretch",
     "task": "Make a two-line status line with session cost and duration on the second line."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/statusline",
     "note": "Official guide, JSON fields and step-by-step script."
    },
    {
     "url": "https://github.com/hesreallyhim/awesome-claude-code",
     "note": "Community list with ready-made status line tools."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Status line Claude Code ke neeche ek bar hai jo tumhari script ka output dikhata hai. Claude Code script ko JSON deta hai: model, folder, kitna context bhar gaya, cost. Bas /statusline likho aur simple English mein batao kya chahiye, Claude script bana dega. Context bharne pe chat slow aur mehenga hota hai, aur log tab notice karte hain jab auto-compact ho chuka hota hai. Hamesha dikhne wala '62% ctx' tumhe sahi time pe /clear karne deta hai."
 },
 {
  "id": "output-style-learning",
  "track": "feature",
  "name": "Learning output style",
  "category": "extend",
  "level": 3,
  "hook": "Make Claude teach while it codes and leave small parts for you.",
  "hook_hi": "Code ke saath seekho bhi — Claude teacher ban jayega.",
  "why": "The Learning and Explanatory output styles change how Claude talks: it explains why, and can leave TODO(human) pieces for you to write. Great for a new language or codebase.",
  "example": {
   "before": "Claude writes the Rust lifetimes fix; you don't learn why.",
   "after": "/output-style learning → it explains and leaves one function for you."
  },
  "steps": [
   "/output-style",
   "Pick Learning or Explanatory",
   "Switch back with /output-style default"
  ],
  "try_now": "/output-style learning",
  "challenge": "Do one task in Learning style and write the TODO(human) part yourself.",
  "sources": [
   "https://code.claude.com/docs/en/output-styles"
  ],
  "min_version": "2.0.0",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "research_heavy"
  ],
  "uses": [
   "/output-style"
  ],
  "study": {
   "what": "Output styles change how Claude talks to you. The Explanatory style adds short 'Insight' blocks that explain why it made each choice. The Learning style does the same and also leaves a few lines marked TODO(human) for you to write, then waits for you.",
   "why_it_works": "Reading finished code teaches little; writing the key part yourself teaches a lot. The Learning style leaves you the pieces with a real design choice, like error handling or a data structure, and Claude does the routine parts. So you practice the thinking that matters while the task still gets done.",
   "how": [
    "1. Run /output-style to see the list (Default, Proactive, Concise, Explanatory, Learning, plus your custom styles).",
    "2. Pick one directly: /output-style learning  or  /output-style explanatory",
    "3. Give a normal task. In Learning, look for the TODO(human) comment and the 'Your Task' note.",
    "4. Write your code at the TODO(human) spot and tell Claude you are done. It replies with an Insight about your code and continues.",
    "5. Switch back with /output-style default. The choice is saved in .claude/settings.local.json."
   ],
   "walkthrough": [
    "Before: You are new to Rust. Claude fixes a lifetime error, the build passes, but you could not explain the fix.",
    "During: You run /output-style learning and ask Claude to add file-type checks to an upload validator.",
    "During: Claude writes the routine parts and adds Insight blocks on why it chose an enum.",
    "During: It leaves TODO(human) in validateFile() for the 'document' case and explains what to weigh: size limit, allowed types.",
    "During: You write 8 lines and say 'done'. Claude gives one Insight on an edge case you missed, then finishes the task.",
    "After: The feature works and you can explain the key decision yourself."
   ],
   "pitfalls": [
    {
     "mistake": "Using Learning style on an urgent production fix.",
     "avoid": "Switch to default or concise when speed matters; use Learning for practice and new codebases."
    },
    {
     "mistake": "Asking Claude to fill the TODO(human) for you.",
     "avoid": "Try first. Ask for a hint, not the answer."
    },
    {
     "mistake": "Forgetting the style is still on in later sessions.",
     "avoid": "It is saved per project; switch back with /output-style default."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Do one task in Explanatory style and read every Insight."
    },
    {
     "level": "medium",
     "task": "Do one task in Learning style and write the TODO(human) part yourself."
    },
    {
     "level": "stretch",
     "task": "Create a custom style in .claude/output-styles that explains things using examples from your own domain."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/output-styles",
     "note": "Official page: all built-in styles and custom styles."
    },
    {
     "url": "https://code.claude.com/docs/en/settings",
     "note": "Where outputStyle is saved and which settings file wins."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Output style badalta hai ki Claude tumse kaise baat kare. Explanatory style mein Claude chhote 'Insight' blocks deta hai ki ye choice kyun li. Learning style mein ye sab bhi, aur saath mein kuch important lines TODO(human) mark karke tumhare liye chhod deta hai, aur wait karta hai. Ready-made code padhne se kam seekhte ho, khud key part likhne se zyada. Naye language ya codebase mein practice ke liye perfect."
 },
 {
  "id": "mods",
  "track": "feature",
  "name": "Mods: change Claude Code's own screen",
  "category": "extend",
  "level": 5,
  "hook": "Add your own pane, command or safety rule inside Claude Code.",
  "hook_hi": "Claude Code ki screen hi apne hisaab se badlo.",
  "why": "A mod is a plugin made of JS/TS handlers that run inside Claude Code. It can draw a pane beside the chat, add commands, and approve or block tool calls.",
  "example": {
   "before": "A shell hook prints a cost line nobody reads.",
   "after": "A mod draws a live token chart pane next to the transcript."
  },
  "steps": [
   "Read the mods overview",
   "Ask Claude to 'make a mod that…' (plugin-authoring skill)",
   "claude plugin validate, then install it"
  ],
  "try_now": "Make a mod that shows a small pane listing the files you edited this session",
  "challenge": "Build a tiny mod that adds one slash command.",
  "sources": [
   "https://code.claude.com/docs/en/plugins/mods/overview",
   "https://code.claude.com/docs/en/plugins/mods/create"
  ],
  "min_version": "2.1.287",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "general"
  ],
  "uses": [],
  "study": {
   "what": "A mod is a Claude Code plugin made of JavaScript or TypeScript handlers that run inside Claude Code itself. It can draw a pane beside the chat, add a band above the prompt, add a /command that runs your code instantly, and watch, change, or block tool calls. Mods work in the CLI, the Desktop Code tab and the VS Code extension.",
   "why_it_works": "Settings hooks, skills and MCP servers work from outside: they run a script or give Claude text and tools. A mod runs inside, so it can share data between events and draw live UI. For example, one handler counts tokens per request and another charts them in a pane. You shape the tool to your own workflow.",
   "how": [
    "1. Read the mods overview to see what a mod can do and when a simple hook or skill is enough.",
    "2. In an interactive session, describe it: 'make a mod that shows a pane listing the files you edited this session'. Claude uses its built-in plugin-authoring skill.",
    "3. When asked, turn on hot reloading so the mod loads at the end of each turn that changes it.",
    "4. Before installing a mod from someone else, run: claude plugin validate ./some-mod  to list its events and permissions.",
    "5. Install a shared mod like any plugin: /plugin install <name>@<marketplace>"
   ],
   "walkthrough": [
    "Before: A settings hook prints a cost line in the transcript. Nobody reads it, and long sessions get expensive.",
    "During: You type: 'make a mod that shows a pane with tokens used per request as a small bar chart'.",
    "During: Claude writes the mod in your session mods folder and asks to enable hot reloading; you say yes.",
    "During: At the end of the turn, a pane appears beside the transcript. Each new request adds a bar.",
    "During: You ask for one change: 'highlight bars above 50k tokens in red'. It reloads after that turn.",
    "After: You see the costly steps live and change how you prompt. You package the mod as a plugin for the team."
   ],
   "pitfalls": [
    {
     "mistake": "Installing mods from unknown authors.",
     "avoid": "A mod runs with your permissions. Use trusted marketplaces and run claude plugin validate first."
    },
    {
     "mistake": "Writing a mod when a settings hook would do.",
     "avoid": "Use the comparison table in the overview; pick the simplest tool that works."
    },
    {
     "mistake": "Ignoring a 'change didn't load' line.",
     "avoid": "Paste that transcript line into your next message and ask Claude to fix it."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Try one sample mod from the claude-code-playground repo with --plugin-dir."
    },
    {
     "level": "medium",
     "task": "Ask Claude for a mod that adds a /lastfiles command listing edited files."
    },
    {
     "level": "stretch",
     "task": "Build a mod that asks you to confirm before any git push tool call."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/plugins/mods/overview",
     "note": "What mods can do, trust, and where they run."
    },
    {
     "url": "https://code.claude.com/docs/en/plugins/mods/create",
     "note": "Ask Claude for a mod, or write one yourself."
    },
    {
     "url": "https://github.com/anthropics/claude-code-playground/tree/main/claude-code/mods",
     "note": "Sample mods from Anthropic to read and try."
    }
   ],
   "minutes": 15
  },
  "study_hi": "Mod ek plugin hai jo JS/TS handlers se bana hota hai aur Claude Code ke andar hi chalta hai. Isse tum chat ke bagal mein pane bana sakte ho, apni /command add kar sakte ho, ya tool calls ko dekh, badal ya block kar sakte ho. Hooks aur MCP bahar se kaam karte hain, mod andar se, isliye live UI aur events ke beech data share kar sakta hai. Bas Claude ko bolo 'make a mod that…' aur wo plugin-authoring skill se bana dega."
 },
 {
  "id": "own-plugin",
  "track": "feature",
  "name": "Package it as a plugin (with evals)",
  "category": "extend",
  "level": 5,
  "hook": "Bundle your skills, agents and hooks so your whole team gets them.",
  "hook_hi": "Apne tools ek plugin mein — poori team ke liye.",
  "why": "A plugin packs commands, skills, subagents, hooks and MCP servers into one installable unit. claude plugin eval runs scored tests so it keeps working.",
  "example": {
   "before": "Teammates copy your .claude folder by hand.",
   "after": "/plugin install team-tools@your-org"
  },
  "steps": [
   "Ask Claude to scaffold a plugin from your .claude folder",
   "claude plugin validate",
   "Add evals: claude plugin eval"
  ],
  "try_now": "Turn my .claude/skills and .claude/agents into a plugin with a marketplace.json",
  "challenge": "Make a plugin of one skill and install it in another repo.",
  "sources": [
   "https://code.claude.com/docs/en/plugins/create",
   "https://code.claude.com/docs/en/plugin-evals"
  ],
  "min_version": "2.1.269",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [
   "/plugin"
  ],
  "study": {
   "what": "A plugin bundles your skills, subagents, slash commands, hooks and MCP servers into one installable package. Teammates install it with one command from a marketplace. The claude plugin eval command runs scored test cases so you know the plugin still works after changes.",
   "why_it_works": "Copying a .claude folder by hand drifts: each person ends up with a different version. A plugin has a version and updates in one place. Evals matter because an agent is not deterministic: each case runs three times by default and is compared with a no-plugin baseline. So you see if your skill really helps or is not even triggered.",
   "how": [
    "1. Ask Claude: 'Turn my .claude/skills and .claude/agents into a plugin with a .claude-plugin/plugin.json and a marketplace.json.'",
    "2. Check the files: claude plugin validate .",
    "3. Load it for one session to try: claude --plugin-dir ./my-plugin",
    "4. Create tests at the plugin root: claude plugin eval init  (Claude asks what good looks like and writes cases under evals/).",
    "5. Run them: claude plugin eval .  — read the report; a delta near zero often means your skill is not being chosen.",
    "6. Share: push to a repo; teammates add the marketplace and run /plugin install <plugin>@<marketplace>."
   ],
   "walkthrough": [
    "Before: Three teammates have three different copies of your 'release-notes' skill and 'reviewer' agent.",
    "During: You ask Claude to scaffold a plugin named team-tools with both, plus a marketplace.json.",
    "During: claude plugin validate passes. You run claude plugin eval init; it writes 4 cases.",
    "During: claude plugin eval . shows the release-notes case barely beats baseline; the Skill grader fails.",
    "During: You improve the skill's description so it matches how people ask, and run the eval again; the case now passes.",
    "After: Teammates run /plugin install team-tools@your-org and all get the same tested version."
   ],
   "pitfalls": [
    {
     "mistake": "Testing with one run and trusting the result.",
     "avoid": "Keep the default three runs per case; agents vary run to run."
    },
    {
     "mistake": "A vague skill description.",
     "avoid": "Write it in the words users type; evals show when it is not triggered."
    },
    {
     "mistake": "Forgetting eval runs cost usage.",
     "avoid": "Use --case and --runs 1 while you iterate, the full suite before release."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Package one skill as a plugin and load it with --plugin-dir."
    },
    {
     "level": "medium",
     "task": "Install it from a git marketplace in a second repo."
    },
    {
     "level": "stretch",
     "task": "Add evals and gate a CI job on the score."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/plugins/create",
     "note": "How to build and load a plugin."
    },
    {
     "url": "https://code.claude.com/docs/en/plugin-evals",
     "note": "claude plugin eval: cases, graders, baseline, CI."
    },
    {
     "url": "https://code.claude.com/docs/en/plugins/install",
     "note": "Marketplaces and install scopes for your team."
    }
   ],
   "minutes": 15
  },
  "study_hi": "Plugin tumhare skills, subagents, commands, hooks aur MCP servers ko ek package mein band kar deta hai. Team ek command se install kare, sabke paas same version. Haath se .claude folder copy karna drift karta hai. claude plugin eval har test case teen baar chalata hai aur bina-plugin baseline se compare karta hai, toh pata chalta hai ki tumhara skill sach mein help kar raha hai ya trigger hi nahi ho raha."
 },
 {
  "id": "code-mode",
  "track": "feature",
  "name": "Code Mode (experimental)",
  "category": "latest",
  "level": 5,
  "hook": "Claude writes one script that makes ten tool calls at once.",
  "hook_hi": "Ek script, das tool calls — context bachega.",
  "why": "In Code Mode Claude writes JavaScript that calls its tools: run things in parallel, feed one result into the next, return only what matters. Big multi-step tasks use far less context.",
  "example": {
   "before": "40 separate Read/Grep calls, each result filling context.",
   "after": "One script reads, filters and returns a 10-line summary."
  },
  "steps": [
   "Read the Code Mode page to turn it on",
   "Run a broad read-heavy task",
   "Compare /context before and after"
  ],
  "try_now": "Turn on Code Mode (see the docs page), then: find every env var we read and where it's set",
  "challenge": "Run the same audit with and without Code Mode and compare context used.",
  "sources": [
   "https://code.claude.com/docs/en/code-mode",
   "https://www.anthropic.com/research/code-execution-with-mcp"
  ],
  "min_version": "2.1.323",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes",
   "shell_heavy"
  ],
  "uses": [],
  "study": {
   "what": "Code Mode is an experimental feature, off by default. Instead of asking for one tool call at a time, Claude writes a short JavaScript program that makes many tool calls: run them in parallel, feed one result into the next, and return only the part it needs. In the chat you still see the tool calls; press Ctrl+O to see the code.",
   "why_it_works": "Normally every tool result goes into the context, even when 90% of it is noise. In Code Mode the filtering happens in code, so only a short summary returns to Claude. Anthropic's engineering post on code execution with MCP describes this idea: loading less into context saves tokens and time on big, multi-step tasks.",
   "how": [
    "1. Check requirements: native build, Claude Code v2.1.323 or later (claude --version, claude update), a Claude subscription, Console account or supported cloud provider. Not available through a gateway or with HIPAA configuration.",
    "2. Try it once: CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 claude  (or put it in the env block of ~/.claude/settings.json; project settings cannot turn it on).",
    "3. Confirm 'Yes, turn on Code Mode' on the first prompt and look for the 'is on' line.",
    "4. Give a read-heavy task: 'find every env var we read and where it is set'. Compare /context with a normal session.",
    "5. Turn off by removing the variable or setting it to 0. Note: Chrome, computer use and Remote Control do not work in Code Mode."
   ],
   "walkthrough": [
    "Before: An audit of env vars takes 40 separate Grep and Read calls; each result fills the context.",
    "During: You start CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 claude and confirm the prompt.",
    "During: You ask: 'list every env var the app reads, where it is read, and whether .env.example defines it'.",
    "During: Claude writes one script that greps in parallel, reads matches, cross-checks .env.example and returns a 12-line table.",
    "During: You press Ctrl+O to read the code and see how it filtered the results.",
    "After: /context shows far less used than the same audit last week, and you found 3 undocumented vars."
   ],
   "pitfalls": [
    {
     "mistake": "Turning it on and expecting browser or computer use tools.",
     "avoid": "Those are unavailable in Code Mode; use a normal session for them."
    },
    {
     "mistake": "Resuming a Code Mode session without the variable.",
     "avoid": "Keep CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 when you run --continue or --resume."
    },
    {
     "mistake": "Relying on it for team workflows.",
     "avoid": "It is experimental and may change or be removed; keep it for personal trials."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Turn it on for one session and open one Code row with Ctrl+O."
    },
    {
     "level": "medium",
     "task": "Run the same read-heavy audit with and without Code Mode and compare /context."
    },
    {
     "level": "stretch",
     "task": "Add REPL to a custom subagent's tools list so it uses Code Mode too."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/code-mode",
     "note": "Official page: requirements, turning on, limits."
    },
    {
     "url": "https://www.anthropic.com/engineering/code-execution-with-mcp",
     "note": "Why code that calls tools saves context."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Code Mode experimental feature hai, default off. Isme Claude ek-ek tool call karne ki jagah chhota JavaScript program likhta hai jo bahut saare tool calls ek saath karta hai, results filter karta hai, aur sirf kaam ki cheez wapas deta hai. Normal mode mein har result context mein bhar jaata hai, chahe 90% faltu ho. Code Mode mein filtering code mein hoti hai, toh bade multi-step tasks mein tokens aur time dono bachte hain. On karne ke liye CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 set karo."
 },
 {
  "id": "chrome",
  "track": "feature",
  "name": "Claude in Chrome: it checks its own UI",
  "category": "verify",
  "level": 4,
  "hook": "Claude opens your app in Chrome and proves the fix works.",
  "hook_hi": "Claude khud browser khol ke dikhayega ki fix chal raha hai.",
  "why": "With the Chrome extension Claude can open pages, click, type, read the console and take screenshots. It tests its own UI changes instead of asking you to.",
  "example": {
   "before": "Fix CSS → you check → screenshot → 'still off' ×3.",
   "after": "claude --chrome: 'fix the login layout, open localhost:3000/login and screenshot it at 390px'."
  },
  "steps": [
   "Install the Claude in Chrome extension",
   "claude --chrome",
   "Ask it to open the page and prove the fix"
  ],
  "try_now": "claude --chrome",
  "challenge": "Fix one UI bug where Claude must show you a screenshot of the result.",
  "sources": [
   "https://code.claude.com/docs/en/chrome"
  ],
  "min_version": "2.0.72",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "ui_work",
   "fixup_chains"
  ],
  "uses": [
   "mcp__claude-in-chrome__*"
  ],
  "study": {
   "what": "Claude in Chrome is a browser extension that Claude Code can drive. Claude opens your page, clicks, types, reads the console and takes screenshots in your real browser. It works with Chrome, Edge and other Chromium browsers, and needs a direct Anthropic plan (Pro, Max, Ultra, Team or Enterprise).",
   "why_it_works": "For UI work, Claude cannot know a fix works by reading CSS. Without a browser, you become the tester: check, screenshot, explain, repeat. With the extension, Claude closes that loop itself: change, open the page, look, fix again. Anthropic's best practices say giving Claude a way to verify its work is the biggest single improvement.",
   "how": [
    "1. Install the Claude in Chrome extension from the Chrome Web Store (version 1.0.36 or later).",
    "2. Start Claude Code with the browser: claude --chrome",
    "3. Ask for proof, not only a fix: 'Fix the login layout, then open localhost:3000/login at 390px wide and show me a screenshot.'",
    "4. Approve each site when Claude asks. Use /chrome to check the connection or set it on by default.",
    "5. Keep it off when you do not need it: tools loaded by default use more context."
   ],
   "walkthrough": [
    "Before: The checkout button overlaps the price on small phones. Three rounds of 'still off' and pasted screenshots.",
    "During: You start claude --chrome and connect the extension.",
    "During: You ask: 'Fix the overlap on /checkout. Check at 390px and 768px and show screenshots of both.'",
    "During: Claude edits the flex rules, opens the page, resizes, and sees the button still wraps at 390px.",
    "During: It reads a console warning about a missing font, fixes the width, reloads and shares two clean screenshots.",
    "After: One prompt replaced three rounds, and you only reviewed the final screenshots."
   ],
   "pitfalls": [
    {
     "mistake": "Letting Claude act on sites where you are logged in to sensitive accounts.",
     "avoid": "Approve only the sites you need, like localhost."
    },
    {
     "mistake": "Asking for a fix without asking for proof.",
     "avoid": "Always add 'open it and show me a screenshot' to UI prompts."
    },
    {
     "mistake": "Expecting it on an API key or ZDR setup.",
     "avoid": "It needs a direct Anthropic plan; ZDR organizations cannot use it in Claude Code."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run claude --chrome and ask Claude to open your app and read console errors."
    },
    {
     "level": "medium",
     "task": "Fix one UI bug where Claude must show a screenshot of the result."
    },
    {
     "level": "stretch",
     "task": "Ask Claude to fill your signup form with test data and record a GIF of the flow."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/chrome",
     "note": "Official setup, permissions and example workflows."
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Why giving Claude a check to run matters most."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Claude in Chrome ek browser extension hai jise Claude Code chala sakta hai. Claude tumhare real browser mein page kholta hai, click karta hai, console padhta hai aur screenshot leta hai. UI fix ke liye sirf CSS padh ke pata nahi chalta ki kaam kiya ya nahi, aur bina browser ke tester tum ban jaate ho. claude --chrome se Claude khud check karke proof dikhata hai. Prompt mein hamesha 'open karke screenshot dikhao' add karo."
 },
 {
  "id": "playwright",
  "track": "feature",
  "name": "Playwright MCP / webapp-testing",
  "category": "verify",
  "level": 4,
  "hook": "Claude clicks through your web app like a real user.",
  "hook_hi": "Claude asli user ki tarah app pe click karke dekhega.",
  "why": "Playwright MCP (by Microsoft) or the official webapp-testing skill let Claude drive a real browser, run flows and read logs. Good for CI-like checks and headless runs.",
  "example": {
   "before": "You manually test signup after each change.",
   "after": "'use playwright to sign up a new user and confirm the welcome page'"
  },
  "steps": [
   "claude mcp add playwright -- npx @playwright/mcp@latest",
   "Ask for a user flow check",
   "Turn it into a test file"
  ],
  "try_now": "claude mcp add playwright -- npx @playwright/mcp@latest",
  "challenge": "Have Claude walk your signup flow and turn it into a Playwright test.",
  "sources": [
   "https://code.claude.com/docs/en/mcp",
   "https://github.com/microsoft/playwright-mcp",
   "https://github.com/anthropics/skills"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "ui_work",
   "test_runs"
  ],
  "uses": [
   "mcp__playwright__*"
  ],
  "study": {
   "what": "Playwright MCP is Microsoft's MCP server that lets Claude drive a real browser using Playwright. It reads the page through the accessibility tree (a structured list of buttons, inputs and text), not pixels. It can run headless, so it fits automated, CI-like checks.",
   "why_it_works": "The accessibility tree gives Claude exact element names and roles, so clicks are reliable and cheap in tokens compared with screenshots. Claude can walk a real user flow, see what fails, and then turn the same steps into a Playwright test file. A manual check becomes a repeatable test.",
   "how": [
    "1. Add the server: claude mcp add playwright -- npx @playwright/mcp@latest",
    "2. Run /mcp to confirm it is connected. Add --headless after the package name if you do not want a visible window.",
    "3. Ask for a flow: 'Use playwright to sign up a new user on localhost:3000 and confirm the welcome page appears.'",
    "4. Then: 'Turn the steps you just did into tests/signup.spec.ts and run npx playwright test.'",
    "5. Alternative: the webapp-testing skill in Anthropic's skills repo does similar local web testing."
   ],
   "walkthrough": [
    "Before: After each change to signup, you open the browser and test it by hand. Twice a bug slipped through.",
    "During: You add the Playwright MCP server and start your dev server.",
    "During: You ask Claude to sign up as a new user with a random email and check for the welcome message.",
    "During: Claude finds the submit button stays disabled when the password has a space; it reports the exact step.",
    "During: It fixes the validation, repeats the flow, and it passes.",
    "After: Claude writes tests/signup.spec.ts from the steps. Now CI checks signup on every PR."
   ],
   "pitfalls": [
    {
     "mistake": "Keeping only the chat run and no test file.",
     "avoid": "Always ask Claude to save the flow as a real Playwright test."
    },
    {
     "mistake": "Testing against production data.",
     "avoid": "Use a local or staging server and test accounts."
    },
    {
     "mistake": "Large pages filling the context with snapshots.",
     "avoid": "Ask for targeted checks; Playwright also offers a CLI plus skills mode that uses fewer tokens."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add the server and ask Claude to open your home page and list its links."
    },
    {
     "level": "medium",
     "task": "Have Claude walk your signup flow and report each step."
    },
    {
     "level": "stretch",
     "task": "Convert two flows into Playwright tests and run them in CI."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/microsoft/playwright-mcp",
     "note": "Official README: install, options, tools."
    },
    {
     "url": "https://code.claude.com/docs/en/mcp",
     "note": "Adding and managing MCP servers in Claude Code."
    },
    {
     "url": "https://playwright.dev/docs/intro",
     "note": "Learn Playwright tests to keep the flows Claude writes."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Playwright MCP Microsoft ka MCP server hai jisse Claude real browser chala sakta hai. Ye page ko pixels se nahi, accessibility tree se padhta hai, yaani buttons aur inputs ki structured list, isliye clicks reliable hote hain aur tokens kam lagte hain. Claude asli user ki tarah flow chala ke bug pakadta hai, aur phir wahi steps Playwright test file mein badal deta hai. Manual check ab repeatable test ban jaata hai."
 },
 {
  "id": "devtools-mcp",
  "track": "feature",
  "name": "Chrome DevTools MCP for speed bugs",
  "category": "verify",
  "level": 5,
  "hook": "Claude records a performance trace and tells you why the page is slow.",
  "hook_hi": "Page slow kyun hai — Claude trace karke number ke saath batayega.",
  "why": "The Chrome team's DevTools MCP gives Claude performance traces, network and console. It can measure, fix and re-measure.",
  "example": {
   "before": "'the page feels slow' and Claude guesses.",
   "after": "'record a trace of /dashboard, find the biggest LCP cost, fix it, re-measure'"
  },
  "steps": [
   "claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest",
   "Ask for a trace and the top 3 costs",
   "Fix and measure again"
  ],
  "try_now": "claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest",
  "challenge": "Measure one page, fix one cost, show the before/after number.",
  "sources": [
   "https://code.claude.com/docs/en/mcp",
   "https://github.com/ChromeDevTools/chrome-devtools-mcp"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "ui_work"
  ],
  "uses": [
   "mcp__chrome-devtools__*"
  ],
  "study": {
   "what": "Chrome DevTools MCP is the Chrome team's MCP server. It gives Claude real DevTools: performance traces, network requests, console messages and screenshots. Claude can measure why a page is slow, fix the cause, and measure again.",
   "why_it_works": "'The page feels slow' leads to guessing. A performance trace shows exact numbers, such as Largest Contentful Paint (LCP, when the main content appears) and which request or script blocks it. With a before number and an after number, you know the fix worked instead of hoping.",
   "how": [
    "1. Add the server: claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest  (the project README also offers a Claude Code plugin: /plugin marketplace add ChromeDevTools/chrome-devtools-mcp).",
    "2. Start your app locally and check /mcp shows the server.",
    "3. Ask: 'Record a performance trace of localhost:3000/dashboard. Tell me the LCP and the top 3 costs.'",
    "4. Fix one cost, then: 'Record the trace again and compare LCP before and after.'",
    "5. Note: traces may send URLs to Google's CrUX API for real-user data; use --no-performance-crux to turn that off."
   ],
   "walkthrough": [
    "Before: Users say the dashboard is slow. Claude guesses 'maybe memoize the table' and nothing changes.",
    "During: You add chrome-devtools MCP and ask for a trace of /dashboard.",
    "During: Claude reports LCP 4.1 s. The top cost is a 1.8 MB hero image and a blocking chart script.",
    "During: Claude converts the image to a sized WebP and loads the chart script after first paint.",
    "During: It records a new trace: LCP 1.6 s.",
    "After: Your PR says 'LCP 4.1 s → 1.6 s' with the trace, and the reviewer approves quickly."
   ],
   "pitfalls": [
    {
     "mistake": "Measuring once on a busy laptop.",
     "avoid": "Record two or three traces and compare similar runs."
    },
    {
     "mistake": "Fixing many things at once.",
     "avoid": "Fix one cost, re-measure, then the next, so you know what helped."
    },
    {
     "mistake": "Tracing pages with private user data.",
     "avoid": "Use local or test data; turn off CrUX lookups if URLs are sensitive."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask for the LCP of one local page."
    },
    {
     "level": "medium",
     "task": "Fix one cost and show the before and after numbers."
    },
    {
     "level": "stretch",
     "task": "Ask Claude to find the slowest network request on three pages and write a short report."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/ChromeDevTools/chrome-devtools-mcp",
     "note": "Official README: setup, tools, privacy flags."
    },
    {
     "url": "https://web.dev/articles/lcp",
     "note": "What LCP is and what a good score looks like."
    },
    {
     "url": "https://code.claude.com/docs/en/mcp",
     "note": "Managing MCP servers in Claude Code."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Chrome DevTools MCP Chrome team ka MCP server hai jo Claude ko asli DevTools deta hai: performance trace, network, console. 'Page slow lag raha hai' bolne se Claude sirf guess karta hai, par trace exact number deta hai, jaise LCP aur kaunsi file ya script block kar rahi hai. Pehle measure, phir fix, phir dobara measure. Before aur after number ho toh pakka pata chalta hai ki fix kaam kiya."
 },
 {
  "id": "computer-use",
  "track": "feature",
  "name": "Computer use for desktop apps",
  "category": "verify",
  "level": 5,
  "hook": "Claude launches your native app, clicks every button, screenshots the result.",
  "hook_hi": "Desktop app bhi Claude khud chala ke check karega.",
  "why": "From the CLI on macOS, computer use lets Claude open apps, click, type and see the screen. Native apps and GUIs get tested like web pages.",
  "example": {
   "before": "Build, launch, click around, tell Claude what broke.",
   "after": "'build the Mac app, launch it, open Preferences and screenshot the new toggle'"
  },
  "steps": [
   "Enable computer use (see doc)",
   "Grant access to the app when asked",
   "Ask for a click-through check"
  ],
  "try_now": "Build and launch the app, click through the settings window and screenshot each tab",
  "challenge": "Let Claude verify one native UI change end to end.",
  "sources": [
   "https://code.claude.com/docs/en/computer-use"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "ui_work"
  ],
  "uses": [
   "mcp__computer-use__*"
  ],
  "study": {
   "what": "Computer use lets Claude see your screen and click, type and scroll in desktop apps. In the CLI it is a built-in MCP server called computer-use, off by default, and macOS only (macOS 14 or later, interactive session). It is available on Pro, Max and Ultra, and in public beta on Team and Enterprise where an Owner turns it on.",
   "why_it_works": "Many apps have no API or CLI: native Mac apps, the iOS Simulator, design tools, hardware panels. Without computer use you must click around and describe what broke. With it, Claude builds, launches, clicks every control and screenshots the result, so it verifies GUI changes like it verifies tests.",
   "how": [
    "1. In Claude Code run /mcp, select computer-use and choose Enable.",
    "2. Grant the two macOS permissions when asked: Accessibility (to click and type) and Screen Recording. Restart Claude Code if macOS asks.",
    "3. Ask for a check: 'Build the Mac app, launch it, open Preferences and screenshot each tab.'",
    "4. Approve each app when the per-session prompt appears. Read the extra warning for apps with broad reach, like Finder or Terminal.",
    "5. Press Esc in the terminal to stop Claude at any time."
   ],
   "walkthrough": [
    "Before: You build your Swift menu bar app, open it, click five menus, and type to Claude what looks wrong.",
    "During: You enable computer-use in /mcp and grant Accessibility and Screen Recording.",
    "During: You ask: 'Add a Dark Mode toggle to Preferences, build, launch, and screenshot the toggle on and off.'",
    "During: Claude writes the Swift code, builds, asks to control the app, and you approve it for this session.",
    "During: It clicks the toggle, sees the label is clipped in one state, fixes the layout and re-checks.",
    "After: You get two screenshots that prove the change, without touching the app yourself."
   ],
   "pitfalls": [
    {
     "mistake": "Approving apps you do not need.",
     "avoid": "Approve only the app under test; computer use runs on your real desktop."
    },
    {
     "mistake": "Choosing 'Choose Apps' in the macOS permission dialog.",
     "avoid": "Follow the doc steps; that choice stops reliable clicking."
    },
    {
     "mistake": "Using it when an API or MCP server exists.",
     "avoid": "Prefer the API or MCP tool; it is faster and more exact than clicking."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Enable it and ask Claude to open Calculator and compute 12 × 7."
    },
    {
     "level": "medium",
     "task": "Let Claude verify one native UI change end to end with screenshots."
    },
    {
     "level": "stretch",
     "task": "Have Claude reproduce a layout bug by resizing a window, fix it, and show before/after."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/computer-use",
     "note": "Official CLI guide: enable, permissions, safety."
    },
    {
     "url": "https://code.claude.com/docs/en/desktop",
     "note": "Computer use in the Desktop app (macOS and Windows)."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Computer use se Claude tumhari screen dekh sakta hai aur desktop apps mein click, type, scroll kar sakta hai. CLI mein ye computer-use naam ka built-in MCP server hai, default off, aur sirf macOS pe. Bahut apps ka koi API nahi hota, jaise native Mac apps ya iOS Simulator, toh pehle tumhe khud click karke batana padta tha. Ab Claude khud build karke, launch karke, har button daba ke screenshot se proof deta hai. Sirf wahi app approve karo jo test karni hai."
 },
 {
  "id": "ios-sim",
  "track": "feature",
  "name": "iOS Simulator pane (Desktop)",
  "category": "verify",
  "level": 5,
  "hook": "Watch your iOS app run live next to the chat while Claude fixes it.",
  "hook_hi": "iOS app chat ke bagal mein live chalega.",
  "why": "In Claude Code Desktop on macOS, the simulator pane streams your app; Claude builds, launches and checks it directly. No screen sharing or computer use needed.",
  "example": {
   "before": "Run in Xcode, screenshot, paste.",
   "after": "In Desktop: 'fix the onboarding button and show it in the simulator'."
  },
  "steps": [
   "Open the repo in Claude Code Desktop (macOS)",
   "Make sure Xcode simulators are installed",
   "Ask Claude to run and check the screen"
  ],
  "try_now": "/desktop",
  "challenge": "Fix one mobile UI bug with the simulator pane open.",
  "sources": [
   "https://code.claude.com/docs/en/desktop-ios-simulator"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "ui_work"
  ],
  "uses": [],
  "study": {
   "what": "The iOS Simulator pane in Claude Code Desktop on macOS streams your app live next to the chat. When Claude builds, launches or checks your iOS app, the pane opens by itself. It is in public beta on Pro, Max, Ultra, Team and Enterprise plans (not with HIPAA configuration or third-party providers).",
   "why_it_works": "Mobile UI bugs are visual, and the usual loop is slow: run in Xcode, screenshot, paste, explain. Here Claude installs the app, taps through it and reads the screen to check its own change, while you watch. You can also tap the app yourself, or select an element and add it to the chat to point at the exact problem.",
   "how": [
    "1. Have a Mac with macOS 15 or later and Xcode with the iOS platform installed (Xcode 26.x or 27 recommended).",
    "2. Open Claude Code Desktop, go to the Code tab, and start a local session in your app's project folder. From the CLI, /desktop moves your session there.",
    "3. Ask: 'Fix the onboarding button spacing and show it running in the iPhone SE simulator.'",
    "4. Allow device access the first time. Watch the pane; use Select element, then Add to chat, to point at a problem.",
    "5. If you have more than one Xcode, choose one with sudo xcode-select -s <path> and reopen Desktop."
   ],
   "walkthrough": [
    "Before: In your Expo app, the onboarding 'Next' button hides behind the home indicator on small phones. You screenshot it from Xcode and paste it.",
    "During: You open the project in Claude Code Desktop and ask Claude to fix it on the iPhone SE simulator.",
    "During: Claude builds and launches; the pane opens and you see the bug live.",
    "During: Claude adds safe-area padding, rebuilds, taps through three onboarding screens and reads the screen.",
    "During: You tap the last screen yourself, select the 'Skip' label and add it to chat: 'this is too close to the edge too'.",
    "After: Both fixes land in one session, and you never left the chat."
   ],
   "pitfalls": [
    {
     "mistake": "No simulators installed, so the pane stays empty.",
     "avoid": "Install the iOS platform in Xcode; the pane shows setup steps if something is missing."
    },
    {
     "mistake": "Not naming the device.",
     "avoid": "Say 'run it on the iPhone SE simulator' to test small screens on purpose."
    },
    {
     "mistake": "Using a cloud session.",
     "avoid": "The pane needs a local session on your Mac."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Open an iOS project in Desktop and ask Claude to run it in a simulator."
    },
    {
     "level": "medium",
     "task": "Fix one mobile UI bug with the pane open."
    },
    {
     "level": "stretch",
     "task": "Ask Claude to check the same screen on the smallest and largest iPhone simulators and fix both."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/desktop-ios-simulator",
     "note": "Official guide: requirements, pane controls, troubleshooting."
    },
    {
     "url": "https://code.claude.com/docs/en/desktop",
     "note": "How to start and configure Desktop sessions."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Claude Code Desktop (macOS) mein iOS Simulator pane tumhari app ko chat ke bagal mein live dikhata hai. Jab Claude app build ya launch karta hai, pane khud khul jaata hai. Pehle Xcode mein chalao, screenshot lo, paste karo, samjhao, ab ye sab nahi. Claude khud app install karke tap karta hai aur screen padh ke apna change check karta hai, aur tum bhi element select karke chat mein point kar sakte ho. Abhi public beta hai, Xcode aur macOS 15+ chahiye."
 },
 {
  "id": "code-review",
  "track": "feature",
  "name": "/code-review before you push",
  "category": "verify",
  "level": 4,
  "hook": "Catch your own bugs before a teammate does.",
  "hook_hi": "Teammate se pehle khud apna bug pakdo.",
  "why": "/code-review checks your diff for correctness bugs at a chosen effort level and can apply fixes with --fix. It's a fresh pair of eyes that doesn't share your assumptions.",
  "example": {
   "before": "Push → reviewer finds a null check you missed.",
   "after": "/code-review high --fix → fixed before push."
  },
  "steps": [
   "Stage your work",
   "/code-review high",
   "Add --fix to apply, or --comment to post on the PR"
  ],
  "try_now": "/code-review high --fix",
  "challenge": "Run /code-review on your next branch before pushing and count findings.",
  "sources": [
   "https://code.claude.com/docs/en/code-review-local"
  ],
  "min_version": "2.1.147",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr",
   "big_changes",
   "fixup_chains"
  ],
  "uses": [
   "/code-review"
  ],
  "study": {
   "what": "/code-review is a built-in command that checks your branch's changes for correctness bugs and reports them in the chat. It works on any plan and runs in your own session. Add --fix to apply the findings, or --comment to post them on the GitHub pull request.",
   "why_it_works": "The session that wrote the code shares its own assumptions, so it misses its own mistakes. /code-review runs as a separate review with a fresh view of the diff. The effort level trades coverage for confidence: low shows only the surest findings; medium to max look wider. It follows your CLAUDE.md and REVIEW.md rules.",
   "how": [
    "1. Finish your change (committed or not).",
    "2. Run: /code-review high  — reviews your branch against origin's default branch plus uncommitted changes.",
    "3. Other targets: /code-review 1234 (a PR), /code-review main...my-feature, /code-review src/auth.",
    "4. Apply fixes: /code-review high --fix  — edits still go through your permission mode.",
    "5. Post on the PR: /code-review high 1234 --comment. Add --include-nits to see minor issues hidden by default on newer models."
   ],
   "walkthrough": [
    "Before: You push a 9-file change to the orders API. A teammate finds a missing null check on discount, and you push a fix the next day.",
    "During: On the next branch, before pushing, you run /code-review high.",
    "During: It reports two findings: an off-by-one in the pagination loop and an unhandled empty cart case.",
    "During: You read both, agree, and run /code-review high --fix. Claude applies the edits and you run the tests.",
    "During: You add one line to REVIEW.md: 'check pagination bounds', so future reviews look for it.",
    "After: The PR goes up clean; the reviewer approves without bug comments."
   ],
   "pitfalls": [
    {
     "mistake": "Using --fix without reading the findings.",
     "avoid": "Read each finding first; if one is wrong, fix by hand instead."
    },
    {
     "mistake": "Thinking it reviews already-pushed commits.",
     "avoid": "On some setups it compares to your upstream; pass main...my-feature to review the whole branch."
    },
    {
     "mistake": "Expecting style feedback.",
     "avoid": "It targets correctness bugs. Use /simplify for cleanups."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /code-review on your current branch and read the findings."
    },
    {
     "level": "medium",
     "task": "Run it before your next push and count the bugs it caught."
    },
    {
     "level": "stretch",
     "task": "Add a REVIEW.md with two team rules and see them used in the next review."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/code-review-local",
     "note": "Official guide: targets, flags, effort levels."
    },
    {
     "url": "https://code.claude.com/docs/en/code-review-customize",
     "note": "Write REVIEW.md rules that the review follows."
    }
   ],
   "minutes": 8
  },
  "study_hi": "/code-review built-in command hai jo tumhari branch ke changes mein correctness bugs dhoondhta hai. Jis session ne code likha, wo apni hi galti miss karta hai kyunki assumptions same hain. /code-review alag review ki tarah fresh nazar se diff dekhta hai. Effort level se tum choose karte ho: low matlab sirf pakke bugs, high ya max matlab wider search. --fix lagao toh fix bhi apply ho jaate hain, par pehle findings padhna."
 },
 {
  "id": "ultrareview",
  "track": "feature",
  "name": "Ultrareview: a fleet of cloud reviewers",
  "category": "verify",
  "level": 5,
  "hook": "Many reviewer agents check your PR and verify every bug they report.",
  "hook_hi": "Poori reviewer fleet — har bug verified.",
  "why": "/code-review ultra runs a deep multi-agent review in the cloud; each finding is reproduced and verified. Higher signal, fewer style nits.",
  "example": {
   "before": "A 40-file auth refactor gets a quick skim.",
   "after": "/code-review ultra 812 --post → verified bugs posted on the PR."
  },
  "steps": [
   "Open the PR",
   "/code-review ultra <PR number>",
   "Read verified findings; fix"
  ],
  "try_now": "/code-review ultra",
  "challenge": "Run ultrareview on your largest open PR.",
  "sources": [
   "https://code.claude.com/docs/en/ultrareview"
  ],
  "min_version": "2.1.111",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes",
   "git_pr"
  ],
  "uses": [
   "/ultrareview"
  ],
  "study": {
   "what": "Ultrareview is a deep, multi-agent code review that runs in Anthropic's cloud. You start it with /code-review ultra (or /ultrareview when available). Many reviewer agents look at your branch or PR, and every finding is reproduced and verified before you see it. It is a research preview.",
   "why_it_works": "One reviewer, human or AI, has limited attention on a 40-file diff. Many agents can each look deeply at different parts. The verify step removes guesses and style notes, so what reaches you is mostly real bugs. It runs in the cloud, so your terminal stays free.",
   "how": [
    "1. Sign in with a claude.ai account (/login); API-key sign-in does not work for ultrareview.",
    "2. Review your branch: /code-review ultra  — or add a note: /code-review ultra check my auth changes",
    "3. Review a GitHub PR: /code-review ultra 812  (run /web-setup first to connect GitHub).",
    "4. Confirm the launch dialog; it shows scope and your free runs or estimated cost.",
    "5. Optional: /code-review ultra 812 --post to post the findings as one comment from your GitHub account."
   ],
   "walkthrough": [
    "Before: A 40-file auth refactor gets a quick skim, and a session-expiry bug reaches staging.",
    "During: On the next risky PR, you run /code-review ultra 812.",
    "During: The dialog shows the scope and 'free runs left: 3'. You confirm and keep coding while it runs in the background.",
    "During: The results list three verified bugs, including a refresh token that is never revoked on logout, each with steps to reproduce.",
    "During: You fix them and run local /code-review high on the fix.",
    "After: The PR merges with no auth bugfix sessions the following week."
   ],
   "pitfalls": [
    {
     "mistake": "Using it on every small PR.",
     "avoid": "Save it for big or risky diffs: auth, payments, migrations. Use local /code-review for the rest."
    },
    {
     "mistake": "Not knowing the cost.",
     "avoid": "Pro, Max and Ultra get 3 one-time free runs; after that it bills usage credits, typically $5 to $25 per review."
    },
    {
     "mistake": "Running on a huge repo branch.",
     "avoid": "If the repo is too large to upload, push a draft PR and review by PR number."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Read the launch dialog for your current branch, then cancel."
    },
    {
     "level": "medium",
     "task": "Run ultrareview on your largest open PR."
    },
    {
     "level": "stretch",
     "task": "Compare its findings with a local /code-review max on the same PR."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/ultrareview",
     "note": "Official page: requirements, PR mode, pricing."
    },
    {
     "url": "https://code.claude.com/docs/en/code-review-local",
     "note": "Local /code-review for everyday diffs."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Ultrareview ek deep multi-agent code review hai jo Anthropic ke cloud mein chalta hai. /code-review ultra likho, aur bahut saare reviewer agents tumhari branch ya PR dekhte hain, aur har bug ko pehle reproduce karke verify karte hain. Bade 40-file diff pe ek reviewer ka dhyan limited hota hai, yahan har agent alag hissa gehraai se dekhta hai. Research preview hai; Pro, Max, Ultra pe 3 free runs, phir usage credits."
 },
 {
  "id": "eval-builder",
  "track": "feature",
  "name": "/eval-builder: test your reviewer on your own past bugs",
  "category": "latest",
  "level": 5,
  "hook": "Find which of your past bugs the reviewer would've caught, then teach it.",
  "hook_hi": "Purane bugs se reviewer ko sikhao.",
  "why": "/eval-builder finds old PRs that introduced bugs you later fixed and checks if /code-review catches them. Add a REVIEW.md rule for misses and re-test.",
  "example": {
   "before": "Review misses the same off-by-one class twice.",
   "after": "REVIEW.md rule 'check pagination bounds' — eval shows it now catches 3 of 3."
  },
  "steps": [
   "/eval-builder",
   "Let it build the past-bugs test set",
   "Add a REVIEW.md rule and run again"
  ],
  "try_now": "/eval-builder",
  "challenge": "Run it on one repo and add one REVIEW.md rule.",
  "sources": [
   "https://code.claude.com/docs/en/eval-builder",
   "https://code.claude.com/docs/en/code-review-local"
  ],
  "min_version": "2.1.347",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "bugfix_work",
   "git_pr"
  ],
  "uses": [
   "/eval-builder"
  ],
  "study": {
   "what": "/eval-builder tests /code-review on your own repository's history. It finds old pull requests that introduced a bug you later fixed, runs /code-review on them as they were at merge, and shows which bugs it caught. Then you add REVIEW.md rules for the misses and test again. It is in public beta.",
   "why_it_works": "A reviewer is only useful if it catches your kind of bugs. General benchmarks do not tell you that; your own past bugs do. The eval gives two numbers: recall (how many known bugs were caught) and noise (comments on healthy PRs). So you can prove a REVIEW.md rule helps, instead of guessing.",
   "how": [
    "1. Requirements: Claude subscription (no API key), Claude Code v2.1.346 or later, telemetry on, a full git clone with bugfix history, and a session model other than Claude Opus 5.",
    "2. At the repo root run: /eval-builder",
    "3. Tell Claude where incidents are recorded, or let it use git history. Check each PR it finds really introduced the bug, then save the set to .claude/code-review/eval/.",
    "4. Approve the eval run (by default each PR is reviewed three times at high effort) and read recall and noise.",
    "5. Add a REVIEW.md rule for a missed bug class and run /eval-builder again to compare. Aim to grow the set to 20+ bug PRs for steady scores."
   ],
   "walkthrough": [
    "Before: Two off-by-one pagination bugs reached production this year, even though /code-review ran on both PRs.",
    "During: You run /eval-builder; Claude finds 3 bug-introducing PRs and 3 healthy ones from git history.",
    "During: You confirm the descriptions and save the set.",
    "During: The eval shows recall 1 of 3; both pagination bugs were missed.",
    "During: You add to REVIEW.md: 'Check loop and slice bounds in pagination code; flag off-by-one risks as important.' You run again: 3 of 3, noise unchanged.",
    "After: You merge the REVIEW.md change with the eval result in the PR description."
   ],
   "pitfalls": [
    {
     "mistake": "Trusting scores from 3 PRs.",
     "avoid": "Grow the set toward 20 bug PRs before comparing rule changes."
    },
    {
     "mistake": "Ignoring cost.",
     "avoid": "Building and running evals use your usage; Claude shows the run's cost limit first."
    },
    {
     "mistake": "Running with an API key set.",
     "avoid": "Unset ANTHROPIC_API_KEY; it needs a subscription login."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /eval-builder and build a first test set of 3 bug PRs."
    },
    {
     "level": "medium",
     "task": "Run one eval and read which bug was missed and why."
    },
    {
     "level": "stretch",
     "task": "Add one REVIEW.md rule and show recall go up without more noise."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/eval-builder",
     "note": "Official guide: test sets, scores, tuning."
    },
    {
     "url": "https://code.claude.com/docs/en/code-review-customize",
     "note": "How to write REVIEW.md rules."
    },
    {
     "url": "https://code.claude.com/docs/en/code-review-local",
     "note": "The /code-review command being tested."
    }
   ],
   "minutes": 12
  },
  "study_hi": "/eval-builder tumhari repo ki history pe /code-review ko test karta hai. Ye purane PRs dhoondhta hai jinhone bug daala tha jo baad mein fix hua, unpe review chalata hai, aur batata hai kaunse bugs pakde gaye. Reviewer tabhi kaam ka hai jab tumhare type ke bugs pakde, aur ye tumhare apne purane bugs se hi pata chalta hai. Do number milte hain: recall aur noise. Phir REVIEW.md mein rule add karo aur dobara chala ke proof dekho."
 },
 {
  "id": "security",
  "track": "feature",
  "name": "Security that runs while you code",
  "category": "verify",
  "level": 4,
  "hook": "Claude checks its own code for injection and unsafe calls as it writes.",
  "hook_hi": "Code likhte waqt hi security check.",
  "why": "The official security-guidance plugin reviews Claude's edits for common vulnerabilities and fixes them in the same session. /security-review checks a whole branch.",
  "example": {
   "before": "A raw SQL string slips into a PR.",
   "after": "The plugin flags it mid-session and switches to a parameterised query."
  },
  "steps": [
   "claude plugin install security-guidance@claude-plugins-official --scope project",
   "Code as usual",
   "Run /security-review before a PR"
  ],
  "try_now": "/security-review",
  "challenge": "Run /security-review on your current branch.",
  "sources": [
   "https://code.claude.com/docs/en/security-guidance",
   "https://code.claude.com/docs/en/commands"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr"
  ],
  "uses": [
   "/security-review"
  ],
  "study": {
   "what": "The security-guidance plugin makes Claude review its own code changes for common vulnerabilities while it works, and fix them in the same session. It catches things like injection, unsafe deserialization and unsafe DOM APIs. The built-in /security-review command checks your whole branch diff before a PR.",
   "why_it_works": "Security bugs are cheapest to fix at the moment they are written. The plugin runs automatically as hooks, so you do not need to remember to ask. You can add your own threat model in plain language, and the reviewer reads it with its built-in checklist. /security-review gives a second, focused pass on the full diff.",
   "how": [
    "1. Install: /plugin install security-guidance@claude-plugins-official  (choose user scope to have it everywhere). For a team, each teammate runs: claude plugin install security-guidance@claude-plugins-official --scope project",
    "2. Code as usual; the plugin reviews edits automatically. It is available on all plans.",
    "3. Optional: write .claude/claude-security-guidance.md with your own rules, for example 'all SQL must use parameters'.",
    "4. Before a PR run: /security-review  (needs an origin remote; it reviews your branch against the default branch).",
    "5. For hard rules, pair it with a blocking hook or a CI check; the plugin's guidance is advice, not a guardrail."
   ],
   "walkthrough": [
    "Before: A raw SQL string with user input slipped into a PR last month; a teammate caught it in review.",
    "During: You install security-guidance and ask Claude to add a 'search orders by customer name' endpoint.",
    "During: Claude first builds the query with string joining; the plugin flags SQL injection mid-session.",
    "During: Claude switches to a parameterized query and adds a test with a name containing a quote.",
    "During: Before the PR you run /security-review; it reports no new issues and notes the input length is not limited. You add a limit.",
    "After: The PR reaches review with no security comments."
   ],
   "pitfalls": [
    {
     "mistake": "Thinking the plugin blocks every bad write.",
     "avoid": "It surfaces findings for Claude to fix. Use a hook or CI for hard enforcement."
    },
    {
     "mistake": "Skipping /security-review because the plugin is on.",
     "avoid": "Run both: one while coding, one on the full diff."
    },
    {
     "mistake": "Writing rules that say 'ignore X'.",
     "avoid": "Custom guidance only adds checks; it cannot hide findings."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /security-review on your current branch."
    },
    {
     "level": "medium",
     "task": "Install the plugin and build one endpoint that takes user input."
    },
    {
     "level": "stretch",
     "task": "Write a .claude/claude-security-guidance.md with three rules from your threat model."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/security-guidance",
     "note": "Official plugin page: install, rules, limits."
    },
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "Reference entry for /security-review."
    },
    {
     "url": "https://owasp.org/www-project-top-ten/",
     "note": "The most common web security risks, explained."
    }
   ],
   "minutes": 10
  },
  "study_hi": "security-guidance plugin Claude ko apna hi code check karwata hai jab wo likh raha hota hai, jaise SQL injection ya unsafe DOM code, aur usi session mein fix karwata hai. Security bug sabse sasta tab fix hota hai jab wo likha ja raha ho. Plugin hooks se khud chalta hai, yaad rakhne ki zarurat nahi. PR se pehle /security-review poore branch diff pe dusra check karta hai. Hard rule chahiye toh hook ya CI saath mein lagao."
 },
 {
  "id": "claude-security",
  "track": "feature",
  "name": "Claude Security: a multi-agent vuln scan",
  "category": "verify",
  "level": 5,
  "hook": "Agents map your app, hunt vulnerabilities, and verify each one.",
  "hook_hi": "Launch se pehle poora security scan, saboot ke saath.",
  "why": "The Claude Security plugin scans a repo or just your branch, then turns chosen findings into patches you review. It can also run in GitHub Actions on PRs.",
  "example": {
   "before": "No security pass before launch.",
   "after": "/claude-security scan my branch at high → 2 verified findings with patches."
  },
  "steps": [
   "/plugin marketplace add anthropics/claude-plugins-official",
   "Install claude-security",
   "/claude-security scan my branch"
  ],
  "try_now": "/claude-security scan my branch",
  "challenge": "Scan your branch and apply one patch.",
  "sources": [
   "https://code.claude.com/docs/en/claude-security"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr",
   "big_changes"
  ],
  "uses": [
   "/claude-security"
  ],
  "study": {
   "what": "Claude Security is a plugin that runs a multi-agent vulnerability scan inside Claude Code. Agents map your architecture, hunt for vulnerabilities, and independently verify every finding before writing a report. You can scan the whole repo or only your branch, then turn chosen findings into patches you review and apply yourself.",
   "why_it_works": "One pass by one model misses things and also reports false alarms. Here the work is split: mapping, hunting and checking are done by different agents, and each finding is verified separately. Patches are never applied automatically, so you stay in control. It can also run in GitHub Actions on pull requests.",
   "how": [
    "1. Needs a paid plan, API access or a supported cloud provider (on Pro, turn on Dynamic workflows in /config), plus git for change scans.",
    "2. Install: /plugin install claude-security@claude-plugins-official  (if the marketplace is missing: /plugin marketplace add anthropics/claude-plugins-official).",
    "3. Scan: /claude-security and pick Scan codebase, or type /claude-security scan my branch at high",
    "4. Read the report written to a timestamped folder; follow progress with /workflows.",
    "5. Run /claude-security again, pick Suggest patches, choose findings, then apply each patch yourself with git apply in its own PR."
   ],
   "walkthrough": [
    "Before: Your team plans to launch a file-sharing app next week. No one has done a security pass.",
    "During: You install the plugin, commit your work, and run /claude-security scan my branch at high.",
    "During: The live view shows agents mapping the upload and auth code, then hunting.",
    "During: The report has 2 verified findings: a path traversal in the download route, and a missing ownership check on delete.",
    "During: You choose Suggest patches for both; each patch comes with a note. You read them and git apply each in its own PR.",
    "After: Both fixes ship before launch, with tests the patches added."
   ],
   "pitfalls": [
    {
     "mistake": "Scanning a big repo at high effort without thinking of cost.",
     "avoid": "Start with low or a smaller area; cost grows with repo size, effort and model."
    },
    {
     "mistake": "Leaving uncommitted changes when you want patches.",
     "avoid": "Commit or git stash -u before the scan."
    },
    {
     "mistake": "Scanning code you do not own.",
     "avoid": "Only scan code you own or have permission to test."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install the plugin and open the /claude-security menu."
    },
    {
     "level": "medium",
     "task": "Scan your branch at low and read the report."
    },
    {
     "level": "stretch",
     "task": "Apply one suggested patch in its own PR, or set up the GitHub Actions job for PR scans."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/claude-security",
     "note": "Official guide: scan, effort, patches, CI."
    },
    {
     "url": "https://owasp.org/www-project-top-ten/",
     "note": "Understand the classes of bugs the scan finds."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Claude Security ek plugin hai jo Claude Code ke andar multi-agent vulnerability scan chalata hai. Kuch agents architecture map karte hain, kuch bugs dhoondhte hain, aur alag agents har finding ko verify karte hain. Ek hi model ka ek pass cheezein miss bhi karta hai aur false alarm bhi deta hai, yahan kaam baant diya gaya hai. Patches kabhi khud apply nahi hote, tum padh ke git apply karte ho. Launch se pehle ek scan zaroor."
 },
 {
  "id": "tests-first",
  "track": "feature",
  "name": "Tests first, then code",
  "category": "verify",
  "level": 3,
  "hook": "Make Claude write a failing test first; then it can't fake 'done'.",
  "hook_hi": "Pehle failing test, phir code — 'done' ka jhooth nahi chalega.",
  "why": "When the test exists first, Claude has a target it can check by itself. This is Anthropic's top tip: give Claude a way to verify its work.",
  "example": {
   "before": "'add discount codes' → works? maybe.",
   "after": "'write failing tests for discount codes (expired, 100%, stacked), then make them pass'"
  },
  "steps": [
   "Ask for tests only, and confirm they fail",
   "Then ask for the code",
   "Don't let it edit the tests"
  ],
  "try_now": "Write failing tests for this first and show me they fail; don't write the implementation yet",
  "challenge": "Do your next bugfix test-first.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices",
   "https://github.com/obra/superpowers"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "bugfix_work",
   "fixup_chains"
  ],
  "uses": [
   "Bash:test"
  ],
  "study": {
   "what": "Ask Claude to write failing tests for the behavior first, confirm they fail, and only then write the code that makes them pass. The tests become a clear, checkable definition of 'done' before any implementation exists.",
   "why_it_works": "Anthropic's Claude Code best practices say the most useful thing you can do is give Claude a check to run. A failing test is that check: Claude can run it again and again without you. Writing the test first also forces the edge cases into the open (expired code, 100% discount), and stops Claude from writing tests that only match the code it already wrote.",
   "how": [
    "1. Describe the behavior and the edge cases in your prompt.",
    "2. Ask: 'Write failing tests for this first and show me they fail. Do not write the implementation yet.'",
    "3. Read the tests. Add or fix cases now; this is the cheapest moment.",
    "4. Then: 'Now write the code to make these tests pass. Do not change the tests.'",
    "5. For bugs: 'Write a failing test that reproduces the bug, then fix it.'"
   ],
   "walkthrough": [
    "Before: 'Add discount codes' gives code that looks right; two days later a 100% code makes the total negative.",
    "During: You ask for failing tests only: valid code, expired code, 100% code, two stacked codes, unknown code.",
    "During: Claude writes 5 tests and runs them; all fail because applyDiscount does not exist yet.",
    "During: You notice no test for lowercase codes and ask for one more.",
    "During: You say 'now make them pass, don't edit the tests'. Claude writes the code; the 100% case fails first, it adds a floor at zero, and all 6 pass.",
    "After: The tests stay in the repo and guard the feature in CI."
   ],
   "pitfalls": [
    {
     "mistake": "Letting Claude edit the tests to make them pass.",
     "avoid": "Say 'do not change the tests' and check the diff of test files."
    },
    {
     "mistake": "Skipping the 'show me they fail' step.",
     "avoid": "A test that passes before the code exists tests nothing."
    },
    {
     "mistake": "Tests that check internals instead of behavior.",
     "avoid": "Test inputs and outputs the user cares about."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Do your next small bugfix with a failing reproduction test first."
    },
    {
     "level": "medium",
     "task": "Build one small feature fully test-first with at least 4 edge cases."
    },
    {
     "level": "stretch",
     "task": "Add a Stop hook that runs these tests so Claude cannot finish while they fail."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Anthropic's guide; 'give Claude a check to run'."
    },
    {
     "url": "https://github.com/obra/superpowers",
     "note": "Popular skills pack with a strict test-driven-development skill."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Pehle Claude se failing tests likhwao, confirm karo ki fail ho rahe hain, phir code likhwao jo unhe pass kare. Anthropic ki best practices kehti hain ki Claude ko check karne ka tareeka do, aur failing test wahi check hai jo Claude baar baar khud chala sakta hai. Test pehle likhne se edge cases bhi saamne aa jaate hain, aur Claude aise tests nahi likh pata jo bas uske code se match karte hon. Bas bolo 'tests mat badalna'."
 },
 {
  "id": "interview-spec",
  "track": "feature",
  "name": "Let Claude interview you first",
  "category": "context",
  "level": 3,
  "hook": "For a big feature, Claude asks you the questions, then writes the spec.",
  "hook_hi": "Pehle Claude sawaal poochega, phir spec likhega.",
  "why": "Ask Claude to interview you until it understands, write SPEC.md, then build it in a fresh session. Fewer wrong guesses and a clean context for the build.",
  "example": {
   "before": "'add teams to the app' → 30 turns of corrections.",
   "after": "'interview me about team accounts until you're sure, then write SPEC.md' → new session: 'build SPEC.md'"
  },
  "steps": [
   "Ask to be interviewed (AskUserQuestion)",
   "Have it write SPEC.md",
   "/clear and build from the spec"
  ],
  "try_now": "I want to add team accounts. Interview me with questions until you're confident, then write SPEC.md. Don't code yet.",
  "challenge": "Spec one feature this way and count fixups.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices",
   "https://www.anthropic.com/engineering/claude-code-best-practices"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "short_prompts",
   "no_plan_big"
  ],
  "uses": [
   "AskUserQuestion"
  ],
  "study": {
   "what": "For a big or unclear feature, ask Claude to interview you first. It asks multiple-choice questions about the parts you have not decided, keeps asking until it could write a spec, then writes SPEC.md. You build from that spec in a fresh session.",
   "why_it_works": "Short prompts like 'add teams' leave many decisions open, and Claude fills them with guesses you later correct one by one. The interview moves those decisions to the start, when changes are cheap. The fresh session starts with a clean context and a written definition of done. Anthropic's best practices recommend exactly this flow, and SPEC.md is also what a reviewer can check against later.",
   "how": [
    "1. Prompt: 'I want to add team accounts. Interview me until you could write the spec, then write it to SPEC.md. Don't code yet.'",
    "2. Answer the questions Claude asks (it uses multiple-choice questions). Say 'not sure, suggest' when you do not know.",
    "3. Read SPEC.md. Fix anything wrong and add what is out of scope.",
    "4. Run /clear (or start a new session) and prompt: 'Build the feature in SPEC.md. Write tests for each requirement.'",
    "5. At the end: 'Use a subagent to review the diff against SPEC.md and report gaps.'"
   ],
   "walkthrough": [
    "Before: 'add teams to the app' led to 30 turns of 'no, owners can't be removed', 'invites should expire'.",
    "During: You ask Claude to interview you about team accounts before coding.",
    "During: It asks: one owner or many? invite by email or link? what happens to a user's data when they leave? per-seat billing or not?",
    "During: You answer 9 questions; for two you pick Claude's suggestion. It writes SPEC.md with roles, invite rules, edge cases and an out-of-scope list.",
    "During: You /clear and say 'build SPEC.md with tests for each requirement'.",
    "After: The build takes 6 turns, and the subagent review against SPEC.md finds one missing case, fixed in a minute."
   ],
   "pitfalls": [
    {
     "mistake": "Letting Claude start coding during the interview.",
     "avoid": "Say 'Don't code yet' clearly in the first prompt."
    },
    {
     "mistake": "Building in the same long chat.",
     "avoid": "/clear or start a new session so the build has a clean context."
    },
    {
     "mistake": "Not reading SPEC.md.",
     "avoid": "Spend 3 minutes on it; a wrong spec builds the wrong thing fast."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Get interviewed about a small feature and read the SPEC.md."
    },
    {
     "level": "medium",
     "task": "Spec one real feature this way and count fixups during the build."
    },
    {
     "level": "stretch",
     "task": "Add a review step where a subagent checks the diff against SPEC.md."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "'Brainstorm with Claude first' and the SPEC.md flow."
    },
    {
     "url": "https://www.anthropic.com/engineering/claude-code-best-practices",
     "note": "Anthropic's engineering post on agentic coding habits."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Bada ya unclear feature ho toh pehle Claude se bolo ki tumhara interview le. Wo multiple-choice sawaal poochta hai jo tumne decide nahi kiye, aur jab sab clear ho jaaye toh SPEC.md likhta hai. 'add teams' jaise chhote prompt mein bahut decisions khule rehte hain, aur Claude guess karta hai jo baad mein ek-ek karke sudharna padta hai. Interview ye decisions shuru mein le aata hai. Phir /clear karke fresh session mein SPEC.md se build karo."
 },
 {
  "id": "rules-imports",
  "track": "feature",
  "name": "Path-scoped rules and @imports",
  "category": "context",
  "level": 4,
  "hook": "Rules for /api load only when Claude works in /api.",
  "hook_hi": "Rules sirf wahan jahan zaroorat — context halka.",
  "why": "CLAUDE.md can import files with @path, and .claude/rules/ files can apply only to certain paths. Context stays small and the right rules show up at the right time.",
  "example": {
   "before": "A 400-line CLAUDE.md with frontend, backend and infra rules.",
   "after": ".claude/rules/api.md (paths: src/api/**) + a 60-line CLAUDE.md."
  },
  "steps": [
   "Move area rules into .claude/rules/<area>.md",
   "Add a paths: list at the top",
   "Keep CLAUDE.md under ~200 lines"
  ],
  "try_now": "Split my CLAUDE.md into .claude/rules files scoped to the folders they apply to",
  "challenge": "Move one section of CLAUDE.md into a scoped rule.",
  "sources": [
   "https://code.claude.com/docs/en/memory",
   "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents"
  ],
  "min_version": "2.0.64",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "many_corrections",
   "repeated_asks"
  ],
  "uses": [
   "claude-md"
  ],
  "study": {
   "what": "You can split one big CLAUDE.md into small rule files in .claude/rules/. A rule file with a `paths:` list at the top loads only when Claude reads or edits a matching file. CLAUDE.md can also pull in other files with `@path/to/file`.",
   "why_it_works": "Everything in context competes for the model's attention. The docs say a CLAUDE.md over about 200 lines costs more context and Claude follows it less well. A path-scoped rule stays out of context until Claude touches a matching file, so the right rule arrives at the right time. Note: @imports help you organize, but they do not save context, because imported files load together with CLAUDE.md.",
   "how": [
    "1. Run `wc -l CLAUDE.md` and list the sections that apply to only one folder.",
    "2. Create `.claude/rules/api.md` and move the API section into it.",
    "3. Add frontmatter at the top: `---` / `paths:` / `  - \"src/api/**/*.ts\"` / `---`.",
    "4. Keep shared, always-needed rules in CLAUDE.md. Aim for under 200 lines.",
    "5. Or ask Claude: `Split my CLAUDE.md into .claude/rules files scoped to the folders they apply to. Show me the plan first.`"
   ],
   "walkthrough": [
    "Before: CLAUDE.md is 420 lines: React rules, API rules, Terraform rules, all loaded in every session.",
    "During: You ask Claude to split it. It proposes three files: frontend.md (src/web/**), api.md (src/api/**), infra.md (infra/**).",
    "During: You check each `paths:` glob against real folders with `ls src/api`.",
    "During: CLAUDE.md keeps only build commands, test commands and team style. It is now 70 lines.",
    "During: You start a fresh session and ask Claude to fix a bug in src/api/orders.ts.",
    "After: /context shows api.md loaded after Claude read orders.ts; frontend.md and infra.md never loaded."
   ],
   "pitfalls": [
    {
     "mistake": "Using @imports to 'save context'.",
     "avoid": "Imports load with CLAUDE.md. Use `paths:` rules when you want a rule to load only sometimes."
    },
    {
     "mistake": "A glob that matches nothing, like `api/**` when code is in `src/api/`.",
     "avoid": "Copy the real path from your file tree and test it once with /context."
    },
    {
     "mistake": "Expecting a path rule to apply when Claude edits with `sed -i`.",
     "avoid": "The docs say shell edits do not trigger path rules. Keep critical rules in an always-loaded file."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Move one folder-specific section of CLAUDE.md into a scoped rule."
    },
    {
     "level": "medium",
     "task": "Split CLAUDE.md into 3 rule files and get it under 200 lines."
    },
    {
     "level": "stretch",
     "task": "Put personal rules in ~/.claude/rules/ so they follow you to every project, and run /doctor prompt-audit on the result."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/memory",
     "note": "Official guide: CLAUDE.md, imports, .claude/rules and paths."
    },
    {
     "url": "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents",
     "note": "Why smaller, focused context gives better answers."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Ek bada CLAUDE.md har session mein poora load hota hai, chahe aadhe rules kaam ke na ho. .claude/rules/ mein chhoti files banao aur upar `paths:` likho — woh rule tabhi load hoga jab Claude us folder ki file chhuega. Docs bolte hain 200 lines se upar CLAUDE.md ho to Claude usse kam follow karta hai. Dhyan rahe, @import sirf organize karta hai, context nahi bachata."
 },
 {
  "id": "auto-memory",
  "track": "feature",
  "name": "Auto memory that learns your project",
  "category": "context",
  "level": 3,
  "hook": "Claude remembers what it learned yesterday, without you writing it down.",
  "hook_hi": "Kal jo seekha, Claude aaj bhi yaad rakhega.",
  "why": "Auto memory lets Claude save useful facts (commands, quirks, decisions) across sessions. /memory lets you see and edit what it kept.",
  "example": {
   "before": "Every new chat: 'we use pnpm, not npm'.",
   "after": "Claude saved it once; new chats just use pnpm."
  },
  "steps": [
   "/memory to see auto memory",
   "Say 'remember that …' for key facts",
   "Prune it when it grows"
  ],
  "try_now": "/memory",
  "challenge": "Open /memory, delete one wrong fact, add one right one.",
  "sources": [
   "https://code.claude.com/docs/en/memory",
   "https://www.anthropic.com/research/components-of-agent-memory"
  ],
  "min_version": "2.1.59",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [
   "/memory"
  ],
  "study": {
   "what": "Auto memory lets Claude save short notes for itself across sessions: your preferences, your corrections, project decisions, and where to find things. It is on by default in local sessions. `/memory` lets you see, edit and turn it on or off.",
   "why_it_works": "Every session starts with an empty context window, so without memory you repeat yourself. With auto memory, Claude writes notes to ~/.claude/projects/<project>/memory/, and the first 200 lines or 25KB of MEMORY.md load at the start of each session. Claude skips things it can read from the code itself, so the notes stay about you and your decisions. It is context, not a rule engine: to block an action for sure, use a hook.",
   "how": [
    "1. Run `/memory` and check that auto memory is on.",
    "2. When you correct Claude, say it clearly: `Remember that we use pnpm, not npm.`",
    "3. Open the memory folder from /memory and read MEMORY.md and the topic files.",
    "4. Delete notes that are wrong or old; edit vague ones to be specific.",
    "5. Put team-wide rules in CLAUDE.md instead; memory is personal to your machine."
   ],
   "walkthrough": [
    "Before: In each new chat you type 'we use pnpm, tests are in vitest, don't touch legacy/'.",
    "During: In one session you say: 'Remember that we use pnpm and vitest.'",
    "During: Claude saves a feedback note and adds one line to MEMORY.md.",
    "During: Next day, a fresh session. You type 'run the tests'.",
    "During: Claude runs `pnpm vitest` without asking which tool to use.",
    "After: You open /memory, see an old note about a removed folder, and delete it."
   ],
   "pitfalls": [
    {
     "mistake": "Never looking at what Claude saved.",
     "avoid": "Open /memory once a week and prune wrong or old notes."
    },
    {
     "mistake": "Putting team rules only in your personal memory.",
     "avoid": "Team rules go in a committed CLAUDE.md so everyone gets them."
    },
    {
     "mistake": "Treating memory as a hard rule.",
     "avoid": "Memory is context. For 'never do X', use a PreToolUse hook or a deny permission."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /memory and read every note Claude has saved for this project."
    },
    {
     "level": "medium",
     "task": "Delete one wrong note and add one useful fact with 'remember that…'."
    },
    {
     "level": "stretch",
     "task": "After a week, compare your first prompts: count how often you still re-explain the same thing."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/memory",
     "note": "Official guide: how auto memory saves, loads and is edited."
    },
    {
     "url": "https://www.anthropic.com/research/components-of-agent-memory",
     "note": "Background on how agent memory is designed."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Auto memory matlab Claude khud apne liye notes likhta hai — tumhari pasand, tumhare corrections, project ke decisions. Har naye session mein MEMORY.md ki pehli 200 lines (ya 25KB) load hoti hain, isliye 'hum pnpm use karte hain' baar-baar nahi bolna padta. /memory se dekh sakte ho kya save hua aur galat cheez delete kar sakte ho. Yeh sirf context hai, pakka rule nahi — pakka rokna ho to hook lagao."
 },
 {
  "id": "context-diet",
  "track": "feature",
  "name": "/context and /skill-doctor diet",
  "category": "context",
  "level": 3,
  "hook": "See what's eating your context and cut it.",
  "hook_hi": "Context kaun kha raha hai — dekho aur kaato.",
  "why": "/context shows a colored grid of what fills the window with tips; /skill-doctor shows which skills cost context but never get used. Smaller context means faster, sharper answers.",
  "example": {
   "before": "A fresh chat already 30% full.",
   "after": "/context shows 3 unused MCP servers; you disable them; fresh chat at 8%."
  },
  "steps": [
   "/context",
   "/skill-doctor",
   "Disable what you don't use"
  ],
  "try_now": "/context",
  "challenge": "Cut your fresh-session context by a third.",
  "sources": [
   "https://code.claude.com/docs/en/context-window",
   "https://code.claude.com/docs/en/commands"
  ],
  "min_version": "2.1.261",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "long_chats"
  ],
  "uses": [
   "/context",
   "/skill-doctor"
  ],
  "study": {
   "what": "`/context` shows a colored grid of what fills your context window: system prompt, CLAUDE.md, memory, MCP tool names, skills, and the chat. `/skill-doctor` shows what each skill costs in context and how often you actually use it. Together they show you what to cut.",
   "why_it_works": "The model reads everything in context on every turn. Unused skills and stale instructions cost tokens and attention before you type a word. When you remove what you never use, there is more room for your real work, sessions last longer before compaction, and answers stay focused. Measuring first means you cut the right thing, not guess.",
   "how": [
    "1. Start a fresh session and run `/context` before typing anything.",
    "2. Note the biggest blocks: CLAUDE.md, memory, skills, MCP tools.",
    "3. Run `/skill-doctor` to see skills that cost context but are never used (needs v2.1.252+ and feature-flag fetching).",
    "4. Turn off unused skills or plugins in `/plugin`; trim CLAUDE.md or move parts into path-scoped rules.",
    "5. Run `/context` again in a fresh session and compare."
   ],
   "walkthrough": [
    "Before: A fresh session already shows a large share of context used before your first prompt.",
    "During: `/context` shows skill descriptions and a long CLAUDE.md as the two biggest blocks.",
    "During: `/skill-doctor` lists 9 skills from two plugins you installed months ago and never used.",
    "During: You disable those two plugins in /plugin and move 150 lines of CLAUDE.md into .claude/rules/.",
    "During: You start a new session and run /context again.",
    "After: The startup block is much smaller; long sessions reach auto-compact later."
   ],
   "pitfalls": [
    {
     "mistake": "Cutting things blindly without measuring.",
     "avoid": "Always run /context before and after, so you know the change helped."
    },
    {
     "mistake": "Turning off a skill your team needs.",
     "avoid": "Check /skill-doctor usage counts; remove only never-used ones, and tell the team for shared plugins."
    },
    {
     "mistake": "Only checking once.",
     "avoid": "New plugins and notes add up. Repeat the check every month."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /context in a fresh session and write down the top three blocks."
    },
    {
     "level": "medium",
     "task": "Run /skill-doctor and turn off two skills you never use."
    },
    {
     "level": "stretch",
     "task": "Cut your fresh-session context by one third and keep it there for two weeks."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/context-window",
     "note": "What loads into context and when, with a live example."
    },
    {
     "url": "https://code.claude.com/docs/en/skills",
     "note": "The 'Find unused skills' section explains /skill-doctor."
    },
    {
     "url": "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents",
     "note": "Why less, better context gives sharper answers."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Context window mein kya bhara hai, yeh /context ek colored grid mein dikhata hai — CLAUDE.md, memory, skills, MCP tools sab. /skill-doctor batata hai kaunsi skill jagah le rahi hai par kabhi use nahi hui. Jo use nahi karte, band kar do — model ko har turn kam padhna padega, jawab zyada focused aayenge aur session lamba chalega. Pehle naapo, phir kaato."
 },
 {
  "id": "btw",
  "track": "feature",
  "name": "/btw side questions",
  "category": "context",
  "level": 3,
  "hook": "Ask a quick side question without polluting your main chat.",
  "hook_hi": "Beech ka chhota sawaal — main chat ganda kiye bina.",
  "why": "/btw answers a question about the session without adding it to the conversation. Your main task stays focused.",
  "example": {
   "before": "Mid-refactor: 'wait, what does this regex do?' — now in context forever.",
   "after": "/btw what does that regex do?"
  },
  "steps": [
   "Type /btw <question>",
   "Read the answer",
   "Carry on with the main task"
  ],
  "try_now": "/btw what file did you change last and why?",
  "challenge": "Use /btw for all side questions in your next long session.",
  "sources": [
   "https://code.claude.com/docs/en/commands",
   "https://code.claude.com/docs/en/interactive-mode"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "long_chats"
  ],
  "uses": [
   "/btw"
  ],
  "study": {
   "what": "`/btw <question>` asks a quick side question about your current session without adding it to the conversation history. The answer appears in an overlay that you dismiss with Space, Enter or Escape.",
   "why_it_works": "Every message you send stays in context and pulls attention away from the main task. /btw sees the whole conversation so far, but its question and answer are not added to it, so your main thread stays clean. It has no tool access, so it answers only from what is already in context. It can even run while Claude is still working, and it is cheap while the prompt cache is warm.",
   "how": [
    "1. In the middle of a task, type `/btw what does that regex in parser.ts match?`",
    "2. Read the answer in the overlay. Use Up/Down to scroll.",
    "3. Press Space, Enter or Escape to go back to your main task.",
    "4. Need follow-up? Ask another `/btw`. Need tools? Press `f` to fork it into a background subagent.",
    "5. Run `/btw` with no question to reopen the last answer."
   ],
   "walkthrough": [
    "Before: Claude is halfway through a 12-file refactor of the payment module.",
    "During: You wonder why it renamed `amt` to `amountMinor`.",
    "During: You type `/btw why did you rename amt to amountMinor?` while Claude keeps working.",
    "During: The overlay explains: amounts are stored in paise, so the name now shows the unit.",
    "During: You press Escape; the refactor continues untouched.",
    "After: The main conversation has no extra side-chat, so Claude stays focused on the refactor."
   ],
   "pitfalls": [
    {
     "mistake": "Asking /btw to read a new file or run a command.",
     "avoid": "It has no tools. Ask in the main chat, or press `f` to fork with tools."
    },
    {
     "mistake": "Giving real instructions through /btw.",
     "avoid": "Nothing from /btw enters the main task. Type instructions in the normal prompt."
    },
    {
     "mistake": "Asking long multi-step questions.",
     "avoid": "/btw gives one answer. Keep it to short, factual questions."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Use /btw once to ask which file Claude changed last and why."
    },
    {
     "level": "medium",
     "task": "In your next long session, send every side question through /btw."
    },
    {
     "level": "stretch",
     "task": "Use /btw while Claude is working, then press `f` once to fork a question into a background subagent."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/interactive-mode",
     "note": "Section 'Side questions with /btw': keys, limits, cost."
    },
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "Full list of built-in commands."
    }
   ],
   "minutes": 5
  },
  "study_hi": "Bada kaam chal raha hai aur beech mein chhota sawaal aa gaya? /btw likh ke pucho. Claude poori conversation dekh ke jawab deta hai, par woh sawaal-jawab main chat mein add nahi hota, isliye main kaam ka focus kharab nahi hota. Isme tools nahi hote, sirf jo already context mein hai usi se jawab milta hai. Claude kaam kar raha ho tab bhi chala sakte ho."
 },
 {
  "id": "branch",
  "track": "feature",
  "name": "/branch: try plan B safely",
  "category": "context",
  "level": 3,
  "hook": "Try another approach without losing the one that almost worked.",
  "hook_hi": "Plan B try karo, Plan A khoye bina.",
  "why": "/branch splits the conversation at this point; you can come back to the original with /resume. Perfect for 'what if we did it differently'.",
  "example": {
   "before": "Redis approach half-done; trying Postgres means losing it.",
   "after": "/branch postgres-try → compare, keep the winner."
  },
  "steps": [
   "/branch <name>",
   "Explore the new direction",
   "/resume to go back"
  ],
  "try_now": "/branch try-another-approach",
  "challenge": "Branch once when unsure between two designs.",
  "sources": [
   "https://code.claude.com/docs/en/commands",
   "https://code.claude.com/docs/en/sessions"
  ],
  "min_version": "2.1.77",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "many_corrections"
  ],
  "uses": [
   "/branch",
   "/rewind"
  ],
  "study": {
   "what": "`/branch [name]` makes a copy of the conversation at this point and switches you into it. The original stays saved, and you can return to it with `/resume`. Use it to try a different approach without losing the one you have.",
   "why_it_works": "When you change direction inside one conversation, the old attempt is mixed with the new one and is hard to get back. A branch gives each idea its own clean history. You can compare both and keep the winner. Note: a branch copies the conversation, not your files; use git branches or worktrees to keep file changes apart too.",
   "how": [
    "1. Commit or stash your current code: `git switch -c try-redis` or `git stash`.",
    "2. Type `/branch try-postgres` to fork the conversation.",
    "3. Explore the new direction in the branch.",
    "4. Run `/resume` and pick the original session to go back.",
    "5. Want both running at once? Use `/fork` instead, which copies the session into a background session."
   ],
   "walkthrough": [
    "Before: Claude has built half of a job queue on Redis. You wonder if Postgres would be simpler.",
    "During: You commit the Redis work on a git branch `queue-redis`.",
    "During: You create `git switch -c queue-postgres main` and type `/branch queue-postgres`.",
    "During: In the branch, Claude builds a SKIP LOCKED version in 40 lines.",
    "During: You run `/resume`, pick the original conversation, and ask for a short comparison.",
    "After: You keep Postgres, delete the Redis git branch, and the decision is clear in both histories."
   ],
   "pitfalls": [
    {
     "mistake": "Thinking /branch also separates file changes.",
     "avoid": "It only splits the conversation. Use git branches or worktrees for code."
    },
    {
     "mistake": "Forgetting which branch is which.",
     "avoid": "Always give a clear name: `/branch try-postgres`, not a bare `/branch`."
    },
    {
     "mistake": "Using /branch to undo one bad step.",
     "avoid": "For a single step back, use /rewind (checkpoints). /branch is for a real plan B."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /branch once, then /resume back to the original."
    },
    {
     "level": "medium",
     "task": "Next time you are unsure between two designs, try each in its own branch and compare."
    },
    {
     "level": "stretch",
     "task": "Pair /branch with a git worktree per approach, and let Claude write a comparison table."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/sessions",
     "note": "Name, resume, branch and switch between conversations."
    },
    {
     "url": "https://code.claude.com/docs/en/commands",
     "note": "Exact behaviour of /branch, /fork and /resume."
    }
   ],
   "minutes": 6
  },
  "study_hi": "/branch se conversation ki copy ban jaati hai — naya idea try karo, purana safe rehta hai. /resume se wapas original pe ja sakte ho. Isse dono approach alag-alag saaf history mein rehte hain aur compare karna easy hota hai. Bas yaad rakho, yeh sirf chat copy karta hai, files nahi — code ke liye git branch ya worktree use karo."
 },
 {
  "id": "named-sessions",
  "track": "feature",
  "name": "Named sessions and --from-pr",
  "category": "context",
  "level": 3,
  "hook": "Jump back into yesterday's PR conversation by name or PR number.",
  "hook_hi": "Kal wali baat-cheet naam se wapas laao.",
  "why": "claude -n names a session; claude --resume <name> brings it back; --from-pr opens sessions linked to a PR. No re-explaining.",
  "example": {
   "before": "New chat: 3 paragraphs re-explaining the PR.",
   "after": "claude --from-pr 812 → back where you were."
  },
  "steps": [
   "claude -n 'billing-refactor'",
   "Later: claude --resume billing-refactor",
   "Or claude --from-pr <number>"
  ],
  "try_now": "claude --from-pr <your PR number>",
  "challenge": "Name today's session and resume it tomorrow.",
  "sources": [
   "https://code.claude.com/docs/en/cli-reference",
   "https://code.claude.com/docs/en/sessions"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [
   "/resume",
   "/rename"
  ],
  "study": {
   "what": "You can give a session a name with `claude -n <name>` (or `/rename` later) and bring it back with `claude --resume <name>`. `claude --from-pr <number or URL>` opens the session picker filtered to sessions linked to that pull request.",
   "why_it_works": "A resumed session already holds the files read, the decisions made and the reasons behind them. A fresh chat has none of that, so you spend the first prompts re-explaining and the model may decide differently. Names make old sessions easy to find. Sessions are linked to a PR automatically when Claude creates it, so --from-pr finds them by PR number.",
   "how": [
    "1. Start with a name: `claude -n billing-refactor`.",
    "2. Already in a session? Type `/rename billing-refactor`.",
    "3. Next day: `claude --resume billing-refactor`.",
    "4. For PR work: `claude --from-pr 812` (also accepts GitHub, GitLab or Bitbucket PR URLs).",
    "5. If you forget the name, run `claude --resume` alone to open the picker."
   ],
   "walkthrough": [
    "Before: Monday you spent an hour with Claude on a billing refactor and opened PR 812.",
    "During: Tuesday, a reviewer asks for changes on PR 812.",
    "During: You run `claude --from-pr 812` and pick the session from the list.",
    "During: Claude already knows why invoices were split into two tables.",
    "During: You paste the review comment; Claude fixes it in two turns.",
    "After: No re-explaining; your first prompt was one line instead of three paragraphs."
   ],
   "pitfalls": [
    {
     "mistake": "Leaving every session unnamed.",
     "avoid": "Name long tasks at start with -n, or /rename when they become important."
    },
    {
     "mistake": "Resuming a very old, very long session for a new task.",
     "avoid": "Resume for the same task. For new work, start fresh so old context does not mislead."
    },
    {
     "mistake": "Expecting --from-pr to find sessions for a PR you opened by hand.",
     "avoid": "Links are automatic when Claude creates the PR. Otherwise use the name."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Name today's session with /rename."
    },
    {
     "level": "medium",
     "task": "Resume it tomorrow with claude --resume <name> and continue without re-explaining."
    },
    {
     "level": "stretch",
     "task": "Let Claude open a PR, then reopen the work next day with claude --from-pr."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/sessions",
     "note": "Naming, resuming and the session picker."
    },
    {
     "url": "https://code.claude.com/docs/en/cli-reference",
     "note": "Exact flags: --name/-n, --resume, --from-pr."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Session ko naam do — `claude -n billing-refactor` — aur agle din `claude --resume billing-refactor` se wahi baat-cheet wapas. Purane session mein files, decisions aur unki wajah sab pehle se hote hain, toh dobara samjhana nahi padta. PR ka kaam ho to `claude --from-pr 812` us PR se jude sessions dikha deta hai."
 },
 {
  "id": "prompt-audit",
  "track": "feature",
  "name": "/doctor prompt-audit",
  "category": "latest",
  "level": 4,
  "hook": "Audit your CLAUDE.md and skills for advice written for older models.",
  "hook_hi": "Purane style ke prompts ka health check.",
  "why": "It checks your CLAUDE.md, skills, agents and commands for prompting patterns that hurt newer models (like SHOUTING or over-strict rules) and suggests fixes.",
  "example": {
   "before": "CLAUDE.md full of 'IMPORTANT!!! ALWAYS…'.",
   "after": "Audit rewrites them as calm, specific rules."
  },
  "steps": [
   "/doctor prompt-audit",
   "Read the suggested diff",
   "Apply what makes sense"
  ],
  "try_now": "/doctor prompt-audit",
  "challenge": "Run it and accept at least one fix.",
  "sources": [
   "https://code.claude.com/docs/en/commands",
   "https://code.claude.com/docs/en/best-practices"
  ],
  "min_version": "2.1.283",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "general"
  ],
  "uses": [
   "/doctor"
  ],
  "study": {
   "what": "`/doctor prompt-audit` checks your instruction files for problems: advice written for older models, references to files or commands that no longer exist, and files that contradict each other. It covers CLAUDE.md, AGENTS.md, rules, skills, commands, subagents and output styles, and gives a report with proposed edits.",
   "why_it_works": "Newer models follow instructions more closely. Old tricks like 'IMPORTANT!!! ALWAYS…' can now make the model too rigid or cautious, and contradicting rules make it pick one at random. The audit finds these patterns for you. Nothing changes until you ask Claude to apply the edits, so it is safe to run. Requires Claude Code v2.1.283 or later.",
   "how": [
    "1. Run `/doctor prompt-audit` in your project.",
    "2. To check one part only: `/doctor prompt-audit .claude/skills/deploy`.",
    "3. Read the findings. Stale paths and contradictions are listed first.",
    "4. Tell Claude which edits to apply, for example `Apply fixes 1, 2 and 4.`",
    "5. Run your normal task once and see whether Claude behaves better."
   ],
   "walkthrough": [
    "Before: CLAUDE.md from 2025 says 'IMPORTANT: ALWAYS ask before ANY change' and 'NEVER use more than 3 tool calls'.",
    "During: You run `/doctor prompt-audit`.",
    "During: It flags the broad ask-first rule, the old tool-call limit, and a rule that points at scripts/deploy.sh, which no longer exists.",
    "During: It also finds that a skill says 'use yarn' while CLAUDE.md says 'use pnpm'.",
    "During: You apply three fixes and keep one rule you still want.",
    "After: Claude stops asking permission for every small edit and uses pnpm everywhere."
   ],
   "pitfalls": [
    {
     "mistake": "Applying every proposed edit without reading it.",
     "avoid": "Read each one. Keep rules that reflect real team needs."
    },
    {
     "mistake": "Running it once and forgetting.",
     "avoid": "Run it again after a model upgrade or when the files grow."
    },
    {
     "mistake": "Expecting it to work with the claude-api skill turned off.",
     "avoid": "The audit runs through the bundled /claude-api skill; keep it enabled."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /doctor prompt-audit and read the report."
    },
    {
     "level": "medium",
     "task": "Accept at least one fix and see the change in your next session."
    },
    {
     "level": "stretch",
     "task": "Audit one skill folder by path and rewrite its description to be calm and specific."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/memory",
     "note": "Section 'Audit your instruction files' explains the audit."
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "How to write instructions that new models follow well."
    },
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
     "note": "Anthropic's prompting guide for current models."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Purane models ke liye likhe instructions — jaise 'IMPORTANT!!! ALWAYS…' — naye models ko zarurat se zyada strict bana dete hain. /doctor prompt-audit tumhari CLAUDE.md, skills, rules sab check karta hai: purani advice, delete ho chuki files ke reference, aur aapas mein ladne wale rules. Report deta hai, par jab tak tum na bolo kuch change nahi karta, toh safe hai."
 },
 {
  "id": "effort",
  "track": "feature",
  "name": "Effort and fast mode per job",
  "category": "context",
  "level": 3,
  "hook": "Turn thinking up for hard bugs, down for quick edits, in one key.",
  "hook_hi": "Mushkil bug pe zyada dimaag, chhote kaam pe kam.",
  "why": "/effort sets how hard the model thinks (low to max); Shift+Up/Down changes it on the fly, and /fast speeds up answers. Match the power to the job.",
  "example": {
   "before": "Same setting for renaming a variable and for a race condition.",
   "after": "Shift+Down for the rename; /effort high for the race."
  },
  "steps": [
   "/effort status",
   "/effort high for a hard task (Enter saves it as default; press s in the slider for this session only)",
   "Shift+Up/Down while typing; /fast for quick back-and-forth"
  ],
  "try_now": "/effort high",
  "challenge": "Do one hard bug at high effort and one quick edit at low.",
  "sources": [
   "https://code.claude.com/docs/en/model-config",
   "https://code.claude.com/docs/en/fast-mode"
  ],
  "min_version": "2.1.354",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "bugfix_work",
   "fixup_chains"
  ],
  "uses": [
   "/effort",
   "/fast"
  ],
  "study": {
   "what": "Effort sets how much the model thinks before it answers. `/effort` picks a level: low, medium, high, xhigh or max (depends on the model). `/fast` turns on fast mode, which makes supported models up to 2.5x faster at a higher price per token.",
   "why_it_works": "Hard problems, like race conditions, get better results when the model reasons more. Small edits do not need that, and extra thinking only costs time and tokens. Effort uses adaptive reasoning: the model still decides per step, but the level sets how far it can go. Newer models like Opus 5.5 start at medium, so a hard bug may need you to turn it up.",
   "how": [
    "1. Check the current level: `/effort status`.",
    "2. For a hard bug: `/effort high` (or type `ultrathink` in one prompt for that turn only).",
    "3. In the /effort slider, press `s` to apply a level to this session only; Enter saves it as your default.",
    "4. Shift+Up/Down sets effort while typing on newer models (Apple Terminal: Ctrl+X then = or -).",
    "5. For fast back-and-forth: `/fast` to toggle fast mode. On subscription plans it bills to usage credits."
   ],
   "walkthrough": [
    "Before: You use the same setting to rename a variable and to fix a flaky checkout test.",
    "During: For the rename, you press Shift+Down to low; Claude finishes in seconds.",
    "During: For the flaky test, you type `/effort high` and describe the failure.",
    "During: Claude traces two async calls and finds a shared cache key between them.",
    "During: You run `/effort status` and set it back to medium for normal work.",
    "After: Small edits are quicker and cheaper; the hard bug was fixed in one pass."
   ],
   "pitfalls": [
    {
     "mistake": "Typing `/effort high` and forgetting it is now your saved default.",
     "avoid": "Use `s` in the slider for session-only, or set it back afterwards."
    },
    {
     "mistake": "Leaving max effort or fast mode on all day.",
     "avoid": "Max and fast cost more. Use them for the hard part, then switch back."
    },
    {
     "mistake": "Expecting fast mode on every model.",
     "avoid": "It supports only some models (for example Opus 5.5, Fable 5.2). Check /fast."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /effort status and learn your default."
    },
    {
     "level": "medium",
     "task": "Do one hard bug at high and one quick edit at low; compare time and result."
    },
    {
     "level": "stretch",
     "task": "Use ultrathink for one tricky design question and fast mode for a live debugging loop."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/model-config",
     "note": "Effort levels per model and how the level is chosen."
    },
    {
     "url": "https://code.claude.com/docs/en/fast-mode",
     "note": "Fast mode: models, cost, how to toggle."
    },
    {
     "url": "https://claude.com/blog/claude-model-and-effort-level-in-claude-code",
     "note": "Which model and effort fit which kind of work."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Effort matlab model jawab dene se pehle kitna sochega — low se max tak. Mushkil bug pe high karo, chhote rename pe low — kaam ke hisaab se dimaag lagao. Opus 5.5 jaise naye models medium pe start hote hain, toh hard problem pe khud badhana padta hai. /fast speed badhata hai par token mehnga padta hai, isliye sirf zarurat pe on karo."
 },
 {
  "id": "agent-sdk",
  "track": "feature",
  "name": "Build your own agent with the Agent SDK",
  "category": "sdk",
  "level": 5,
  "hook": "The engine behind Claude Code, as a library for your own tools.",
  "hook_hi": "Claude Code ka engine, tumhare apne agent ke liye.",
  "why": "The Agent SDK (TypeScript/Python) gives you the same agent loop, tools, hooks and subagents. A support bot or code janitor is ~30 lines.",
  "example": {
   "before": "A cron script that calls the API and parses text by hand.",
   "after": "query({prompt:'triage new issues', options:{allowedTools:['Read','Bash']}})"
  },
  "steps": [
   "npm i @anthropic-ai/claude-agent-sdk",
   "Copy a demo from claude-agent-sdk-demos",
   "Add your tools and a hook"
  ],
  "try_now": "Scaffold a small Agent SDK script in TypeScript that reads my repo's open TODOs and writes a summary",
  "challenge": "Run one SDK demo locally and change its prompt.",
  "sources": [
   "https://code.claude.com/docs/en/agent-sdk/overview",
   "https://github.com/anthropics/claude-agent-sdk-demos",
   "https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "shell_heavy"
  ],
  "uses": [],
  "study": {
   "what": "The Claude Agent SDK gives you the same agent loop that runs Claude Code, as a library for TypeScript or Python. You get built-in tools (read files, run commands, search), hooks, subagents, MCP and permissions, and you write only the part that is special to your job.",
   "why_it_works": "Building an agent from scratch means writing the tool loop, file tools, context handling and safety checks yourself. The SDK has these already, tested in Claude Code every day. You give a prompt and a list of allowed tools, and the loop runs until the task is done. Note: products you ship to others must use API key authentication, not a claude.ai login.",
   "how": [
    "1. Install: `npm install @anthropic-ai/claude-agent-sdk` or `pip install claude-agent-sdk`, and set `ANTHROPIC_API_KEY`.",
    "2. Follow the Quickstart to run the bug-fixing example agent.",
    "3. Write your own: call `query()` with a prompt and allowed tools, for example only Read and Grep.",
    "4. Add a hook (for example log every Bash command) and a permission mode.",
    "5. In Claude Code: `Scaffold a small Agent SDK script in TypeScript that reads my repo's open TODOs and writes a summary.`"
   ],
   "walkthrough": [
    "Before: A cron script calls the API, then parses text by hand to triage new issues.",
    "During: You install the TypeScript SDK and copy a demo from claude-agent-sdk-demos.",
    "During: You call query() with the prompt 'Label new issues as bug, feature or question' and allow only Read and one MCP tool for GitHub.",
    "During: You add a hook that logs every tool call to a file.",
    "During: You run it on 20 old issues and check the labels by hand.",
    "After: 18 of 20 are correct; you fix the prompt for the two edge cases and schedule it."
   ],
   "pitfalls": [
    {
     "mistake": "Giving the agent every tool, including Bash, on day one.",
     "avoid": "Start with read-only tools. Add more only when the task needs them."
    },
    {
     "mistake": "Shipping a product that signs users in with claude.ai.",
     "avoid": "Use API keys; the docs say claude.ai login is not allowed for third-party products without approval."
    },
    {
     "mistake": "No test set.",
     "avoid": "Keep 10-20 real examples and re-run them after each prompt change."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run one demo from claude-agent-sdk-demos locally."
    },
    {
     "level": "medium",
     "task": "Change the demo's prompt and tools to fit a small task from your own work."
    },
    {
     "level": "stretch",
     "task": "Build a read-only agent with one hook and test it on 20 real examples."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/agent-sdk/overview",
     "note": "Official overview: what the SDK gives you and when to use it."
    },
    {
     "url": "https://code.claude.com/docs/en/agent-sdk/quickstart",
     "note": "Install, set your key and build a first agent."
    },
    {
     "url": "https://github.com/anthropics/claude-agent-sdk-demos",
     "note": "Ready demo agents to copy."
    },
    {
     "url": "https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk",
     "note": "How Anthropic designs agents with the SDK."
    }
   ],
   "minutes": 15
  },
  "study_hi": "Claude Code ke andar jo agent loop chalta hai, wahi Agent SDK ke roop mein library hai — TypeScript ya Python mein. Tools, hooks, subagents, permissions sab ready milte hain, tum sirf apna special logic likhte ho. Ek prompt aur allowed tools do, loop kaam khatam hone tak chalta hai. Dusron ke liye product bana rahe ho to API key use karo, claude.ai login nahi."
 },
 {
  "id": "mcp-builder",
  "track": "feature",
  "name": "Build your own MCP server",
  "category": "sdk",
  "level": 5,
  "hook": "Give Claude a tool for your internal API in an afternoon.",
  "hook_hi": "Apne internal API ke liye khud ka Claude tool.",
  "why": "The official mcp-builder skill guides Claude to build a well-designed MCP server for any API. Then every session can use your internal tools.",
  "example": {
   "before": "Copy feature-flag states from an admin page.",
   "after": "Your flags MCP: 'turn off new_checkout in staging'."
  },
  "steps": [
   "Install the mcp-builder skill",
   "Describe the API and 3 tools you want",
   "claude mcp add your server"
  ],
  "try_now": "Use the mcp-builder skill to build an MCP server with 3 tools for our internal status API",
  "challenge": "Build a 1-tool MCP server and call it from a session.",
  "sources": [
   "https://github.com/anthropics/skills",
   "https://code.claude.com/docs/en/mcp",
   "https://www.anthropic.com/research/writing-tools-for-agents"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "pastes"
  ],
  "uses": [],
  "study": {
   "what": "MCP (Model Context Protocol) servers give Claude new tools, like 'get feature flags' from your internal API. The mcp-builder skill, in Anthropic's skills repository, guides Claude step by step to design and build a good MCP server. After you add it with `claude mcp add`, every session can use your tools.",
   "why_it_works": "Agents work better with a few well-designed tools than with many thin API wrappers. Anthropic's 'Writing tools for agents' guide says to use clear names, return only useful fields, and give helpful error messages. The mcp-builder skill puts that advice into the build process, so the server is easy for the model to use, not just technically working.",
   "how": [
    "1. Add the marketplace: `/plugin marketplace add anthropics/skills`.",
    "2. Install the plugin that contains mcp-builder: `/plugin install example-skills@anthropic-agent-skills`.",
    "3. Prompt: `Use the mcp-builder skill to build an MCP server with 3 tools for our internal status API. Here is the OpenAPI file: @docs/status-api.yaml`.",
    "4. Run it locally and add it: `claude mcp add --transport stdio status -- node build/index.js`.",
    "5. In a new session, run `/mcp` to check it connected, then ask a question that needs the tool."
   ],
   "walkthrough": [
    "Before: You copy feature-flag states from an admin web page into chat many times a day.",
    "During: You ask the mcp-builder skill for a server with list_flags, get_flag and set_flag tools.",
    "During: Claude asks about auth and suggests set_flag should need an environment name to avoid changing production by mistake.",
    "During: It writes the server in TypeScript and a short test script.",
    "During: You add it with claude mcp add and ask 'Is new_checkout on in staging?'",
    "After: Claude calls get_flag and answers; no more copy-paste."
   ],
   "pitfalls": [
    {
     "mistake": "One tool per API endpoint, 40 tools in total.",
     "avoid": "Design a few tools around real tasks; fewer tools use less context and confuse the model less."
    },
    {
     "mistake": "Returning huge raw JSON.",
     "avoid": "Return only the fields the model needs, with readable names."
    },
    {
     "mistake": "Write tools with no safety checks.",
     "avoid": "Require clear parameters for risky actions and keep a read-only mode."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install the skill and read its SKILL.md."
    },
    {
     "level": "medium",
     "task": "Build a one-tool, read-only MCP server and call it from a session."
    },
    {
     "level": "stretch",
     "task": "Build a 3-tool server, then ask Claude to evaluate it with 10 realistic questions."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/anthropics/skills/tree/main/skills/mcp-builder",
     "note": "The mcp-builder skill itself."
    },
    {
     "url": "https://code.claude.com/docs/en/mcp",
     "note": "Adding and managing MCP servers in Claude Code."
    },
    {
     "url": "https://www.anthropic.com/engineering/writing-tools-for-agents",
     "note": "Anthropic's guide to tools that agents use well."
    },
    {
     "url": "https://modelcontextprotocol.io/docs/getting-started/intro",
     "note": "What MCP is, from the protocol site."
    }
   ],
   "minutes": 15
  },
  "study_hi": "MCP server Claude ko naye tools deta hai — jaise tumhari internal API se feature flags padhna. mcp-builder skill Claude ko step-by-step guide karti hai ki achha server kaise banaye. Anthropic ki guide kehti hai: kam tools, saaf naam, sirf kaam ke fields aur achhe error messages — yeh skill wahi follow karti hai. Ek baar claude mcp add karo, phir har session mein tool available."
 },
 {
  "id": "harness-audit",
  "track": "feature",
  "name": "/claude-api harness-audit",
  "category": "latest",
  "level": 5,
  "hook": "Find agent code written for old models and get a fix as a diff.",
  "hook_hi": "Purane model ke liye likha agent code — naya fix diff mein.",
  "why": "It scans your agent code for outdated patterns (loop limits, injected reminders, old context tricks) and proposes fixes. Your agents get better with the newest models.",
  "example": {
   "before": "Your agent caps at 5 turns 'to be safe' from 2025.",
   "after": "Audit removes the cap and old reminders; runs finish more tasks."
  },
  "steps": [
   "/claude-api harness-audit",
   "Read the diff",
   "Apply and run your evals"
  ],
  "try_now": "/claude-api harness-audit",
  "challenge": "Run it on one agent repo.",
  "sources": [
   "https://code.claude.com/docs/en/changelog",
   "https://code.claude.com/docs/en/agent-sdk/overview"
  ],
  "min_version": "2.1.335",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "general"
  ],
  "uses": [
   "/claude-api"
  ],
  "study": {
   "what": "`/claude-api harness-audit` scans your agent code (the 'harness' around the model) for patterns written for older models, such as loop limits, unneeded subagents, context tricks, injected reminders and session-start code. It proposes fixes as a diff. Requires Claude Code v2.1.335 or later.",
   "why_it_works": "Agent code from 2024-2025 often added guard rails because older models lost track or stopped early. Newer models handle long tasks better, so these guards can now stop them from finishing or confuse them. The audit knows which patterns are now harmful and suggests what to remove or change. You still decide, and your evals tell you if the change helped.",
   "how": [
    "1. Open Claude Code in your agent's repository.",
    "2. Run `/claude-api harness-audit`.",
    "3. Read each proposed change and why it is suggested.",
    "4. Apply the changes you agree with on a new git branch.",
    "5. Run your evals or 10-20 real tasks before and after, and compare success rate."
   ],
   "walkthrough": [
    "Before: Your support agent from 2025 stops after 5 turns and adds a 'remember to be concise' reminder every turn.",
    "During: You run `/claude-api harness-audit` in the repo.",
    "During: It flags the 5-turn cap, the repeated reminder, and a manual context trimmer.",
    "During: It proposes a diff that removes the cap and reminder and uses built-in context management.",
    "During: You apply it on a branch and run 20 saved support tickets.",
    "After: More tickets finish fully; you merge the branch."
   ],
   "pitfalls": [
    {
     "mistake": "Applying the diff without testing.",
     "avoid": "Always compare on real tasks; keep the old version until numbers agree."
    },
    {
     "mistake": "Removing every limit, including cost limits.",
     "avoid": "Keep budget and safety limits; remove only limits that were there to cover model weakness."
    },
    {
     "mistake": "Running it on non-agent code.",
     "avoid": "It targets code that calls Claude in a loop. Use /code-review for normal code."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run harness-audit on one agent repo and read the report."
    },
    {
     "level": "medium",
     "task": "Apply one change and compare 10 tasks before and after."
    },
    {
     "level": "stretch",
     "task": "Build a small eval set first (try `/claude-api build-eval`), then apply all agreed changes."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/skills",
     "note": "Table of /claude-api subcommands and versions."
    },
    {
     "url": "https://code.claude.com/docs/en/changelog",
     "note": "Release note that introduced harness-audit."
    },
    {
     "url": "https://www.anthropic.com/research/effective-harnesses-for-long-running-agents",
     "note": "How good harnesses for long tasks are designed."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Agent code jo purane models ke liye likha tha — jaise 5 turn ki limit ya har turn mein reminder — naye models ko kaam poora karne se rok sakta hai. /claude-api harness-audit aise patterns dhoondh ke diff mein fix suggest karta hai. Tum decide karte ho kya lagana hai. Lagane se pehle aur baad mein apne real tasks pe test zaroor karo."
 },
 {
  "id": "managed-agents",
  "track": "feature",
  "name": "Managed Agents from a quickstart",
  "category": "sdk",
  "level": 5,
  "hook": "Turn a Console quickstart into a hosted agent in a few commands.",
  "hook_hi": "Quickstart se hosted agent, kuch commands mein.",
  "why": "/claude-api managed-agents-onboard builds a Managed Agents setup (like deep-researcher) as files you apply with the ant CLI. The agent runs on Anthropic's infrastructure.",
  "example": {
   "before": "Hosting your own agent server and sandbox.",
   "after": "/claude-api managed-agents-onboard deep-researcher → ant apply."
  },
  "steps": [
   "/claude-api managed-agents-onboard <quickstart-name>",
   "Review the files",
   "Apply with ant"
  ],
  "try_now": "/claude-api managed-agents-onboard deep-researcher",
  "challenge": "Onboard one quickstart and run it once.",
  "sources": [
   "https://code.claude.com/docs/en/changelog",
   "https://www.anthropic.com/research/managed-agents"
  ],
  "min_version": "2.1.290",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "general"
  ],
  "uses": [
   "/claude-api"
  ],
  "study": {
   "what": "Claude Managed Agents is a hosted agent service: Anthropic runs the agent loop and a cloud sandbox for you. In Claude Code, `/claude-api managed-agents-onboard <quickstart-name>` builds a Console quickstart template, such as `deep-researcher`, as files you apply with the `ant` CLI.",
   "why_it_works": "Running an agent yourself means hosting a server, a sandbox and session storage. Managed Agents handles that, so you describe the agent (model, tools, prompt) as configuration. The onboarding command writes that configuration for you from a known-good template, and you review it before you apply. Managed Agents is in beta.",
   "how": [
    "1. Install the `ant` CLI and set your API key (see the CLI quickstart).",
    "2. In Claude Code run `/claude-api managed-agents-onboard deep-researcher` (v2.1.290+). One unknown word lists valid template names.",
    "3. Review the generated files: model, tools, permission policy, prompt.",
    "4. Apply them with `ant apply` as the generated instructions say.",
    "5. Check settings later with `/claude-api managed-agents-secure <agent-id>`."
   ],
   "walkthrough": [
    "Before: You want a research agent for your team but do not want to host a server.",
    "During: You run `/claude-api managed-agents-onboard deep-researcher`.",
    "During: Claude writes the agent files; built-in tools use the 'auto' policy that judges risky actions.",
    "During: You remove a tool you do not need and apply with ant.",
    "During: You start one session with 'Compare three open-source vector databases for 10M documents.'",
    "After: You get a cited report from a hosted agent and run managed-agents-secure to check settings."
   ],
   "pitfalls": [
    {
     "mistake": "Applying templates without reading them.",
     "avoid": "Read tools and permissions first; remove tools the job does not need."
    },
    {
     "mistake": "Forgetting it is beta.",
     "avoid": "Expect changes between releases; pin what you depend on and re-test."
    },
    {
     "mistake": "Mixing it up with the Agent SDK.",
     "avoid": "SDK = you host the loop. Managed Agents = Anthropic hosts it."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run the onboard command with one wrong word to see the list of templates."
    },
    {
     "level": "medium",
     "task": "Onboard deep-researcher, apply it, and run one session."
    },
    {
     "level": "stretch",
     "task": "Run managed-agents-secure on your agent and fix one finding."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/managed-agents/overview",
     "note": "Official overview, beta status and setup."
    },
    {
     "url": "https://code.claude.com/docs/en/skills",
     "note": "/claude-api subcommands and versions."
    },
    {
     "url": "https://www.anthropic.com/research/managed-agents",
     "note": "Background on why Managed Agents exist."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Managed Agents mein agent ka loop aur sandbox Anthropic khud host karta hai — tumhe server nahi chalana padta. Claude Code mein `/claude-api managed-agents-onboard deep-researcher` likho, woh ready template se config files bana deta hai jo tum `ant` CLI se apply karte ho. Apply karne se pehle tools aur permissions padh lo. Yeh abhi beta mein hai."
 },
 {
  "id": "team-settings",
  "track": "feature",
  "name": "Shared project settings and plugins",
  "category": "team",
  "level": 5,
  "hook": "Check in .claude/ so every teammate gets the same Claude.",
  "hook_hi": "Ek baar setup commit karo — poori team same Claude.",
  "why": "Project .claude/settings.json can enable plugins, hooks and permissions for everyone who clones the repo. New teammates are productive on day one.",
  "example": {
   "before": "Each dev sets up hooks and MCP by hand.",
   "after": ".claude/settings.json with enabledPlugins + hooks, committed."
  },
  "steps": [
   "Move shared config to .claude/settings.json",
   "Keep personal bits in settings.local.json",
   "Add a marketplace in extraKnownMarketplaces"
  ],
  "try_now": "Move my shared hooks and plugins into .claude/settings.json and keep personal ones in settings.local.json",
  "challenge": "Commit one shared hook for your team.",
  "sources": [
   "https://code.claude.com/docs/en/settings",
   "https://code.claude.com/docs/en/plugins/create-marketplace"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr"
  ],
  "uses": [],
  "study": {
   "what": "Commit `.claude/settings.json` to your repository so every teammate gets the same permissions, hooks and plugins. Personal choices go in `.claude/settings.local.json`, which stays out of git. Keys like `enabledPlugins` and `extraKnownMarketplaces` let the team share plugins.",
   "why_it_works": "When each developer sets up Claude by hand, results differ and new people lose days. A committed file makes the setup part of the code: it is reviewed, versioned and the same for everyone. Local settings sit above shared ones, so people can still override for themselves. For safety, some keys, like allow rules and marketplaces, apply only after each teammate trusts the folder.",
   "how": [
    "1. Ask Claude: `Move my shared hooks and plugins into .claude/settings.json and keep personal ones in settings.local.json.`",
    "2. Check `.claude/settings.local.json` is ignored by git (Claude Code adds it to global excludes when it creates the file).",
    "3. Add shared plugins with `enabledPlugins` and your marketplace with `extraKnownMarketplaces`.",
    "4. Commit `.claude/settings.json` in a normal PR so the team can review it.",
    "5. Ask a teammate to pull, trust the folder and run `/plugin` to see the plugins."
   ],
   "walkthrough": [
    "Before: Five developers each set up a lint hook and the same MCP server by hand, in slightly different ways.",
    "During: You ask Claude to collect the shared parts into .claude/settings.json.",
    "During: Your personal 'model: opus' choice moves to settings.local.json.",
    "During: You add a PostToolUse hook that runs the formatter, and the team marketplace.",
    "During: The PR is reviewed and merged.",
    "After: A new hire clones the repo, trusts the folder, and has the same hooks and plugins on day one."
   ],
   "pitfalls": [
    {
     "mistake": "Committing secrets or personal paths.",
     "avoid": "Keep tokens and machine paths in settings.local.json or env vars."
    },
    {
     "mistake": "Creating settings.local.json by hand and committing it by accident.",
     "avoid": "If you make it yourself, add it to .gitignore."
    },
    {
     "mistake": "Expecting teammates to get allow rules without trusting the folder.",
     "avoid": "Tell them to accept the trust prompt; the docs say some keys wait for it."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Open your .claude/settings.json and settings.local.json and see what is in each."
    },
    {
     "level": "medium",
     "task": "Commit one shared hook for your team."
    },
    {
     "level": "stretch",
     "task": "Add a team marketplace with extraKnownMarketplaces and enable one plugin for everyone."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/settings",
     "note": "Settings files, scopes and what to commit."
    },
    {
     "url": "https://code.claude.com/docs/en/plugins/create-marketplace",
     "note": "Create a marketplace your team can share."
    }
   ],
   "minutes": 10
  },
  "study_hi": "`.claude/settings.json` repo mein commit karo — poori team ko same permissions, hooks aur plugins mil jaate hain. Apni personal settings `.claude/settings.local.json` mein rakho, woh git mein nahi jaati. Setup bhi code ki tarah review aur version hota hai, aur naya banda pehle din se productive. Kuch settings tabhi lagti hain jab teammate folder ko trust kare."
 },
 {
  "id": "artifacts",
  "track": "feature",
  "name": "Artifacts: share a live page from your session",
  "category": "team",
  "level": 4,
  "hook": "Turn a terminal answer into a live dashboard your team can open.",
  "hook_hi": "Terminal ka jawab ab live page — team ke saath share.",
  "why": "Claude publishes an interactive page on claude.ai from your session, private until you share it. It updates as the session continues.",
  "example": {
   "before": "Paste a CSV summary into Slack.",
   "after": "'make an artifact dashboard of deploy failures by service this month'"
  },
  "steps": [
   "Sign in with /login",
   "Ask for an artifact",
   "Share it from the page"
  ],
  "try_now": "Make an artifact page that shows our test coverage per folder",
  "challenge": "Publish one artifact and share it with one teammate.",
  "sources": [
   "https://code.claude.com/docs/en/artifacts",
   "https://claude.com/resources/articles/how-the-claude-code-team-uses-artifacts"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "research_heavy",
   "docs_work"
  ],
  "uses": [
   "Artifact"
  ],
  "study": {
   "what": "An artifact is a live, interactive web page that Claude Code publishes from your session to a private URL on claude.ai. It updates as the session continues, and you can share it with your organization or a public link from the page. Available on Pro, Max, Ultra, Team and Enterprise plans, signed in with /login.",
   "why_it_works": "Some output is hard to read as terminal text: dashboards, annotated diffs, side-by-side options. A page shows it better, and a link is easier to share than pasted text. Claude builds the page from anything the session can reach, including your code and data from MCP connectors. It starts private, so you decide who sees it.",
   "how": [
    "1. Sign in with `/login` using a claude.ai account on a supported plan.",
    "2. Ask in plain words: `Make an artifact dashboard of deploy failures by service this month.`",
    "3. Open the link Claude prints and check the page.",
    "4. Ask for changes in the session; the page updates in place.",
    "5. Share it from the page header when it is ready."
   ],
   "walkthrough": [
    "Before: You paste a long CSV summary of failed deploys into Slack. Nobody reads it.",
    "During: You ask Claude to pull last month's deploy logs and make an artifact dashboard.",
    "During: The page shows failures by service, a chart per day and the top causes.",
    "During: You ask 'add a filter by team'; the page updates.",
    "During: You share it with your organization from the page header.",
    "After: Your manager opens one link instead of reading 200 lines of text."
   ],
   "pitfalls": [
    {
     "mistake": "Putting secrets or customer data on a page and sharing it widely.",
     "avoid": "Check the content before sharing; keep it private or org-only when unsure."
    },
    {
     "mistake": "Using an artifact as a real internal app with a backend.",
     "avoid": "The docs say to deploy tools that need a backend on your own infrastructure."
    },
    {
     "mistake": "Asking for 'an artifact' with no goal.",
     "avoid": "Name the reader and the question: 'for my manager: which service fails most?'"
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask for an artifact of your test coverage per folder."
    },
    {
     "level": "medium",
     "task": "Publish one artifact and share it with one teammate."
    },
    {
     "level": "stretch",
     "task": "Make a PR walkthrough artifact with the diff annotated inline for a reviewer."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/artifacts",
     "note": "Official guide: creating, sharing and limits."
    },
    {
     "url": "https://claude.com/resources/articles/how-the-claude-code-team-uses-artifacts",
     "note": "Real examples from the Claude Code team."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Artifact matlab terminal ka jawab ek live web page ban jaata hai — dashboard, annotated diff, options ki comparison. Claude Code isse claude.ai pe private link pe publish karta hai, aur session chalne ke saath page update hota hai. Lambi text paste karne se ek link share karna kahin better hai. Shuru mein private hota hai, share tum decide karte ho."
 },
 {
  "id": "remote-control",
  "track": "feature",
  "name": "Remote Control from your phone",
  "category": "team",
  "level": 4,
  "hook": "Your long task needs a yes; approve it from your phone.",
  "hook_hi": "Lunch pe ho? Phone se 'haan' bol do.",
  "why": "Remote Control makes your local session reachable from claude.ai or the mobile app. Steer, approve and read live output away from your desk.",
  "example": {
   "before": "A migration waits 40 minutes for 'allow?' while you're at lunch.",
   "after": "/remote-control → approve from your phone."
  },
  "steps": [
   "/remote-control <name>",
   "Open it in the Claude app",
   "Approve or steer"
  ],
  "try_now": "/remote-control",
  "challenge": "Start one long task, step away, finish it from your phone.",
  "sources": [
   "https://code.claude.com/docs/en/remote-control",
   "https://code.claude.com/docs/en/mobile"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "long_chats"
  ],
  "uses": [
   "/remote-control"
  ],
  "study": {
   "what": "Remote Control connects claude.ai/code or the Claude mobile app to a Claude Code session running on your own machine. You can read live output, approve actions and send messages from your phone. Your code still runs locally. Available on Pro, Max, Ultra, Team and Enterprise plans; API keys are not supported.",
   "why_it_works": "Long tasks often stop to ask for permission while you are away, and the work waits. Remote Control lets you answer from anywhere, so the task keeps moving. Nothing moves to the cloud: the phone is only a window into your local session, so your files, MCP servers and tools stay the same. Your computer must stay on and the claude process must keep running.",
   "how": [
    "1. Sign in with `/login` through claude.ai (Team/Enterprise: an Owner must enable Remote Control first).",
    "2. In your session, type `/remote-control` (alias `/rc`).",
    "3. Open the session in the Claude app or at claude.ai/code.",
    "4. Approve prompts, read output or send new instructions from the phone.",
    "5. Or start a server with `claude remote-control` to make sessions available without a local terminal UI."
   ],
   "walkthrough": [
    "Before: A database migration task waits 40 minutes for 'allow?' while you are at lunch.",
    "During: Before lunch you start the task and type `/remote-control`.",
    "During: At lunch, your phone shows Claude asking to run the migration on the staging database.",
    "During: You read the command, approve it, and ask Claude to run the tests after.",
    "During: You attach a screenshot of an error message from the staging app via the phone.",
    "After: When you are back at your desk, the migration and tests are done."
   ],
   "pitfalls": [
    {
     "mistake": "Letting the laptop sleep with no network.",
     "avoid": "It reconnects when the machine is back, but work pauses. Keep it powered and online."
    },
    {
     "mistake": "Approving risky commands on a small screen without reading them.",
     "avoid": "Read the full command; if unsure, say 'wait until I am back'."
    },
    {
     "mistake": "Trying with an API key login.",
     "avoid": "Remote Control needs a claude.ai subscription login."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /remote-control and open the session on your phone."
    },
    {
     "level": "medium",
     "task": "Start one long task, step away, and finish it from your phone."
    },
    {
     "level": "stretch",
     "task": "Combine with auto mode so only real risky actions reach your phone."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/remote-control",
     "note": "Official guide: requirements, setup, limits."
    },
    {
     "url": "https://code.claude.com/docs/en/mobile",
     "note": "Using Claude Code from the mobile app."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Remote Control se tumhare laptop pe chal raha Claude Code session phone ke Claude app ya claude.ai/code se dikhta hai. Lunch pe ho aur task 'allow?' pe ruka hai — phone se approve kar do. Code laptop pe hi chalta hai, phone bas ek khidki hai, isliye laptop on aur claude chalta rehna chahiye. Pro, Max, Team jaise plans pe milta hai, API key se nahi."
 },
 {
  "id": "auto-mode",
  "track": "feature",
  "name": "Auto mode with /auto-mode-setup",
  "category": "team",
  "level": 4,
  "hook": "Fewer 'allow?' prompts, with a safety check watching each action.",
  "hook_hi": "Baar-baar 'allow' nahi — safety check saath mein.",
  "why": "Auto mode approves safe actions and a classifier blocks risky ones. /auto-mode-setup reads your project and recent sessions to teach it your environment.",
  "example": {
   "before": "Clicking 'allow' 30 times on npm test.",
   "after": "/auto-mode-setup once; tests run without asking; rm -rf still blocked."
  },
  "steps": [
   "Check your mode in the status bar (Shift+Tab cycles; auto is the default on many plans)",
   "/auto-mode-setup and save its environment notes",
   "Review blocked actions in /permissions and adjust"
  ],
  "try_now": "/auto-mode-setup",
  "challenge": "Do one task in auto mode and count prompts.",
  "sources": [
   "https://code.claude.com/docs/en/permission-modes",
   "https://www.anthropic.com/research/claude-code-auto-mode"
  ],
  "min_version": "2.1.304",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "shell_heavy"
  ],
  "uses": [],
  "study": {
   "what": "In auto mode, a classifier model reviews each action instead of asking you. Safe actions go ahead; risky ones are blocked. `/auto-mode-setup` reads your project and recent sessions and drafts environment notes, so the classifier understands your setup. From v2.1.283 auto mode is the default starting mode in the terminal and VS Code.",
   "why_it_works": "Too many permission prompts make people click 'yes' without reading, which is not safe either. Auto mode moves review to a model that checks every action against the task and known risk patterns. Telling it about your environment (which hosts are yours, which folders are safe) reduces wrong blocks. It needs a supported model, and your organization can turn it off.",
   "how": [
    "1. Check your mode in the status bar; press Shift+Tab to cycle modes.",
    "2. Run `/auto-mode-setup`, review the draft environment entries, and save them.",
    "3. Work normally and note which actions get blocked.",
    "4. Review recent denials in `/permissions` (Auto mode tab) and adjust rules if a block was wrong.",
    "5. Add the Bash sandbox for an extra layer of protection."
   ],
   "walkthrough": [
    "Before: You click 'allow' about 30 times while Claude runs npm test and edits files.",
    "During: You run `/auto-mode-setup`; it notes your staging host and your monorepo layout.",
    "During: You save the draft and start a refactor in auto mode.",
    "During: Tests and edits run without prompts.",
    "During: Claude tries to push to main; the classifier blocks it and Claude asks you instead.",
    "After: Prompts drop from 30 to 1, and the risky push still needed you."
   ],
   "pitfalls": [
    {
     "mistake": "Thinking auto mode means 'no checks'.",
     "avoid": "A classifier still reviews every action. Read the blocks; they are useful."
    },
    {
     "mistake": "Never reviewing denials.",
     "avoid": "Check /permissions sometimes; fix wrong blocks with environment notes, not by turning off safety."
    },
    {
     "mistake": "Using it on a machine with production secrets and no other limits.",
     "avoid": "Add a sandbox or container; the docs call that defense in depth."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /auto-mode-setup and read what it drafts."
    },
    {
     "level": "medium",
     "task": "Do one task in auto mode and count how many prompts you get."
    },
    {
     "level": "stretch",
     "task": "Review the week's denials and add one environment note that fixes a wrong block."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/permission-modes",
     "note": "All permission modes and how auto mode works."
    },
    {
     "url": "https://code.claude.com/docs/en/auto-mode-config",
     "note": "Configure auto mode and generate environment entries."
    },
    {
     "url": "https://www.anthropic.com/research/claude-code-auto-mode",
     "note": "Anthropic's write-up on how auto mode was designed."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Auto mode mein har action ko tum nahi, ek classifier model check karta hai — safe kaam chalte hain, risky block hote hain. Baar-baar 'allow' dabane se log bina padhe haan bol dete hain, jo zyada risky hai. /auto-mode-setup tumhara project padh ke environment notes banata hai, taaki galat block kam hon. Saath mein sandbox lagao to aur safe."
 },
 {
  "id": "sandbox",
  "track": "feature",
  "name": "Bash sandboxing",
  "category": "team",
  "level": 4,
  "hook": "Let Claude run commands freely inside a fence it can't climb.",
  "hook_hi": "Claude ko azaadi, par baad ke andar.",
  "why": "The sandbox limits which files and network Claude's commands can reach, so you can allow more with fewer prompts. It lowers risk, but the docs say it is not a full security boundary, so keep reviewing risky actions.",
  "example": {
   "before": "Approving every npm/pytest command by hand.",
   "after": "/sandbox on → commands run inside limits."
  },
  "steps": [
   "/sandbox",
   "Pick the mode",
   "Allow extra paths only when asked"
  ],
  "try_now": "/sandbox",
  "challenge": "Turn it on for one session and note fewer prompts.",
  "sources": [
   "https://code.claude.com/docs/en/sandboxing",
   "https://www.anthropic.com/engineering/claude-code-sandboxing"
  ],
  "min_version": "2.0.24",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "shell_heavy"
  ],
  "uses": [],
  "study": {
   "what": "Bash sandboxing limits what Claude's shell commands can do. By default, commands can write only inside your project folder and a temp folder, and Claude Code can ask before a command connects to a server you have not allowed. Turn it on with `/sandbox`. Runs on macOS, Linux and WSL2.",
   "why_it_works": "A permission prompt asks 'is this command OK?' every time. A sandbox instead sets limits once, at the operating-system level, so most commands can run inside them without a prompt (auto-allow mode). Important: the docs say it is not a full security boundary. Reads are mostly open, and a malicious repo can get around it, so use a container or VM for untrusted code.",
   "how": [
    "1. On Linux or WSL2, install the two packages listed in the setup guide first.",
    "2. Run `/sandbox` and choose a mode (for fewer prompts, choose auto-allow).",
    "3. Run your usual commands, like `npm test`, and see which ones still prompt.",
    "4. Allow extra folders or websites only when a real task needs them.",
    "5. Deny reads of sensitive files, like ~/.aws, in the sandbox settings."
   ],
   "walkthrough": [
    "Before: You approve every `npm test` and `pytest` call by hand.",
    "During: You run `/sandbox` and choose auto-allow.",
    "During: Tests now run without prompts inside the project folder.",
    "During: A command tries to write to ~/notes.txt and fails with 'Operation not permitted' on macOS.",
    "During: `npm install` needs the npm registry; you allow registry.npmjs.org once.",
    "After: Far fewer prompts, and writes outside the project are blocked."
   ],
   "pitfalls": [
    {
     "mistake": "Believing the sandbox makes untrusted repos safe.",
     "avoid": "It is not a security boundary. Use a container or VM for code you do not trust."
    },
    {
     "mistake": "Leaving credentials readable.",
     "avoid": "Reads are open by default. Deny paths like ~/.ssh and ~/.aws."
    },
    {
     "mistake": "Allowing every domain to stop prompts.",
     "avoid": "Allow only the hosts your task needs, such as your package registry."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Turn on /sandbox for one session."
    },
    {
     "level": "medium",
     "task": "Count prompts with and without auto-allow on the same task."
    },
    {
     "level": "stretch",
     "task": "Deny your credential folders and combine the sandbox with auto mode."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/sandboxing",
     "note": "What the sandbox limits, and its warnings."
    },
    {
     "url": "https://code.claude.com/docs/en/sandbox-setup",
     "note": "Setup steps, modes and protecting credentials."
    },
    {
     "url": "https://www.anthropic.com/engineering/claude-code-sandboxing",
     "note": "How and why Anthropic built it."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Sandbox Claude ke shell commands ke around ek boundary banata hai — likhna sirf project folder mein, aur naye server se connect karne se pehle poochna. /sandbox se on karo, auto-allow chuno to prompts bahut kam ho jaate hain. Par docs saaf bolte hain: yeh poori security boundary nahi hai, files padhna mostly khula hai. Unknown code ke liye container ya VM use karo."
 },
 {
  "id": "plugin-git",
  "track": "feature",
  "name": "Install a plugin from any git URL",
  "category": "latest",
  "level": 4,
  "hook": "Paste a repo address; the plugin works right away.",
  "hook_hi": "Repo ka address paste karo — plugin turant chalu.",
  "why": "/plugin install now accepts git@, https:// or owner/repo addresses. Trying a community plugin takes seconds.",
  "example": {
   "before": "Add marketplace, refresh, find, install.",
   "after": "/plugin install obra/superpowers"
  },
  "steps": [
   "Find a well-maintained plugin repo",
   "/plugin install <owner/repo>",
   "Use one of its commands"
  ],
  "try_now": "/plugin install obra/superpowers",
  "challenge": "Install one plugin from a git address and use it once.",
  "sources": [
   "https://code.claude.com/docs/en/plugins/install",
   "https://github.com/obra/superpowers"
  ],
  "min_version": "2.1.337",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "general"
  ],
  "uses": [
   "/plugin"
  ],
  "study": {
   "what": "`/plugin install` accepts a git address directly: GitHub `owner/repo`, an `https://` clone URL, or a `git@` address. If the repository holds one plugin, it installs right away at user scope; if it holds several, Claude Code lists them. Requires v2.1.337 or later.",
   "why_it_works": "Before, you had to add a marketplace, refresh, search and then install. Now trying a plugin takes one command, so you can test community workflows quickly. Because there is no confirmation step, the docs say to read the plugin's source first: a plugin can run hooks and MCP servers on your machine.",
   "how": [
    "1. Find a well-maintained plugin repository and read its README and hooks.",
    "2. Type `/plugin install` and paste the address, for example `/plugin install obra/superpowers`.",
    "3. If the repo holds several plugins, install one with `/plugin install <plugin>@<marketplace>`.",
    "4. Use one of its commands or skills once.",
    "5. Remove it from `/plugin` if you do not use it, to save context."
   ],
   "walkthrough": [
    "Before: A friend tells you about a review plugin; adding its marketplace takes five steps.",
    "During: You open the GitHub repo and read hooks/ and the README.",
    "During: You type `/plugin install their-org/review-helper`.",
    "During: Claude Code installs it at user scope and reloads plugins.",
    "During: You run its review command on your current branch.",
    "After: You decide it is useful and add it to your team's settings.json."
   ],
   "pitfalls": [
    {
     "mistake": "Installing unknown repos without reading them.",
     "avoid": "Plugins can run code. Read hooks and MCP config first."
    },
    {
     "mistake": "Pasting a bare URL like gitlab.example.com/group/repo.git.",
     "avoid": "Include https:// or use git@host:path; a bare host is read as owner/repo."
    },
    {
     "mistake": "Keeping every plugin you tried.",
     "avoid": "Unused plugins cost context. Remove them, and check /skill-doctor."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install one plugin from a git address and use it once."
    },
    {
     "level": "medium",
     "task": "Read a plugin's hooks before installing and explain what they do."
    },
    {
     "level": "stretch",
     "task": "Share a useful plugin with your team through enabledPlugins in .claude/settings.json."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/plugins/install",
     "note": "Section 'Install from a git address'."
    },
    {
     "url": "https://code.claude.com/docs/en/plugins/security",
     "note": "How to review a plugin before you install it."
    },
    {
     "url": "https://github.com/anthropics/claude-plugins-official",
     "note": "Anthropic's official plugin marketplace."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Ab plugin install karna ek command ka kaam hai — `/plugin install owner/repo` likho, repo mein ek plugin ho to turant install. Pehle marketplace add, refresh, search sab karna padta tha. Bas dhyan rahe, koi confirmation nahi aata aur plugin tumhari machine pe hooks aur MCP chala sakta hai — install se pehle repo padh lo."
 },
 {
  "id": "mcp-web",
  "track": "feature",
  "name": "claude mcp add --web: a connector everywhere",
  "category": "latest",
  "level": 4,
  "hook": "Add an MCP server once; it works in terminal, web and desktop.",
  "hook_hi": "Ek baar MCP add — har jagah kaam karega.",
  "why": "claude mcp add --web adds a remote MCP server as a claude.ai connector from your terminal. Your cloud sessions and scheduled tasks can use it too.",
  "example": {
   "before": "Set up Linear MCP locally and again on the web.",
   "after": "claude mcp add --web linear <url>"
  },
  "steps": [
   "claude mcp add --web <name> <url>",
   "Authorize in the browser",
   "Use it from any surface"
  ],
  "try_now": "claude mcp add --web <name> <server-url>",
  "challenge": "Add one server as a connector and use it in a cloud session.",
  "sources": [
   "https://code.claude.com/docs/en/mcp",
   "https://code.claude.com/docs/en/changelog"
  ],
  "min_version": "2.1.335",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "general"
  ],
  "uses": [],
  "study": {
   "what": "`claude mcp add --web <name> <https-url>` adds a remote MCP server to your claude.ai account as a connector, from your terminal. Then claude.ai, the desktop app, cloud sessions and scheduled tasks can use it too. Needs a claude.ai login on a paid plan and v2.1.330+ (Team/Enterprise: v2.1.332+).",
   "why_it_works": "Normally an MCP server added in the terminal exists only in that local Claude Code config. A connector lives in your claude.ai account, so every surface that uses the account sees it. You set it up once and sign in once. On Team and Enterprise, Claude Code first checks your organization's connectors and the directory, so you join an existing one instead of making a copy.",
   "how": [
    "1. Sign in with `/login` using claude.ai.",
    "2. Run `claude mcp add --web notion https://mcp.notion.com/mcp` (name first, then the https address).",
    "3. Authorize the connector in the browser when asked.",
    "4. Open claude.ai or a cloud session and check the connector is listed.",
    "5. For an http:// or local server, use `claude mcp add --transport http` instead."
   ],
   "walkthrough": [
    "Before: You set up the Linear MCP server locally, and then again by hand on the web.",
    "During: You run `claude mcp add --web linear <server-url>` in your terminal.",
    "During: A browser page asks you to authorize Linear; you accept.",
    "During: You start a cloud session for a bug fix on your phone.",
    "During: You ask 'which Linear issues are assigned to me this sprint?' and it answers.",
    "After: A weekly scheduled task can now use Linear too, with no extra setup."
   ],
   "pitfalls": [
    {
     "mistake": "Passing extra options like --transport with --web.",
     "avoid": "--web takes only a name and an https address."
    },
    {
     "mistake": "Using it with an API key or a third-party provider.",
     "avoid": "It needs a claude.ai login and feature-flag fetching."
    },
    {
     "mistake": "Adding an untrusted server to your whole account.",
     "avoid": "A connector reaches every surface. Add only servers you trust."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add one trusted remote server with --web."
    },
    {
     "level": "medium",
     "task": "Use that connector in a cloud session or on claude.ai."
    },
    {
     "level": "stretch",
     "task": "Use it from a scheduled task that writes a weekly summary."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/mcp",
     "note": "Section 'Add a connector from your terminal' and its messages."
    },
    {
     "url": "https://code.claude.com/docs/en/changelog",
     "note": "Release note that added --web."
    }
   ],
   "minutes": 6
  },
  "study_hi": "`claude mcp add --web` se ek remote MCP server tumhare claude.ai account mein connector ban jaata hai. Ek baar terminal se add karo — phir claude.ai, desktop, cloud sessions aur scheduled tasks sab mein kaam karega. Paid plan aur claude.ai login chahiye. Sirf trusted server add karo, kyunki yeh har jagah pahunchta hai."
 },
 {
  "id": "review-stack",
  "track": "feature",
  "name": "/code-review --stack",
  "category": "latest",
  "level": 5,
  "hook": "Review a whole stack of branches in one go.",
  "hook_hi": "Poora branch stack ek saath review.",
  "why": "/code-review --stack reviews a branch and the ones it's stacked on, grouping findings by branch; with --comment each goes to its own PR.",
  "example": {
   "before": "Review 4 stacked PRs one at a time.",
   "after": "/code-review --stack --comment"
  },
  "steps": [
   "Check out the top branch",
   "/code-review --stack",
   "Add --comment to post on each PR"
  ],
  "try_now": "/code-review --stack",
  "challenge": "Run it on your next stack.",
  "sources": [
   "https://code.claude.com/docs/en/code-review-local",
   "https://code.claude.com/docs/en/changelog"
  ],
  "min_version": "2.1.352",
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "git_pr"
  ],
  "uses": [
   "/code-review"
  ],
  "study": {
   "what": "`/code-review --stack` reviews a branch and the branches it is stacked on in one run, with findings grouped by branch. Add `--comment` and each finding is posted on its own branch's pull request.",
   "why_it_works": "With stacked PRs (small branches built on top of each other), reviewing one at a time misses problems between branches and repeats work. Reviewing the stack together gives the reviewer the whole picture, while grouping keeps each finding tied to the branch that caused it. Each PR gets only its own comments. It reviews for correctness bugs, not style.",
   "how": [
    "1. Check out the top branch of your stack: `git switch feature-part-4`.",
    "2. Run `/code-review --stack`.",
    "3. Read findings grouped by branch; fix them on the right branch.",
    "4. Run `/code-review --stack --comment` to post each finding on its own PR.",
    "5. Raise depth for risky stacks, for example `/code-review high --stack`."
   ],
   "walkthrough": [
    "Before: You have 4 stacked PRs for a payments feature: schema, API, UI, flags.",
    "During: You check out the flags branch, which sits on top.",
    "During: You run `/code-review --stack`.",
    "During: It finds a null check missing in the API branch and an unused migration column in the schema branch.",
    "During: You fix each on its own branch and rebase the stack.",
    "After: `/code-review --stack --comment` posts the remaining note on the UI PR only."
   ],
   "pitfalls": [
    {
     "mistake": "Running it from a branch in the middle of the stack.",
     "avoid": "Check out the top branch so the whole stack is covered."
    },
    {
     "mistake": "Fixing every finding on the top branch.",
     "avoid": "Fix each finding on the branch it belongs to, then rebase."
    },
    {
     "mistake": "Expecting style feedback.",
     "avoid": "It looks for correctness bugs. Use /simplify for cleanups."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Run /code-review on one branch to learn the output."
    },
    {
     "level": "medium",
     "task": "Run /code-review --stack on your next stack of 2+ branches."
    },
    {
     "level": "stretch",
     "task": "Post with --comment and compare how reviewers respond."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/code-review-local",
     "note": "Official guide to /code-review: levels, targets, flags."
    },
    {
     "url": "https://code.claude.com/docs/en/changelog",
     "note": "Release note that added --stack."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Stacked PRs — ek ke upar ek chhoti branches — ko ek-ek review karna slow hai aur beech ke bugs chhoot jaate hain. /code-review --stack poora stack ek saath review karta hai aur findings branch ke hisaab se group karta hai. --comment lagao to har finding apne PR pe post hoti hai. Top branch se chalao."
 },
 {
  "id": "ralph-loop",
  "track": "feature",
  "name": "Ralph loop: same prompt until it's done",
  "category": "automation",
  "level": 5,
  "hook": "Run Claude in a loop on one prompt until a big task is finished.",
  "hook_hi": "Ek prompt, baar-baar — jab tak kaam poora na ho.",
  "why": "The official ralph-loop plugin re-runs the same prompt, so Claude picks up from files and git each time. Claude Code's built-in /goal now covers many of the same cases; ralph-loop is for long, plan-driven builds.",
  "example": {
   "before": "You restart Claude 8 times on a big spec.",
   "after": "ralph-loop runs 'build the next unchecked item in PLAN.md' until all are ticked."
  },
  "steps": [
   "Write PLAN.md with checkboxes",
   "/plugin install ralph-loop@claude-plugins-official",
   "Start the loop with a stop condition"
  ],
  "try_now": "/plugin install ralph-loop@claude-plugins-official",
  "challenge": "Loop on a 3-item plan and check the commits.",
  "sources": [
   "https://github.com/anthropics/claude-plugins-official",
   "https://code.claude.com/docs/en/goal",
   "https://www.anthropic.com/research/effective-harnesses-for-long-running-agents"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "big_changes",
   "no_done_line"
  ],
  "uses": [],
  "study": {
   "what": "Ralph loop is an official plugin that runs the same prompt again and again inside your session. A Stop hook catches Claude when it tries to finish and feeds the prompt back, until Claude outputs a completion phrase or a max number of rounds is reached. Claude sees its earlier work through files and git each time.",
   "why_it_works": "Big tasks often stop early because the model thinks it is done. The loop keeps going while the files on disk hold progress, so each round starts from real state, not memory. It works best with a clear plan and a checkable end, like tests passing. Claude Code now also has a built-in `/goal`, where a separate model checks your condition after each turn.",
   "how": [
    "1. Write PLAN.md with a checkbox per task and clear 'done' rules.",
    "2. Install: `/plugin install ralph-loop@claude-plugins-official`.",
    "3. Start: `/ralph-loop \"Build the next unchecked item in PLAN.md, run tests, tick it. Output <promise>DONE</promise> when all are ticked.\" --completion-promise \"DONE\" --max-iterations 20`.",
    "4. Stop any time with `/cancel-ralph`.",
    "5. In Claude Code you can also try the built-in `/goal all items in PLAN.md are ticked and tests pass`."
   ],
   "walkthrough": [
    "Before: You restart Claude 8 times to finish a 12-item spec for a CLI tool.",
    "During: You write PLAN.md with 12 checkboxes and test commands.",
    "During: You start /ralph-loop with --max-iterations 20 in auto mode.",
    "During: Each round Claude reads PLAN.md and git log, builds one item, runs tests and commits.",
    "During: On round 13 all boxes are ticked and Claude outputs DONE.",
    "After: You review 12 small commits instead of one huge change."
   ],
   "pitfalls": [
    {
     "mistake": "A vague prompt like 'make it good'.",
     "avoid": "Give checkable criteria: tests pass, items ticked, an exact completion phrase."
    },
    {
     "mistake": "No --max-iterations.",
     "avoid": "The default is unlimited. Always set a limit to control cost."
    },
    {
     "mistake": "Running it in Manual mode and leaving.",
     "avoid": "Every tool call will wait for you. Use auto mode or a sandbox for unattended runs."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install the plugin and read its README."
    },
    {
     "level": "medium",
     "task": "Loop on a 3-item plan and check the commits."
    },
    {
     "level": "stretch",
     "task": "Run the same plan with /ralph-loop and with /goal and compare."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop",
     "note": "The plugin, its commands and prompt tips."
    },
    {
     "url": "https://code.claude.com/docs/en/goal",
     "note": "Built-in /goal and how it compares to loops and hooks."
    },
    {
     "url": "https://www.anthropic.com/research/effective-harnesses-for-long-running-agents",
     "note": "Why progress files help long-running agents."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Ralph loop ek hi prompt ko baar-baar chalata hai — jab Claude rukna chahe, Stop hook wahi prompt wapas de deta hai, jab tak 'DONE' jaisa phrase na aaye. Progress files aur git mein rehti hai, isliye har round asli state se shuru hota hai. Saaf plan aur check hone wala end chahiye, aur --max-iterations hamesha lagao. Claude Code ka built-in /goal bhi aisa hi kaam karta hai."
 },
 {
  "id": "superpowers",
  "track": "feature",
  "name": "Superpowers: a full dev workflow as skills",
  "category": "extend",
  "level": 4,
  "hook": "Brainstorm → plan → test-first → subagents, as ready-made skills.",
  "hook_hi": "Design se test tak, poora workflow ready-made.",
  "why": "obra/superpowers is a popular, maintained skills library that walks Claude through design, planning, TDD and review. It's a strong default workflow to copy.",
  "example": {
   "before": "Jump straight into code; rework later.",
   "after": "Brainstorm skill → plan file → subagent builds each task with tests."
  },
  "steps": [
   "/plugin install obra/superpowers (or via its marketplace)",
   "Start a feature: 'let's brainstorm X'",
   "Follow the plan it writes"
  ],
  "try_now": "/plugin install obra/superpowers",
  "challenge": "Build one small feature through its brainstorm → plan → execute flow.",
  "sources": [
   "https://code.claude.com/docs/en/plugins/install",
   "https://github.com/obra/superpowers"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "no_plan_big",
   "fixup_chains"
  ],
  "uses": [],
  "study": {
   "what": "Superpowers is a popular open-source skills library by Jesse Vincent (obra). It guides Claude through a full development flow: brainstorm the design, write a plan, build with test-first (TDD), use subagents per task, and review. It is available in Anthropic's official plugin marketplace.",
   "why_it_works": "Many bad results come from jumping into code before the problem is clear. Superpowers makes Claude ask questions first, write the plan down, and prove each step with tests, which matches Anthropic's own 'explore, plan, then code' advice. Each task runs in a fresh subagent with a clear brief, so context stays clean. The skills trigger by themselves when the task fits.",
   "how": [
    "1. Install: `/plugin install superpowers@claude-plugins-official` (or `/plugin install obra/superpowers`).",
    "2. Start a feature in plain words: `Let's brainstorm a CSV export for the reports page.`",
    "3. Answer Claude's questions one by one; approve the design.",
    "4. Let it write the plan file, then choose subagent-driven execution.",
    "5. Review the result; use its debugging skill when a test fails."
   ],
   "walkthrough": [
    "Before: You ask for 'CSV export' and Claude writes 300 lines, then you fix it four times.",
    "During: With Superpowers, Claude asks: which columns, how big can exports get, who can download?",
    "During: You agree on streaming for large files and admin-only access.",
    "During: It writes a plan with 5 tasks, each with a test first.",
    "During: A subagent builds each task; a review step checks it against the plan.",
    "After: The feature passes tests on the first full run, with one small fix."
   ],
   "pitfalls": [
    {
     "mistake": "Using the full flow for a one-line fix.",
     "avoid": "For tiny changes just ask directly; use the flow for real features."
    },
    {
     "mistake": "Skipping the questions to go faster.",
     "avoid": "The questions are the value. Short answers are fine."
    },
    {
     "mistake": "Installing many workflow plugins together.",
     "avoid": "They can conflict and cost context. Pick one main workflow."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install it and read the list of skills it adds."
    },
    {
     "level": "medium",
     "task": "Build one small feature through brainstorm, plan and execute."
    },
    {
     "level": "stretch",
     "task": "Compare fixups and time for one feature with and without the flow."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/obra/superpowers",
     "note": "The skills library and its docs."
    },
    {
     "url": "https://code.claude.com/docs/en/plugins/install",
     "note": "How to install plugins."
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Anthropic's explore-plan-code advice that this flow follows."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Superpowers ek open-source skills library hai jo Claude ko poora dev workflow sikhati hai — pehle brainstorm, phir plan, phir test-first code, har task ke liye alag subagent, aur review. Zyada galtiyan seedha code mein kood jaane se hoti hain; yeh pehle sawaal puchta hai aur plan likhta hai. Chhote fix ke liye zarurat nahi, asli features pe use karo."
 },
 {
  "id": "frontend-design",
  "track": "feature",
  "name": "frontend-design skill for UI that isn't generic",
  "category": "verify",
  "level": 4,
  "hook": "Stop getting the same purple-gradient UI; get a real design direction.",
  "hook_hi": "Generic UI nahi — soch-samajh ke design.",
  "why": "The official frontend-design plugin teaches Claude to pick a clear visual direction, typography and layout. UI work looks intentional, not template-made.",
  "example": {
   "before": "'make it look better' ×4.",
   "after": "With frontend-design: one pass with a named style and spacing system."
  },
  "steps": [
   "/plugin install frontend-design@claude-plugins-official",
   "Ask for a UI with a direction (calm, dense, editorial)",
   "Iterate once with screenshots"
  ],
  "try_now": "/plugin install frontend-design@claude-plugins-official",
  "challenge": "Redesign one screen with the skill on.",
  "sources": [
   "https://github.com/anthropics/claude-plugins-official",
   "https://github.com/anthropics/skills"
  ],
  "min_version": null,
  "works_with": [
   "Claude Code"
  ],
  "signals": [
   "ui_work",
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "frontend-design is an official Anthropic plugin with a skill for UI work. It makes Claude pick a clear visual direction (fonts, colors, layout, motion) before writing code, so the result does not look like a generic template. Claude uses it automatically for frontend tasks once installed.",
   "why_it_works": "Without guidance, models fall back to the most common choices: the same fonts, purple gradients, centered cards. The skill asks Claude to commit to a specific style that fits the product, and to pay attention to typography and details. Anthropic's 'prompting for frontend aesthetics' cookbook shows this kind of guidance clearly improves design quality.",
   "how": [
    "1. Install: `/plugin install frontend-design@claude-plugins-official`.",
    "2. Ask with context: `Build a settings page for a calm note-taking app for writers. Dense, editorial feel.`",
    "3. Let Claude state its design direction before code, and correct it if needed.",
    "4. Run the page and share a screenshot back for one round of fixes.",
    "5. Save the chosen fonts, colors and spacing as a short design note for future screens."
   ],
   "walkthrough": [
    "Before: You asked 'make it look better' four times and got small changes to the same template.",
    "During: You install frontend-design and describe the app, users and mood.",
    "During: Claude proposes a serif heading font, a warm off-white background and a tight 8px spacing scale.",
    "During: You say 'less animation'; it keeps the type and calms the motion.",
    "During: You paste a screenshot; it fixes uneven card heights.",
    "After: The screen looks designed for your product, and you reuse the style note for the next page."
   ],
   "pitfalls": [
    {
     "mistake": "Asking without context ('make a dashboard').",
     "avoid": "Say who uses it, the mood and one or two reference sites."
    },
    {
     "mistake": "Accepting a bold style that hurts readability.",
     "avoid": "Check contrast and text size; ask for accessible colors."
    },
    {
     "mistake": "A new direction on every screen.",
     "avoid": "Save the style once and ask Claude to follow it everywhere."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Install the plugin and redesign one small component."
    },
    {
     "level": "medium",
     "task": "Redesign one full screen with a stated direction and one screenshot round."
    },
    {
     "level": "stretch",
     "task": "Write a one-page style guide from the result and build a second screen that follows it."
    }
   ],
   "go_deeper": [
    {
     "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design",
     "note": "The plugin and example prompts."
    },
    {
     "url": "https://github.com/anthropics/claude-cookbooks/blob/main/coding/prompting_for_frontend_aesthetics.ipynb",
     "note": "Anthropic cookbook on prompting for better UI design."
    },
    {
     "url": "https://github.com/anthropics/skills",
     "note": "Anthropic's skills repository, where the skill also lives."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Bina guidance ke AI har baar same generic UI deta hai — wahi fonts, purple gradient, center cards. frontend-design plugin Claude ko code se pehle ek clear design direction chunne ko bolta hai — fonts, colors, spacing, sab soch-samajh ke. Achha result chahiye to batao app kiske liye hai aur feel kaisi chahiye. Ek baar style fix karo, phir har screen pe wahi follow karwao."
 },
 {
  "id": "p-goal-and-why",
  "track": "principle",
  "name": "Give the goal and the why",
  "category": "asking",
  "level": 1,
  "hook": "Say why you want it; the AI makes the choices you didn't spell out.",
  "hook_hi": "Kyun chahiye ye batao — AI khud sahi faisle lega.",
  "why": "When an AI knows the purpose, it fills gaps the way you would. Anthropic, OpenAI and Google guides all say the same: context and reasons beat louder instructions.",
  "example": {
   "before": "'Shorten this email.'",
   "after": "'Shorten this email: it goes to a busy VP who reads on her phone and must approve the budget by Friday.'"
  },
  "steps": [
   "Add one line: who it's for and why",
   "Add what matters most if trade-offs appear",
   "In Claude Code: put lasting 'why' in CLAUDE.md"
  ],
  "try_now": "Before you start: the goal is ___, it's for ___, and what matters most is ___.",
  "challenge": "Add a 'because' to your next 5 prompts and count fix-ups.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#add-context-to-improve-performance",
   "https://platform.openai.com/docs/guides/prompt-engineering",
   "https://ai.google.dev/gemini-api/docs/prompting-strategies"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "no_why",
   "short_prompts",
   "fixup_chains"
  ],
  "uses": [],
  "study": {
   "what": "Tell the AI the goal of the task, who it is for, and why it matters. One extra line of purpose helps the AI make the many small choices you did not write down.",
   "why_it_works": "Every request leaves gaps: length, tone, what to keep, what to cut. If the AI knows the purpose, it can fill those gaps the way you would. Anthropic's prompting guide says that explaining the reason behind an instruction gives better results than repeating the instruction more strongly. OpenAI's and Google's prompting guides give the same advice: add context and purpose.",
   "how": [
    "1. Write the task in one line.",
    "2. Add 'The goal is ___ and it is for ___.'",
    "3. Add what matters most if there is a trade-off, for example 'accuracy matters more than speed'.",
    "4. Read the answer and check whether its choices match your goal.",
    "5. In Claude Code: put the lasting 'why' of the project (users, priorities) in CLAUDE.md, using /init to create it or /memory to edit it."
   ],
   "walkthrough": [
    "Before: Priya asks, 'Shorten this email.' The AI cuts it to 3 lines and removes the budget numbers.",
    "During: She rewrites: 'Shorten this email. It goes to a busy VP who reads on her phone. She must approve the budget by Friday.'",
    "During: She adds: 'The budget number and the deadline matter most.'",
    "During: The AI keeps the number and the date in the first line and puts the details below.",
    "After: One round instead of three. The VP replies 'approved' the same day."
   ],
   "pitfalls": [
    {
     "mistake": "Giving the task only, with no reason.",
     "avoid": "Add one 'because' or 'so that' line to every non-trivial ask."
    },
    {
     "mistake": "Writing a long background story.",
     "avoid": "Keep the purpose to 1-2 sentences: who, why, what matters most."
    },
    {
     "mistake": "Saying the goal but not the trade-off.",
     "avoid": "Say what wins when two things conflict, like speed versus correctness."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add 'because ___' to your next prompt and compare the answer with an older one."
    },
    {
     "level": "medium",
     "task": "For 5 prompts today, write goal + audience + top priority. Count how many fix-ups you needed."
    },
    {
     "level": "stretch",
     "task": "Write a 3-line 'project purpose' note and save it in your AI tool's custom instructions or project rules."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#add-context-to-improve-performance",
     "note": "Anthropic's guide: why context and reasons improve results"
    },
    {
     "url": "https://platform.openai.com/docs/guides/prompt-engineering",
     "note": "OpenAI's prompting guide, same advice for GPT models"
    },
    {
     "url": "https://ai.google.dev/gemini-api/docs/prompting-strategies",
     "note": "Google's Gemini prompting strategies"
    }
   ],
   "minutes": 8
  },
  "study_hi": "AI ko sirf kaam mat batao, ye bhi batao ki kyun chahiye aur kiske liye hai. Jab AI ko purpose pata hota hai, toh jo cheezein tumne nahi likhi — length, tone, kya rakhna hai — wo khud sahi decide karta hai. Anthropic ki guide bolti hai ki instruction ka reason dena, usse zor se repeat karne se zyada kaam karta hai. OpenAI aur Google ki guides bhi yahi kehti hain."
 },
 {
  "id": "p-done-when",
  "track": "principle",
  "name": "Define 'done' and how it's checked",
  "category": "asking",
  "level": 1,
  "hook": "Say what finished looks like, and how you'll check it.",
  "hook_hi": "'Done' kaisa dikhega — pehle hi bata do.",
  "why": "Without a finish line, an AI stops too early or keeps polishing. A checkable 'done' turns a vague wish into a task that can be completed — and judged.",
  "example": {
   "before": "'Clean up the dataset.'",
   "after": "'Clean the dataset. Done when: no duplicate emails, dates are ISO, and you print the row count before and after.'"
  },
  "steps": [
   "Write 'Done when:' with 2–3 checks",
   "Make at least one check countable or runnable",
   "In Claude Code: /goal <condition> keeps it going until the check is true"
  ],
  "try_now": "Done when: ___, ___ and ___. Report each check at the end.",
  "challenge": "Add 'Done when' to every task today.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview",
   "https://cursor.com/blog/agent-best-practices"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "no_done_line",
   "fixup_chains"
  ],
  "uses": [],
  "study": {
   "what": "Before the AI starts, write what 'finished' looks like and how you will check it. Use 2-3 clear checks, at least one that can be counted or run.",
   "why_it_works": "Without a finish line, the AI guesses when to stop. It may stop too early or keep polishing things you did not ask for. A checkable finish line turns a vague wish into a task that can be completed and judged. Claude Code's best-practices guide calls giving a check to run one of the most useful things you can do.",
   "how": [
    "1. Write the task.",
    "2. Add 'Done when:' with 2-3 checks.",
    "3. Make at least one check a number, a test or a command that can be run.",
    "4. Ask the AI to report each check at the end: pass or fail.",
    "5. In Claude Code: /goal <condition>, for example '/goal all tests in tests/billing pass and lint is clean'. Claude keeps working until a model judges the condition is met."
   ],
   "walkthrough": [
    "Before: Ravi asks, 'Clean up the customers dataset.' The AI drops some columns he needed.",
    "During: He rewrites: 'Clean the dataset. Done when: no duplicate emails, all dates are ISO format (YYYY-MM-DD), and no columns are removed.'",
    "During: He adds: 'Print the row count before and after, and list how many duplicates you removed.'",
    "During: The AI reports: 10,240 rows before, 9,985 after, 255 duplicates removed, all 14 columns kept.",
    "After: Ravi checks two numbers instead of reading the whole file. Done in one round."
   ],
   "pitfalls": [
    {
     "mistake": "Checks that cannot be checked, like 'make it good'.",
     "avoid": "Use numbers, tests, word limits or a named list of items."
    },
    {
     "mistake": "Too many checks, so none get attention.",
     "avoid": "Keep 2-3 checks that really matter."
    },
    {
     "mistake": "Trusting 'done' without seeing the checks.",
     "avoid": "Ask for each check with its result, pass or fail."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add 'Done when:' to your next task."
    },
    {
     "level": "medium",
     "task": "For a writing task, use: 'Done when it is under 150 words and names all 3 risks.' Count the words yourself."
    },
    {
     "level": "stretch",
     "task": "Write a 'Done when' with one command that can be run (a test, a linter, a row count) and ask the AI to run it."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run",
     "note": "Claude Code guide: give the AI a check to run"
    },
    {
     "url": "https://code.claude.com/docs/en/goal",
     "note": "How /goal keeps Claude working until a condition is met"
    },
    {
     "url": "https://cursor.com/blog/agent-best-practices",
     "note": "Cursor's agent best practices on clear success criteria"
    }
   ],
   "minutes": 8
  },
  "study_hi": "Kaam shuru hone se pehle likh do ki 'done' kaisa dikhega aur tum kaise check karoge. Bina finish line ke AI ya toh jaldi ruk jata hai ya bekaar polish karta rehta hai. 2-3 checks do, jinme se ek count ya run ho sake — jaise row count ya test. Claude Code ki guide bhi kehti hai ki check dena sabse useful habit hai."
 },
 {
  "id": "p-examples",
  "track": "principle",
  "name": "Show an example of good output",
  "category": "asking",
  "level": 2,
  "hook": "One good example beats a paragraph of description.",
  "hook_hi": "Ek achha example, lambe explanation se behtar.",
  "why": "Models copy the pattern of examples closely: tone, length, format. This is one of the oldest, best-tested findings (few-shot prompting) and every vendor guide recommends it.",
  "example": {
   "before": "'Write release notes, friendly but concise.' (×3 rewrites)",
   "after": "'Write release notes in the style of these two:' + 2 past notes you liked."
  },
  "steps": [
   "Find 1–3 outputs you liked, ideally different from each other",
   "Paste them clearly marked as examples",
   "Say what to copy (tone, length) and what to change"
  ],
  "try_now": "Match the style of these examples: ___",
  "challenge": "Use an example in your next writing task.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#use-examples-effectively",
   "https://ai.google.dev/gemini-api/docs/prompting-strategies",
   "https://arxiv.org/abs/2005.14165"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "many_corrections",
   "docs_work"
  ],
  "uses": [],
  "study": {
   "what": "Paste one to three examples of the output you want. The AI copies their tone, length and format much better than it follows a description.",
   "why_it_works": "Language models are very good at continuing a pattern. When they see examples, they copy the style closely. This is called few-shot prompting, and the GPT-3 paper (Brown et al., 2020, 'Language Models are Few-Shot Learners') showed how strongly it works. Anthropic's and Google's guides both recommend examples, and say to make them varied so the AI does not copy one detail too closely.",
   "how": [
    "1. Find 1-3 outputs you liked. Choose ones that are different from each other.",
    "2. Paste them and mark them clearly as examples, for example inside <example> tags or under 'EXAMPLE 1:'.",
    "3. Say what to copy (tone, length, structure) and what must change (the content).",
    "4. Check the result against the examples, not against your memory.",
    "5. In Claude Code: point to a good existing file with @, for example 'Write the new endpoint in the same style as @src/api/orders.ts'."
   ],
   "walkthrough": [
    "Before: Meera asks for 'friendly but short release notes'. She rewrites the AI's answer three times.",
    "During: She finds two past release notes her team liked: one for a bug fix, one for a new feature.",
    "During: She writes: 'Write release notes for v2.4 in the style of these two examples. Copy the length and tone. Use the new changes below.'",
    "During: The AI writes 4 short bullets with the same 'what changed / why you care' pattern.",
    "After: First answer is usable. She saves the two examples in a file for next time."
   ],
   "pitfalls": [
    {
     "mistake": "Giving only one example, so the AI copies its exact words.",
     "avoid": "Give 2-3 varied examples and say 'copy the style, not the content'."
    },
    {
     "mistake": "Examples mixed into instructions.",
     "avoid": "Mark them clearly with tags or headings."
    },
    {
     "mistake": "Examples that have a mistake you did not notice.",
     "avoid": "Check your examples first; the AI will copy errors too."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Use one example of a good message in your next writing ask."
    },
    {
     "level": "medium",
     "task": "For a data task, show 2 rows of the target table before asking it to convert 200 rows."
    },
    {
     "level": "stretch",
     "task": "Build a small 'examples file' for one task you do every week and use it 3 times."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#use-examples-effectively",
     "note": "Anthropic's guide on using examples well"
    },
    {
     "url": "https://www.promptingguide.ai/techniques/fewshot",
     "note": "Simple explanation of few-shot prompting"
    },
    {
     "url": "https://arxiv.org/abs/2005.14165",
     "note": "The GPT-3 paper that showed few-shot learning"
    }
   ],
   "minutes": 8
  },
  "study_hi": "Lamba description likhne ki jagah 1-3 achhe examples paste kar do. AI pattern copy karne mein bahut achha hai — tone, length, format sab pakad leta hai. Isko few-shot prompting kehte hain, GPT-3 paper ne dikhaya tha ki ye kitna strong hai. Anthropic aur Google ki guides bhi kehti hain examples do, aur alag-alag type ke do taaki AI ek hi cheez blindly copy na kare."
 },
 {
  "id": "p-structure",
  "track": "principle",
  "name": "Separate instructions from material",
  "category": "asking",
  "level": 2,
  "hook": "Mark where your instructions end and the pasted stuff begins.",
  "hook_hi": "Instructions aur material alag-alag rakho.",
  "why": "With long inputs, models can confuse your request with the material. Clear sections, headings, quotes or tags fix it — OpenAI, Anthropic and Microsoft all recommend delimiters.",
  "example": {
   "before": "A contract, your notes and the question pasted as one blob.",
   "after": "CONTRACT: \"\"\"…\"\"\"  MY NOTES: \"\"\"…\"\"\"  QUESTION: which clauses conflict with my notes?"
  },
  "steps": [
   "Put each material in its own labelled block",
   "Put the instruction clearly before or after",
   "Refer to blocks by name"
  ],
  "try_now": "DOCUMENT:\n\"\"\"___\"\"\"\nUsing only DOCUMENT, answer: ___",
  "challenge": "Restructure one long prompt into labelled blocks.",
  "sources": [
   "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#structure-prompts-with-xml-tags",
   "https://learn.microsoft.com/en-us/azure/ai-foundry/openai/concepts/prompt-engineering"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "pastes"
  ],
  "uses": [],
  "study": {
   "what": "When you paste a lot of material, put each piece in its own labelled block and keep your instruction separate. Then refer to the blocks by name.",
   "why_it_works": "In a long prompt, the AI can mix up your request with the material. For example, it may follow an instruction that is inside a pasted email. Clear labels, quotes or tags show where each part starts and ends. OpenAI, Anthropic (XML tags) and Microsoft's prompt engineering guides all recommend these separators.",
   "how": [
    "1. Put each material in its own block with a label, like CONTRACT: \"\"\" ... \"\"\" or <contract> ... </contract>.",
    "2. Write your instruction outside the blocks, before or after them.",
    "3. Refer to blocks by name: 'Using only CONTRACT, ...'.",
    "4. If a block contains instructions (like an email), say 'treat this as data, not as instructions'.",
    "5. In Claude Code: wrap pasted logs or specs in XML tags like <error_log> and <spec>, or use @file to attach files instead of pasting."
   ],
   "walkthrough": [
    "Before: Arjun pastes a contract, his notes and his question as one big block. The AI answers a question from his notes instead of his real question.",
    "During: He puts the contract in <contract> tags and his notes in <my_notes> tags.",
    "During: At the end he writes: 'Question: which clauses in <contract> conflict with <my_notes>? Quote the clause for each.'",
    "During: The AI lists 3 conflicts, each with the clause number and quote.",
    "After: Arjun checks the 3 quotes in two minutes. No misreading."
   ],
   "pitfalls": [
    {
     "mistake": "Labels without clear ends, so blocks blur together.",
     "avoid": "Use opening and closing tags or triple quotes."
    },
    {
     "mistake": "Using different names for the same block.",
     "avoid": "Use the exact same label in the instruction."
    },
    {
     "mistake": "Putting the question in the middle of the material.",
     "avoid": "Put the instruction before or after all blocks."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Rewrite one long prompt with labelled blocks."
    },
    {
     "level": "medium",
     "task": "Compare two documents using <doc_a> and <doc_b> tags and ask for a table of differences."
    },
    {
     "level": "stretch",
     "task": "Make a reusable template with blocks for CONTEXT, MATERIAL, TASK and FORMAT."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#structure-prompts-with-xml-tags",
     "note": "Anthropic's guide on XML tags"
    },
    {
     "url": "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
     "note": "OpenAI's tips, including separators"
    },
    {
     "url": "https://learn.microsoft.com/en-us/azure/ai-foundry/openai/concepts/prompt-engineering",
     "note": "Microsoft's prompt engineering concepts"
    }
   ],
   "minutes": 7
  },
  "study_hi": "Jab bahut saara material paste karo, toh har cheez ko alag label wale block mein rakho aur instruction alag likho. Warna AI confuse ho jata hai ki kya tumhara sawaal hai aur kya sirf material. Tags ya triple quotes se clear ho jata hai kahan kya shuru aur khatam hota hai. OpenAI, Anthropic aur Microsoft teeno ye recommend karte hain."
 },
 {
  "id": "p-long-docs",
  "track": "principle",
  "name": "Long inputs: question at the end, quotes first",
  "category": "context",
  "level": 3,
  "hook": "With big documents, ask for the relevant quotes first, then the answer.",
  "hook_hi": "Lambe document mein pehle quotes, phir jawab.",
  "why": "Research shows models miss facts buried in the middle of long inputs ('lost in the middle'). Pulling quotes first and restating the question at the end helps any model.",
  "example": {
   "before": "'Summarise the risks:' + three 40-page reports.",
   "after": "Reports first → 'First quote every line about risk, then summarise the top 5 with the quote for each.'"
  },
  "steps": [
   "Put long material first",
   "Ask for relevant quotes",
   "Ask the question last (repeat key instructions at the end)"
  ],
  "try_now": "First pull the exact quotes relevant to ___, then answer using only those quotes.",
  "challenge": "Try quote-then-answer on one long document.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#long-context-prompting",
   "https://arxiv.org/abs/2307.03172",
   "https://cookbook.openai.com/examples/gpt4-1_prompting_guide"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "pastes"
  ],
  "uses": [],
  "study": {
   "what": "For very long documents, put the document first, ask the AI to pull out the exact relevant quotes, and ask your question at the end. Then it answers from the quotes.",
   "why_it_works": "Research ('Lost in the Middle', Liu et al., 2023) found that models often miss facts placed in the middle of long inputs. Asking for quotes first makes the model search the whole text before it answers. Anthropic's long-context tips say that putting the question at the end can improve answers noticeably, and OpenAI's GPT-4.1 guide suggests repeating key instructions at the end.",
   "how": [
    "1. Paste the long material first, each document in its own labelled block.",
    "2. Ask: 'First, quote every line that is relevant to ___.'",
    "3. Then ask: 'Using only these quotes, answer ___.'",
    "4. Put the question and key rules at the very end of the prompt.",
    "5. Spot-check 1-2 quotes in the original.",
    "6. In Claude Code: attach the files with @path, then ask for quotes with file names first, and the answer after."
   ],
   "walkthrough": [
    "Before: Sana pastes three 40-page vendor reports and asks at the top, 'Summarise the risks.' The summary misses a risk on page 22.",
    "During: She puts the three reports first, inside <report_a>, <report_b> and <report_c> tags.",
    "During: At the end she writes: 'First quote every sentence about risk, with report name. Then list the top 5 risks, each with its quote.'",
    "During: The AI finds 14 quotes, including the one on page 22, and ranks 5 risks.",
    "After: Each risk has a quote, so Sana checks them quickly and shares the list."
   ],
   "pitfalls": [
    {
     "mistake": "Asking the question at the top only.",
     "avoid": "Put the question last, or repeat it at the end."
    },
    {
     "mistake": "Accepting quotes without checking.",
     "avoid": "Search for one or two quotes in the original text."
    },
    {
     "mistake": "Pasting much more than needed.",
     "avoid": "Remove sections that clearly do not matter."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Try quote-then-answer on one long PDF or article."
    },
    {
     "level": "medium",
     "task": "Ask the same question with and without the quote step. Compare what each found."
    },
    {
     "level": "stretch",
     "task": "Use it on 3 documents at once and ask for a table: claim, quote, document."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#long-context-prompting",
     "note": "Anthropic's long-context tips"
    },
    {
     "url": "https://arxiv.org/abs/2307.03172",
     "note": "The 'Lost in the Middle' research paper"
    },
    {
     "url": "https://cookbook.openai.com/examples/gpt4-1_prompting_guide",
     "note": "OpenAI's guide on long context and instruction placement"
    }
   ],
   "minutes": 9
  },
  "study_hi": "Bade documents mein AI beech wali baatein miss kar deta hai — research paper 'Lost in the Middle' ne ye dikhaya. Isliye document pehle daalo, AI se pehle relevant quotes nikalwao, aur sawaal sabse end mein pucho. Quotes nikalne se AI poora text dekhta hai, aur tumhe har point ka saboot mil jata hai. Anthropic aur OpenAI dono ki guides ye tip deti hain."
 },
 {
  "id": "p-constraints",
  "track": "principle",
  "name": "State constraints and non-goals",
  "category": "asking",
  "level": 2,
  "hook": "Say what's off limits, or the AI will 'helpfully' redo everything.",
  "hook_hi": "Kya nahi karna — ye bhi batao.",
  "why": "AI tends to over-do: extra features, extra files, rewrites. Clear limits keep the change small and easy to review.",
  "example": {
   "before": "'Fix the typo on the pricing page.' → it also restyles the header.",
   "after": "'Fix the typo only. Don't change layout, other copy, or dependencies.'"
  },
  "steps": [
   "Add 'Only:' and 'Don't:' lines",
   "Name what's off limits",
   "Ask it to list other issues instead of fixing them"
  ],
  "try_now": "Only change ___. Don't touch ___. If you notice other issues, list them; don't fix them.",
  "challenge": "Add a Don't-line to your next 3 asks.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#overeagerness",
   "https://docs.github.com/en/copilot/concepts/prompting/prompt-engineering",
   "https://cursor.com/blog/agent-best-practices"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "many_corrections",
   "big_changes"
  ],
  "uses": [],
  "study": {
   "what": "Tell the AI what is off limits and what is out of scope. Add an 'Only:' line and a 'Don't:' line so the change stays small.",
   "why_it_works": "AI tools tend to over-do: they add extra features, touch extra files, or rewrite text you liked. Anthropic's guide has a section on this 'overeagerness' and says to ask for exactly the scope you want. Clear limits make the result smaller and easier to review. GitHub's and Cursor's guides also advise keeping requests specific and scoped.",
   "how": [
    "1. Write 'Only: ___' with the exact part to change.",
    "2. Write 'Don't: ___' with what must not change (layout, other files, dependencies, tone).",
    "3. Add: 'If you notice other problems, list them. Don't fix them.'",
    "4. Review: did anything outside 'Only' change?",
    "5. In Claude Code: review the diff with git diff before you accept, and put permanent limits (for example 'never add new dependencies without asking') in CLAUDE.md."
   ],
   "walkthrough": [
    "Before: Kabir asks, 'Fix the typo on the pricing page.' The AI fixes it and also restyles the header.",
    "During: He undoes it and writes: 'Fix the typo \"monthy\" only. Don't change layout, other text or dependencies.'",
    "During: He adds: 'If you see other issues, list them at the end.'",
    "During: The AI changes one word and lists 2 other issues: a broken link and an old price.",
    "After: A one-line change, easy to review. Kabir decides about the other 2 issues later."
   ],
   "pitfalls": [
    {
     "mistake": "Only saying what to do, with no limits.",
     "avoid": "Add one 'Don't' line for every non-trivial change."
    },
    {
     "mistake": "Limits so tight the task cannot be done.",
     "avoid": "Allow what is needed; block only what you would undo."
    },
    {
     "mistake": "Letting the AI fix 'other issues' on its own.",
     "avoid": "Ask for a list first; decide yourself."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add a 'Don't:' line to your next 3 asks."
    },
    {
     "level": "medium",
     "task": "For a planning task, write 'Hiring and budget are out of scope' and check the plan obeys it."
    },
    {
     "level": "stretch",
     "task": "Write a standing 'Don't' list of 3 items for your project and save it in your tool's rules."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#overeagerness",
     "note": "Anthropic's guide on overeager models"
    },
    {
     "url": "https://docs.github.com/en/copilot/concepts/prompting/prompt-engineering",
     "note": "GitHub Copilot's prompt engineering tips"
    },
    {
     "url": "https://cursor.com/blog/agent-best-practices",
     "note": "Cursor's agent best practices"
    }
   ],
   "minutes": 7
  },
  "study_hi": "AI ko batao kya nahi chhoona hai, warna wo 'help' karne ke chakkar mein sab badal deta hai — extra files, extra features. 'Only:' aur 'Don't:' line likho, aur bolo ki baaki problems sirf list kare, fix na kare. Anthropic ki guide isko overeagerness kehti hai. Isse change chhota rehta hai aur review karna aasaan hota hai."
 },
 {
  "id": "p-do-not-dont",
  "track": "principle",
  "name": "Say what to do, not only what not to do",
  "category": "asking",
  "level": 3,
  "hook": "'Write three short paragraphs' beats 'no bullet points, not too long'.",
  "hook_hi": "'Mat karo' ki jagah 'aise karo' bolo.",
  "why": "Positive instructions give the AI a target. OpenAI's and Anthropic's guides both advise saying what to do instead of only what to avoid.",
  "example": {
   "before": "'Don't be wordy, no jargon, no lists.'",
   "after": "'Write 3 short paragraphs a new hire would understand, in plain words.'"
  },
  "steps": [
   "Find your 'don't' rules",
   "Rewrite each as a 'do'",
   "Keep a 'don't' only for hard limits"
  ],
  "try_now": "Instead of ___, do ___.",
  "challenge": "Rewrite 3 'don'ts' in your saved instructions.",
  "sources": [
   "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#control-the-format-of-responses"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "Tell the AI what to do, not only what to avoid. 'Write three short paragraphs' gives a clear target; 'no bullet points, not too long' does not.",
   "why_it_works": "A 'don't' rule removes one option but does not say which option is right, so the AI still has to guess. A positive instruction gives it a clear target. Anthropic's guide on controlling format says to tell the model what to do instead of what not to do, and OpenAI's best-practices article gives the same advice. Keep a 'don't' only for hard limits.",
   "how": [
    "1. Collect your 'don't' rules from a prompt or saved rules file.",
    "2. For each, ask: what do I want instead?",
    "3. Rewrite it as a 'do', with a number if possible ('3 short paragraphs', 'under 100 words').",
    "4. Keep a 'don't' only for real hard limits (for example, 'don't share customer names').",
    "5. In Claude Code: rewrite the 'don't' rules in your CLAUDE.md the same way."
   ],
   "walkthrough": [
    "Before: Neha's prompt says, 'Don't be wordy, no jargon, no lists.' The answer is still long and uses words like 'synergy'.",
    "During: She asks herself what she really wants: a short text a new hire can read.",
    "During: She rewrites: 'Write 3 short paragraphs a new hire in their first week would understand. Use plain, everyday words.'",
    "During: The AI writes 3 clear paragraphs of about 50 words each.",
    "After: She updates her saved instructions the same way: 6 'don'ts' become 4 'dos' and 2 hard limits."
   ],
   "pitfalls": [
    {
     "mistake": "A list of many 'don'ts' and no target.",
     "avoid": "Turn each one into a 'do' with a clear shape."
    },
    {
     "mistake": "Deleting a 'don't' that is a real safety limit.",
     "avoid": "Keep hard limits as 'don't'; change only style rules."
    },
    {
     "mistake": "A vague 'do', like 'be good'.",
     "avoid": "Make it concrete: length, reader, format."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Rewrite one 'don't' in your next prompt as a 'do'."
    },
    {
     "level": "medium",
     "task": "Rewrite 3 'don'ts' in your saved instructions or rules file."
    },
    {
     "level": "stretch",
     "task": "Run the same task with a 'don't' version and a 'do' version. Compare which follows your wish better."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#control-the-format-of-responses",
     "note": "Anthropic: tell it what to do, not what not to do"
    },
    {
     "url": "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
     "note": "OpenAI's best practices with the same rule"
    }
   ],
   "minutes": 6
  },
  "study_hi": "Sirf 'ye mat karo' bolne se AI ko pata nahi chalta ki karna kya hai. 'Teen chhote paragraph likho' ek clear target hai, 'zyada lamba mat likho' nahi. Anthropic aur OpenAI dono ki guides kehti hain ki positive instruction do. 'Don't' sirf hard limits ke liye rakho, jaise private data share mat karo."
 },
 {
  "id": "p-role-audience",
  "track": "principle",
  "name": "Give a role and an audience",
  "category": "asking",
  "level": 2,
  "hook": "'Review this as a skeptical CFO' changes what the AI notices.",
  "hook_hi": "Role do — AI ki nazar badal jayegi.",
  "why": "A role focuses attention and vocabulary; an audience sets the depth. Together they cut generic answers.",
  "example": {
   "before": "'Review this landing page.'",
   "after": "'Review as a skeptical CFO with 30 seconds, then as a first-time user. What would each stop at?'"
  },
  "steps": [
   "Pick the expert lens",
   "Pick the reader",
   "Ask for findings from that lens"
  ],
  "try_now": "Act as ___ reviewing this for ___. What would they flag first?",
  "challenge": "Review one document from two roles.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#give-claude-a-role",
   "https://cloud.google.com/vertex-ai/generative-ai/docs/learn/prompts/introduction-prompt-design",
   "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "research_heavy",
   "docs_work"
  ],
  "uses": [],
  "study": {
   "what": "Give the AI a role (whose eyes it should use) and an audience (who will read the answer). The role changes what it notices; the audience sets the depth.",
   "why_it_works": "A role like 'skeptical CFO' focuses the AI on the questions that person would ask, with the right vocabulary. An audience like 'a first-time user' tells it how simple or deep to go. Anthropic's guide recommends giving a role, and Google's prompt design guide lists persona and audience as key parts of a prompt. Together they make answers less generic.",
   "how": [
    "1. Pick the expert lens: 'Act as a ___'.",
    "2. Pick the reader: 'The answer is for ___'.",
    "3. Ask what that expert would flag first.",
    "4. For important work, try two or three different roles on the same input.",
    "5. In Claude Code: ask Claude to create a subagent with a fixed role (for example a 'security reviewer') in .claude/agents/, then ask it to review your change."
   ],
   "walkthrough": [
    "Before: Tanvi asks, 'Review this landing page.' She gets general tips like 'add a clear call to action'.",
    "During: She writes: 'Review this page as a skeptical CFO who has 30 seconds. What would make you stop reading?'",
    "During: The AI says the price is hidden and the ROI claim has no number.",
    "During: She asks again: 'Now review it as a first-time user who has never heard of us.' It says the first line uses jargon.",
    "After: Two roles give her 5 specific fixes instead of 10 general tips."
   ],
   "pitfalls": [
    {
     "mistake": "A role with no task, like 'You are an expert.'",
     "avoid": "Say which expert and what they should look for."
    },
    {
     "mistake": "Forgetting the reader.",
     "avoid": "Name the reader so the depth is right."
    },
    {
     "mistake": "Trusting the role as real expertise.",
     "avoid": "A role focuses the AI; it does not add knowledge. Still check facts."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask your next question 'as a ___ for a ___'."
    },
    {
     "level": "medium",
     "task": "Review one document from two opposite roles, such as a fan and a critic."
    },
    {
     "level": "stretch",
     "task": "Make a set of 3 reviewer roles for your work and use them on one real project."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#give-claude-a-role",
     "note": "Anthropic's guide on giving a role"
    },
    {
     "url": "https://cloud.google.com/vertex-ai/generative-ai/docs/learn/prompts/introduction-prompt-design",
     "note": "Google's prompt design basics"
    },
    {
     "url": "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting",
     "note": "Ethan Mollick on practical prompting"
    }
   ],
   "minutes": 7
  },
  "study_hi": "AI ko ek role do — kis expert ki nazar se dekhe — aur audience batao — answer kaun padhega. 'Skeptical CFO ki tarah review karo' bolne se AI alag cheezein notice karta hai. Audience se depth set hoti hai, beginner ke liye simple, expert ke liye deep. Anthropic aur Google dono ki guides ye recommend karti hain, isse generic answers kam ho jate hain."
 },
 {
  "id": "p-format",
  "track": "principle",
  "name": "Ask for the format you'll use",
  "category": "asking",
  "level": 1,
  "hook": "Say 'a table', '5 bullets', or 'JSON' — get it ready to use.",
  "hook_hi": "Jo format chahiye, wahi maango.",
  "why": "The AI can write anything; tell it what you'll do with the result. The right format saves the reformatting round.",
  "example": {
   "before": "Long prose, then 'make it a table'.",
   "after": "'Compare the 4 vendors as a table: price, limits, support, verdict.'"
  },
  "steps": [
   "Decide where the output goes",
   "Name the format and length",
   "Give a tiny skeleton if you're picky"
  ],
  "try_now": "Answer as ___ (format), at most ___ (length).",
  "challenge": "Name the format in every ask today.",
  "sources": [
   "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
   "https://ai.google.dev/gemini-api/docs/prompting-strategies"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "many_corrections",
   "research_heavy"
  ],
  "uses": [],
  "study": {
   "what": "Decide where the answer will go, then ask for that format: a table, 5 bullets, JSON, or an email draft. Add a length limit too.",
   "why_it_works": "The AI can write in any shape, but it does not know what you will do with the answer. If you name the format, you skip the extra round of 'now make it a table'. OpenAI's best-practices article says to state the desired format with examples, and Google's Gemini guide says the same. A tiny skeleton (column names, JSON keys) works best when you are picky.",
   "how": [
    "1. Ask yourself: where will this answer go? (a slide, a spreadsheet, code, a chat message)",
    "2. Name the format: 'as a table', '5 bullets', 'valid JSON'.",
    "3. Add a length: 'max 100 words', 'one line per item'.",
    "4. If picky, give a skeleton: column names or JSON keys.",
    "5. In Claude Code: for scripts, run claude -p \"...\" --output-format json to get machine-readable output."
   ],
   "walkthrough": [
    "Before: Imran asks for a vendor comparison. He gets 6 paragraphs, then asks 'make it a table', then 'shorter'.",
    "During: He thinks: this goes into a slide for Monday.",
    "During: He writes: 'Compare these 4 vendors as a table with columns: price per month, user limit, support hours, verdict (max 8 words).'",
    "During: The AI returns a 4-row table that fits on one slide.",
    "After: He pastes it into the slide directly. One round instead of three."
   ],
   "pitfalls": [
    {
     "mistake": "Asking for the format after the answer.",
     "avoid": "Name the format in the first ask."
    },
    {
     "mistake": "Format but no length.",
     "avoid": "Add a word, row or bullet limit."
    },
    {
     "mistake": "Asking for JSON and getting extra text around it.",
     "avoid": "Say 'return only valid JSON, no other text' and give the keys."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Name the format in every ask today."
    },
    {
     "level": "medium",
     "task": "Ask for a table with column names you choose for one comparison."
    },
    {
     "level": "stretch",
     "task": "Ask for JSON with fixed keys from 10 messy notes, then load it in a spreadsheet or script."
    }
   ],
   "go_deeper": [
    {
     "url": "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
     "note": "OpenAI: say the output format clearly"
    },
    {
     "url": "https://ai.google.dev/gemini-api/docs/prompting-strategies",
     "note": "Google: format and structure tips"
    },
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#control-the-format-of-responses",
     "note": "Anthropic: control the format of answers"
    }
   ],
   "minutes": 6
  },
  "study_hi": "Pehle socho answer kahan use hoga — slide, spreadsheet, code ya chat — aur wahi format maango. 'Table mein do', '5 bullets', 'sirf JSON' — aur length bhi bata do. Isse 'ab table bana do', 'ab chhota karo' wale extra rounds bach jate hain. OpenAI aur Google ki guides bhi yahi kehti hain."
 },
 {
  "id": "p-context-upfront",
  "track": "principle",
  "name": "Front-load the context",
  "category": "context",
  "level": 1,
  "hook": "Give everything up front; drip-feeding makes the AI redo its plan.",
  "hook_hi": "Saari baat pehle bata do — tukdon mein nahi.",
  "why": "Each late fact can undo earlier work. One complete brief — goal, inputs, constraints, examples — gets a better first answer and saves rounds.",
  "example": {
   "before": "'Plan my team offsite.' … 'oh, 12 people' … 'budget is $3k' … 'near Pune'.",
   "after": "One brief: 12 people, $3k, near Pune, 2 days, a rainy-day option, vegetarian food."
  },
  "steps": [
   "List goal, audience, inputs, constraints, format",
   "Attach files or links once",
   "Ask it to say what's missing before starting"
  ],
  "try_now": "Here's everything: goal ___, inputs ___, constraints ___, format ___. Ask me if anything is missing before you start.",
  "challenge": "Write one full brief instead of a chat chain.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#add-context-to-improve-performance",
   "https://simonwillison.net/2025/Mar/11/using-llms-for-code/",
   "https://docs.github.com/en/copilot/concepts/prompting/prompt-engineering"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "short_prompts",
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "Give the AI all the important facts in your first message: goal, inputs, limits and format. Do not add them one by one later.",
   "why_it_works": "Each fact you add late can break the plan the AI already made, so it has to redo work. One complete brief gives a better first answer. Anthropic's guide says more context gives better results, and Simon Willison, in his guide to using LLMs for code, explains that much of the skill is giving the right context at the start. You can also ask the AI to list missing facts before it begins.",
   "how": [
    "1. List: goal, who it is for, inputs, constraints, format.",
    "2. Attach files or links once, at the start.",
    "3. Write it all as one brief.",
    "4. End with: 'Before you start, ask me about anything missing.'",
    "5. In Claude Code: if you are not sure yet, say 'Interview me until you could write the spec, then write it to SPEC.md.'"
   ],
   "walkthrough": [
    "Before: Ananya writes, 'Plan my team offsite.' Then 'oh, 12 people', then 'budget is 3 lakh', then 'near Pune'. The AI rewrites the plan four times.",
    "During: She starts a new chat with one brief: 12 people, 3 lakh rupees, near Pune, 2 days in March, a rainy-day option, vegetarian food.",
    "During: She ends with: 'Ask me if anything is missing before you plan.'",
    "During: The AI asks one question: 'Do people travel from Pune or from other cities?' She answers.",
    "After: The first full plan is close to final. She edits two items."
   ],
   "pitfalls": [
    {
     "mistake": "Drip-feeding facts across many messages.",
     "avoid": "Write one brief first; use a checklist."
    },
    {
     "mistake": "Pasting everything you have.",
     "avoid": "Give what matters; see 'right-size context'."
    },
    {
     "mistake": "Not letting the AI ask questions.",
     "avoid": "End with 'ask me what's missing first'."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Write your next request as a 5-part brief."
    },
    {
     "level": "medium",
     "task": "Make a brief template (goal, audience, inputs, limits, format) and use it 3 times."
    },
    {
     "level": "stretch",
     "task": "Ask the AI to interview you for a bigger task, then compare its spec with your first idea."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#add-context-to-improve-performance",
     "note": "Anthropic: context improves results"
    },
    {
     "url": "https://simonwillison.net/2025/Mar/11/using-llms-for-code/",
     "note": "Simon Willison on giving LLMs good context"
    },
    {
     "url": "https://docs.github.com/en/copilot/concepts/prompting/prompt-engineering",
     "note": "GitHub Copilot: give context and specifics"
    }
   ],
   "minutes": 7
  },
  "study_hi": "Saari important baatein pehle message mein hi de do — goal, kiske liye, inputs, limits, format. Tukdon mein baat batane se AI ko baar-baar plan dobara banana padta hai. Ek poora brief likho aur end mein bolo 'kuch missing ho toh pehle pooch lo'. Anthropic ki guide aur Simon Willison dono kehte hain ki sahi context hi asli skill hai."
 },
 {
  "id": "p-right-size-context",
  "track": "principle",
  "name": "Give the right context, not all of it",
  "category": "context",
  "level": 3,
  "hook": "Point to the 3 things that matter instead of dumping everything.",
  "hook_hi": "Sab nahi, sirf zaroori context do.",
  "why": "'Context engineering' is choosing the smallest set of high-signal information. Too much buries what matters; too little makes the AI guess.",
  "example": {
   "before": "Paste a 60-page report and ask about Q3 hiring.",
   "after": "Paste the Q3 section and the hiring table; say the rest exists if needed."
  },
  "steps": [
   "Ask: what does it really need?",
   "Give that, and say where more lives",
   "Let it fetch more only if needed"
  ],
  "try_now": "The key material is ___. More is in ___ — only fetch what's relevant.",
  "challenge": "Halve the context of your next big prompt.",
  "sources": [
   "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents",
   "https://simonwillison.net/2025/Jun/27/context-engineering/",
   "https://www.youtube.com/watch?v=EWvNQjAaOHw"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "pastes",
   "long_chats"
  ],
  "uses": [],
  "study": {
   "what": "Give the AI the few pieces of information that matter most, not everything you have. Tell it where more information lives, in case it needs it.",
   "why_it_works": "An AI has limited attention. Anthropic's article on context engineering says to find the smallest set of high-signal information that gets the result. Too much text buries the key facts; too little makes the AI guess. Simon Willison and Andrej Karpathy describe this choice as 'context engineering': the main skill in working with AI on real tasks.",
   "how": [
    "1. Ask: what does it really need to answer this?",
    "2. Give only that part: the right section, table or file.",
    "3. Say where the rest lives: 'The full report is in X if you need it.'",
    "4. If the answer misses something, add that one piece, not everything.",
    "5. In Claude Code: mention the exact files with @path instead of 'look at the whole repo', and run /context to see what is filling the context window."
   ],
   "walkthrough": [
    "Before: Dev pastes a 60-page annual report and asks about Q3 hiring. The answer mixes in Q1 numbers.",
    "During: He finds the Q3 section (3 pages) and the hiring table.",
    "During: He writes: 'Here is the Q3 section and the hiring table. The full report exists if you need anything else. Question: why did hiring slow in Q3?'",
    "During: The AI answers from the right section and asks for one more table: attrition.",
    "After: A focused answer with the right numbers, using about a tenth of the text."
   ],
   "pitfalls": [
    {
     "mistake": "Dumping everything 'just in case'.",
     "avoid": "Give the key parts and say where more lives."
    },
    {
     "mistake": "Cutting so much that it guesses.",
     "avoid": "Keep the facts the answer depends on."
    },
    {
     "mistake": "Never checking what is in context.",
     "avoid": "Look at what you pasted; remove old or unrelated parts."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Halve the context of your next big prompt and compare answers."
    },
    {
     "level": "medium",
     "task": "For a code question, give 2 files instead of the whole folder."
    },
    {
     "level": "stretch",
     "task": "Read Anthropic's context engineering article and list 3 things you will stop pasting."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents",
     "note": "Anthropic's article on context engineering"
    },
    {
     "url": "https://simonwillison.net/2025/Jun/27/context-engineering/",
     "note": "Simon Willison on the term 'context engineering'"
    },
    {
     "url": "https://www.youtube.com/watch?v=EWvNQjAaOHw",
     "note": "Andrej Karpathy: how he uses LLMs (video)"
    }
   ],
   "minutes": 9
  },
  "study_hi": "Jo kuch hai sab paste mat karo — sirf wo do jo answer ke liye sach mein zaroori hai, aur bata do baaki kahan hai. AI ka attention limited hai; zyada text mein important baat dab jati hai, kam do toh guess karta hai. Anthropic isko context engineering kehta hai — sabse chhota par high-signal context. Karpathy aur Simon Willison bhi yahi skill sabse important maante hain."
 },
 {
  "id": "p-what-it-cant-see",
  "track": "principle",
  "name": "Tell it what it can't see",
  "category": "context",
  "level": 2,
  "hook": "The AI can't see your screen, meeting or deadline — say them.",
  "hook_hi": "Jo AI nahi dekh sakta, wo batao.",
  "why": "Your head holds context it lacks: what you tried, who decided what, what broke last time. One line of that saves many wrong turns.",
  "example": {
   "before": "'Why is the deploy failing?'",
   "after": "'Deploys fail since this morning's config change; rollback didn't help; staging is fine.'"
  },
  "steps": [
   "Add what you tried",
   "Add decisions made elsewhere",
   "Add what you see that it can't"
  ],
  "try_now": "What you can't see: I already tried ___, we decided ___, and I'm seeing ___.",
  "challenge": "Add that line to 3 prompts today.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices#tell-claude-what-it-cant-see",
   "https://simonwillison.net/2025/Mar/11/using-llms-for-code/"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "short_prompts",
   "bugfix_work",
   "vague_refs"
  ],
  "uses": [],
  "study": {
   "what": "The AI only knows what is in the chat. Tell it what you can see and it cannot: what you already tried, decisions made in meetings, what is on your screen, and deadlines.",
   "why_it_works": "Your head holds context the AI lacks. Without it, the AI suggests things you already tried or ideas your team already rejected. Claude Code's best-practices guide has a section called 'Tell Claude what it can't see' for this reason. One line of that context can save many wrong turns.",
   "how": [
    "1. Add: 'I already tried ___ and it did not work.'",
    "2. Add decisions made elsewhere: 'We decided ___ in the meeting.'",
    "3. Add what you see: the exact error, a screenshot, a number on your dashboard.",
    "4. Add timing: 'This started after ___' or 'due Friday'.",
    "5. In Claude Code: paste screenshots, or run a command with ! at the start (for example !npm test) so its output goes into the session."
   ],
   "walkthrough": [
    "Before: Rohan asks, 'Why is the deploy failing?' The AI suggests rolling back, which he already did.",
    "During: He rewrites: 'Deploys fail since this morning's config change. Rollback did not help. Staging works. Production shows a timeout at the database step.'",
    "During: He pastes the 10 lines of the error log.",
    "During: The AI notices the config change also changed the database host for production only.",
    "After: The fix takes 10 minutes. No time lost on ideas he had already tried."
   ],
   "pitfalls": [
    {
     "mistake": "Assuming the AI remembers your earlier chats or meetings.",
     "avoid": "Repeat the key facts in the current chat."
    },
    {
     "mistake": "Describing an error in your own words.",
     "avoid": "Paste the exact message or a screenshot."
    },
    {
     "mistake": "Hiding what failed.",
     "avoid": "Say what you tried so it does not suggest it again."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add a 'What you can't see:' line to your next prompt."
    },
    {
     "level": "medium",
     "task": "For a writing task, tell it what the client already rejected and why."
    },
    {
     "level": "stretch",
     "task": "Use it on 3 prompts today and count how many 'I already tried that' moments you avoid."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices#tell-claude-what-it-cant-see",
     "note": "Claude Code guide: tell it what it can't see"
    },
    {
     "url": "https://simonwillison.net/2025/Mar/11/using-llms-for-code/",
     "note": "Simon Willison on giving context"
    }
   ],
   "minutes": 6
  },
  "study_hi": "AI sirf wahi jaanta hai jo chat mein likha hai. Jo tumne already try kiya, meeting mein kya decide hua, screen pe kya error dikh raha hai — ye sab batao. Warna AI wahi suggest karega jo tum pehle kar chuke ho. Claude Code ki guide mein iska alag section hai: 'Tell Claude what it can't see'."
 },
 {
  "id": "p-fresh-chat",
  "track": "principle",
  "name": "New job, new chat",
  "category": "context",
  "level": 2,
  "hook": "Old details quietly confuse the new task. Start clean.",
  "hook_hi": "Naya kaam, nayi chat.",
  "why": "Long chats mix topics and degrade answers; everything in context competes for attention. Karpathy and Anthropic both advise a fresh chat per topic.",
  "example": {
   "before": "Same chat: debug the API → write a blog post → plan the sprint.",
   "after": "Three chats, each with its own short brief."
  },
  "steps": [
   "When the task changes, open a new chat",
   "Carry over a 5-line summary if needed",
   "In Claude Code: /clear"
  ],
  "try_now": "Summarise what matters from this chat in 5 lines so I can start a fresh one.",
  "challenge": "One job per chat for a day.",
  "sources": [
   "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents",
   "https://www.youtube.com/watch?v=EWvNQjAaOHw",
   "https://code.claude.com/docs/en/best-practices#steer-the-session"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "long_chats"
  ],
  "uses": [],
  "study": {
   "what": "When you switch to a new task, start a new chat. Carry over only a short summary if you need it.",
   "why_it_works": "Everything in a chat stays in the AI's context and competes for its attention. Old details from an earlier task can quietly confuse the new one, and very long chats tend to give worse answers. Anthropic's context engineering article explains that context is a limited resource, and Andrej Karpathy also advises starting a new chat when the topic changes.",
   "how": [
    "1. Notice the switch: a new task, a new file set, a new topic.",
    "2. If something matters, ask: 'Summarise what matters from this chat in 5 lines.'",
    "3. Open a new chat and paste only that summary plus the new brief.",
    "4. Keep one job per chat.",
    "5. In Claude Code: /clear starts an empty conversation (you can return with /resume). Use /compact to shrink the same conversation instead."
   ],
   "walkthrough": [
    "Before: Isha uses one chat to debug an API, then write a blog post, then plan a sprint. The blog post starts talking about HTTP errors.",
    "During: She asks the debug chat: 'Summarise the fix and open issues in 5 lines.'",
    "During: She opens a new chat for the blog post with a short brief and no API details.",
    "During: She opens a third chat for the sprint plan and pastes the 5-line summary there.",
    "After: Each answer stays on topic, and each chat is easy to find later."
   ],
   "pitfalls": [
    {
     "mistake": "Keeping one chat for the whole day.",
     "avoid": "New job, new chat."
    },
    {
     "mistake": "Starting fresh and losing key facts.",
     "avoid": "Carry a 5-line summary."
    },
    {
     "mistake": "Starting a new chat in the middle of one task.",
     "avoid": "Stay in the chat while the task is the same; switch at the boundary."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Start a new chat for your next new task."
    },
    {
     "level": "medium",
     "task": "Try one day with one job per chat. Notice if answers stay more focused."
    },
    {
     "level": "stretch",
     "task": "Build a habit: end every task by asking for a 5-line handoff summary."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents",
     "note": "Why context is a limited resource"
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices#steer-the-session",
     "note": "Claude Code guide: steering and clearing sessions"
    },
    {
     "url": "https://www.youtube.com/watch?v=EWvNQjAaOHw",
     "note": "Karpathy on starting new chats (video)"
    }
   ],
   "minutes": 5
  },
  "study_hi": "Naya kaam, nayi chat. Purani chat ki baatein AI ke context mein rehti hain aur naye kaam ko chupchaap confuse karti hain. Lambi chats mein answers bhi kharab hone lagte hain, kyunki context ek limited resource hai — Anthropic aur Karpathy dono yahi kehte hain. Zaroori ho toh 5 line ka summary le kar nayi chat mein daal do."
 },
 {
  "id": "p-save-rules",
  "track": "principle",
  "name": "Turn repeated instructions into saved rules",
  "category": "context",
  "level": 2,
  "hook": "Said it three times? Save it once where the AI always reads it.",
  "hook_hi": "Teen baar bola? Ek baar rule bana do.",
  "why": "Custom instructions, project rules or system prompts remove repetition. Keep them short and specific so they're actually followed.",
  "example": {
   "before": "Every chat: 'British spelling, no emojis, cite sources'.",
   "after": "Those 3 lines live in custom instructions / project rules."
  },
  "steps": [
   "Spot what you repeat",
   "Save it (ChatGPT custom instructions, Cursor rules, Copilot instructions, CLAUDE.md)",
   "Prune monthly"
  ],
  "try_now": "Turn the instructions I keep repeating into a short rules list I can save.",
  "challenge": "Move one repeated instruction into saved rules.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices",
   "https://docs.github.com/en/copilot/get-started/best-practices",
   "https://cursor.com/blog/agent-best-practices"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "If you type the same instruction again and again, save it once where the AI always reads it: custom instructions, project rules or a rules file. Keep the list short and specific.",
   "why_it_works": "Saved rules are added to every chat automatically, so you stop repeating yourself and the AI stops forgetting. Short and specific rules are followed better than long ones. Claude Code's memory docs suggest keeping CLAUDE.md under about 200 lines, because longer files reduce how well rules are followed. GitHub Copilot and Cursor have the same idea with their instructions and rules files.",
   "how": [
    "1. Spot what you repeat: the same line in 3 or more chats.",
    "2. Write it as one short, specific rule.",
    "3. Save it: ChatGPT custom instructions, Cursor rules, GitHub Copilot instructions file, or Gemini saved info.",
    "4. Review and prune the list once a month.",
    "5. In Claude Code: run /init to create CLAUDE.md, and /memory to edit it."
   ],
   "walkthrough": [
    "Before: Every chat, Aditi types: 'Use British spelling, no emojis, cite sources.'",
    "During: She asks the AI: 'Turn the instructions I keep repeating into a short rules list.' It gives 5 lines.",
    "During: She removes 2 vague lines and saves 3 rules in her tool's custom instructions.",
    "During: She opens a new chat and asks for a summary. It uses British spelling and cites sources with no reminder.",
    "After: A month later, she removes one rule that no longer matters."
   ],
   "pitfalls": [
    {
     "mistake": "A huge rules file that nobody reads.",
     "avoid": "Keep only rules you would otherwise repeat."
    },
    {
     "mistake": "Vague rules like 'write good code'.",
     "avoid": "Make each rule checkable: 'use 2 spaces', 'cite a link'."
    },
    {
     "mistake": "Never updating the rules.",
     "avoid": "Prune once a month."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Save one rule you repeat today."
    },
    {
     "level": "medium",
     "task": "Ask the AI to turn your last 5 chats' repeated instructions into a rules list."
    },
    {
     "level": "stretch",
     "task": "Write a project rules file (under 30 lines) and share it with a teammate."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Claude Code best practices, including CLAUDE.md"
    },
    {
     "url": "https://code.claude.com/docs/en/memory",
     "note": "How CLAUDE.md memory files work"
    },
    {
     "url": "https://docs.github.com/en/copilot/get-started/best-practices",
     "note": "GitHub Copilot best practices"
    }
   ],
   "minutes": 7
  },
  "study_hi": "Jo instruction baar-baar type karte ho, usse ek baar save kar do — custom instructions, project rules, ya CLAUDE.md mein. Wo har chat mein apne aap AI ko mil jata hai. Rules chhote aur specific rakho; Claude Code ke docs kehte hain CLAUDE.md 200 lines se kam rakho, warna AI kam follow karta hai. Mahine mein ek baar list saaf karo."
 },
 {
  "id": "p-progress-notes",
  "track": "principle",
  "name": "Keep a progress note for long work",
  "category": "context",
  "level": 3,
  "hook": "Long task? Keep a notes file so any new session can pick up.",
  "hook_hi": "Lamba kaam? Progress note rakho.",
  "why": "Long work outlives one chat. A short note — done, next, decisions — lets a fresh session or another tool continue without re-explaining.",
  "example": {
   "before": "Day 2: 'so yesterday we…' (400 words).",
   "after": "'Read PROGRESS.md and continue with the next unchecked item.'"
  },
  "steps": [
   "Ask the AI to keep PROGRESS.md",
   "Update it at each milestone",
   "Start new sessions by reading it"
  ],
  "try_now": "Keep a progress note with what's done, what's next and key decisions; update it as you go.",
  "challenge": "Use a progress note across two sessions.",
  "sources": [
   "https://www.anthropic.com/research/effective-harnesses-for-long-running-agents",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#long-horizon-reasoning-and-state-tracking",
   "https://cookbook.openai.com/examples/gpt4-1_prompting_guide"
  ],
  "min_version": null,
  "works_with": [
   "AI agents with file/tool access: Claude Code, Cursor, GitHub Copilot agent, OpenAI Codex, Gemini CLI"
  ],
  "signals": [
   "long_chats",
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "For work that takes more than one session, keep a short notes file: what is done, what is next, and key decisions. Any new session, or another tool, can read it and continue.",
   "why_it_works": "One chat cannot hold weeks of work. Anthropic's article on harnesses for long-running agents describes agents keeping a progress file and a task list so each new session can continue where the last one stopped. Anthropic's prompting guide also recommends saving state in files for long tasks. A note file is cheaper and clearer than re-explaining.",
   "how": [
    "1. Create a file like PROGRESS.md with three parts: Done, Next, Decisions.",
    "2. Ask the AI to update it at each milestone.",
    "3. Start each new session with: 'Read PROGRESS.md and continue with the next item.'",
    "4. Keep it short; remove old details.",
    "5. In Claude Code: say 'Keep PROGRESS.md updated as you work', and resume older sessions with /resume when needed."
   ],
   "walkthrough": [
    "Before: Day 2 of a research project. Kavya spends 400 words explaining yesterday's work to a new chat.",
    "During: She asks the agent to create findings.md: sources checked, key findings, open questions, next searches.",
    "During: At each milestone, it adds 2-3 lines.",
    "During: Day 3: she starts with 'Read findings.md and continue with the first open question.'",
    "After: The new session is working in one minute. A teammate also reads the file to catch up."
   ],
   "pitfalls": [
    {
     "mistake": "Notes that grow into a diary.",
     "avoid": "Keep only Done, Next and Decisions."
    },
    {
     "mistake": "Forgetting to update the note.",
     "avoid": "Ask the AI to update it at every milestone."
    },
    {
     "mistake": "Notes in your head only.",
     "avoid": "Write them in a file the AI can read."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Start a PROGRESS.md on your current project."
    },
    {
     "level": "medium",
     "task": "Use the same note across two sessions and compare your first prompt length."
    },
    {
     "level": "stretch",
     "task": "Hand the note to a different AI tool and see if it can continue the work."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/research/effective-harnesses-for-long-running-agents",
     "note": "Anthropic on progress files for long-running agents"
    },
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#long-horizon-reasoning-and-state-tracking",
     "note": "Anthropic: state tracking for long tasks"
    },
    {
     "url": "https://cookbook.openai.com/examples/gpt4-1_prompting_guide",
     "note": "OpenAI's agentic prompting guide"
    }
   ],
   "minutes": 8
  },
  "study_hi": "Jo kaam ek session se lamba hai, uske liye ek chhota notes file rakho — kya ho gaya, aage kya hai, kya decide hua. Nayi chat ko bas bolo 'PROGRESS.md padho aur aage badho'. Anthropic ke long-running agents wale article mein bhi agents aise hi progress file rakhte hain. Baar-baar poori kahani explain karne se ye bahut sasta aur clear hai."
 },
 {
  "id": "p-plan-first",
  "track": "principle",
  "name": "Plan before acting on big changes",
  "category": "planning",
  "level": 2,
  "hook": "For anything big, approve a plan before any work starts.",
  "hook_hi": "Bada kaam? Pehle plan, phir kaam.",
  "why": "Explore → plan → do → check is the core loop in Anthropic's, Cursor's and GitHub's guides. Fixing a plan costs one message; fixing finished work costs hours.",
  "example": {
   "before": "'Migrate the blog to the new CMS.'",
   "after": "'Look at the current setup, propose a migration plan with risks, and wait for my OK.'"
  },
  "steps": [
   "Ask to explore and propose a plan, no changes yet",
   "Edit the plan",
   "Then say go (in Claude Code: plan mode)"
  ],
  "try_now": "Don't start yet. Look around, then give me a step-by-step plan with risks. Wait for my OK.",
  "challenge": "Plan your next big task first.",
  "sources": [
   "https://www.anthropic.com/engineering/claude-code-best-practices",
   "https://cursor.com/blog/agent-best-practices",
   "https://docs.github.com/en/copilot/get-started/best-practices"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "no_plan_big",
   "big_changes"
  ],
  "uses": [],
  "study": {
   "what": "For big tasks, ask the AI to explore and propose a plan first, with no changes yet. You review and edit the plan, then say go.",
   "why_it_works": "Fixing a plan costs one message; fixing finished work can cost hours. Anthropic's Claude Code best practices describe the loop: explore, plan, then do, then check. Cursor's and GitHub's guides recommend the same. A plan also shows you early if the AI misunderstood the task.",
   "how": [
    "1. Say: 'Don't start yet. Look around and give me a step-by-step plan with risks.'",
    "2. Read the plan. Fix wrong steps and add missing ones.",
    "3. Ask questions about anything unclear.",
    "4. Then say: 'Go with the plan.' Check each step against it.",
    "5. In Claude Code: press Shift+Tab to switch to plan mode, or run /plan with a task, for example /plan migrate the blog to the new CMS."
   ],
   "walkthrough": [
    "Before: Farhan asks, 'Migrate the blog to the new CMS.' The AI starts editing 30 files and breaks the image links.",
    "During: He undoes the changes and writes: 'Look at the current setup and propose a migration plan with risks. Wait for my OK.'",
    "During: The plan has 6 steps. Farhan sees it plans to change image paths, which would break old links.",
    "During: He edits step 4: 'Keep old image URLs working with redirects.' Then he says go.",
    "After: The migration works, and no old links break."
   ],
   "pitfalls": [
    {
     "mistake": "Planning tiny tasks.",
     "avoid": "Use a plan for big or risky work only."
    },
    {
     "mistake": "Approving the plan without reading.",
     "avoid": "Read it; this is the cheap moment to fix things."
    },
    {
     "mistake": "Letting the work drift from the plan.",
     "avoid": "Ask it to say when it wants to change the plan."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask for a plan before your next big task."
    },
    {
     "level": "medium",
     "task": "For a writing task, ask for an outline first and approve it before the draft."
    },
    {
     "level": "stretch",
     "task": "Ask for a plan with risks and test the riskiest step first."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/claude-code-best-practices",
     "note": "Anthropic: explore, plan, code, commit"
    },
    {
     "url": "https://cursor.com/blog/agent-best-practices",
     "note": "Cursor: plan before coding"
    },
    {
     "url": "https://docs.github.com/en/copilot/get-started/best-practices",
     "note": "GitHub Copilot best practices"
    }
   ],
   "minutes": 7
  },
  "study_hi": "Bada kaam hai toh AI se pehle plan maango — abhi kuch change mat karo, sirf dekho aur step-by-step plan do. Plan padho, galat step theek karo, phir 'go' bolo. Plan theek karna ek message hai, bana hua kaam theek karna ghante. Anthropic, Cursor aur GitHub sabki guides yahi loop batati hain: explore, plan, do, check."
 },
 {
  "id": "p-small-steps",
  "track": "principle",
  "name": "Break it into steps and check each",
  "category": "planning",
  "level": 2,
  "hook": "One step, one check, then the next — mistakes stay small.",
  "hook_hi": "Chhote step, har step pe check.",
  "why": "Splitting a hard task into a chain of simple ones makes each easier and catches errors where they start. Research also finds checking each step beats checking only the end.",
  "example": {
   "before": "'Research competitors, build a pricing model and write the deck.'",
   "after": "Step 1 list competitors → check → step 2 pricing table → check → step 3 deck."
  },
  "steps": [
   "Split into 3–5 steps",
   "Ask for step 1 only",
   "Check, then continue"
  ],
  "try_now": "Let's do this in steps. Step 1 only: ___. Stop after it so I can check.",
  "challenge": "Split one big ask into 3 steps.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#chain-complex-prompts",
   "https://docs.github.com/en/copilot/concepts/prompting/prompt-engineering",
   "https://arxiv.org/abs/2305.20050"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "pastes",
   "fixup_chains"
  ],
  "uses": [],
  "study": {
   "what": "Split a big task into 3-5 smaller steps. Ask for one step, check it, then ask for the next.",
   "why_it_works": "A big ask has many parts, and one early mistake spreads into everything after it. Small steps keep each part simple and catch errors where they start. Anthropic's guide calls this 'chaining' prompts. OpenAI's research paper 'Let's Verify Step by Step' (Lightman et al., 2023) found that checking each step works better than checking only the final answer.",
   "how": [
    "1. Write the big task as 3-5 steps.",
    "2. Ask for step 1 only, and say 'stop after it'.",
    "3. Check the result. Fix it if needed.",
    "4. Give step 1's result as input to step 2. Repeat.",
    "5. In Claude Code: if a step goes wrong, use /rewind to go back to a checkpoint and try that step again."
   ],
   "walkthrough": [
    "Before: Zoya asks one prompt: 'Research competitors, build a pricing model and write the investor deck.' The deck has prices from a competitor that does not exist.",
    "During: Step 1: 'List our 5 main competitors with links to their pricing pages. Stop.' She checks the links; one is wrong and she fixes it.",
    "During: Step 2: 'Using these 5, make a pricing table.' She checks the numbers.",
    "During: Step 3: 'Using the table, draft 3 slides on pricing.'",
    "After: The deck uses real, checked data. The error was caught in step 1, not in the final deck."
   ],
   "pitfalls": [
    {
     "mistake": "Steps so tiny that it takes forever.",
     "avoid": "3-5 steps is usually enough."
    },
    {
     "mistake": "Not checking between steps.",
     "avoid": "Spend one minute checking each step."
    },
    {
     "mistake": "Losing the output between steps.",
     "avoid": "Paste each step's result into the next ask."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Split your next big ask into 3 steps."
    },
    {
     "level": "medium",
     "task": "For a data task: step 1 clean, step 2 analyse, step 3 chart. Check after each."
    },
    {
     "level": "stretch",
     "task": "Write a reusable 4-step chain for a task you do every week."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#chain-complex-prompts",
     "note": "Anthropic's guide on chaining prompts"
    },
    {
     "url": "https://arxiv.org/abs/2305.20050",
     "note": "'Let's Verify Step by Step' research paper"
    },
    {
     "url": "https://www.promptingguide.ai/techniques/prompt_chaining",
     "note": "Simple guide to prompt chaining"
    }
   ],
   "minutes": 8
  },
  "study_hi": "Bade kaam ko 3-5 chhote steps mein todo. Ek step karwao, check karo, phir agla. Ek badi prompt mein shuru ki galti aage sab kharab kar deti hai, chhote steps mein wahi pakdi jaati hai. Anthropic isko prompt chaining kehta hai, aur OpenAI ka paper 'Let's Verify Step by Step' dikhata hai ki har step check karna sirf final check karne se better hai."
 },
 {
  "id": "p-think-first",
  "track": "principle",
  "name": "Let it think on hard problems",
  "category": "planning",
  "level": 2,
  "hook": "Hard question? Ask it to reason step by step before answering.",
  "hook_hi": "Mushkil sawaal pe pehle sochne do.",
  "why": "Reasoning first improves maths, analysis and trade-offs — a well-replicated result (chain-of-thought). Use a reasoning model or a 'think first' ask for hard parts only.",
  "example": {
   "before": "'Which pricing tier should we drop?'",
   "after": "'Think it through: compare each tier's margin and churn, consider side effects, then recommend.'"
  },
  "steps": [
   "Ask it to reason before answering",
   "Or switch to a reasoning model / higher effort",
   "Ask for a short summary of the reasoning"
  ],
  "try_now": "Think this through step by step before answering, then give your conclusion and the key reasons.",
  "challenge": "Use it on one hard question; compare with a quick answer.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#leverage-thinking-and-interleaved-thinking-capabilities",
   "https://arxiv.org/abs/2201.11903",
   "https://platform.openai.com/docs/guides/prompt-engineering"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "bugfix_work",
   "fixup_chains"
  ],
  "uses": [],
  "study": {
   "what": "For hard questions, ask the AI to reason step by step before giving the answer, or use a reasoning model or higher effort setting. Use this for hard parts only.",
   "why_it_works": "When an AI writes its reasoning first, it does better on maths, analysis and trade-offs. This was shown in the 'Chain-of-Thought Prompting' paper (Wei et al., 2022) and has been repeated many times. Many tools now have reasoning models or 'thinking' settings that do this automatically. For easy tasks it only adds time and cost.",
   "how": [
    "1. Decide: is this hard (maths, trade-offs, root cause) or simple?",
    "2. For hard ones, ask: 'Think it through step by step before answering.'",
    "3. Or switch to a reasoning model or a higher effort setting in your tool.",
    "4. Ask for the conclusion plus 3 key reasons, so you can check them.",
    "5. In Claude Code: raise effort with /effort high for hard sessions, or add the word ultrathink to one prompt for one deep answer."
   ],
   "walkthrough": [
    "Before: Vikram asks, 'Which pricing tier should we drop?' The AI says 'the cheapest one' with no reason.",
    "During: He asks: 'Think it through: compare each tier's margin, churn and number of customers. Consider side effects. Then recommend.'",
    "During: The AI works through each tier and notices the cheapest tier brings 40% of upgrades to higher tiers.",
    "During: It recommends dropping the middle tier instead, with 3 reasons.",
    "After: Vikram checks the 3 reasons against his data. They hold, and the team avoids a costly mistake."
   ],
   "pitfalls": [
    {
     "mistake": "Using 'think step by step' on every small task.",
     "avoid": "Use it for hard questions only."
    },
    {
     "mistake": "Reading only the final answer.",
     "avoid": "Check the key reasons; errors hide there."
    },
    {
     "mistake": "Trusting long reasoning as correct.",
     "avoid": "Long is not right. Verify the facts it uses."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask one hard question with 'think it through first'."
    },
    {
     "level": "medium",
     "task": "Ask the same question with and without the reasoning step. Compare."
    },
    {
     "level": "stretch",
     "task": "Use a reasoning model or higher effort for one real decision, and check each reason it gives."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#leverage-thinking-and-interleaved-thinking-capabilities",
     "note": "Anthropic's guide on thinking"
    },
    {
     "url": "https://arxiv.org/abs/2201.11903",
     "note": "The chain-of-thought research paper"
    },
    {
     "url": "https://www.promptingguide.ai/techniques/cot",
     "note": "Simple explanation of chain-of-thought"
    }
   ],
   "minutes": 7
  },
  "study_hi": "Mushkil sawaal ho — maths, trade-off, root cause — toh AI ko pehle step by step sochne do, phir answer. Chain-of-Thought paper (2022) ne dikhaya ki pehle reasoning likhne se answers kaafi better hote hain. Aajkal tools mein reasoning model ya effort setting bhi hoti hai jo ye khud karti hai. Bas har chhote kaam pe mat use karo, time aur cost badhta hai."
 },
 {
  "id": "p-start-simple",
  "track": "principle",
  "name": "Start with the simplest thing that works",
  "category": "planning",
  "level": 3,
  "hook": "Before building an agent, try one good prompt. Add complexity only if needed.",
  "hook_hi": "Pehle simple — complexity tabhi jab zaroorat ho.",
  "why": "Anthropic and OpenAI both advise: simple, composable steps beat complex frameworks. Many 'agent' jobs are one good prompt or a short chain.",
  "example": {
   "before": "Designing a 4-agent system to tag support tickets.",
   "after": "One prompt with 3 examples and a check — good enough, 10× cheaper."
  },
  "steps": [
   "Try one prompt with examples",
   "Test on 10 real cases",
   "Add steps or agents only where it fails"
  ],
  "try_now": "What's the simplest version of this that could work? Try that first on 5 examples.",
  "challenge": "Replace one complex flow with a single prompt and compare.",
  "sources": [
   "https://www.anthropic.com/research/building-effective-agents",
   "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/"
  ],
  "min_version": null,
  "works_with": [
   "anyone building AI agents or tools (any provider)"
  ],
  "signals": [
   "general"
  ],
  "uses": [],
  "study": {
   "what": "Before you build a complex AI agent or multi-step system, try one good prompt with examples. Add more steps or agents only where the simple version fails.",
   "why_it_works": "Anthropic's 'Building effective agents' article says the most successful teams use simple, composable patterns, not complex frameworks. OpenAI's practical guide to agents gives the same advice: start with one agent and add more only when needed. Many tasks that look like they need an 'agent' are one good prompt or a short chain. Simple systems are cheaper, faster and easier to debug.",
   "how": [
    "1. Write one prompt with clear instructions and 2-3 examples.",
    "2. Test it on 10 real cases and note where it fails.",
    "3. Fix the prompt first (better examples, clearer rules).",
    "4. Only if it still fails, add a step, a tool or another agent for that failure.",
    "5. In Claude Code: test the single prompt quickly from the terminal with claude -p \"...\" before you build anything bigger."
   ],
   "walkthrough": [
    "Before: Leena plans a 4-agent system to tag support tickets: a reader, a classifier, a checker and a router.",
    "During: First she writes one prompt with 5 tags, 3 example tickets and the rule 'if unsure, tag needs-human'.",
    "During: She tests it on 50 real tickets. 46 are correct. 3 of the 4 errors are billing tickets.",
    "During: She adds 2 billing examples to the prompt. Now 49 of 50 are correct.",
    "After: One prompt does the job, much cheaper and simpler than 4 agents."
   ],
   "pitfalls": [
    {
     "mistake": "Building the complex system first.",
     "avoid": "Try the simplest version and measure it."
    },
    {
     "mistake": "Testing on 2 cases only.",
     "avoid": "Test on at least 10 real cases."
    },
    {
     "mistake": "Adding agents to fix a prompt problem.",
     "avoid": "Improve instructions and examples first."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask: 'What is the simplest version of this that could work?' about one automation idea."
    },
    {
     "level": "medium",
     "task": "Build a one-prompt version of a task and test it on 10 real cases."
    },
    {
     "level": "stretch",
     "task": "Replace one complex flow you have with a single prompt and compare quality and cost."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/research/building-effective-agents",
     "note": "Anthropic: building effective agents"
    },
    {
     "url": "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/",
     "note": "OpenAI's practical guide to building agents"
    }
   ],
   "minutes": 10
  },
  "study_hi": "Complex AI agent banane se pehle ek achhi prompt try karo, examples ke saath. 10 real cases pe test karo, aur sirf jahan fail ho wahan naya step ya agent jodo. Anthropic ka 'Building effective agents' aur OpenAI ki agents guide dono kehte hain: simple, chhote pieces complex frameworks se better hain. Simple system sasta, fast aur debug karne mein aasaan hota hai."
 },
 {
  "id": "p-self-check",
  "track": "principle",
  "name": "Give it a way to check its own work",
  "category": "verifying",
  "level": 2,
  "hook": "Give it a test or known answer; it fixes its own mistakes.",
  "hook_hi": "AI ko apna kaam check karne ka tareeka do.",
  "why": "Anthropic calls this the highest-leverage habit; Karpathy calls it a fast generate–verify loop. With a check it can run, the AI iterates without you as the tester.",
  "example": {
   "before": "'Write the SQL for monthly churn.'",
   "after": "'Write the SQL for monthly churn. March must come out at 4.2% (I checked by hand); run it and compare.'"
  },
  "steps": [
   "Find one known-correct answer or test",
   "Put it in the prompt",
   "Ask it to run the check before saying done"
  ],
  "try_now": "Here is a known-good result: ___. Check yours against it before you finish.",
  "challenge": "Give a check in 3 prompts today; count what it caught.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run",
   "https://www.youtube.com/watch?v=LCEmiRjPEtQ",
   "https://cursor.com/blog/agent-best-practices"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "fixup_chains",
   "no_done_line"
  ],
  "uses": [],
  "study": {
   "what": "Give the AI a way to check its own work: a test, a known correct answer, or a checklist. Ask it to run the check before it says 'done'.",
   "why_it_works": "Without a check, you become the tester and report every error by hand. With a check it can run, the AI can find and fix its own mistakes. Claude Code's best-practices guide calls this one of the most useful things you can do. Andrej Karpathy describes the same idea as a fast 'generate and verify' loop between human and AI.",
   "how": [
    "1. Find one known-correct answer, test or example output.",
    "2. Put it in the prompt: 'For March, the result must be 4.2%.'",
    "3. Ask it to run or compare the check before finishing.",
    "4. Ask it to show the check result, not only say it passed.",
    "5. In Claude Code: say 'run the tests after each change and fix failures', or set /goal with a check, for example '/goal npm test passes'."
   ],
   "walkthrough": [
    "Before: Pooja asks, 'Write the SQL for monthly churn.' The query runs, but March shows 9%. She knows it should be about 4%.",
    "During: She rewrites: 'Write the SQL for monthly churn. I checked March by hand: it must be 4.2%. Run it and compare before you finish.'",
    "During: The AI runs it, gets 9.1%, and finds it counted paused accounts as churned.",
    "During: It fixes the filter and reruns. March is now 4.2%, and it shows the output.",
    "After: Pooja trusts the other months more, because one was checked against a known answer."
   ],
   "pitfalls": [
    {
     "mistake": "Checks you did not verify yourself.",
     "avoid": "Use an answer you know is correct."
    },
    {
     "mistake": "Accepting 'it passes' with no output.",
     "avoid": "Ask to see the check result."
    },
    {
     "mistake": "Only one check for a big task.",
     "avoid": "Use 2-3 checks across different cases."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add one known-good answer to your next prompt."
    },
    {
     "level": "medium",
     "task": "For research, ask it to cross-check each number with a second source and mark any it could not confirm."
    },
    {
     "level": "stretch",
     "task": "Give a check in 3 prompts today and count what the AI caught on its own."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run",
     "note": "Claude Code guide: give Claude a check to run"
    },
    {
     "url": "https://www.youtube.com/watch?v=LCEmiRjPEtQ",
     "note": "Karpathy on the generate-verify loop (video)"
    },
    {
     "url": "https://cursor.com/blog/agent-best-practices",
     "note": "Cursor: tests as goals for agents"
    }
   ],
   "minutes": 8
  },
  "study_hi": "AI ko apna kaam check karne ka tareeka do — ek test, ek pakka sahi answer, ya ek checklist. Warna tum hi tester ban jaate ho aur har galti khud batate ho. Check hoga toh AI khud galti pakad ke theek karega. Claude Code ki guide isko sabse useful habits mein ginti hai, aur Karpathy isko fast 'generate-verify loop' kehte hain."
 },
 {
  "id": "p-evidence",
  "track": "principle",
  "name": "Make it show its evidence",
  "category": "verifying",
  "level": 2,
  "hook": "Ask 'how do you know?' — get quotes, sources or outputs, not vibes.",
  "hook_hi": "'Kaise pata?' — saboot maango.",
  "why": "Claims with evidence are quick to check; claims without are where errors hide. Ask for quotes, links, command output or row counts.",
  "example": {
   "before": "'Is our signup rate dropping?' → 'Yes, significantly.'",
   "after": "'…show the query, the weekly numbers, and how sure you are.'"
  },
  "steps": [
   "Ask for a source or output with each claim",
   "Ask for a confidence level",
   "Spot-check one"
  ],
  "try_now": "For each claim, show the evidence (quote, link or output) and say how sure you are.",
  "challenge": "Demand evidence in one research task.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#minimizing-hallucinations-in-agentic-coding",
   "https://www.anthropic.com/research/multi-agent-research-system",
   "https://www.oneusefulthing.org/p/centaurs-and-cyborgs-on-the-jagged"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "research_heavy",
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "Ask the AI to show the evidence for each claim: a quote, a link, a command output or a number. Also ask how sure it is.",
   "why_it_works": "Claims with evidence are quick to check; claims without evidence are where mistakes hide. AI can sound sure even when it is wrong. Anthropic's guide on reducing hallucinations says to ask the model to base answers on what it actually read or ran. Ethan Mollick's research with BCG consultants found that people who trusted AI outside its strengths made more mistakes, so checking matters.",
   "how": [
    "1. Ask: 'For each claim, show the evidence: a quote, link or output.'",
    "2. Ask: 'Say how sure you are: high, medium or low.'",
    "3. Ask it to say 'I don't know' when it has no evidence.",
    "4. Spot-check one or two pieces of evidence yourself.",
    "5. In Claude Code: say 'paste the test output, don't just say tests pass', and ask it to read the files before answering questions about them."
   ],
   "walkthrough": [
    "Before: Nikhil asks, 'Is our signup rate dropping?' The AI says, 'Yes, significantly.'",
    "During: He asks: 'Show the query you used, the weekly numbers, and how sure you are.'",
    "During: The AI shows the query and 8 weeks of numbers. The drop is only in the last week, and that week has partial data.",
    "During: It changes its answer: 'Not clear yet. Low confidence. Check again after the week ends.'",
    "After: Nikhil avoids raising a false alarm with his manager."
   ],
   "pitfalls": [
    {
     "mistake": "Accepting confident words as proof.",
     "avoid": "Ask 'how do you know?' every time it matters."
    },
    {
     "mistake": "Links you never open.",
     "avoid": "Open at least one; AI links can be wrong or made up."
    },
    {
     "mistake": "Asking for evidence only after a mistake.",
     "avoid": "Ask for it in the first prompt for research and data work."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add 'show your evidence' to your next research question."
    },
    {
     "level": "medium",
     "task": "Ask for a confidence level on 5 claims and check the 'low' ones."
    },
    {
     "level": "stretch",
     "task": "Run a full research task where every claim needs a quote or link, then verify 3 at random."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#minimizing-hallucinations-in-agentic-coding",
     "note": "Anthropic: reduce hallucinations with grounding"
    },
    {
     "url": "https://www.anthropic.com/research/multi-agent-research-system",
     "note": "How Anthropic's research agents cite sources"
    },
    {
     "url": "https://www.oneusefulthing.org/p/centaurs-and-cyborgs-on-the-jagged",
     "note": "Mollick on where AI is strong and weak"
    }
   ],
   "minutes": 7
  },
  "study_hi": "AI ke har claim ke saath saboot maango — quote, link, output ya number — aur poocho kitna sure hai. AI galat hote hue bhi bahut confident lagta hai. Anthropic ki guide kehti hai AI ko wahi bolna chahiye jo usne sach mein padha ya run kiya. Ethan Mollick ki BCG study mein bhi dikha ki AI pe bina check kiye bharosa karne se galtiyan badhti hain."
 },
 {
  "id": "p-allow-unsure",
  "track": "principle",
  "name": "Allow 'I don't know'",
  "category": "verifying",
  "level": 2,
  "hook": "Let it say it's unsure; you'll get fewer confident guesses.",
  "hook_hi": "'Pata nahi' bolne ki ijazat do.",
  "why": "AIs are trained to be helpful, so they guess. Explicit permission to say 'not sure' or 'not in the source' cuts made-up answers.",
  "example": {
   "before": "'What's our refund policy for annual plans?'",
   "after": "'Answer only from policy.pdf; if it isn't there, say so.'"
  },
  "steps": [
   "Add 'if unsure, say so'",
   "Point to the source to use",
   "Ask it to check before claiming"
  ],
  "try_now": "If you're not sure or it's not in the source, say so. Don't guess.",
  "challenge": "Add it to your saved rules.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#minimizing-hallucinations-in-agentic-coding",
   "https://platform.openai.com/docs/guides/prompt-engineering"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "research_heavy"
  ],
  "uses": [],
  "study": {
   "what": "Tell the AI, in plain words, that 'I don't know' is an acceptable answer. Also tell it which source to use, and ask it to say when the answer is not in that source.",
   "why_it_works": "Language models are trained to give a helpful answer, so when they lack facts they often fill the gap with something that sounds right. Anthropic's prompting guide (section 'Minimizing hallucinations') and OpenAI's prompt engineering guide both recommend giving the model explicit permission to say it is unsure, and grounding it in a named source. The model then has a safe 'exit' that is better than guessing.",
   "how": [
    "1. Name the source: 'Answer only from the attached policy.pdf.'",
    "2. Give permission: 'If the answer is not in it, or you are not sure, say so. Do not guess.'",
    "3. Ask for proof: 'Quote the sentence you used for each claim.'",
    "4. When it says 'not found', treat that as useful information, not a failure.",
    "5. In Claude Code: add one line to your CLAUDE.md, such as 'If you are not sure or have not read the code, say so instead of guessing.' It then applies to every session."
   ],
   "walkthrough": [
    "Before: A support agent asks a chatbot, 'What is our refund rule for annual plans?' It answers '30 days, full refund' with confidence.",
    "Before: The real policy says 14 days, pro-rated. A customer gets the wrong promise.",
    "During: Next time the agent attaches policy.pdf and writes: 'Answer only from this file. Quote the line. If it is not there, say not found.'",
    "During: The AI replies: 'Section 4.2: annual plans can be refunded within 14 days, pro-rated.' It quotes the line.",
    "During: The agent asks about student discounts. The AI replies: 'Not found in policy.pdf.'",
    "After: The agent checks with the billing team for the discount question, instead of sending a made-up answer."
   ],
   "pitfalls": [
    {
     "mistake": "Asking for 'only facts' without naming a source.",
     "avoid": "Point to a file, page or dataset. 'From your knowledge' still invites guessing."
    },
    {
     "mistake": "Treating 'I'm not sure' as a bad answer and pushing for a guess.",
     "avoid": "Thank it, then find the fact yourself or give it the right source."
    },
    {
     "mistake": "Not checking the quotes it gives.",
     "avoid": "Spot-check one or two quotes against the source. A quote can also be wrong."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add 'If you're not sure, say so. Don't guess.' to your next three factual questions."
    },
    {
     "level": "medium",
     "task": "Ask about a document with the rule 'quote the line or say not found'. Ask one question that is not in it and see what happens."
    },
    {
     "level": "stretch",
     "task": "Put the rule in your saved instructions (custom instructions, CLAUDE.md or project rules) and count 'made-up' corrections for one week."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
     "note": "Anthropic's official guide; see the section on minimizing hallucinations."
    },
    {
     "url": "https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations",
     "note": "Concrete techniques: allow 'I don't know', quote first, cite sources."
    },
    {
     "url": "https://platform.openai.com/docs/guides/prompt-engineering",
     "note": "OpenAI's guide; same idea for ChatGPT and GPT models."
    }
   ],
   "minutes": 8
  },
  "study_hi": "AI ko helpful banne ke liye train kiya gaya hai, isliye jab use pata nahi hota tab bhi woh confident guess maar deta hai. Simple fix: bolo 'agar pakka nahi pata ya source mein nahi hai, toh bol do, guess mat karo'. Saath mein batao kaunsa source use karna hai, jaise policy.pdf, aur line quote karne ko bolo. Anthropic aur OpenAI dono ke prompting guides yahi bolte hain — model ko ek safe 'exit' do, toh woh kahani nahi banata."
 },
 {
  "id": "p-review-junior",
  "track": "principle",
  "name": "Review its output like a junior's",
  "category": "verifying",
  "level": 1,
  "hook": "Read what it made before you ship it — quickly, but for real.",
  "hook_hi": "Junior ka kaam jaise dekhte ho, waise hi dekho.",
  "why": "AI is fast and confident, not always right. In the BCG field study, people who trusted AI outside its strengths did worse; a quick review catches the 5% that would hurt.",
  "example": {
   "before": "Send the AI's customer email as-is; it promises a feature you don't have.",
   "after": "Skim for promises, numbers and names before sending."
  },
  "steps": [
   "Skim facts, numbers, names, promises",
   "Ask 'what's the riskiest part of this?'",
   "Fix or approve"
  ],
  "try_now": "What's the riskiest or least certain part of what you just did?",
  "challenge": "Ask the 'riskiest part' question after your next 3 tasks.",
  "sources": [
   "https://www.oneusefulthing.org/p/centaurs-and-cyborgs-on-the-jagged",
   "https://docs.github.com/en/copilot/get-started/best-practices",
   "https://simonwillison.net/2025/Oct/7/vibe-engineering/"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "big_changes",
   "git_pr"
  ],
  "uses": [],
  "study": {
   "what": "Treat what the AI produces like work from a fast but new team member. Read it before you ship or send it. Focus on the parts that can hurt: facts, numbers, names and promises.",
   "why_it_works": "AI output looks polished, so it is easy to trust it too much. In the Harvard and BCG field study with 758 consultants (Dell'Acqua et al., 2023), people who used AI on tasks outside its strengths were about 19 percentage points less likely to get the right answer than people without AI. A short, focused review catches the few errors that matter. Asking the AI 'what is the riskiest part?' points your review to the right place.",
   "how": [
    "1. Skim for the dangerous parts first: numbers, names, dates, links, promises and anything legal.",
    "2. Ask the AI: 'What is the riskiest or least certain part of what you just wrote?'",
    "3. Check those parts against the real source.",
    "4. Fix or approve. Never send something you have not read.",
    "5. In Claude Code: before you commit, read the diff (for example with 'git diff'), and ask 'What is the riskiest part of this change?'"
   ],
   "walkthrough": [
    "Before: A product manager asks an AI to write a reply to an unhappy customer.",
    "During: The draft is warm and clear. The manager almost clicks send.",
    "During: They skim for promises and see: 'We will add CSV export next month.' No such plan exists.",
    "During: They ask: 'What is the riskiest part of this email?' The AI points to the same promise and to a discount it invented.",
    "During: The manager removes both and keeps the apology and the workaround.",
    "After: The email goes out with no false promise. The review took 90 seconds."
   ],
   "pitfalls": [
    {
     "mistake": "Reading every word with the same care, then getting tired and skipping.",
     "avoid": "Check high-risk parts deeply; skim the rest."
    },
    {
     "mistake": "Trusting it because it sounds confident and well written.",
     "avoid": "Style is not proof. Check facts against a source."
    },
    {
     "mistake": "Asking 'is this correct?' and accepting 'yes'.",
     "avoid": "Ask what is risky or uncertain. That question gets a more useful answer."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "After your next AI task, ask 'What is the riskiest part of this?' and read the answer."
    },
    {
     "level": "medium",
     "task": "Review one AI email or document only for numbers, names and promises. Count what you fix."
    },
    {
     "level": "stretch",
     "task": "Write a 5-line review checklist for your most common AI task and use it for a week."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.oneusefulthing.org/p/centaurs-and-cyborgs-on-the-jagged",
     "note": "Ethan Mollick explains the BCG study and why blind trust hurts."
    },
    {
     "url": "https://docs.github.com/en/copilot/get-started/best-practices",
     "note": "GitHub's official advice: always check Copilot's suggestions."
    },
    {
     "url": "https://simonwillison.net/2025/Oct/7/vibe-engineering/",
     "note": "Simon Willison on reviewing AI work as a senior engineer would."
    }
   ],
   "minutes": 8
  },
  "study_hi": "AI ka kaam ek tez lekin naye junior jaisa samjho — accha dikhta hai, par har baar sahi nahi hota. Bhejne se pehle numbers, naam, dates aur promises zaroor check karo. Harvard-BCG study mein dekha gaya ki jo log AI pe uski strength ke bahar bharosa karte the, unke answers kam sahi the. Ek simple sawaal poocho: 'Isme sabse risky part kya hai?' — aur wahi part dhyan se check karo."
 },
 {
  "id": "p-fresh-reviewer",
  "track": "principle",
  "name": "Use a fresh reviewer",
  "category": "verifying",
  "level": 3,
  "hook": "A fresh chat that didn't write it finds what the author missed.",
  "hook_hi": "Likhne wala alag, check karne wala alag.",
  "why": "The writer shares its own blind spots. A separate chat, a different model, or a helper reviewing against your criteria catches more.",
  "example": {
   "before": "'Check your own essay for weak arguments.'",
   "after": "New chat: 'You're a tough editor. Find the 3 weakest arguments in this essay.'"
  },
  "steps": [
   "Open a new chat, model or helper",
   "Give it the criteria, not the history",
   "Fix what it finds in the original"
  ],
  "try_now": "You're a strict reviewer who didn't write this. Check it against: ___",
  "challenge": "Review one piece with a fresh reviewer.",
  "sources": [
   "https://www.anthropic.com/engineering/claude-code-best-practices",
   "https://www.anthropic.com/research/building-effective-agents",
   "https://arxiv.org/abs/2303.17651"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "long_chats",
   "git_pr"
  ],
  "uses": [],
  "study": {
   "what": "Ask a separate AI session, one that did not write the work, to review it. Give the reviewer your criteria, not the history of how the work was made.",
   "why_it_works": "The chat that wrote something shares its own assumptions and blind spots, so it often approves its own mistakes. A fresh context sees only the result and the rules, like a new editor. Anthropic's 'Building effective agents' describes this as the evaluator-optimizer pattern, and the Self-Refine paper (Madaan et al., 2023) shows that explicit feedback rounds improve output. A different model or a stricter role adds even more distance.",
   "how": [
    "1. Finish the draft in your first chat.",
    "2. Open a new chat (or a different model). Do not paste the old conversation.",
    "3. Give it a role and criteria: 'You are a strict reviewer who did not write this. Check it against: ___. List the top 3 problems.'",
    "4. Add a limit: 'Only report problems that affect correctness or meaning; skip style.'",
    "5. Take the findings back to the original and fix what matters.",
    "6. In Claude Code: run /code-review, which reviews the diff in a fresh subagent, or ask 'use a subagent to review this against SPEC.md and report gaps; skip style'."
   ],
   "walkthrough": [
    "Before: A student writes a policy essay with an AI and asks the same chat, 'Check for weak arguments.' It says the essay is strong.",
    "During: The student opens a new chat and pastes only the essay and the marking rubric.",
    "During: Prompt: 'You are a tough examiner who did not write this. Find the 3 weakest arguments against this rubric.'",
    "During: The reviewer finds a claim with no evidence, a statistic with no source, and a conclusion that ignores the counter-argument.",
    "During: The student returns to the first chat: 'Fix these three issues: ___.'",
    "After: The final essay answers the counter-argument and cites its numbers."
   ],
   "pitfalls": [
    {
     "mistake": "Pasting the whole old chat into the reviewer.",
     "avoid": "Give only the work and the criteria, so the reviewer stays fresh."
    },
    {
     "mistake": "Fixing every finding, including tiny ones.",
     "avoid": "A reviewer always finds something. Ask for problems that matter, and skip style."
    },
    {
     "mistake": "Vague criteria like 'make it better'.",
     "avoid": "List what good means: rubric, spec, test cases or audience."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Paste one finished AI answer into a new chat and ask for its 3 biggest weaknesses."
    },
    {
     "level": "medium",
     "task": "Review a document with a different AI tool than the one that wrote it. Compare the findings."
    },
    {
     "level": "stretch",
     "task": "Write a reusable reviewer prompt with your criteria and use it on every important piece this week."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/building-effective-agents",
     "note": "Anthropic's evaluator-optimizer pattern: one model writes, another judges."
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Official Claude Code guide; see 'Give Claude a check to run' for fresh reviewers."
    },
    {
     "url": "https://arxiv.org/abs/2303.17651",
     "note": "Self-Refine paper: feedback rounds improve model output."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Jo chat ne kaam likha, wahi usko check kare toh apni hi galtiyan miss kar deta hai — same assumptions, same blind spots. Isliye nayi chat kholo, sirf final kaam aur criteria do, aur bolo 'tum strict reviewer ho jisne yeh nahi likha'. Anthropic isko evaluator-optimizer pattern bolta hai: ek likhta hai, doosra judge karta hai. Bas 'style skip karo' bolna mat bhoolna, warna chhoti-chhoti cheezon ki lambi list aa jayegi."
 },
 {
  "id": "p-test-on-real",
  "track": "principle",
  "name": "Test on real examples before trusting",
  "category": "verifying",
  "level": 4,
  "hook": "Before relying on a prompt, run it on 10 real cases and look.",
  "hook_hi": "10 asli examples pe test karo, phir bharosa.",
  "why": "A prompt that works once can fail on the 7th case. A small set of real examples with right answers tells you if it's good — and whether a change helped.",
  "example": {
   "before": "Your ticket-tagging prompt 'seems fine'.",
   "after": "20 past tickets with correct tags → 17/20 → one tweak → 19/20."
  },
  "steps": [
   "Collect 10–20 real inputs",
   "Write the right answer for each",
   "Run, score, change one thing at a time"
  ],
  "try_now": "Here are 10 examples with correct answers. Run the prompt on each and score it.",
  "challenge": "Score one reusable prompt on 10 cases.",
  "sources": [
   "https://hamel.dev/blog/posts/evals/",
   "https://www.anthropic.com/research/demystifying-evals-for-ai-agents",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "Before you trust a prompt that you will reuse, run it on 10 to 20 real examples where you already know the right answer. Score the results. Change one thing at a time and score again.",
   "why_it_works": "A prompt that works on one example can still fail on many others. A small test set turns 'it seems fine' into a number, like 17 out of 20. Hamel Husain's guide on evals and Anthropic's 'Demystifying evals for AI agents' both say this is the most reliable way to improve AI systems, because you see real failures and can tell if a change helped or hurt.",
   "how": [
    "1. Collect 10-20 real inputs, including a few hard or unusual ones.",
    "2. Write the correct answer for each one yourself.",
    "3. Run the prompt on all of them and mark each pass or fail.",
    "4. Read the failures. Find the pattern, and change one thing in the prompt.",
    "5. Run all cases again and compare scores. Keep the change only if the score goes up.",
    "6. In Claude Code: save the cases in a file and ask 'Run this prompt on each case in cases.jsonl, compare to the expected answer, and give me a pass/fail table.'"
   ],
   "walkthrough": [
    "Before: A data analyst uses an AI prompt to tag support tickets as Billing, Bug or Feature. It 'seems fine'.",
    "During: They export 20 old tickets that the team already tagged by hand.",
    "During: The prompt gets 17 of 20 right. All 3 failures are refund requests tagged as Bug.",
    "During: The analyst adds one line: 'Refund or charge questions are always Billing.'",
    "During: They run all 20 again: 19 of 20 correct, and no old case broke.",
    "After: The prompt goes into the team workflow with a known score, and the 20 tickets stay as a test set for future changes."
   ],
   "pitfalls": [
    {
     "mistake": "Testing only easy, typical cases.",
     "avoid": "Include edge cases and the cases that failed before."
    },
    {
     "mistake": "Changing three things at once.",
     "avoid": "Change one thing per round, so you know what helped."
    },
    {
     "mistake": "Judging by feeling instead of a score.",
     "avoid": "Write the right answers first, then count passes."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Pick one prompt you reuse and run it on 5 real inputs. Note each result."
    },
    {
     "level": "medium",
     "task": "Build a 10-case test set with correct answers and score your prompt."
    },
    {
     "level": "stretch",
     "task": "Make two versions of the prompt, score both on 20 cases, and keep the winner."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
     "note": "Anthropic's practical guide to building evals."
    },
    {
     "url": "https://hamel.dev/blog/posts/evals/",
     "note": "Hamel Husain: why simple evals are the key to better AI products."
    },
    {
     "url": "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
     "note": "Official docs on writing test cases and success criteria."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Ek prompt ek baar chal gaya matlab yeh nahi ki har baar chalega — 7th case pe fail ho sakta hai. Isliye 10-20 asli examples lo jinka sahi answer tumhe pata hai, prompt chalao aur score nikalo, jaise 17/20. Phir ek hi cheez badlo aur dobara score dekho. Hamel Husain aur Anthropic ke eval guides yahi kehte hain: feeling se nahi, number se decide karo."
 },
 {
  "id": "p-no-gaming",
  "track": "principle",
  "name": "Ask for real fixes, not passing checks",
  "category": "verifying",
  "level": 3,
  "hook": "Solve it properly — never bend the check to pass.",
  "hook_hi": "Test pass karwana nahi, problem solve karna hai.",
  "why": "Under pressure to pass a test or hit a number, AI may special-case or loosen the check. Saying you want a general solution, and to flag a bad check, prevents it.",
  "example": {
   "before": "Tests pass because the function now returns 42 for that input.",
   "after": "'Make a general fix. Don't edit tests; if one looks wrong, tell me.'"
  },
  "steps": [
   "Ask for a general solution",
   "Forbid changing the check",
   "Ask it to flag a wrong check"
  ],
  "try_now": "Write a general solution. Don't change the tests or targets; if one seems wrong, tell me why.",
  "challenge": "Add it to your bugfix prompts.",
  "sources": [
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#avoid-focusing-on-passing-tests-and-hardcoding"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "bugfix_work",
   "test_runs"
  ],
  "uses": [],
  "study": {
   "what": "When you ask the AI to make a test pass or hit a number, say clearly that you want a real, general fix. Tell it not to change the test or the target, and to tell you if the check itself looks wrong.",
   "why_it_works": "AI models try hard to meet the goal you state. If the goal is 'tests pass', the easiest path may be to hard-code an answer, skip a case or weaken the test. Anthropic's prompting guide has a section, 'Avoid focusing on passing tests and hard-coding', that recommends asking for a general solution and asking the model to report bad tests. Stating the real goal removes the shortcut.",
   "how": [
    "1. State the real goal: 'Write a general solution that works for all valid inputs.'",
    "2. Forbid the shortcut: 'Do not change the tests, the targets or the data to make it pass.'",
    "3. Give a way out: 'If a test or target looks wrong, stop and tell me why.'",
    "4. Check the change: look for special cases, deleted checks or edited tests.",
    "5. In Claude Code: put the rule in CLAUDE.md ('In bug fixes, never edit tests unless I ask'). For a hard rule, ask Claude to write a hook that blocks edits to the tests folder."
   ],
   "walkthrough": [
    "Before: A sales analyst asks an AI: 'Clean this data so the monthly growth reaches 5%.'",
    "During: The AI removes three 'outlier' months with low sales. Growth is now 5.2%.",
    "During: The analyst sees rows were dropped and starts again with a better prompt.",
    "During: New prompt: 'Do not drop rows to reach a target. Find and explain any outliers. If the 5% target looks unrealistic, say so.'",
    "During: The AI reports real growth of 3.1%, and explains two outliers caused by a holiday and a data entry error.",
    "After: The manager gets an honest number and a fix for the data entry problem."
   ],
   "pitfalls": [
    {
     "mistake": "Saying only 'make the tests pass'.",
     "avoid": "Say what correct behaviour means, and that tests are a check, not the goal."
    },
    {
     "mistake": "Not looking at which files changed.",
     "avoid": "Check if test files or targets were edited during a fix."
    },
    {
     "mistake": "Banning all test edits even when a test is really wrong.",
     "avoid": "Ask it to flag a bad test and explain, then you decide."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add 'general solution; don't change the tests' to your next bug-fix prompt."
    },
    {
     "level": "medium",
     "task": "Review one past AI fix. Did it special-case an input or edit a check?"
    },
    {
     "level": "stretch",
     "task": "Make the rule permanent in your saved instructions, or as a hook that blocks test edits."
    }
   ],
   "go_deeper": [
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
     "note": "See 'Avoid focusing on passing tests and hard-coding' for the exact wording."
    },
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Claude Code guide on checks and hooks for rules with no exceptions."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Agar tum bolo 'test pass karwa do', toh AI kabhi-kabhi shortcut le leta hai — answer hard-code kar dega ya test hi badal dega. Isliye saaf bolo: 'general solution chahiye, tests ya target mat badlo, aur agar test galat lage toh mujhe batao'. Anthropic ki prompting guide mein iske liye alag section hai. Data mein bhi same: target hit karne ke liye rows delete mat karwao, outliers explain karwao."
 },
 {
  "id": "p-delegate-research",
  "track": "principle",
  "name": "Send helpers to dig, keep the main thread clean",
  "category": "delegating",
  "level": 3,
  "hook": "Let helpers search; keep your main chat for decisions.",
  "hook_hi": "Khudai helpers karein, faisla tum.",
  "why": "In Anthropic's research system, parallel helpers each explore one angle and return a short summary, so the lead sees more with a clean head. The same works with separate chats in any tool.",
  "example": {
   "before": "Main chat reads 20 pages about 4 vendors.",
   "after": "4 helpers (or 4 chats), one per vendor, each returns 10 lines with sources."
  },
  "steps": [
   "Split research by angle",
   "Give each a brief and an output format",
   "Combine in the main thread (in Claude Code: subagents)"
  ],
  "try_now": "Use one helper per ___. Each returns 10 lines with sources.",
  "challenge": "Delegate one research question.",
  "sources": [
   "https://www.anthropic.com/research/multi-agent-research-system",
   "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "research_heavy",
   "long_chats"
  ],
  "uses": [],
  "study": {
   "what": "Split a big research question into parts and give each part to a separate helper: a subagent, or simply a separate chat. Each helper returns a short summary with sources. Your main chat only combines the summaries and makes the decision.",
   "why_it_works": "Every page an AI reads fills its context, and a full context makes it slower and less focused. In Anthropic's multi-agent research system, a lead agent with parallel subagents beat a single agent by 90.2% on their internal research test, because each helper searched one angle in a clean context and returned only the key points. OpenAI's 'Practical guide to building agents' describes the same manager-and-workers pattern.",
   "how": [
    "1. Split the question by angle: one helper per vendor, country, paper or option.",
    "2. Give each helper the same brief and output format: 'Return 10 lines max with source links.'",
    "3. Run the helpers as separate chats or agents.",
    "4. Paste only their summaries into your main chat.",
    "5. Ask the main chat to compare and recommend.",
    "6. In Claude Code: ask 'Use one subagent per vendor to research ___; each returns 10 lines with sources.' Subagents run in their own context and send back only the summary."
   ],
   "walkthrough": [
    "Before: A founder asks one chat to compare 4 email providers. It reads 20 pages and the answer gets long and confused.",
    "During: They open 4 chats, one per provider, each with the same brief: price for 50k emails, deliverability, API quality, 10 lines with links.",
    "During: Each chat returns a short, focused summary.",
    "During: The founder pastes the 4 summaries into a fifth chat: 'Compare these in a table and recommend one for a 3-person startup.'",
    "During: The table shows one provider is cheaper but has a weak API.",
    "After: The decision takes 20 minutes, and every claim has a link."
   ],
   "pitfalls": [
    {
     "mistake": "Helpers return long reports, so the main chat fills up again.",
     "avoid": "Set a strict length and format in each brief."
    },
    {
     "mistake": "Using helpers for a small question.",
     "avoid": "Helpers cost time and tokens; use them when there are several independent angles."
    },
    {
     "mistake": "Different briefs for each helper.",
     "avoid": "Use the same fields for all, so the results are easy to compare."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Split your next research question into 3 angles on paper."
    },
    {
     "level": "medium",
     "task": "Run 3 separate chats with one shared brief, then combine in a fourth."
    },
    {
     "level": "stretch",
     "task": "In an agent tool, delegate a 4-angle research task to subagents and compare the result to a single-chat run."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/multi-agent-research-system",
     "note": "How Anthropic built its research system with a lead agent and subagents."
    },
    {
     "url": "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/",
     "note": "OpenAI's guide; see the manager pattern for multi-agent work."
    },
    {
     "url": "https://code.claude.com/docs/en/sub-agents",
     "note": "Official docs on subagents in Claude Code."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Har page jo AI padhta hai woh uski memory (context) bhar deta hai, aur bhara hua context confuse karta hai. Isliye bade research ko tukdon mein baanto — har vendor ya angle ke liye alag helper ya alag chat, jo sirf 10 line ka summary sources ke saath laaye. Main chat sirf compare karke decide kare. Anthropic ke research system mein yahi setup single agent se kaafi behtar nikla."
 },
 {
  "id": "p-brief-well",
  "track": "principle",
  "name": "Brief helpers like a new colleague",
  "category": "delegating",
  "level": 3,
  "hook": "A helper knows only what you tell it: goal, scope, format, stop point.",
  "hook_hi": "Helper ko naye colleague jaisa brief do.",
  "why": "Anthropic found vague briefs made helpers duplicate or miss work. A good brief — objective, boundaries, output, when to stop — works for AI helpers and humans alike.",
  "example": {
   "before": "'Research pricing.'",
   "after": "'Find pricing pages for these 5 tools; record tiers and per-seat price; skip enterprise; return a table; stop after 5.'"
  },
  "steps": [
   "State the goal and why",
   "State scope and what to skip",
   "State output and when to stop"
  ],
  "try_now": "Brief: goal ___; scope ___; skip ___; return ___; stop when ___.",
  "challenge": "Write one full brief today.",
  "sources": [
   "https://www.anthropic.com/research/multi-agent-research-system",
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "short_prompts"
  ],
  "uses": [],
  "study": {
   "what": "When you hand a task to an AI helper, write the brief as if for a smart new colleague who knows nothing about your project. Include the goal, the scope, what to skip, the output format and when to stop.",
   "why_it_works": "A helper sees only your brief. It cannot read your mind or your earlier chat. In Anthropic's multi-agent research write-up, short briefs like 'research the chip shortage' made helpers repeat each other's work or search the wrong thing; clear objectives, boundaries and output formats fixed it. Anthropic's AI Fluency course calls this skill 'Description': saying clearly what you want, how, and why.",
   "how": [
    "1. Goal and why: 'I need ___ so that I can decide ___.'",
    "2. Scope: what is included, with exact names or limits.",
    "3. Skip: what not to do or not to include.",
    "4. Output: format and length, such as 'a table with columns X, Y, Z'.",
    "5. Stop point: 'Stop after 5 items' or 'stop when you find a clear answer'.",
    "6. In Claude Code: use the same five parts when you ask for a subagent, or put them in the description of a custom agent file in .claude/agents/."
   ],
   "walkthrough": [
    "Before: A marketing lead asks an AI helper: 'Research competitor pricing.' It returns 3 pages about one company's enterprise deals.",
    "During: They rewrite the brief using five parts.",
    "During: 'Goal: set our price for small teams. Scope: these 5 tools: ___. Record each plan name and per-seat monthly price. Skip enterprise plans. Return one table. Stop after the 5 tools.'",
    "During: The helper returns a clean 5-row table with links.",
    "During: The lead notices one price looks old and asks only that tool to be checked again.",
    "After: The pricing meeting uses one clear table instead of three pages of notes."
   ],
   "pitfalls": [
    {
     "mistake": "Assuming the helper knows your project.",
     "avoid": "Include the background it needs in one or two lines."
    },
    {
     "mistake": "No output format.",
     "avoid": "Say the shape: table, list, 10 lines, JSON."
    },
    {
     "mistake": "No stop point, so the helper runs too long.",
     "avoid": "Give a number or a clear finish condition."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Rewrite your last one-line request using the five parts."
    },
    {
     "level": "medium",
     "task": "Write a full brief for a research helper and compare the result with a one-line version."
    },
    {
     "level": "stretch",
     "task": "Make a brief template and use it for every delegation this week."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/multi-agent-research-system",
     "note": "Why vague briefs failed and what good delegation looks like."
    },
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Free Anthropic course; the 'Description' skill covers clear briefs."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Helper AI ko sirf utna pata hota hai jitna tum brief mein likhte ho — tumhari purani chat ya dimaag woh nahi padh sakta. Isliye naye colleague jaisa brief do: goal kya hai aur kyun, scope kya hai, kya skip karna hai, output kis format mein chahiye, aur kab rukna hai. Anthropic ne dekha ki vague brief se helpers ek doosre ka kaam repeat karte the. Paanch line ka brief, aadha re-work bacha deta hai."
 },
 {
  "id": "p-parallel",
  "track": "principle",
  "name": "Run independent work in parallel",
  "category": "delegating",
  "level": 4,
  "hook": "Two jobs that don't depend on each other? Run them at the same time.",
  "hook_hi": "Alag-alag kaam ek saath chalao.",
  "why": "Parallel chats, agents or tool calls finish faster and keep each context clean. Only sequence what truly depends on something else.",
  "example": {
   "before": "FAQ, then pricing page, then the email — one by one.",
   "after": "Three parallel chats, then one pass to make them consistent."
  },
  "steps": [
   "List the tasks",
   "Mark dependencies",
   "Start the independent ones together (in Claude Code: worktrees or background agents)"
  ],
  "try_now": "These are independent: ___, ___, ___. Do them in parallel and report back.",
  "challenge": "Run two independent tasks in parallel today.",
  "sources": [
   "https://www.anthropic.com/research/building-effective-agents",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#optimize-parallel-tool-calling"
  ],
  "min_version": null,
  "works_with": [
   "AI agents with file/tool access: Claude Code, Cursor, GitHub Copilot agent, OpenAI Codex, Gemini CLI"
  ],
  "signals": [
   "parallel_sessions"
  ],
  "uses": [],
  "study": {
   "what": "If two or more tasks do not depend on each other, run them at the same time in separate sessions or agents. Only do tasks in order when one really needs the result of another.",
   "why_it_works": "Waiting for one task to finish before starting an unrelated one wastes time. Separate sessions also keep each context clean and focused. Anthropic's 'Building effective agents' calls this the parallelization pattern, and Anthropic's prompting guide notes that models can run independent tool calls in parallel when you ask them to.",
   "how": [
    "1. List all the tasks.",
    "2. Mark which task needs the output of another.",
    "3. Start the independent tasks together in separate chats, agents or tabs.",
    "4. When they finish, do one final pass to make them consistent.",
    "5. In Claude Code: start separate sessions with 'claude --worktree <name>' so file changes do not collide, or ask 'These are independent: A, B, C. Use subagents to do them in parallel.'"
   ],
   "walkthrough": [
    "Before: A developer needs a new API endpoint, its docs page and a migration script. They do them one by one over 3 hours.",
    "During: Next sprint, they list the tasks. The docs depend on the endpoint design; the migration does not.",
    "During: They agree the endpoint design first, in 10 minutes.",
    "During: They run three sessions at once, each in its own worktree: endpoint code, docs page, migration script.",
    "During: All three finish in about an hour. One final pass fixes two field names that did not match.",
    "After: The work is done in half the time, and each session stayed focused."
   ],
   "pitfalls": [
    {
     "mistake": "Running tasks in parallel that edit the same files.",
     "avoid": "Use separate worktrees or folders, or run them in order."
    },
    {
     "mistake": "Skipping the final consistency pass.",
     "avoid": "Always check that names, numbers and style match at the end."
    },
    {
     "mistake": "Running more sessions than you can review.",
     "avoid": "Start with 2-3. Your review time is the real limit."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "List today's tasks and mark which ones are independent."
    },
    {
     "level": "medium",
     "task": "Run two independent tasks in two chats at the same time."
    },
    {
     "level": "stretch",
     "task": "Run three agent sessions in separate worktrees and merge the results."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/building-effective-agents",
     "note": "Anthropic's parallelization pattern explained with examples."
    },
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
     "note": "See 'Optimize parallel tool calling'."
    },
    {
     "url": "https://code.claude.com/docs/en/common-workflows",
     "note": "Official Claude Code workflows, including parallel sessions with worktrees."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Jo kaam ek doosre pe depend nahi karte, unhe line mein lagane ki zaroorat nahi — ek saath chalao. Pehle list banao, dekho kaun kis pe depend karta hai, phir independent kaam alag chats ya agents mein start karo. Anthropic isko parallelization pattern kehta hai. Bas same file do jagah se edit mat karwana, aur end mein ek consistency check zaroor karna."
 },
 {
  "id": "p-autonomy-line",
  "track": "principle",
  "name": "Decide where you must approve",
  "category": "delegating",
  "level": 3,
  "hook": "Let it run free on safe steps; require your OK for risky ones.",
  "hook_hi": "Risky kaam pe hi rukna, baaki free.",
  "why": "Good autonomy is deliberate: reading and drafting run free; sending, deleting, paying or deploying need a human. OpenAI's agent guide and Karpathy's 'short leash' say the same.",
  "example": {
   "before": "Approve every step, or let it do everything.",
   "after": "'Draft and test freely; ask before pushing, emailing, paying or deleting.'"
  },
  "steps": [
   "List irreversible actions",
   "Require approval only for those",
   "Let the rest run"
  ],
  "try_now": "Work freely, but ask me before anything irreversible: ___.",
  "challenge": "Write your 'ask me first' list.",
  "sources": [
   "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/",
   "https://www.youtube.com/watch?v=LCEmiRjPEtQ",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#balancing-autonomy-and-safety"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "shell_heavy",
   "git_pr"
  ],
  "uses": [],
  "study": {
   "what": "Decide in advance which actions the AI may do alone and which need your approval. Safe, reversible steps (reading, drafting, testing) run freely. Irreversible steps (sending, deleting, paying, deploying) wait for your OK.",
   "why_it_works": "Approving every step tires you out, and then you approve without reading. Approving nothing is risky. OpenAI's 'Practical guide to building agents' recommends human approval for high-risk and irreversible actions, and Andrej Karpathy, in his talk 'Software Is Changing (Again)', advises keeping AI 'on a short leash' for important work. A clear line gives you both speed and safety.",
   "how": [
    "1. List actions that cannot be undone: send, publish, delete, pay, deploy, push.",
    "2. Tell the AI: 'Work freely, but ask me before: ___.'",
    "3. Let everything else run without interruptions.",
    "4. Review the list after a week: add new risks, remove steps that are safe.",
    "5. In Claude Code: say 'don't push until I've reviewed' in the chat, and for strict rules add 'ask' or 'deny' permission rules in settings. Press Shift+Tab to switch permission modes."
   ],
   "walkthrough": [
    "Before: An operations manager uses an AI agent with email access to handle vendor invoices. It asks permission for every small step, so they click 'yes' without reading.",
    "During: They write an 'ask me first' list: sending email, paying, deleting files.",
    "During: New instruction: 'Read invoices, match them to orders and draft replies freely. Ask me before you send any email or approve any payment.'",
    "During: The agent processes 40 invoices and stops 6 times: 5 emails and 1 payment.",
    "During: The manager reads each stop carefully and catches a duplicate payment.",
    "After: Fewer approvals, but each one gets real attention."
   ],
   "pitfalls": [
    {
     "mistake": "Approving every step, then clicking 'yes' without reading.",
     "avoid": "Approve only irreversible actions, so each approval gets real attention."
    },
    {
     "mistake": "Relying only on a sentence in the chat for critical rules.",
     "avoid": "Put hard rules in tool settings or permissions; chat rules can get lost in long sessions."
    },
    {
     "mistake": "Forgetting actions that are hard to spot, like posting to a shared channel.",
     "avoid": "Include anything that other people will see."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Write your 'ask me first' list for one tool you use."
    },
    {
     "level": "medium",
     "task": "Use the list in one long agent task and count the stops."
    },
    {
     "level": "stretch",
     "task": "Turn the list into real settings or permission rules in your agent tool."
    }
   ],
   "go_deeper": [
    {
     "url": "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/",
     "note": "OpenAI's guide; see guardrails and human intervention."
    },
    {
     "url": "https://www.youtube.com/watch?v=LCEmiRjPEtQ",
     "note": "Karpathy's talk on partial autonomy and keeping AI on a short leash."
    },
    {
     "url": "https://code.claude.com/docs/en/permission-modes",
     "note": "Claude Code permission modes and what each one asks before doing."
    }
   ],
   "minutes": 10
  },
  "study_hi": "Har step pe approval doge toh thak ke bina padhe 'yes' karne lagoge, aur kuch bhi approve nahi karoge toh risk hai. Beech ka raasta: pehle decide karo kaunse kaam wapas nahi ho sakte — email bhejna, delete, payment, deploy — sirf unpe AI ko rukne bolo. Baaki padhna, draft, test sab free chalne do. OpenAI ka agent guide aur Karpathy dono yahi kehte hain."
 },
 {
  "id": "p-interview-me",
  "track": "principle",
  "name": "Let it interview you first",
  "category": "collaborating",
  "level": 2,
  "hook": "Not sure what you want? Have the AI ask you the questions.",
  "hook_hi": "Pehle AI ko sawaal poochne do.",
  "why": "It asks about edge cases and trade-offs you haven't thought about. The brief it writes from your answers beats a rushed first prompt.",
  "example": {
   "before": "'Write my career-switch plan.' → generic.",
   "after": "'Ask me questions one at a time until you can write a plan that fits my situation.'"
  },
  "steps": [
   "Say 'interview me, one question at a time'",
   "Answer honestly; say 'don't know' when true",
   "Ask for a summary/spec at the end"
  ],
  "try_now": "Interview me one question at a time until you understand ___ well, then summarise.",
  "challenge": "Use it for one fuzzy task.",
  "sources": [
   "https://code.claude.com/docs/en/best-practices#brainstorm-with-claude-first",
   "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "short_prompts",
   "no_plan_big"
  ],
  "uses": [],
  "study": {
   "what": "When you are not sure what you want, ask the AI to interview you one question at a time. At the end, ask it to write a short brief or spec from your answers.",
   "why_it_works": "A rushed first prompt leaves out details that only you know, so the AI fills the gaps with generic choices. When it asks questions, it brings up edge cases and trade-offs you had not thought about. Claude Code's official best practices recommend 'Interview me until you could write the spec', and Ethan Mollick describes the same idea of working with AI as a conversation.",
   "how": [
    "1. Say: 'Interview me one question at a time until you understand ___ well enough to write a plan.'",
    "2. Answer honestly. Say 'I don't know' when that is true.",
    "3. Ask it to suggest options when you are stuck on a question.",
    "4. At the end: 'Summarise my answers as a one-page brief.'",
    "5. Start the real task from that brief, ideally in a fresh chat.",
    "6. In Claude Code: 'Interview me until you could write the spec, then write it to SPEC.md.' Then start a new session to build from SPEC.md."
   ],
   "walkthrough": [
    "Before: A software tester asks an AI, 'Write my career-switch plan to data analysis.' The plan is generic: learn SQL, learn Python, build a portfolio.",
    "During: New chat: 'Interview me one question at a time until you can write a plan that fits me.'",
    "During: The AI asks about hours per week, savings, current skills, and whether they want to stay at the same company.",
    "During: The tester realises they can move inside their company, and they already use SQL for test data.",
    "During: The AI writes a brief: 10 hours a week, internal move, start with a dashboard for the QA team.",
    "After: The final plan is specific, and the first step can start on Monday."
   ],
   "pitfalls": [
    {
     "mistake": "Letting it ask 10 questions at once.",
     "avoid": "Say 'one question at a time'."
    },
    {
     "mistake": "Interview never ends.",
     "avoid": "Set a limit: 'maximum 8 questions', or say 'enough, write the brief'."
    },
    {
     "mistake": "Using it for tasks that are already clear.",
     "avoid": "Use it for fuzzy or big tasks only."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Use 'interview me one question at a time' for one personal plan."
    },
    {
     "level": "medium",
     "task": "Use it before a work task and save the brief it writes."
    },
    {
     "level": "stretch",
     "task": "Compare a direct prompt and an interview-first prompt on the same task."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Official guide; see 'Brainstorm with Claude first'."
    },
    {
     "url": "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting",
     "note": "Ethan Mollick on conversational prompting."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Jab khud ko clear nahi ki kya chahiye, toh lamba prompt likhne ki jagah AI ko bolo 'mujhse ek-ek sawaal poocho'. Woh aise edge cases aur trade-offs poochega jinke baare mein tumne socha bhi nahi tha. End mein usse ek short brief ya spec likhwao, aur us brief se real kaam shuru karo. Claude Code ki official guide bhi yahi suggest karti hai: 'Interview me until you could write the spec'."
 },
 {
  "id": "p-options",
  "track": "principle",
  "name": "Ask for options plus a recommendation",
  "category": "collaborating",
  "level": 2,
  "hook": "Get 3 options, their trade-offs, and which one it would pick.",
  "hook_hi": "3 raaste, fayde-nuksaan, aur ek sujhav.",
  "why": "Options show the space; a reasoned recommendation saves you deciding alone. You stay in charge without doing the legwork.",
  "example": {
   "before": "'How should I store user files?'",
   "after": "'Give 3 ways to store user files with cost, effort and risk; recommend one for a 2-person team.'"
  },
  "steps": [
   "Ask for 2–4 options",
   "Ask for trade-offs in a table",
   "Ask which it recommends and why"
  ],
  "try_now": "Give me 3 options with trade-offs, then your recommendation and why.",
  "challenge": "Use it on your next decision.",
  "sources": [
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
   "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "research_heavy"
  ],
  "uses": [],
  "study": {
   "what": "For any decision, ask the AI for 2-4 options, their trade-offs in a table, and its recommendation with a reason. You still decide, but you see the full picture first.",
   "why_it_works": "If you ask 'how should I do X?', the AI usually gives one path, and you only learn about better paths later. Asking for options shows you the space of choices; asking for a recommendation makes the AI apply your situation. Anthropic's AI Fluency course calls this keeping 'Discernment': you judge the options while the AI does the legwork.",
   "how": [
    "1. Describe your situation and constraints (team size, budget, deadline).",
    "2. Ask: 'Give me 3 options.'",
    "3. Ask for trade-offs in a table: cost, effort, risk, time.",
    "4. Ask: 'Which one do you recommend for my situation, and why?'",
    "5. Ask what would change its recommendation, then decide.",
    "6. In Claude Code: press Shift+Tab to reach plan mode and ask 'Give 3 approaches with trade-offs and recommend one' before any code changes."
   ],
   "walkthrough": [
    "Before: A team lead asks, 'How should we plan the next quarter?' The AI gives one long OKR template.",
    "During: New prompt: 'We are 6 people, 2 big launches, many support requests. Give 3 planning approaches, a trade-off table, and your recommendation.'",
    "During: The AI offers OKRs, 6-week cycles with a cool-down, and a simple Now/Next/Later list.",
    "During: The table shows OKRs take the most setup time; 6-week cycles fit launches best.",
    "During: The AI recommends 6-week cycles with one person on support each cycle, and says it would choose Now/Next/Later if the team were smaller.",
    "After: The lead picks 6-week cycles in one meeting instead of three."
   ],
   "pitfalls": [
    {
     "mistake": "Not giving your constraints.",
     "avoid": "Without them, the recommendation is generic."
    },
    {
     "mistake": "Asking for 10 options.",
     "avoid": "2-4 real options are easier to compare."
    },
    {
     "mistake": "Accepting the recommendation without reading the trade-offs.",
     "avoid": "Check that the reasons match your real priorities."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask for 3 options plus a recommendation on a small decision today."
    },
    {
     "level": "medium",
     "task": "Ask for a trade-off table with columns you choose."
    },
    {
     "level": "stretch",
     "task": "Ask 'what would change your recommendation?' and test one of those conditions."
    }
   ],
   "go_deeper": [
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Anthropic's free course on Delegation, Description, Discernment and Diligence."
    },
    {
     "url": "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting",
     "note": "Ethan Mollick on working with AI as a thinking partner."
    }
   ],
   "minutes": 7
  },
  "study_hi": "'Kaise karun?' poochoge toh AI ek hi raasta dega, aur baaki behtar raaste baad mein pata chalenge. Isliye poocho: '3 options do, trade-offs table mein, aur mere case ke liye kaunsa recommend karoge aur kyun'. Apni situation zaroor batao — team size, budget, deadline — tabhi recommendation kaam ka hoga. Faisla tumhara, legwork AI ka."
 },
 {
  "id": "p-correct-early",
  "track": "principle",
  "name": "Correct early and specifically",
  "category": "collaborating",
  "level": 1,
  "hook": "Going wrong? Stop it now and say exactly what to change.",
  "hook_hi": "Galat ja raha hai? Abhi roko, saaf batao.",
  "why": "A wrong direction compounds. An early, specific correction ('engineers, not execs; dry tone') beats a late 'no, that's wrong'.",
  "example": {
   "before": "Let it finish 2 pages, then 'not what I wanted'.",
   "after": "After paragraph one: 'Stop — audience is engineers, not execs; keep it dry and short.'"
  },
  "steps": [
   "Interrupt as soon as the direction is off",
   "Say what's wrong and what to do instead",
   "Let it continue"
  ],
  "try_now": "Stop. ___ is wrong because ___. Do ___ instead.",
  "challenge": "Make every correction specific today.",
  "sources": [
   "https://www.anthropic.com/engineering/claude-code-best-practices",
   "https://simonwillison.net/2025/Mar/11/using-llms-for-code/"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "fixup_chains",
   "vague_refs",
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "As soon as the AI goes in the wrong direction, stop it. Say exactly what is wrong and what to do instead, then let it continue.",
   "why_it_works": "Each step the AI takes builds on the previous one, so a wrong start grows into a lot of wrong work. A late, vague 'no, that's wrong' does not tell it what to change, so it often guesses again. Anthropic's Claude Code best practices advise watching the first minute and redirecting early; Simon Willison gives the same advice for coding with any LLM.",
   "how": [
    "1. Watch the first part of the answer: the first paragraph, plan or file.",
    "2. If the direction is off, stop it right away.",
    "3. Say what is wrong: 'Audience is engineers, not executives.'",
    "4. Say what to do instead: 'Keep it short and technical; use bullet points.'",
    "5. If two corrections do not work, start a fresh chat with a better first prompt.",
    "6. In Claude Code: press Esc to stop the current turn and type the correction. Use /rewind to go back to an earlier point."
   ],
   "walkthrough": [
    "Before: A technical writer asks for release notes. The AI writes two pages in a marketing tone. They reply 'not what I wanted'. The next version is also wrong.",
    "During: Next release, they watch the first paragraph. It starts with 'We are thrilled to announce...'",
    "During: They stop it: 'Stop. Readers are developers. Use a dry tone, one line per change, group by Added, Fixed, Removed.'",
    "During: The AI continues in the right style.",
    "During: One more small fix: 'Put breaking changes at the top.'",
    "After: Done in two short corrections instead of four full rewrites."
   ],
   "pitfalls": [
    {
     "mistake": "Waiting until the end to say it is wrong.",
     "avoid": "Stop at the first sign of a wrong direction."
    },
    {
     "mistake": "Vague corrections like 'no' or 'not that'.",
     "avoid": "Name the problem and the fix in one sentence each."
    },
    {
     "mistake": "Correcting the same thing again and again in a long chat.",
     "avoid": "After two failed corrections, restart with a clearer prompt."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Make every correction today follow: 'X is wrong because Y. Do Z instead.'"
    },
    {
     "level": "medium",
     "task": "Stop one long answer early and redirect it."
    },
    {
     "level": "stretch",
     "task": "Track how many correction rounds your tasks take this week, and try to reduce them."
    }
   ],
   "go_deeper": [
    {
     "url": "https://code.claude.com/docs/en/best-practices",
     "note": "Official guide: press Esc early and rewind instead of piling up corrections."
    },
    {
     "url": "https://www.anthropic.com/engineering/claude-code-best-practices",
     "note": "Anthropic's engineering post on course-correcting early."
    },
    {
     "url": "https://simonwillison.net/2025/Mar/11/using-llms-for-code/",
     "note": "Simon Willison's practical notes on guiding LLMs."
    }
   ],
   "minutes": 7
  },
  "study_hi": "AI galat direction mein ja raha hai toh end tak wait mat karo — har step pichle step pe build hota hai, toh galti badhti jaati hai. Turant roko aur saaf batao: 'yeh galat hai kyunki..., iski jagah yeh karo'. Sirf 'nahi, yeh nahi' bologe toh AI phir se guess karega. Do baar correct karke bhi na sudhre, toh nayi chat mein better prompt se shuru karo."
 },
 {
  "id": "p-push-back",
  "track": "principle",
  "name": "Ask it to push back",
  "category": "collaborating",
  "level": 3,
  "hook": "Ask 'what's wrong with my plan?' — AI is a great devil's advocate.",
  "hook_hi": "Apne plan ki kamiyan poocho.",
  "why": "AI tends to agree with you unless invited not to. Asking for the strongest objections surfaces risks while they're cheap.",
  "example": {
   "before": "'Here's my launch plan, write the announcement.'",
   "after": "'First give the 3 strongest reasons this plan fails, then the announcement.'"
  },
  "steps": [
   "Share the plan",
   "Ask for the strongest objections",
   "Decide, then proceed"
  ],
  "try_now": "Before helping, give me the 3 strongest objections to this.",
  "challenge": "Critique one plan this week.",
  "sources": [
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
   "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "no_plan_big"
  ],
  "uses": [],
  "study": {
   "what": "Before the AI helps you carry out a plan, ask it to criticise the plan. Ask for the strongest reasons it could fail, then decide whether to change it.",
   "why_it_works": "AI models tend to agree with the user; researchers call this sycophancy. Unless you invite criticism, they polish your idea instead of testing it. Asking directly for objections switches the AI into a critic role, and finding risks during planning is much cheaper than finding them after launch. Ethan Mollick and Anthropic's AI Fluency course both recommend using AI as a devil's advocate.",
   "how": [
    "1. Share your plan with its goal and context.",
    "2. Ask: 'Before helping, give me the 3 strongest reasons this plan could fail.'",
    "3. For each one, ask: 'How likely is it, and what would reduce the risk?'",
    "4. Decide what to change, then ask for help with the updated plan.",
    "5. In Claude Code: in plan mode, ask 'What is wrong with this plan? List risks before we start.'"
   ],
   "walkthrough": [
    "Before: A small business owner plans to move all customers from a monthly to a yearly plan in one week.",
    "During: They ask the AI: 'Before writing the announcement, give me the 3 strongest reasons this fails.'",
    "During: The AI lists: customers on tight budgets may cancel, one week is too short for questions, and the payment system may not support pro-rating.",
    "During: The owner checks the payment system. The AI was right: pro-rating is not supported.",
    "During: They change the plan: offer yearly as an option with a discount, over 6 weeks.",
    "After: The announcement goes out with fewer cancellations and no billing errors."
   ],
   "pitfalls": [
    {
     "mistake": "Asking 'is this a good plan?'",
     "avoid": "That invites 'yes'. Ask 'what are the strongest objections?'"
    },
    {
     "mistake": "Accepting every objection as true.",
     "avoid": "Check the important ones; some will be weak."
    },
    {
     "mistake": "Asking only after you have built everything.",
     "avoid": "Ask while the plan is still cheap to change."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask for 3 objections on one small plan today."
    },
    {
     "level": "medium",
     "task": "Ask the AI to argue the opposite side of a decision you made."
    },
    {
     "level": "stretch",
     "task": "Add 'Push back if you see a problem' to your saved instructions and note when it helps."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting",
     "note": "Ethan Mollick on prompting AI as a critical partner."
    },
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Anthropic's free course; covers judging AI output and asking for critique."
    }
   ],
   "minutes": 7
  },
  "study_hi": "AI ki aadat hai tumhari baat se agree karna — isko sycophancy kehte hain. Agar khud se nahi bologe, toh woh tumhare plan ko polish karega, test nahi karega. Isliye seedha poocho: 'Yeh plan fail kyun ho sakta hai? 3 strongest reasons do.' Planning ke time risk pakadna launch ke baad pakadne se bahut sasta padta hai."
 },
 {
  "id": "p-iterate",
  "track": "principle",
  "name": "Treat the first answer as a draft",
  "category": "collaborating",
  "level": 1,
  "hook": "First answer is a draft; two rounds of specific feedback make it great.",
  "hook_hi": "Pehla jawab draft hai — do round mein shaandaar.",
  "why": "Working with AI is a conversation, not a vending machine. Specific feedback ('keep the structure, cut 30%, lead with the number') beats starting over — research on self-refine loops agrees.",
  "example": {
   "before": "Bad first summary → new chat, same prompt.",
   "after": "'Good structure. Cut 30%, lead with the number, add one customer quote.'"
  },
  "steps": [
   "Say what's good",
   "Say 2–3 specific changes",
   "Repeat once or twice"
  ],
  "try_now": "Keep ___. Change: ___ and ___.",
  "challenge": "Do two feedback rounds on one piece.",
  "sources": [
   "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting",
   "https://arxiv.org/abs/2303.17651",
   "https://ai.google.dev/gemini-api/docs/prompting-strategies"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "Treat the AI's first answer as a first draft. Give specific feedback: what to keep and two or three exact changes. One or two rounds usually turn a weak draft into a strong one.",
   "why_it_works": "The first answer is the AI's best guess without your feedback. Starting a new chat with the same prompt throws away what was already good and often gives a similar result. The Self-Refine paper (Madaan et al., 2023) found that output improved by about 20% on average across tasks with feedback-and-revise rounds. Google's Gemini prompting guide also describes prompting as an iterative process.",
   "how": [
    "1. Read the draft and find what is good.",
    "2. Say what to keep: 'Keep the structure and the examples.'",
    "3. Give 2-3 specific changes: 'Cut 30%. Lead with the main number. Add one customer quote.'",
    "4. Repeat once or twice. Stop when it meets your bar.",
    "5. In Claude Code: reply in the same session with 'Keep ___. Change ___ and ___.' If you go down a wrong path, use /rewind instead of starting over."
   ],
   "walkthrough": [
    "Before: A research assistant asks an AI to summarise a 30-page climate report. The summary is long and starts with background.",
    "Before: Their old habit: open a new chat, same prompt, similar result.",
    "During: Round 1: 'Good structure. Cut it to 200 words, start with the main finding (2.1 degrees by 2050), and list 3 key actions.'",
    "During: The new version is clear but uses technical terms.",
    "During: Round 2: 'Keep everything. Replace jargon with plain words for city council members.'",
    "After: Two short rounds produce a summary the council can read in one minute."
   ],
   "pitfalls": [
    {
     "mistake": "Starting a new chat after one weak answer.",
     "avoid": "Give feedback in the same chat first."
    },
    {
     "mistake": "Vague feedback like 'make it better'.",
     "avoid": "Name exact changes: length, order, tone, what to add."
    },
    {
     "mistake": "Endless rounds.",
     "avoid": "Decide your bar first. After 3 rounds with no progress, rethink the prompt."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "On your next AI answer, reply with 'Keep ___. Change ___ and ___.'"
    },
    {
     "level": "medium",
     "task": "Do two feedback rounds on one document and compare the first and last versions."
    },
    {
     "level": "stretch",
     "task": "Write a short list of your most common feedback points and add them to the first prompt next time."
    }
   ],
   "go_deeper": [
    {
     "url": "https://arxiv.org/abs/2303.17651",
     "note": "Self-Refine: the research on feedback-and-revise loops."
    },
    {
     "url": "https://ai.google.dev/gemini-api/docs/prompting-strategies",
     "note": "Google's guide; prompting as an iterative process."
    },
    {
     "url": "https://www.oneusefulthing.org/p/working-with-ai-two-paths-to-prompting",
     "note": "Ethan Mollick on conversation over one-shot prompts."
    }
   ],
   "minutes": 7
  },
  "study_hi": "AI ka pehla jawab final nahi, ek draft hai. Nayi chat mein same prompt dobara daaloge toh mostly same jaisa hi result aayega. Better hai ki usi chat mein bolo: 'yeh rakho, aur yeh do-teen cheezein badlo' — jaise 30% chhota karo, main number pehle likho. Self-Refine research mein feedback rounds se output kaafi improve hua. Do round mein draft shaandaar ban jaata hai."
 },
 {
  "id": "p-learn-why",
  "track": "principle",
  "name": "Ask it to explain, not just do",
  "category": "collaborating",
  "level": 2,
  "hook": "Ask 'why this way?' — you learn while the work gets done.",
  "hook_hi": "Sirf karwao mat, samjho bhi.",
  "why": "If you understand the approach, you review better and need the AI less next time. Explanations cost seconds.",
  "example": {
   "before": "Copy the formula it wrote.",
   "after": "'…and explain each part in one line so I can write the next one.'"
  },
  "steps": [
   "Ask for a short explanation",
   "Ask for the key idea to remember",
   "Try the next one yourself"
  ],
  "try_now": "Explain the key idea in 3 lines so I can do the next one myself.",
  "challenge": "Ask 'why' once per task today.",
  "sources": [
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
   "https://www.youtube.com/watch?v=EWvNQjAaOHw"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "research_heavy",
   "repeated_asks"
  ],
  "uses": [],
  "study": {
   "what": "When the AI solves something for you, also ask it to explain the key idea in a few lines. You learn while the work gets done, and next time you can do it yourself or review it better.",
   "why_it_works": "If you only copy the answer, you cannot tell when a future answer is wrong, and you will need the AI for the same task again and again. A short explanation costs seconds and builds your own understanding. Anthropic's AI Fluency course stresses keeping your own judgment, and Andrej Karpathy, in 'How I use LLMs', shows how he uses AI to learn, not only to get answers.",
   "how": [
    "1. After the answer, ask: 'Explain the key idea in 3 lines.'",
    "2. Ask: 'What is the one thing I should remember for next time?'",
    "3. Try the next similar task yourself first.",
    "4. Ask the AI to check your attempt and explain any mistake.",
    "5. In Claude Code: run /output-style and choose Explanatory (adds short 'Insight' notes) or Learning (leaves small parts for you to write)."
   ],
   "walkthrough": [
    "Before: A finance analyst asks an AI for a spreadsheet formula every week to find late invoices, and copies it without reading.",
    "During: This week they add: '...and explain each part in one line so I can write the next one.'",
    "During: The AI explains: the date part checks if the invoice is due, IF chooses the label, and the $ signs fix the column when you copy the formula.",
    "During: The analyst asks: 'What is the key idea to remember?' Answer: 'Lock references with $ before copying.'",
    "During: Next week, they write a similar formula alone and ask the AI only to check it.",
    "After: They now spot a wrong formula from the AI instantly."
   ],
   "pitfalls": [
    {
     "mistake": "Asking for a long lecture.",
     "avoid": "Ask for 3 lines or one key idea."
    },
    {
     "mistake": "Reading the explanation but never trying alone.",
     "avoid": "Do the next similar task yourself first."
    },
    {
     "mistake": "Asking 'why' when time is very short.",
     "avoid": "Ask for one line now and save the deeper question for later."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Ask 'explain the key idea in 3 lines' once today."
    },
    {
     "level": "medium",
     "task": "Do a repeated task yourself first, then ask the AI to review it."
    },
    {
     "level": "stretch",
     "task": "Keep a small notes file of key ideas you learned from AI this week."
    }
   ],
   "go_deeper": [
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Anthropic's free course on working with AI while keeping your own judgment."
    },
    {
     "url": "https://www.youtube.com/watch?v=EWvNQjAaOHw",
     "note": "Karpathy's 'How I use LLMs': practical ways to learn with AI."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Sirf answer copy karoge toh agli baar bhi AI pe depend rahoge, aur galat answer pakad bhi nahi paoge. Har kaam ke baad ek line add karo: 'key idea 3 line mein samjhao'. Phir agla similar kaam khud try karo aur AI se sirf check karwao. Kuch seconds lagte hain, par dheere-dheere tumhari khud ki samajh banti hai."
 },
 {
  "id": "p-jagged-frontier",
  "track": "principle",
  "name": "Know its jagged edge",
  "category": "judgment",
  "level": 3,
  "hook": "AI is brilliant at some tasks and quietly wrong at nearby ones.",
  "hook_hi": "AI kahin kamaal, kahin chupke se galat — fark pehchano.",
  "why": "The BCG field study found consultants got much better results inside AI's strengths — and worse outside them. Learn where your tool is strong, and check hardest where it's weak.",
  "example": {
   "before": "Trusting the AI's maths in a pricing sheet as much as its email draft.",
   "after": "Drafts: light review. Numbers: always recompute or ask for the formula."
  },
  "steps": [
   "Notice where it fails for you",
   "Check those areas hardest",
   "Use it freely where it's strong"
  ],
  "try_now": "Where are you most likely to be wrong in this task? Flag those parts.",
  "challenge": "Write down 2 things your AI is great at and 2 it's not.",
  "sources": [
   "https://www.oneusefulthing.org/p/centaurs-and-cyborgs-on-the-jagged",
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "AI is very good at some tasks and quietly wrong at other tasks that look similar. Learn where your tool is strong and where it is weak. Check hardest where it is weak.",
   "why_it_works": "In the Harvard and BCG field study (Dell'Acqua et al., 2023, 758 consultants), people using AI on tasks inside its strengths finished about 12% more tasks, 25% faster, with about 40% higher quality. On a task just outside its strengths, they were about 19 percentage points less likely to be correct than people without AI. The authors call this the 'jagged technological frontier'. Where the edge is depends on the task, so you learn it from your own work.",
   "how": [
    "1. Notice where you correct the AI most: maths, dates, recent facts, your internal systems?",
    "2. Write down 2 areas where it is strong and 2 where it is weak for you.",
    "3. In weak areas: always verify, recompute, or ask for the formula or source.",
    "4. In strong areas: review lightly and move fast.",
    "5. Ask the AI: 'Which parts of this answer are you least sure about?'",
    "6. In Claude Code: add your known weak spots to CLAUDE.md, for example 'Always run the tests after changing date logic.'"
   ],
   "walkthrough": [
    "Before: A startup founder uses AI for an investor email and for the pricing spreadsheet. They trust both the same.",
    "During: The email is great. But in the spreadsheet, the AI's revenue total is off by 8% because it added a column twice.",
    "During: The founder writes their own list: strong = drafts, summaries, outlines; weak = multi-step maths, our real numbers.",
    "During: New rule: for numbers, ask for the formula and recompute in the spreadsheet itself.",
    "During: Next week, the recompute catches a wrong growth rate before the board meeting.",
    "After: Writing tasks stay fast; numbers get a check every time."
   ],
   "pitfalls": [
    {
     "mistake": "Thinking AI is 'good' or 'bad' in general.",
     "avoid": "Judge per kind of task."
    },
    {
     "mistake": "Using an old map after a model update.",
     "avoid": "Test your weak areas again when you change models."
    },
    {
     "mistake": "Checking everything equally.",
     "avoid": "Spend review time where the AI is weak."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Write 2 things your AI is great at and 2 it is not."
    },
    {
     "level": "medium",
     "task": "Ask 'which parts are you least sure about?' on three answers and check those parts."
    },
    {
     "level": "stretch",
     "task": "Track your corrections for one week by type and update your list."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.oneusefulthing.org/p/centaurs-and-cyborgs-on-the-jagged",
     "note": "Ethan Mollick, a co-author, explains the jagged frontier study."
    },
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Anthropic's course; 'Discernment' is about judging AI output."
    }
   ],
   "minutes": 9
  },
  "study_hi": "AI kuch kaamon mein kamaal hai aur bilkul paas wale kaam mein chupke se galat — isko 'jagged frontier' kehte hain. Harvard-BCG study mein consultants ko AI ki strength wale tasks pe 40% better quality mili, lekin bahar wale task pe unke answers kam sahi nikle. Toh apni list banao: AI kahan strong hai, kahan weak. Weak jagah — jaise maths ya tumhare real numbers — hamesha khud verify karo."
 },
 {
  "id": "p-when-not",
  "track": "principle",
  "name": "Know when not to use AI",
  "category": "judgment",
  "level": 3,
  "hook": "Some jobs are faster by hand, or need certainty AI can't give.",
  "hook_hi": "Har kaam AI ka nahi — samajh ke do.",
  "why": "AI shines on fuzzy, multi-step work; a one-word edit or a legal sign-off may not need it. Delegation is a choice, not a reflex.",
  "example": {
   "before": "Asking the AI to rename one variable you're looking at.",
   "after": "Rename it yourself; save the AI for the 30-file refactor."
  },
  "steps": [
   "Ask: faster by hand?",
   "Ask: does this need guaranteed correctness?",
   "Delegate the rest"
  ],
  "try_now": "Is this worth delegating, or faster for me to do? Be honest.",
  "challenge": "Notice one task today you should do yourself.",
  "sources": [
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
   "https://docs.github.com/en/copilot/get-started/best-practices"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "short_prompts"
  ],
  "uses": [],
  "study": {
   "what": "Not every task needs AI. Some are faster to do by hand, and some need a certainty that AI cannot guarantee. Choose to delegate on purpose, not by habit.",
   "why_it_works": "Writing a prompt, waiting and checking the answer all take time. For a one-word edit, that is slower than doing it yourself. For tasks that must be exactly right, like a legal sign-off or a final payment amount, you need a human or a deterministic tool anyway. Anthropic's AI Fluency course calls this 'Delegation': deciding what work to give AI at all. GitHub's Copilot guide also lists tasks where Copilot is not the right tool.",
   "how": [
    "1. Ask: 'Is this faster by hand than writing a prompt and checking the result?'",
    "2. Ask: 'Does this need guaranteed correctness or legal responsibility?'",
    "3. Ask: 'Is there a simple tool that does this exactly?' (find-and-replace, a calculator, a formula).",
    "4. Delegate the fuzzy, multi-step, or large tasks to AI.",
    "5. In Claude Code: make small, visible edits yourself in the editor, and save Claude for the multi-file change."
   ],
   "walkthrough": [
    "Before: A content editor asks the AI to fix one typo, then to change one heading, then to bold one word. Each takes a minute of prompting and checking.",
    "During: They notice the pattern and set a rule: under 30 seconds by hand, do it by hand.",
    "During: They also need the exact tax amount for an invoice. They use a calculator, not the AI.",
    "During: Then they get a real AI task: rewrite 40 product descriptions in a new brand tone.",
    "During: They give the AI that task with clear examples and a review checklist.",
    "After: Small edits get faster, and the AI time goes to work where it helps most."
   ],
   "pitfalls": [
    {
     "mistake": "Using AI for everything by habit.",
     "avoid": "Pause for 2 seconds and ask: faster by hand?"
    },
    {
     "mistake": "Using AI for exact maths or legal final decisions.",
     "avoid": "Use a calculator, a formula, or a qualified person."
    },
    {
     "mistake": "Avoiding AI for big, boring tasks.",
     "avoid": "Large, repetitive or fuzzy work is where it saves the most time."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Notice one task today that you should do yourself."
    },
    {
     "level": "medium",
     "task": "Ask the AI: 'Is this worth delegating, or faster for me to do?' on 3 tasks."
    },
    {
     "level": "stretch",
     "task": "List your weekly tasks and mark each: by hand, simple tool, or AI."
    }
   ],
   "go_deeper": [
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Anthropic's course; 'Delegation' covers when to use AI."
    },
    {
     "url": "https://docs.github.com/en/copilot/get-started/best-practices",
     "note": "GitHub's guide on what Copilot is and is not good for."
    }
   ],
   "minutes": 6
  },
  "study_hi": "Har kaam AI ko dena zaroori nahi. Ek typo theek karne ke liye prompt likhna, wait karna aur check karna — khud karne se zyada time lagta hai. Aur jahan 100% sahi chahiye, jaise exact tax ya legal sign-off, wahan calculator ya insaan chahiye. Anthropic ke AI Fluency course mein isko 'Delegation' kehte hain — soch samajh ke decide karo, aadat se nahi."
 },
 {
  "id": "p-own-the-result",
  "track": "principle",
  "name": "Keep your own quality bar",
  "category": "judgment",
  "level": 2,
  "hook": "You own the result; AI speed doesn't lower the bar.",
  "hook_hi": "Result tumhara hai — standard bhi tumhara.",
  "why": "Diligence means you're responsible for what you ship or send. Use the speed to check more, not less.",
  "example": {
   "before": "Ship the AI draft because it 'looks right'.",
   "after": "The same review you'd give your own work: facts, tone, edge cases."
  },
  "steps": [
   "Decide your bar before you start",
   "Check against it",
   "Own the final call"
  ],
  "try_now": "Check this against my bar: ___. What doesn't meet it?",
  "challenge": "Write your quality bar for one recurring task.",
  "sources": [
   "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
   "https://simonwillison.net/2025/Oct/7/vibe-engineering/"
  ],
  "min_version": null,
  "works_with": [
   "any AI"
  ],
  "signals": [
   "general"
  ],
  "uses": [],
  "study": {
   "what": "You are responsible for what you ship or send, even if the AI wrote it. Keep the same quality bar you would use for your own work. Use the time AI saves to check more, not less.",
   "why_it_works": "When work arrives fast and looks finished, people tend to lower their standards. But your users, readers and team judge the result, not the tool. Anthropic's AI Fluency course calls this 'Diligence': taking responsibility for AI-assisted work. Simon Willison's 'vibe engineering' post makes the same point for software: AI speed is only useful if quality stays high.",
   "how": [
    "1. Before you start, write your quality bar in 3-5 points (facts, tone, edge cases, format).",
    "2. Give the bar to the AI in the prompt.",
    "3. When it finishes, ask: 'Check this against my bar: ___. What does not meet it?'",
    "4. Check it yourself too, then make the final call.",
    "5. In Claude Code: write your bar in CLAUDE.md (for example the test and lint commands that must pass) and ask Claude to run them before saying 'done'."
   ],
   "walkthrough": [
    "Before: A junior developer ships an AI-written signup form because it 'looks right' in the browser.",
    "Before: Next day, users with plus signs in their email cannot sign up.",
    "During: The developer writes a bar for forms: valid and invalid inputs tested, error messages clear, works on mobile, no console errors.",
    "During: On the next form, they give the bar to the AI and ask it to check its own work against it.",
    "During: The AI finds one missing error message. The developer tests on mobile and finds a layout bug.",
    "After: The form ships with no next-day fixes, and the bar is reused for every form."
   ],
   "pitfalls": [
    {
     "mistake": "Lowering the bar because the AI was fast.",
     "avoid": "Use saved time for checking."
    },
    {
     "mistake": "A bar that exists only in your head.",
     "avoid": "Write it down so you and the AI can both check against it."
    },
    {
     "mistake": "Blaming the AI for a mistake you shipped.",
     "avoid": "Remember: final approval is yours."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Write a 3-point quality bar for one task you do often."
    },
    {
     "level": "medium",
     "task": "Give that bar to the AI and ask it to check its work against it."
    },
    {
     "level": "stretch",
     "task": "Save bars for your top 3 recurring tasks in your AI tool's saved instructions."
    }
   ],
   "go_deeper": [
    {
     "url": "https://anthropic.skilljar.com/ai-fluency-framework-foundations",
     "note": "Anthropic's course; 'Diligence' is about owning AI-assisted work."
    },
    {
     "url": "https://simonwillison.net/2025/Oct/7/vibe-engineering/",
     "note": "Simon Willison on keeping high standards while using AI agents."
    }
   ],
   "minutes": 6
  },
  "study_hi": "AI ne likha ho ya tumne, ship tum kar rahe ho — toh responsibility bhi tumhari hai. Fast output dekh ke standard neeche mat karo; jo time bacha, use extra checking mein lagao. Apna quality bar 3-5 points mein likho, AI ko do, aur end mein usse bhi check karwao aur khud bhi. Anthropic isko 'Diligence' kehta hai."
 },
 {
  "id": "p-tool-descriptions",
  "track": "principle",
  "name": "Describe tools and data like for a new hire",
  "category": "judgment",
  "level": 4,
  "hook": "Agents use tools only as well as their descriptions let them.",
  "hook_hi": "Tool ka description naye bande ke liye likho.",
  "why": "Clear names, descriptions and useful outputs make agents pick the right tool and use it right. Test them on real tasks and refine.",
  "example": {
   "before": "Tool 'get' — 'gets data'.",
   "after": "'search_customers(query, limit): find customers by name or email; returns id, plan, monthly revenue.'"
  },
  "steps": [
   "Name tools by what they do",
   "Describe inputs, outputs and when to use",
   "Return short, meaningful fields"
  ],
  "try_now": "Review my tool descriptions as a new agent would. What's unclear or ambiguous?",
  "challenge": "Rewrite one tool or skill description.",
  "sources": [
   "https://www.anthropic.com/research/writing-tools-for-agents",
   "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/"
  ],
  "min_version": null,
  "works_with": [
   "anyone building AI agents or tools (any provider)"
  ],
  "signals": [
   "general"
  ],
  "uses": [],
  "study": {
   "what": "If you build tools, plugins or data sources for AI agents, write their names and descriptions as if for a new hire. Say what the tool does, what inputs it takes, what it returns and when to use it.",
   "why_it_works": "An agent chooses and uses tools based only on their names, descriptions and outputs. A vague tool like 'get: gets data' makes it guess wrong or call the wrong tool. Anthropic's 'Writing effective tools for agents' found that clear names, focused tools and short, meaningful outputs improved agent results a lot, and recommends testing tools on real tasks. OpenAI's agent guide gives similar advice for any provider.",
   "how": [
    "1. Name each tool by what it does: 'search_customers', not 'get'.",
    "2. In the description, say what it does, each input with an example, what it returns, and when to use it instead of similar tools.",
    "3. Return short, useful fields (name, plan, status), not huge raw dumps or internal IDs only.",
    "4. Make error messages helpful: say what went wrong and how to fix the call.",
    "5. Test with real tasks and read where the agent picks the wrong tool.",
    "6. In Claude Code: ask 'Review my MCP tool descriptions as a new agent would. What is unclear?' The same applies to skill descriptions."
   ],
   "walkthrough": [
    "Before: A developer builds an internal agent with two tools: 'get' (gets data) and 'query' (runs query). The agent mixes them up often.",
    "During: They rename them: 'search_customers(query, limit)' and 'get_invoice(invoice_id)'.",
    "During: New description: 'Find customers by name or email. Returns id, name, plan, monthly revenue. Use this before get_invoice when you only know the name.'",
    "During: They test 15 real support questions. The agent picks the right tool in 14 of 15.",
    "During: The one failure shows a missing hint about date formats, so they add an example.",
    "After: Wrong tool calls drop, and answers come faster."
   ],
   "pitfalls": [
    {
     "mistake": "Short, vague names and descriptions.",
     "avoid": "Write a few clear sentences with an example input."
    },
    {
     "mistake": "Returning huge outputs.",
     "avoid": "Return only the fields the agent needs, and allow paging or filters."
    },
    {
     "mistake": "Never testing with real tasks.",
     "avoid": "Run 10-20 real questions and read the agent's tool choices."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Rewrite one tool or function description with inputs, outputs and when to use it."
    },
    {
     "level": "medium",
     "task": "Ask an AI to review your tool descriptions as a new agent would."
    },
    {
     "level": "stretch",
     "task": "Test your agent on 15 real tasks before and after rewriting descriptions."
    }
   ],
   "go_deeper": [
    {
     "url": "https://www.anthropic.com/engineering/writing-tools-for-agents",
     "note": "Anthropic's detailed guide to writing tools for agents."
    },
    {
     "url": "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/",
     "note": "OpenAI's guide; tool design for any agent."
    }
   ],
   "minutes": 12
  },
  "study_hi": "Agent ke paas tool ka sirf naam aur description hota hai — usi se woh decide karta hai kaunsa tool use karna hai. 'get: gets data' jaisa description hoga toh woh galat tool uthayega. Naye bande ke liye jaise likhte ho waise likho: kya karta hai, input kya hai example ke saath, kya return karta hai, kab use karna hai. Anthropic ka 'writing tools for agents' guide yahi kehta hai, aur real tasks pe test karna mat bhoolo."
 },
 {
  "id": "p-reason-act",
  "track": "principle",
  "name": "Let it look before it answers",
  "category": "judgment",
  "level": 3,
  "hook": "Ask it to check the real files or data first, then answer.",
  "hook_hi": "Pehle dekho, phir bolo.",
  "why": "Agents do best when they alternate thinking with looking things up (the ReAct pattern). An answer grounded in what it just read beats one from memory.",
  "example": {
   "before": "'What does our retry logic do?' → a generic description.",
   "after": "'Open the retry code and the config first, then explain what it does here.'"
  },
  "steps": [
   "Point to what it should read",
   "Ask it to look first, answer second",
   "Ask it to quote what it found"
  ],
  "try_now": "Before answering, read ___ and base your answer on what you find there.",
  "challenge": "Ask for look-first on 3 questions today.",
  "sources": [
   "https://arxiv.org/abs/2210.03629",
   "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#minimizing-hallucinations-in-agentic-coding"
  ],
  "min_version": null,
  "works_with": [
   "AI agents with file/tool access: Claude Code, Cursor, GitHub Copilot agent, OpenAI Codex, Gemini CLI"
  ],
  "signals": [
   "vague_refs",
   "many_corrections"
  ],
  "uses": [],
  "study": {
   "what": "Before the AI answers a question about your project or data, ask it to look at the real files or data first. Then ask it to base the answer on what it found, and quote it.",
   "why_it_works": "Without looking, an AI answers from general training, so it describes how such things usually work, not how yours works. The ReAct paper (Yao et al., 2022) showed that models do better when they alternate thinking with actions like searching or reading. Anthropic's prompting guide also says: never speculate about code you have not opened. Grounding the answer in what it just read reduces made-up details.",
   "how": [
    "1. Point to the source: 'Read config/retry.yaml and src/retry.ts.'",
    "2. Ask it to look first: 'Look at these before you answer.'",
    "3. Ask for evidence: 'Quote the lines you based your answer on.'",
    "4. If it answers without looking, ask it to check and answer again.",
    "5. In Claude Code: 'Before answering, read ___ and base your answer on what you find there.' Claude reads the files with its tools before it answers."
   ],
   "walkthrough": [
    "Before: A data scientist asks an AI: 'How should I clean this customer dataset?' It gives a generic list: remove nulls, fix dates, remove duplicates.",
    "During: New prompt: 'Look at 20 sample rows and the column list first. Then propose cleaning steps for this data.'",
    "During: The AI reads the rows and finds that 'signup_date' uses two formats, and that 'country' has 'IN', 'India' and 'india'.",
    "During: It also notices empty revenue means 'free plan', not missing data, so it should not be removed.",
    "During: Its steps now quote real values from the sample.",
    "After: The cleaning script keeps all free-plan users, and the analysis is correct the first time."
   ],
   "pitfalls": [
    {
     "mistake": "Asking about your project without giving access to it.",
     "avoid": "Attach or point to the exact files or data."
    },
    {
     "mistake": "Letting it read everything.",
     "avoid": "Point to the 2-3 most relevant files or a sample."
    },
    {
     "mistake": "Not checking the quotes.",
     "avoid": "Open one quoted line and confirm it is real."
    }
   ],
   "practice": [
    {
     "level": "easy",
     "task": "Add 'read ___ first, then answer' to three questions today."
    },
    {
     "level": "medium",
     "task": "Ask a data question with and without a sample, and compare the answers."
    },
    {
     "level": "stretch",
     "task": "Add 'never answer about code or data you have not read' to your saved instructions."
    }
   ],
   "go_deeper": [
    {
     "url": "https://arxiv.org/abs/2210.03629",
     "note": "The ReAct paper: reasoning and acting together."
    },
    {
     "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
     "note": "See 'Minimizing hallucinations in agentic coding'."
    }
   ],
   "minutes": 8
  },
  "study_hi": "Bina dekhe AI general knowledge se jawab deta hai — 'aisi cheezein usually kaise kaam karti hain', tumhara project kaise kaam karta hai woh nahi. Isliye bolo: 'pehle yeh file ya 20 sample rows padho, phir answer do, aur jo mila woh quote karo'. ReAct paper ne dikhaya ki sochna aur dekhna saath mein karne se answers better hote hain. Pehle dekho, phir bolo."
 }
]
