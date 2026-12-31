# Personal match archive proposal

Design only. No endpoint is deployed by this change. Keep the ten recent results in the profile and use the current rooms endpoint for active games.

## Proposed GET /api/account/matches

Use the authenticated session only. No user ID parameter. Return private, non-cacheable JSON. Accept an optional integer `limit` (default 20, range 1–50) and optional opaque `cursor` (maximum 512 characters). Reject malformed parameters or a cursor from another account with 400. Require authentication even with a cursor (401).

Example final page

```json
{
  "matches": [
    {"room":"0123456789abcdef0123456789abcdef","finished":1798761600000,"score":48,"won":true,"xp":5,"replayAvailable":false}
  ],
  "nextCursor":null
}
```

Read only the session owner's match_results. Order by finished (Unix milliseconds) descending, then room descending. For subsequent pages use a strict tuple comparison below the last returned pair. Read one extra row to determine whether to issue a next cursor. Newer results appear on refresh. This is a live list, not a snapshot.

Use stored final scores and awarded XP. Convert won to a boolean for first place including shared wins. Retain the result after room expiry. Set replayAvailable only for an accessible finished room with a replayable journal and a matching account seat. Recheck access on open. Never send seat tokens or opponent account IDs.

## Before implementation

- [ ] Agree on retention, cursor validation and error codes. Check the query plan for the tie breaker.
- [ ] Test missing sessions, cross-account cursors, invalid limits and absence of tokens.
- [ ] Cover equal timestamps, inserts between reads, exact page boundaries, empty history and the last page.
- [ ] Verify shared wins, penalties, AFK and zero XP against profile totals.
- [ ] Test expired rooms and expiry between listing and opening. Keep scores visible.
- [ ] On mobile, preserve loaded rows on retry and keyboard focus on load more.
