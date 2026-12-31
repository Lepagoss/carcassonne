#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
run_pairs() {
  local driver="$1" groups="$2"
  shift 2
  env PREFLIGHT_PAIRS="$groups" "$@" node "tests/$driver-game.test.mjs"
}
run_pairs classic-count-civic 1
run_pairs modern-joust-civic 1
for driver in sheep circus; do
  if [[ "$driver" == sheep ]]; then prefix=SH; else prefix=CIR; fi
  run_pairs "$driver" 2 "${prefix}_CIVIC=1"
  run_pairs "$driver" 1 "${prefix}_COUNT=1"
  run_pairs "$driver" 1 "${prefix}_JOUST=1"
done
run_pairs circus 2 CIR_SHEEP=1
for mode in CIVIC DRAGON TOWER TRADERS; do
  run_pairs ferries 2 "FERRY_${mode}=1"
done
run_pairs ferries 4 FERRY_MINIS=1
run_pairs ferries 4
run_pairs ferries 2 PREFLIGHT_BASE=1
FERRY_LIMIT=2 node --test --test-concurrency=2 tests/ferries-*.test.mjs tests/civic-decision-boundary.test.mjs
