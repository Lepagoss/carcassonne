# Product shell / account beta
Main menu at /; original online.html links remain valid. Guest rooms are stored only in the current browser tab (sessionStorage), with their private seat tokens; local preferences (nickname, timer, optional tile counter, reduced animation) are non-sensitive. Guest profile is local and explicitly unranked.

Accounts use two passwordless identities: Telegram Login (official authorization-code flow with PKCE S256, state bound to the browser, and signature/audience/issuer verification) and single-use 256-bit email links with a 15-minute expiry. The account ID and history stay unchanged when an authenticated player explicitly links the second identity. The email link must be opened in the signed-in browser for linking; normal email login then recovers that same account from any browser. Identities already assigned to other accounts cannot be merged or overwritten. No passwords, phone numbers, profile scope or bot messaging permission are requested. Existing Telegram identity replacement needs a reviewed recovery policy; no self-service replacement is enabled in this beta.

Production is **off by default**. To enable either/both providers:
- AUTH_MODE=telegram / resend / both
- AUTH_PUBLIC_ORIGIN=https://<actual-https-domain>
- In @BotFather select the bot → Login Widget, register the origin and exact callback https://<actual-https-domain>/auth/telegram/callback. Use default RS256.
- AUTH_TELEGRAM_CLIENT_ID=<BotFather client ID>
- AUTH_TELEGRAM_CLIENT_SECRET=<BotFather client secret; runtime only>
- AUTH_FROM_EMAIL=<verified sender on verified domain>
- AUTH_RESEND_KEY=<runtime secret>
- Optional AUTH_ADMIN_EMAILS / AUTH_ADMIN_TELEGRAM_SUBS=<explicit verified identity allowlists>
- Optional AUTH_ADMIN_KEY=<separate high-entropy secret, 32+ chars>

Only fully configured providers are enabled. Real Telegram authorization requires testing with actual BotFather credentials and registered URLs; unit tests use locally generated RSA keys and simulated provider responses. No request goes to either provider by default. Never commit secrets, verification links or SQLite files. The email test outbox works only when AUTH_MODE=test AND NODE_ENV=test AND HOST=127.0.0.1. Login uses server-side opaque cookie sessions, hashed tokens, expiry, logout and origin/rate checks. Admin metrics require a verified account in the explicit allowlist AND the separate admin secret; no automatic first-user admin. Do not equate this private beta with admin MFA or independent security certification. Add MFA, account deletion, professional review, monitoring and upstream DDoS protection before a public launch.

The single-process beta uses Node 24 built-in SQLite for user/session/result storage, stored in the dedicated rooms volume. Account writes and one-use login consumption are transactional; private match results are idempotent by (room,user). Casual verified games can grant capped XP (10 per eligible game, 50/day, all seats bound to distinct verified accounts at revision zero), but are **never ranked**. Elo remains 1000 until public ranked matchmaking and anti-collusion rules are implemented. A durable PostgreSQL migration is still the target before scale; back up SQLite consistently (quiesce writes or use SQLite backup), test restoration, and keep it separate from the public repo. Account room recovery rotates a seat token; previous invite for that seat stops working. A verified account can bind only one seat per room, with no overwrite.

Open casual lobbies are discoverable only with a verified account and explicit creation of a public lobby. Private invitation rooms are never returned by the public listing. Open lobbies wait until all seats are claimed before starting game and turn timers; after 30 minutes a waiting lobby is no longer joinable. Existing saved private rooms are unchanged. Public ranked queue is not yet available.

Admin dashboard shows aggregate room counts, move count, request/error rates, RAM, stored-room quota sizes, account count, uptime, and bounded in-process 60-minute request histogram. No room invite tokens, account emails, or private player names appear in metrics. Dashboard isn't a monitoring/alerting service; metrics reset on restart.
