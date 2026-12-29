# Product shell / account beta
Main menu at /; original online.html links remain valid. Guest rooms are stored only in the current browser tab (sessionStorage), with their private seat tokens; local preferences (nickname, timer, optional tile counter, reduced animation) are non-sensitive. Guest profile is local and explicitly unranked.

Verified account registration/login is passwordless with a single-use 256-bit email link and 15-minute expiry; credentials are not stored in logs or source. Production is **off by default**. The production integration uses Resend's HTTP email API and requires a verified sending domain and explicit operator configuration:
- AUTH_MODE=resend
- AUTH_PUBLIC_ORIGIN=https://<actual-https-domain>
- AUTH_FROM_EMAIL=<verified-sender>
- AUTH_RESEND_KEY=<secret in runtime environment>
- Optional AUTH_ADMIN_EMAILS=<comma-separated verified email allowlist>
- Optional AUTH_ADMIN_KEY=<separate high-entropy secret, 32+ chars>

No email is sent in default mode; no real user email should be collected until privacy/retention and the provider/delivery plan are agreed. The test outbox works only when AUTH_MODE=test AND NODE_ENV=test AND HOST=127.0.0.1. Never set these in production. Login uses server-side opaque cookie sessions, hashed tokens, expiry, logout and origin/rate checks. Admin metrics require a verified account in the explicit allowlist AND the separate admin secret; no automatic first-user admin. Do not equate this private beta with admin MFA or independent security certification. Add MFA, account deletion, professional review, monitoring and upstream DDoS protection before a public launch.

The single-process beta uses Node 24 built-in SQLite for user/session/result storage, stored in the dedicated rooms volume. Account writes and one-use login consumption are transactional; private match results are idempotent by (room,user). Casual verified games can grant capped XP (10 per eligible game, 50/day, all seats bound to distinct verified accounts at revision zero), but are **never ranked**. Elo remains 1000 until public ranked matchmaking and anti-collusion rules are implemented. A durable PostgreSQL migration is still the target before scale; back up SQLite consistently (quiesce writes or use SQLite backup), test restoration, and keep it separate from the public repo. Account room recovery rotates a seat token; previous invite for that seat stops working. A verified account can bind only one seat per room, with no overwrite.

Open casual lobbies are discoverable only with a verified account and explicit creation of a public lobby. Private invitation rooms are never returned by the public listing. Open lobbies wait until all seats are claimed before starting game and turn timers; after 30 minutes a waiting lobby is no longer joinable. Existing saved private rooms are unchanged. Public ranked queue is not yet available.

Admin dashboard shows aggregate room counts, move count, request/error rates, RAM, stored-room quota sizes, account count, uptime, and bounded in-process 60-minute request histogram. No room invite tokens, account emails, or private player names appear in metrics. Dashboard isn't a monitoring/alerting service; metrics reset on restart.
