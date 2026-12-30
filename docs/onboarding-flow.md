# Entry and profile flow

## UX
Inspired by the separation of profile sign-in, room selection and game screens in the official [Durak Online app](https://play.google.com/store/apps/details?id=com.rstgames.durak) and its [account guidance](https://durak.rstgames.com/android/ru/help.html), not an exact reproduction of its interface.

- Fresh visitor: welcome → Telegram (or available verified email) / guest → required nickname on first entry → main menu. Guest mode remembers the choice and local game preferences; it does not pretend to be a registered account.
- Valid existing session: check `/api/auth/me` before displaying navigation → main menu without going through Telegram again. A new browser needs its own login, and expiry/logout returns to the welcome screen. Initial network failure is explicitly shown and can be retried.
- Main menu → create (privacy and rules) or join (private invitation/public listing) → room preview → ready lobby/game → results → main menu/rematch. Separate profile, rooms and settings screens have a back-to-menu action. Guest invitations live only in session storage; an invitation survives the OAuth redirect in the same tab, not in external links or persistent storage. Old direct game links remain compatible.
- A nickname is chosen once per registered account, then can be changed in settings. Existing custom nicknames are retained by the additive `profile_configured` migration. The generated default nickname is not considered chosen until confirmed.

## Session security
Existing 30-day server-side expiry and persistent, host-only `HttpOnly; Secure; SameSite=Lax` production cookie remain unchanged. No session credential or account object is written to browser storage. Only the non-secret entry mode/preferences are saved locally; the server determines identity every time. The absolute 30-day limit and fresh-auth requirement for linking recovery methods are not weakened.

## Testing
API tests cover migration, first-time profile, repeat login, durable sessions, logout; existing browser acceptance covers mobile welcome, nickname, reload and restoring cookie-backed sessions, invite preview, account room rejoin, public lobby and game flow. Real Telegram callback is already connected on the VPS; the new UI is tested with the configured test email provider and the separate mocked Telegram OIDC tests.
