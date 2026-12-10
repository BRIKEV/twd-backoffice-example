#!/usr/bin/env bash
# CPU seconds the whole runner spent between `start` and `stop`: every process counts (dev server,
# browser, workers, coverage), so the number compares tools that run one worker with tools that
# use every core. Read from /proc/stat, so Linux only.
#   cpu-seconds.sh start
#   cpu-seconds.sh stop "<label>"
set -euo pipefail
busy() { awk '/^cpu / { print $2 + $3 + $4 + $7 + $8 + $9 }' /proc/stat; }
file="${RUNNER_TEMP:-/tmp}/cpu-seconds-start"
case "$1" in
  start) echo "$(busy) $(date +%s)" > "$file" ;;
  stop)
    read -r start_ticks start_time < "$file"
    ticks=$(( $(busy) - start_ticks ))
    wall=$(( $(date +%s) - start_time ))
    cpu=$(awk -v t="$ticks" -v hz="$(getconf CLK_TCK)" 'BEGIN { printf "%.0f", t / hz }')
    line="$2: ${cpu} CPU seconds over ${wall} s of wall clock on $(nproc) cores"
    echo "$line"
    [ -n "${GITHUB_STEP_SUMMARY:-}" ] && printf '\n**CPU** %s\n' "$line" >> "$GITHUB_STEP_SUMMARY"
    ;;
esac
