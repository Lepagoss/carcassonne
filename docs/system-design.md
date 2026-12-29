# Digital Carcassonne — system design review

## Goals and non-goals
Support Russian-speaking friends playing 2–5 player turn-based games with reconnect, exact rules and persistence. Ranked accounts and public matchmaking are later features. Favor correctness, low idle resource usage and simple recovery over premature microservices. The current deployment is a small private beta and shares a VPS with a VPN; do not treat it as a public hosting target without upstream protection and service isolation.

## Current architecture
Browser (HTML/ES modules, SVG) → HTTPS reverse proxy (Caddy) → Node HTTP API → in-process session/engine → atomic room JSON files on dedicated persistent volume.

The original frontend is unchanged in game.html. online.html is an independent integration. The engine is deterministic and authoritative; the browser is responsible for visualization and draft/preview only. An opaque invite authorizes exactly one seat. The deck order remains on the server; clients get tile counts. No external runtime dependencies, no build pipeline for the frontend.

### One accepted turn
1. Browser sends player token, command ID, expected revision, coordinates, rotation and optional meeple.
2. API authenticates seat, validates schema and current revision, then engine validates game rules.
3. Server persists accepted command/state atomically, advances revision exactly once and only then acknowledges.
4. Other clients fetch new revision. Duplicate command IDs are idempotent, stale commands rejected. Server clocks use persisted timestamps; client displays count-up/optional count-down without changing game state.

Consistency requirement: a single room is linearizable with one authoritative writer; across rooms, ordering is irrelevant. Do not have a client set score, current player, timer deadlines, winner or rating.

## Capacity and cost
- Existing host: 1 vCPU and approximately 1.6 GiB RAM. Observed game process ~60 MiB, proxy ~14 MiB shortly after startup (not a load test). Current hosting is a fixed VPS; stopping a container does not necessarily reduce the subscription price. It can free memory for the VPN, but risks cold starts and broken reconnects.
- Prior polling: 1.2 s → 50 GETs/min per visible player. 2 players → 100 GETs/min; 5 → 250. 100 concurrent visible players ≈ 5000 GETs/min (83/s), before moves, static assets or retries. That would be near the beta's global API throttle; it is **not** proof the host supports 100 players.
- Economy policy: current player's browser polls every 6 s (10/min); others every 1.2 s (50/min). A normal 2-player match → 60 GETs/min (40% fewer); 5 players → 210 (16% fewer). Hidden/minimized, offline, finished or no-room clients send no periodic GETs; refresh on return or network recovery. Exponential backoff on failures. No user-visible loss of game state.
- Conditional GET with since=revision: if the seat is authenticated and revision matches, respond 204 with no body. No need to clone/serialize full board until a move changed state. A deterministic 2-player game with no meeples gave 559 B first snapshot, median 2998 B, last 5477 B uncompressed excluding HTTP headers, extra timer fields and TLS. Payload savings depend on pace and board state; do not assume compression/latency/CPU results.
- Idle server: no game simulation or scheduled turns; one low-frequency maintenance sweep. Keep Caddy/Node alive; no per-room ticking timers. Count-up and optional turn timer are browser displays derived from server times. Server timestamps survive reconnect, retry and restart. Older rooms without creation timestamp cannot show exact elapsed time; do not synthesize it from last move.
- Current caps are safety limits, not capacity promises: application rate limits, room/file quotas, and dedicated container CPU/memory limits. Avoid live stress tests on shared VPN host.

## Strengths and bottlenecks
Strengths: deterministic engine and tests; command/revision contract; independent frontend; authoritative server; isolated Docker service; recoverable saves; explicit API checks.
Risks: synchronous file writes and JSON cloning on Node's event loop; one server is a single point of failure; active room state lives in RAM and JSON; a restart drops connections; no transactional account/result ledger; no queue/room presence; no metrics on move latency, ready queue, failures or event-loop delay. DDoS can saturate shared upstream network regardless of app limits. Long polling/push would cut repeated requests, but don't fork a second transport while the original WebSocket/PostgreSQL branch is pending. Reconcile contracts rather than maintaining two production stacks.

## Target architecture — staged, not all at once

Stage A: private beta. Monolith on existing VPS, upstream TLS, lightweight polling, persisted room files, isolated testing, backups and no secrets in Git. Keep private rooms unranked. Add guest timer and accessibility. Security release separately, preserve active matches.

Stage B: mature online monolith. On separate game VPS/managed protected ingress: web/API service, PostgreSQL, separate email provider, ordinary browser sessions, event/push channel (prefer existing WebSocket implementation after review). Store users, seats, matches, move ledger, rating and XP events with unique IDs. One transaction per accepted move (lock/compare room revision, insert unique command, update state; result/rating ledger once on completion). The WebSocket transport sends notifications only after commit; reconnect fetches authoritative revision. Client must handle missed or duplicate notifications. Start with one instance, no Redis or microservices yet. Include rate limiting, backup/restore, structured logs with secret redaction, health/readiness and resource monitoring.

Stage C: scale only after measured demand. CDN/edge serves static assets, upstream DDoS protection. Multiple stateless API instances accept connections; route consistently by room ID or use DB transactional revision updates to serialize per-room writes. Shared pub/sub for broadcasting across instances, not as the source of truth. A durable queue for email and asynchronous non-game jobs; idempotent worker. Database pool, indexes and retention; separate worker and queue only once evidence warrants it. Horizontal scale and multiple availability zones are not yet worth the operational burden.

## Design decisions for clocks, ranking, accounts
- Server records room start and turn boundary times. Clients use monotonic elapsed local time plus server timestamp baseline; no network request per second. Turn timer is optional (60/90/120/180 s); in the private beta expiry is advisory only. Whole-party stopwatch always enabled for new rooms; freezes on finish. Need product rules for ranked timeout, reconnection grace, and how to count forfeits before enforcement.
- Rating: independent from XP. Pure pairwise Elo functions tested on ties, upset and 2–5 players. In ranked play, exactly-once score and rating credit derived from server results, never a request from a client. Keep invitation-only friend games outside leaderboard.
- Registration: use verified email and secure session tokens; see online-security.md. Do not create rated accounts without verified email or privacy policy. Do not introduce production credentials until mail provider and region access have been selected.
- Security: external DDoS protection plus separate game/VPN IPs before broad release; web-only restrictions, TLS, limiter, resource caps. No live attack simulation.

## Operational acceptance tests and SLOs (targets, not measured promises)
- Never accept another player's turn or double-credit a command/rating.
- 95% of accepted moves acknowledged <300 ms under measured target load; other visible browser sees move within ≤1.5 s typical on current polling design (RTT + scheduler), future push target <500 ms.
- After reconnect or restart, state returns from durable snapshot/ledger. For initial beta, backup RPO 24 h, manual restore target 30 min; backup and restore runbook must be tested before claiming these.
- Idle: zero periodic HTTP requests from hidden/finished/offline/no-room tabs; observe VPS memory and CPU after 15 min inactivity.
- Benchmark on staging or separate VM only: 2, 10, 25 simultaneous rooms; load ramp gradually, inspect CPU/memory/event-loop lag, p50/p95/p99 write latency, HTTP 429/5xx, disk and TLS. Abort on sustained resource saturation; never stress the VPN host publicly.
- Metrics: active players/rooms, requests/min by endpoint and status, response bytes, turn ack latency, disk/free RAM, reconnect success, timeout rate and saved game restore success. No raw bearer tokens, email, invite links or names in logs.
- Deployment: verify exact commit, backup persistent volume, hold previous image and config, update only game stack after user activity stops, browser test 2 seats, verify health and unchanged VPN. Rollback preserves volumes.

## Sources
- MDN Page Visibility API: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- HTTP conditional requests: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests
- PostgreSQL transaction isolation: https://www.postgresql.org/docs/current/transaction-iso.html
- Azure Architecture Center design to scale out: https://learn.microsoft.com/en-us/azure/architecture/guide/design-principles/scale-out
- Queue-based load leveling: https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling
