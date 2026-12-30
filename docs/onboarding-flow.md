# Entry and profile flow

## UX
Inspired by the separation of profile sign-in, room selection and game screens in the official [Durak Online app](https://play.google.com/store/apps/details?id=com.rstgames.durak) and its [account guidance](https://durak.rstgames.com/android/ru/help.html), not an exact reproduction of its interface.

- Fresh visitor: welcome → Telegram (or available verified email) / guest → required nickname on first entry → main menu. Guest mode remembers the choice and local game preferences; it does not pretend to be a registered account.
- Valid existing session: check `/api/auth/me` before displaying navigation → main menu without going through Telegram again. A new browser needs its own login, and expiry/logout returns to the welcome screen. Initial network failure is explicitly shown and can be retried.
- Main menu → create (privacy and rules) or join (private invitation/public listing) → room preview → ready lobby/game → results → main menu/rematch. Separate profile, rooms and settings screens have a back-to-menu action. Guest invitations live only in session storage; an invitation survives the OAuth redirect in the same tab, not in external links or persistent storage. Old direct game links remain compatible.
- A nickname is chosen once per registered account, then can be changed in settings. Existing custom nicknames are retained by the additive `profile_configured` migration. The generated default nickname is not considered chosen until confirmed.

## Session security
A 30-day idle expiry and persistent, host-only `HttpOnly; Secure; SameSite=Lax` production cookie are renewed on same-origin API use, at most once per 24 hours, with a 180-day maximum from the original verified sign-in. No session credential or account object is written to browser storage. Only the non-secret entry mode/preferences are saved locally; the server determines identity every time. Expired or revoked sessions never renew. Renewal does not change the original authentication time: linking recovery methods still requires a real sign-in within 15 minutes. A migration preserves existing sessions. Before rollback to a version that inferred authentication time from expiry, clamp all extended expiries to their original 30-day deadline (older sessions may require login again).

## Testing
API tests cover migration, first-time profile, repeat login, durable sessions, logout; existing browser acceptance covers mobile welcome, nickname, reload and restoring cookie-backed sessions, invite preview, account room rejoin, public lobby and game flow. Real Telegram callback is already connected on the VPS; the new UI is tested with the configured test email provider and the separate mocked Telegram OIDC tests.

## Downgrade runbook (pre-renewal server only)
1. Use an exact passed-CI revision and retain the prior image, deployment configuration and private state backup. Do not start a second server against the live volume. Stage the new version against synthetic data before cutover.
2. Check for active games; postpone maintenance if a match is in progress. Stop only the application, not the proxy or other host services. Back up the room and account volume while the application is stopped; confirm sufficient space and backup readability. Keep the backup private and outside the repository.
3. Before starting a pre-renewal server, use the new release's Node 24 utility against the stopped application's database: `node online/ops/clamp-legacy-sessions.mjs --check /path/to/accounts.sqlite`, then `--apply`. A successful second check must report zero extended sessions. It only shortens expiries beyond the original 30-day deadline; never extends a session. Do not proceed if checks fail. Some users will need to sign in again.
4. Switch only the game image, preserving the existing volume and configuration. Verify health, login availability, unauthorized request rejection and room recovery. Do not restore an outdated backup over newly recorded moves or account data; a whole-volume recovery is a separate, explicitly authorized operation.
