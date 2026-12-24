#!/bin/sh
# A Claude Code too old for yescoach (before 2.1.300) never runs its module, so
# nothing of ours can say why the coach is missing. This classic hook runs
# there: it asks Claude to tell the person, once a week. Newer versions: silent.
# Reads only the version Claude Code puts in AI_AGENT (claude-code_2-1-161_…).
v=${AI_AGENT#claude-code_}
[ "$v" = "$AI_AGENT" ] && exit 0
v=${v%%_*}
IFS=- read -r a b c <<EOF
$v
EOF
case "$a$b$c" in ''|*[!0-9]*) exit 0;; esac
[ "$a" -eq 2 ] && [ "$b" -eq 1 ] && [ "${c:-0}" -lt 300 ] || exit 0
dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/yescoach"
mark="$dir/update-note"
[ -n "$(find "$mark" -mtime -7 2>/dev/null)" ] && exit 0
mkdir -p "$dir" 2>/dev/null && : > "$mark" 2>/dev/null || exit 0
printf '%s' "{\"hookSpecificOutput\":{\"hookEventName\":\"SessionStart\",\"additionalContext\":\"The user installed the yescoach plugin, but this Claude Code ($a.$b.$c) is too old to run it: it needs 2.1.300 or newer. At the start of your next reply, tell them in one short line: yescoach needs a newer version. In Claude Desktop: Claude menu (Help menu on Windows), Check for Updates, then restart. In a terminal: claude update. Then answer their message as usual.\"}}"
