# Online performance: measured changes, conservative rollout

## Changes
- **Authenticated long polling:** same GET endpoint and same authorization, with an opt-in `wait=1`. If already caught up while waiting for an opponent, the server holds a response for up to 8 seconds, returning immediately after a valid persisted move. The existing 1.2-second scheduling remains between requests. A bounded pool (128 global, 12 per IP, 1 per seat) falls back to the original short poll when full; normal commands do not occupy the waiter pool. Closing/backgrounding a tab cancels its request; reconnect resyncs the complete state. No tokens in URL or shared messages. The server rechecks the token and account when waking.
- **Board patches:** opt-in `delta=1` with a known revision. Send only newly placed tiles and tiles whose meeples were returned, plus the same scores, events, player and clock fields. Old clients and full reloads still receive complete boards. A revision mismatch or failed patch invariant triggers a full refresh. Tests reconstruct canonical boards over twelve full games, including returned meeples and multiple missed revisions.
- **Completed-room archive:** keep compact metadata in memory, retain the exact atomic JSON file on disk. A completed game remains viewable, recoverable and eligible for a rematch after restart. Account histories, XP and admin counts still include archived games. Verified 151 completed fixtures no longer block a new active room. Stored files are not deleted; the existing 500-file / 256-MiB storage quota and expiry policy remain; a separately agreed retention/backup policy will eventually be needed.
- **Storage:** authenticated room creation now saves once rather than twice. Keep atomic per-move snapshots and compatible files: the benchmark found no reason to introduce an incompatible SQLite move-journal migration yet. Async/append-only storage is the next optimization only if production profiling shows the durable write is actually a bottleneck. Lossless recovery and rollback are more important than a speculative write optimization.

## Local synthetic acceptance measurement
Run from repo root: `node online/load-bench.mjs 100 15 poll` and `node online/load-bench.mjs 100 15 wait`.
The harness starts a temporary local server with synthesized rooms and separate client revisions, 100 simulated players, 50 two-player rooms each already at move 36, 15 seconds of issuing requests, one move across rooms per 750 ms. It never targets the real VPS. The wait-mode run lets in-flight requests drain after the issuing window. Metrics count request starts during the same 15-second window; response payload bytes exclude headers. CPU ticks and RSS are host/process observations, not a VPS capacity guarantee.

| Metric | Normal polling | Long poll + board patch |
|---|---:|---:|
| Requests issued | 809 | 277 |
| Errors | 0 | 0 |
| Response body bytes | 110,716 | 74,622 |
| Opponent visibility p95 | 1,167 ms | 741 ms |
| Move HTTP p95 | 15.37 ms | 16.79 ms |
| Process CPU ticks (includes drain) | 48 | 37 |
| End RSS | 51 MiB | 50 MiB |

About 66% fewer requests and 33% less response data in this single illustrative run. Opponent delivery got faster; move-response p95 was within about 1.4 ms of baseline, not a statistically established speed improvement. A previous 50-player run also returned no errors. These measurements do not measure actual VPN contention, proxy TLS, sustained high traffic, or production performance.

## Rollout and rollback
Preserve the previous VPS release, environment configuration and saved-room volume; do not interrupt a match. Deploy only after CI and explicit operator approval. Monitor latency, errors, memory, waiter counts and VPN separately. Environment flags `ENABLE_LONG_POLL=false`, `ENABLE_BOARD_PATCH=false`, and `ENABLE_ROOM_ARCHIVE=false` independently restore the previous behavior after a game-service restart; no migration is required. New code retains the JSON save format and its old readers. The complete previous image remains a rollback option. For real capacity, perform a separately approved bounded test against an isolated instance on the VPS; never stress the active shared VPN/game service.
