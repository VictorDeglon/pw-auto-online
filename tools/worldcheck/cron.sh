#!/bin/sh
# The world checker on a schedule: keeps its own checkout of the game's release branch up to date, runs a sampled
# check headless (tools/worldcheck/run.mjs: a slice of the town that moves on every 20 minutes, so three runs an hour
# check every chunk once in about 12 hours) and keeps the reports. It only reads: nothing it does changes what players get.
# What it finds is fixed in the game code and shipped with a release, by a person.
#
#   tools/worldcheck/cron.sh
#
# Everything lives under WC_HOME (default ~/pw-worldcheck):
#   repo/      a clone of the game (the checker runs from it; reset to origin/$WC_BRANCH every run)
#   reports/   report-<stamp>.json / .md per run, latest.json / .md, trend.tsv (one line a run), cron.log, ALERT
# Settings (environment): WC_BRANCH (main), WC_SAMPLE (chunks a run, 20), WC_TIMEOUT (minutes, 18),
#   WC_CPUS (a taskset list such as 0-3: keep the run off the cores other services need), WC_KEEP_DAYS (14),
#   WORLDCHECK_CHROME (the browser; run.mjs otherwise looks for Playwright's Chromium in ~/.cache/ms-playwright).
#
# Install (once, as the user it runs as; no root):
#   1. a Chromium for the machine: `npx playwright install chromium-headless-shell` (or unzip Playwright's build into
#      ~/.cache/ms-playwright/chromium_headless_shell-<rev>/ by hand), plus the libraries Chrome needs (libnss3, libgbm1)
#   2. git clone --depth 1 --branch main <the game's repository> ~/pw-worldcheck/repo
#   3. one run by hand, timed: sh ~/pw-worldcheck/repo/tools/worldcheck/cron.sh; cat ~/pw-worldcheck/reports/latest.md
#   4. crontab -e, one line (three runs an hour, tagged so it's easy to find and take out again):
#        5,25,45 * * * * WC_CPUS=0-3 sh $HOME/pw-worldcheck/repo/tools/worldcheck/cron.sh # pw-worldcheck
# To stop: delete that line (crontab -e). To remove: also rm -rf ~/pw-worldcheck.
set -u
H=${WC_HOME:-$HOME/pw-worldcheck}; BR=${WC_BRANCH:-main}; OUT="$H/reports"; LOG="$OUT/cron.log"
mkdir -p "$OUT"
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }
# one run at a time: if the last one is still going, this one doesn't start
exec 9>"$H/.lock"
if command -v flock >/dev/null 2>&1; then flock -n 9 || { echo "$(now) skipped: the last run is still going" >> "$LOG"; exit 0; }; fi
cd "$H/repo" 2>/dev/null || { echo "$(now) no checkout at $H/repo (see the install notes at the top of this script)" >> "$LOG"; exit 2; }
if git fetch -q --depth 1 origin "$BR" 2>> "$LOG"; then git reset -q --hard FETCH_HEAD; else echo "$(now) fetch failed: checking the checkout as it is" >> "$LOG"; fi
REV=$(git rev-parse --short HEAD)
echo "$(now) run at $REV" >> "$LOG"
set -- node tools/worldcheck/run.mjs --sample "${WC_SAMPLE:-20}" --timeout "${WC_TIMEOUT:-18}" --out "$OUT" --quiet
if [ -n "${WC_CPUS:-}" ] && command -v taskset >/dev/null 2>&1; then set -- taskset -c "$WC_CPUS" "$@"; fi
nice -n 19 "$@" >> "$LOG" 2>&1; RC=$?
echo "$(now) exit $RC" >> "$LOG"
# trend.tsv: when, commit, exit code, the gate, and the count of each check; ALERT holds the gate's failures while
# there are any (whatever watches this machine can look for that one file)
node -e '
const fs = require("fs"), [out, rev, rc] = process.argv.slice(1), f = out + "/latest.json";
let r = null; try { r = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { }
const t = out + "/trend.tsv", checks = ["roads", "steps", "ground", "layers", "spikes", "buildings", "plants", "blur"];
if (!fs.existsSync(t)) fs.writeFileSync(t, ["when", "commit", "exit", "gate", "chunks", ...checks].join("\t") + "\n");
const fresh = r && Date.now() - Date.parse(r.when) < 3600e3;
const gate = !fresh ? "no report" : r.gate && r.gate.fail ? "FAIL " + r.gate.fail : "pass";
fs.appendFileSync(t, [new Date().toISOString(), rev, rc, gate, fresh ? (r.chunks || []).length : 0, ...checks.map(k => fresh && r.checks[k] ? r.checks[k].count : "")].join("\t") + "\n");
if (fresh && r.gate && r.gate.fail) fs.writeFileSync(out + "/ALERT", `${r.when} at ${rev}: ${r.gate.fail}\nsee latest.md\n`); else if (fresh) try { fs.unlinkSync(out + "/ALERT"); } catch (e) { }
' "$OUT" "$REV" "$RC" 2>> "$LOG"
find "$OUT" -name 'report-*' -mtime +"${WC_KEEP_DAYS:-14}" -delete 2>/dev/null
exit 0
