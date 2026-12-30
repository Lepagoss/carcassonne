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

### Ranked rooms (Elo)
Room creation explicitly opts into rated play. Both private invite and public rooms require distinct authenticated accounts and all players ready before the first move. For private rooms, an authenticated claimant's profile name replaces the invitation label; anonymous play and previously created friendly rooms never affect Elo. The server settles validated final ranking (ties included, penalty-adjusted scores) with K=32, zero-sum pairwise deltas. Technical AFK after ten accepted moves uses the offender-vs-survivors calculation; earlier AFK records the warning but no Elo. A repeated pair can receive at most five rated results per UTC day (the board result is still recorded). SQLite stores room settlement and per-account changes atomically; restart and duplicate requests cannot reapply deltas. The rating column and results history show actual before/delta/after; rematches remain friendly unless a new ranked room is explicitly created. No historical recalculation. New SQLite tables are additive; rollback to prior image ignores them and preserves existing rating values.
