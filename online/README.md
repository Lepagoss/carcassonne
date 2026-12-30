# Alternative online MVP (independent fallback)
Based on engine/session-v1-5, commit eacc6a9. Does not modify the original game.html or engine. Uses the same SVG UI with a separate online.html, authoritative server-side moves, per-seat private invitation links, HTTP polling and atomic JSON room saves. This is independent of the unreleased engine/online-v2 (WebSocket/PostgreSQL).
- Local: node online/server.mjs, navigate to http://127.0.0.1:8080
- Run checks: node tests/tiles-check.mjs; node tests/engine.test.mjs; node tests/session.test.mjs; node online/smoke.mjs
- Deploy: export GAME_DOMAIN=<your DNS name>; docker compose -p carcassonne-game -f online/compose.yml up -d --build
- Rollback: docker compose -p carcassonne-game -f online/compose.yml down (leave volumes intact).
- Private invite tokens are in the URL fragment; only share a player's individual invitation link with that player.
- Rooms are stored in the dedicated rooms volume. This fallback is intended for small private games, not a production-scale service.

Hardening branch: run `node online/security.test.mjs` as well. See [security and accounts release plan](../docs/online-security.md). The optional environment variable `ALLOW_ROOM_CREATION=false` freezes creation while old rooms still work. Do not replace active deployment without staging/rollback.

Economy/timer branch: `node online/economy.test.mjs`. Hidden/finished players stop polling; active players avoid returning an unchanged full snapshot. New rooms store start/turn timestamps, with an optional advisory turn clock. See [system-design review](../docs/system-design.md).

UX release: restores full turn journal after reconnect, sends only newly accepted journal rows on revision updates, clarifies awarded and potential final score, includes a private rematch lobby. Each participant presses **Реванш** on the old result screen; separate fresh seat tokens are derived from the prior authenticated seat, without returning/linking other players' credentials. Room timers start when all rematch participants have joined. Original match and final scores are preserved. Run `node online/ux.test.mjs`; browser acceptance is separate in GitHub CI (Playwright installed only in a temporary test directory, not the application).

Strategy release: collapsible public remaining-tile inventory (draw order never exposed), one-click jump to last move, end-of-match statistics with a copyable result. Stats come from authoritative session history and final scores. The browser test covers the new inventory and final statistics.

Tile inventory is an optional room-wide setting, off by default and inherited in rematches. The public board already lets experienced players infer counts; the switch controls the built-in visual aid, not secret information. Move placement on narrow screens reserves space for the toolbar when fitting the board.

Product shell: `/` opens the main menu; existing `/online.html` invitations are unchanged. Room history is private; verified Telegram/email account and open lobbies/admin analytics are behind a disabled-by-default account feature gate until Telegram Login and/or mail credentials and domain are configured. See [product beta](../docs/product-beta.md). Test with `node online/accounts.test.mjs and node online/telegram-oidc.test.mjs`; browser acceptance covers menu, accounts and public room readiness.

Rematch consent: new clients stay on the original final screen and poll only the authenticated invitation status (1.8s while active and 8s after ten minutes; no hidden-tab polling). An invitation has a 90-second deadline, proposer cancellation, explicit acceptance/decline and a unique generation ID. Every original seat must accept before a child room may be claimed. Decline/expiration leaves the completed match, score, timestamps and history untouched. Accepted invitations are persisted with the parent and use the established idempotent account or token claim; consent also satisfies ready status for the new room, which starts its timer only after all seats are claimed. Older cached clients retain the legacy empty-body claim path only if no new consent invitation exists. Test with `node online/rematch-offer.test.mjs`; browser acceptance covers visible top notice, decline, staying on results, then both users entering the same fresh room.
