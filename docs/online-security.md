# Online: security and operational design (private beta)

Scope: game traffic only. The existing VPN, SSH and Docker daemon are not part of application deployments. Host hardening is separate, owner-authorized and reversible; do not extend it from an application PR. Do not test denial-of-service against the public server. Use loopback or a staging container with explicit resource limits.

## Operational handoff — 2026-12-30 (Moscow time)

Read this section before changing deployment, ingress or authentication. It records verified changes outside Git, not configuration that is automatically applied by CI. The older sections below remain design guidance; their proposed account and edge features are not all deployed.

### What is actually deployed

- Last verified game release (14:07): `4e1c09720d125c3537bca196a3c5d2c21d5ba498`. The Node game is isolated behind Caddy in its own Docker Compose project; room and account data persist in the existing volume. Telegram OIDC login is enabled in the deployed runtime. Email login is not enabled. Guest/private-room support remains available.
- Separate, persistent host-level nftables ingress guard enabled and checked after its staging rollback deadline. Established traffic and the existing authorized web, administration and VPN services remain allowed. Existing Docker/NAT and VPN rules are not replaced. Unsolicited traffic to unused ingress ports is dropped. Keep the existing rollback mechanism and do not enable a second firewall manager without a separate compatibility review.
- Ubuntu security maintenance applied 13 audited updates. The host still reports that a reboot is required to activate an already-installed kernel/update; no reboot was performed. Schedule a maintenance window with the owner, check active rooms and VPN beforehand, and verify both afterward.
- Post-change checks passed: public game health, VPN container-side DNS and HTTPS, existing Docker/network state, restrictive response headers, rejection of unauthenticated account/admin access, cross-origin profile writes, and requests to sensitive files. Isolated `online/security.test.mjs`, `online/accounts.test.mjs` and `online/telegram-oidc.test.mjs` passed. A real external VPN client reconnect was not tested; these are regression checks, not a penetration test or a capacity/SLA claim.
- The onboarding/session-renewal work was deployed at 13:35 (`16883e7ac00cd3a4d93bf04e26f169a8a492c746`). The exact release was staged in an isolated container with synthetic state; zero recent active matches were detected at cutoff. The existing room/account volume was backed up offline and verified readable and its SQLite integrity checked. All three original room saves remained, the new migration was verified, public health and unauthorized/sensitive-file rejection passed, and Caddy, VPN and ingress guard remained unchanged. Browser guest entry, nickname, menu and reload were verified against live HTTPS; a new real Telegram sign-in was not performed. The prior game image is retained; downgrade requires the offline session-expiry guard in `online/ops/` (see onboarding-flow.md). No stale database restoration is automatic. Do not infer subsequent deployment from green CI alone.
- At 13:44 the bounded performance telemetry was staged with synthetic data and deployed after checking that no games were recently active. The private volume backup was verified readable, all three original room saves remained and SQLite integrity passed. Telegram login remained enabled. Owner explicitly confirmed the sole verified account and authorized admin allowlisting; access additionally requires a generated high-entropy secret stored only in private runtime configuration and delivered privately. No identities or credentials are recorded in Git. Anonymous metrics requests returned 401; the owner's actual authenticated dashboard session still needs their own browser check. No proxy, VPN or firewall change. The previous image and configuration are retained for rollback without restoring old game data. For new releases preserve the current admin configuration and volume.

- At 14:07 the game-only replay and lobby/profile release passed isolated synthetic profile, authenticated lobby and replay checks, with zero recent active matches at both checks. Private volume backup, all three existing room saves, SQLite integrity/index and owner admin configuration were verified. Live HTTPS health, Telegram-enabled auth status and replay module were independently checked. No rating updates were enabled; lobby Elo remains provisional. Replays use public accepted moves and do not disclose the deck. Existing proxy, VPN, ingress guard and admin configuration remained unchanged. The previous image is retained for rollback without restoring old room data.

### Cloudflare: free experiment, not public edge yet

- An existing owner Cloudflare account was accessed and a separate free Worker named `tilearena-edge-test` was deployed (dashboard version `b535eaf0`, 11:33). The only accepted request is GET `/health` without query parameters; the fixed HTTPS upstream health endpoint is queried without forwarding user credentials, and only a coarse status is returned. Successful responses can be cached for 30 seconds; other paths are denied. A live external request returned `{"edge":"tilearena","origin":"ok"}`; the root path returned not found. No secrets or game/account data are handled by this test.
- The existing game hostname, DNS, Telegram callback, Caddy configuration, room state and VPN were not changed during the Worker experiment. The game is **not** behind Cloudflare for production requests, and its origin remains directly accessible. Do not label this test full DDoS protection or promise it protects the VPN.
- The Free Workers dashboard showed 100,000 requests/day shared across the account. The counter resets at midnight UTC (03:00 Moscow); exceeding the free request limit can make the Worker unavailable until reset. Do not upgrade or enable billing without explicit owner approval. Recheck current limits at the time of any later deployment.
- No domain purchase was made. Owner preference: keep the current private beta inexpensive; choose a domain and protected ingress before inviting a broader audience. The provider-assigned hostname is not a DNS zone we control. Do not rename the provider hostname, try to migrate the VPN or silently switch user-facing URLs.

Cloudflare references: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [workers.dev routing](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [full DNS zone setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/).

### Next release gates for agents

1. Keep game-only changes in a small feature branch/PR; confirm the latest actual deployed commit, current repo head and pending PRs. Run the existing engine/session checks and online/browser regressions. Do not deploy just because GitHub CI is green.
2. Before any game update, review active games, take a safe backup of persistent game/account state, preserve the current image/config and secret environment outside Git. Use the existing Compose project and volumes; update **only** the game service when appropriate, not Docker, proxy or VPN. Never use `down -v`, reset databases, or recreate unrelated containers. The deployed auth settings must be preserved; do not fall back to default-disabled auth. Revalidate game health, account login/reconnect, guest play and VPN; roll back the game image/config if needed. No destructive changes to stored rooms or accounts.
3. Before moving the public game behind an edge, use a domain under our control and independently verify HTTPS, origin validation, rate limiting, trusted client-IP handling, no caching of private responses, secure cookies, Telegram callback and cross-device reconnect on a test environment. Register the exact new callback and public origin with the identity provider and application. Existing host-only cookies do not migrate to a new hostname; users may need to log in once again. Keep the old URL available until new behavior is validated, then restrict web origin ingress with a scoped, reversible change. Re-test legitimate access from target networks. Never trust arbitrary forwarded headers or implement an open proxy; do not cache authenticated or room-specific data.
4. Before inviting many players: test realistic load against isolated staging, confirm upstream DDoS filtering and a separate game/VPN host or network isolation plan, test backup restore, set alerts for availability, error rates, disk/memory and account abuse. Review session/auth changes and admin access. No load or flooding tests on the shared live host.
5. The public repository intentionally omits host IPs, provider account identifiers, administrative access details, exact private firewall configuration, runtime environment files, authentication secrets and personal domains. Ask the owner or use authorized deployment access to obtain current values. Never paste secrets into code, issue/PR text, logs, screenshots or chat. Git tracks app code and this handoff; the provider configuration and live service state are external.

## Threats and controls

| Threat | Control in the hardened private beta | Before a public launch |
|---|---|---|
| Application-flooding | Per-client, per-seat, per-command and global limits; HTTP body/header/time limits; bounded concurrent requests, memory, CPU and pids | Upstream L3/L4 and HTTP DDoS filtering appropriate for intended locations; load test isolated staging; monitoring and incident runbook |
| Room spam / full disk | 4 attempts/min/client, 20/min global; 150 active, 500 retained; per-file and total byte quota; emergency creation freeze without terminating existing rooms | Verified accounts for ranked queue, rate limits by user and network, authorized archival and backup policy |
| Cheat / forged turns | Authoritative state and turn validation; strict schema; revision and command IDs; reject claimed actor fields; server-only deck; no double scoring | Transactional state and result ledger; server-side matchmaking; replay/admin audit |
| Invite theft | 256-bit bearer token, only hash on server, URL fragment not sent to server; no raw token in logs; no third-party assets | One-use, time-limited invite exchanged for authenticated session/seat; revoke or reissue; remove token from browser URL after claim |
| Browser injection / data access | Hash-based script CSP (no arbitrary inline scripts), origin validation, no cross-origin API, restrictive static allow-list, MIME and referrer protections | Cookie sessions with CSRF checks; automated XSS/CSRF/authorization test suite |
| Compromised game container | Non-root Node, read-only root filesystem, dropped capabilities, no host-published game port, separate Compose network, CPU/memory/pids limits, bounded logs | Separate game and VPN VMs/addresses for internet-scale use; no Docker socket mounts; distinct DB credentials and internal network |
| Data loss | Atomic JSON file replacement; rooms retained, no automatic destructive cleanup; isolated Compose volumes | PostgreSQL roles, backups encrypted and copied off-host, restore test, non-destructive schema migration |
| Secret exposure | No credentials in Git; environment-specific hostname and runtime secrets outside the repo | Secret manager/provider runtime credentials, access review, MFA for administrators |

## Domain and edge
Choose a neutral game name, not a third-party brand masquerading as an official game. Availability and renewal price must be checked before purchase. The domain can point to an upstream protected reverse proxy; ordinary DNS alone is not protection. Prefer an independently tested protected edge. Cloudflare's free tier offers HTTP DDoS protection, but Cloudflare documented disruptions for Russian users; test each access path from real target networks first. A tunnel can remove direct public HTTP listeners, but the origin IP is already known and also serves VPN traffic: only the upstream provider/split VPS can protect the network link itself from direct saturation. Do not change host-wide firewall rules or the VPN port. Docker-published ports can bypass UFW; any future web-only ingress restriction must be tested with rollback and specifically scoped to the game ports.

The hardened Caddy configuration overwrites X-Game-Client-IP with its immediate connection's remote host. The application honors it only in the dedicated Compose topology where Node has no published port. If introducing an external reverse proxy, configure trusted proxies and real client-IP handling at Caddy and test spoofed headers; do not simply trust incoming forwarded headers.

## Accounts plan (next release; not implemented by this branch)
- Guest mode remains. Verified email required for ranked matchmaking, never for a private no-rating game.
- Use an established email identity provider or verified email magic-link flow; choose a provider after reviewing regional delivery, price, privacy and abuse controls. Do not send mail from the shared VPN/game VPS. No plaintext passwords, codes or session tokens in DB/logs/Git.
- One-use expiring email link; consume atomically, regenerate sessions after verification. If using codes, enforce short expiration, HMAC/secret pepper, attempt cap, resend cooldown, account+network rate limits and uniform responses to prevent enumeration. Important account changes require reauthentication; admin MFA.
- Sessions: random opaque server-side tokens stored hashed, Secure/HttpOnly/SameSite cookies, origin/CSRF checks for state changes, logout, expiration and revoke-all sessions. Do not use the game invite bearer as an account credential.
- Minimal private profile data: email is never public; nickname, avatar preset, XP, wins and rating public by user choice; no arbitrary image uploads or real-name/phone requirements at launch.
- DB model: users (unique verified email/provider subject), sessions, matches, match_players (unique match + user), moves (unique match + revision + command), rating_events (unique match + user), xp_events (unique match + user). Only backend can create results/events. Commit match completion, final scores and ledger updates atomically. Provide account deletion and retention policy before public registration.

## Ranked mode and abuse
Start rating at 1000. Separate private/casual and public ranked games. Rating changes depend on finishing position and opponent ratings, never on a client-reported result. For 2–5 participants average pairwise Elo outcomes; tied positions score 0.5. Use K=32, balanced integer changes, no rating floors that create points. XP is separate: suggested +25 for a completed ranked or eligible match, +25 for a sole win (+15 for joint first). Repeated arranged games don't count towards public progression. Only completed legitimate server-recorded games award XP/rating, once per match. Before launching: abandonment/disconnect grace, matchmaking by rating and anti-collusion rules (repeated opponents, rapid games, multi-account signals), manual review instead of IP-only bans.

## Release gate and response plan
1. Run existing engine/session tests, full online smoke and online/security.test.mjs locally.
2. Validate Caddy config and Compose on a separate staging deployment; verify same 2–5 player UX and CSP in a browser; no attacks against production.
3. Confirm game and VPN baseline health, sufficient free disk/RAM, backup room volume; stage rollback to previous image/config without deleting volumes.
4. Only then schedule the game-container update, avoid active matches; verify HTTPS, create/join/turn/reconnect and VPN unchanged. If errors spike, freeze new rooms, preserve saves and roll back *only* game stack. Do not restart Docker or alter VPN.
5. Upstream DDoS protection, custom domain and accounts require decisions/credentials not included in this branch.

Sources: OWASP Authentication, Session Management, REST Security, Email Validation and Verification cheat sheets; Docker packet filtering/firewalls documentation; Cloudflare DDoS and Tunnel documentation.

Reference links:
- https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html
- https://docs.docker.com/engine/network/packet-filtering-firewalls/
- https://developers.cloudflare.com/ddos-protection/
- https://blog.cloudflare.com/russian-internet-users-are-unable-to-access-the-open-internet

## Public repository guardrails

The repository and GitHub Pages remain public. Keep all runtime credentials and
production data outside the checkout. The default local room directory is
`.rooms/`, which contains room saves and account DB state: never commit it.
`.gitignore` and `.dockerignore` exclude local credentials, runtime data, and
backups. `node tests/repo-guard.test.mjs` rejects tracked ignored files (including
forced adds) and checks the ignore rules. The Repository security workflow runs
a pinned, checksum-verified Gitleaks CLI over reachable Git history on pushes
and PRs, without uploading reports or printing raw secrets. The one exact
historical Gitleaks fingerprint is an isolated local test fixture; do not broaden
the exception to a whole file or detector. Test admin credentials are generated
at runtime. If a real secret ever appears, rotate/revoke it immediately; deleting
the file or making the repository private does not undo prior exposure.
The owner should require the Repository security job in branch protection and
enable GitHub secret scanning/push protection where available. CI is detection
after a push, not a guarantee against public exposure.
