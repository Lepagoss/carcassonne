# Online: security and operational design (private beta)

Scope: game traffic only. The existing VPN, SSH, Docker daemon and host firewall are out of scope. The current public deployment remains on its own branch until this release is validated. Do not test denial-of-service against the public server. Use loopback or a staging container with explicit resource limits.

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
