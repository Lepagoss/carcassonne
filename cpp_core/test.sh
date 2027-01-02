#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
build=${BUILD_DIR:-$(mktemp -d)}
games=${1:-500}
cmake -S . -B "$build" -DCMAKE_BUILD_TYPE=Release
cmake --build "$build" -j1
node ../tests/engine.test.mjs
node river_oracle.mjs | "$build/expansion_test"
node golden.mjs | "$build/rule_test"
"$build/batch_test"
"$build/search_extras_test"
if [[ -f "$build/bridge.node" ]]; then
  node bridge_test.mjs "$(realpath "$build/bridge.node")"
  node graph_test.mjs "$(realpath "$build/bridge.node")"
  node gen2_test.mjs "$(realpath "$build/bridge.node")"
  node --v8-pool-size=1 --max-old-space-size=512 chance_test.mjs "$(realpath "$build/bridge.node")"
  node --v8-pool-size=1 --max-old-space-size=512 root_test.mjs "$(realpath "$build/bridge.node")"
elif [[ ${REQUIRE_NAPI:-0} == 1 ]]; then
  echo "Node headers missing" >&2
  exit 1
else
  echo "Skipping bridge (node_api.h unavailable)" >&2
fi
node --v8-pool-size=1 --max-old-space-size=512 oracle.mjs "$games" | "$build/parity_test" "$games"
