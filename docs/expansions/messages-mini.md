# Mini #2 — Messages / Messengers
Separate from the numbered 2025 #5 Messengers & Mayors expansion: this mini uses **scoreboard markers and eight message cards**, not special followers on the land.

## Sources
- Publisher classic Big Box rulebook, pp.15–16 and combined Robbers note p.21.
- Publisher modern 3.1 Big Box rulebook p.16, turn sequence p.24. The 3.1 Messages text is materially different from the earlier Big Box edition.
- Rules index https://cundco.de/en/rules/cc-mini-expansions.

No artwork reproduced. Eight abstract numbered cards in each edition. C2 #1 shortest road/#2 smallest city; C3.1 #1 city/#2 road. Both cards 3–8: smallest monastery, extra turn, coats of arms, knights, farmers, score/return. The fallback is two points. Recycle the resolved card at the bottom, never reveal future order before allocation is finalized.

## Edition-specific decisions
C2: allocate each scoring award to either marker (including scores earned on other players' turns, though only the active player draws). A positive score ending on a dark physical scoreboard square may trigger one message from ordinary scoring, but another player's marker occupying that square prevents the draw. A reward score from a message can trigger another message. The turn-sequence summary places draws after feature scoring, so the kernel processes the individual awards in order and resolves the eligible message once the score allocation stage finishes. The competing timing in the earlier prose is recorded as a provisional interpretation. Big followers count once for per-figure cards, each city counts coats once despite multiple knights. C2 card 8 permits scoring the chosen feature even without majority per the printed wording, or returning without scoring.

C3.1: aggregate all Step 3 awards for a player into one marker choice per turn, then the active player's positive score ending on a dark square triggers a single message; occupancy restriction and reward-chain draw are absent from this edition's instructions. Reward points go to the same marker. Card 8 scores/returns only a controlled road, city, monastery or field; where a player lacks majority on such a feature, a return without score may be chosen. Monastery card 3 includes a monk or abbot actually occupying a monastery, not a garden. At game end marker totals combine with no new messages; the final scoring pass must not expose another card.

## Status
Isolated kernel tests: both 8-card inventories, one-marker modern aggregate, C2 occupied-scoreboard exclusion and chain, per-feature values, exact follower identity/return, private future deck redaction and final marker combination. **No play session admission yet**. Next integrate the authoritative Step 3 and extra-turn pipeline for base/Abbot/River/Inns, then independently verify Flying, Traders and later expansions. Some combined rules (Robbers, marker adjustments outside normal scoring, builders, minority card interpretation) require separate policy and publisher verification.

## Authoritative base/Abbot/River/Inns integration
The experimentalMessages flag admits the mini as a separate planned module in offline profiles only. At the end of Step 3, completed-feature awards and Abbot recall points are reconciled exactly with the authoritative score delta. The original score remains the sum; the marker decision is a separate staged, actor-bound move, and the active card is revealed only after the allocation stage. Message action and extra-turn continuation then resume the normal draw. Preview scores use no future message card and are invariant under a reversed private deck and a public-only observation. Final scoring consolidates markers after the regular final points and does not draw messages. No other module currently admitted. Targeted actual city completion, marker movement, reveal and extra-turn sequence tested in both editions.

Local result: 72/72 sessions, 7187 decisions, 716 score-marker choices, 133 revealed cards (all eight physical types observed in each edition), 13 extra turns, 14 returned followers, 10 classical chained messages and 358 privacy-invariant previews.

## Flying Machines
Flight roll/landing resolves before the ordinary score-marker allocation. A message can return the exact committed flown figure (including a UID-tagged occupant on a shared feature), with no change to the already-scored completed road. All 72 additional seeded sessions and exact replay pass in both editions, with 204 flight attempts, 43 landings and 138 revealed messages. Targeted actual staged road score and card 8 interaction passes. Later modules remain gated.

## Traders & Builders
An authoritative private score-award ledger persists through all pig decisions (the transient UI event list is not a ledger). Modern completed-feature and pig points aggregate once per player. Classical awards retain their individual order. Returning a figure using message 8 also removes a now-unlinked builder/pig. A separately queued message extra turn is not lost when the same placement triggers the builder; targeted actual three consecutive turns in both editions pass. Modern Big Box explicitly permits three turns in a row; the builder leg is consumed before the independent message leg, a sequencing choice for independent publisher review. A targeted actual city closure with two pig owners confirms that the 8 ordinary points and both three-point pig awards survive the required staged returns, with one marker allocation per player.

Local matrix: 144/144 complete games/exact session replays in both editions, with and without Flying, 19168 decisions, 1865 marker allocations, 366 messages, 229 pig choices, 205 builder-turn observations and 975 privacy-invariant previews. Legacy 30 games/2130 moves regression passes.

## Dragon and Fairy (experimental)
Classical fairy start and completed-scoring bonus awards are recorded in the same private per-turn ledger. The start bonus is allocated at the ordinary scoring stage (rather than an immediate mid-draw message), a provisional combined timing interpretation. Modern fairy assignment resumes after all marker/message decisions and cannot be bypassed. A returned card-8 follower's fairy link is released without the ordinary completed-feature bonus (provisional; requires publisher review). Actual classical start + road + fairy score allocations and modern staged fairy assignment tested.

Local matrix: 288/288 complete games/exact session replay in both editions, 61462 decisions, 8219 marker allocations, 1583 messages, 11644 dragon decisions, 1810 fairy choices, 742 portal choices, 2174 privacy-invariant previews. No training or production admission.

## Modern Towers & Thieves
Watchman replacement points and thief-draw rewards are recorded without relying on the transient event list. The draw-phase awards join the normal Step 3 aggregate, a provisional combined timing interpretation (2025 Tower rules pp. 3–4; modern Big Box Messages p. 16). Targeted actual two watchman rewards, ordinary road score and one marker choice per player; separate +2 replacement ledger test. The classical Tower is still gated. Its official rules say that paying a ransom moves the player's score down three and their opponent up three, but neither the 2017 Tower combined rules nor the classic Big Box rulebook resolve which of two markers to use or how to pay when both are below three individually. Source: https://www.hans-im-glueck.de/wp-content/uploads/2023/07/carcassonne-ii-ext4-rules.pdf and https://cdn.svc.asmodee.net/production-zman/uploads/2024/10/Carcassonne-Big-Box-Rulebook.pdf . Do not silently choose a marker or permit an unverified profile. C2 civic combinations without classic Tower and C3.1 civic combinations remain independent next steps.

Modern card 8 permits a return without score of any meeple in the play area when the minority condition is met. A watchman is not in the normal road/city/field/monastery graph, but is a standard meeple; it is now offered as an exact return-only target. Targeted actual return preserves the tower and restores the figure; no tower points are granted.

Final corrected local matrix: 288/288 full matches and exact session replays, 49,144 decisions, 5,118 marker allocations, 937 messages, 1,665 watchman placements, 113 growth choices, 2,091 privacy-invariant previews. No training or production.
