# Ranked matchmaking and AFK policy: proposal, not activated

The implemented technical result ends the match after an opt-in turn limit and grace period. All non-offenders are tied first, the offender last. The current service has casual rooms only; all account ratings remain at 1000, and a technical result awards no XP. Do not mix ranking and private parties.

## Proposed special Elo calculation
Standard multiplayer Elo compares every pair and uses K=32 divided by N−1. When a third person causes cancellation, comparing the other players as ordinary ties penalizes a much higher-rated survivor for a match they never completed. Instead, only transfer rating between the offender and each survivor; each survivor receives K/(N−1) × (1 − expected result against the offender). The offender loses the sum. Largest-remainder integer rounding conserves rating. Nobody else can lose rating for another player's departure; a large skill gap can round their gain to zero. This is implemented as a **pure prototype** in rating.mjs; it does not change any actual rating.

| Survivor A | Survivor B | AFK | Proposed changes A / B / AFK |
|---:|---:|---:|---:|
| 1000 | 1000 | 1000 | +8 / +8 / −16 |
| 1000 | 1000 | 600 | +2 / +1 / −3 |
| 1400 | 1000 | 600 | 0 / +2 / −2 |
| 1000 | 1000 | 1400 | +15 / +14 / −29 |

For comparison an ordinary tied-first result in the third example would yield −6 / +8 / −2 because the two survivors are compared against one another. That is not fair for a cancelled game.

## Prevent farming before enabling ranked mode
- Only server-issued ranked matchmaking tickets count. No chosen friends, private links, custom settings, rematches, bots, or guest accounts in ranked mode.
- One active ranked seat/match per verified account; allow the same seat on multiple devices. Reconnection cannot reset timers, forfeiture or ranking transaction. Server command validation remains authoritative.
- Persist the match ID, ruleset/rank queue, all participants/ratings at match start, and one atomic idempotent settlement. Never accept scores from clients.
- Technical forfeits should not grant rank gains for matches that never actually began (no ready confirmation) or extremely early repeated forfeits; log for review and warn the offender even when survivors are rating-neutral. Avoid blanket early-loss immunity for the offender.
- Randomized opponent assignment, queue range widening over time, cooldown on repeated matched pairs, multi-account/anomalous repeated-loss detection. Do not ban based solely on shared IP/device: family, dorm networks and mobile handoffs are legitimate.
- Suggested escalating **ranked queue** restrictions (not whole-account bans): first AFK warning; repeated events in rolling 7 days introduce a 15/60-minute timeout, escalating only on well-defined thresholds; server/provider outages should never trigger an AFK strike. Provide transparent expiry/reason and review path. Exact thresholds need agreement and telemetry before production activation.
- No true ranked rollout before provider login/recovery, durable backups, queue rules, telemetry and independent review. Casual private games and unlimited-time options remain available even during a future ranked cooldown.
