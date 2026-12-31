# Expansion #5 — civic rule primitives (not yet a playable profile)

Sources: [classic Abbey & Mayor](https://cundco.de/media/3a/d6/82/1715104334/cc-2-1-5-exp-en.pdf?ts=1773928804), [2025 Messengers & Mayors](https://cundco.de/media/77/0e/dc/1759058891/CC_ERW_5_2025_rules_EN.pdf?ts=1759058891). Do not combine the two editions' roles as if they were interchangeable.

Implemented in isolation:
- personal card inventory and placement option checks (classic Abbey hole; modern Town Hall adjacent position), including the modern crisis meeting and monastery-point exclusion predicate;
- per-player piece inventories, role-specific placement restrictions, strength and majority;
- distinct same-segment piece identities via UID, allowing the modern conversion to coexist with another piece;
- barn corner checks, immediate and merge scoring, final barn bonus and classic pig interaction;
- wagon destination checks and transfer choice primitives;
- modern mayor and scarecrow surround/enclosure choices and messenger destinations, using explicit road endpoint metadata, not visual proximity guesses.

Physical inventory transcribed in `data/tiles-civic.js`: classic CAB B–M, modern MMM B–M (MMM L optional River), six separately supplied Abbey/Town Hall cards. Crossed-city and tunnel-road topology, modern river field separation and two coats of arms on a tile are covered by fixtures. The geometry is hand-transcribed, not independently accepted; all artwork remains external. Modern road endpoint metadata is attached to these twelve cards and explicitly mapped for all base and Abbot-variant road cards. Earlier modern River, Inns, Traders, Dragon/Fairy and Towers/Thieves road cards now have explicit endpoint metadata transcribed from the 3.1 p22–23 physical inventories and modern physical galleries; every registered road ID has an entry. Independent topology review is still required.

Acceptance: `node tests/civic-manifest.test.mjs`, `node tests/civic-rules.test.mjs`, `node tests/tower-rules.test.mjs`, `node tests/dragon-rules.test.mjs` locally. CI runs all prior expansion checks plus civic fixtures.

Still required before making any civic profile playable:
1. Independently validate the transcribed physical inventory and road/city/field geometry. Personal wildcards now register for explicitly constructed civic states, are excluded from generic draws, close adjacent features and allow later placements. A complete monastery with a neighboring Town Hall correctly scores eight points. The normal profile factory is still closed. For modern Messenger, independently audit the explicit endpoints (base, Abbot and each prior numbered expansion are mapped, including completed stubs).
2. Before-draw personal tile choice, final personal-card turns and player skipping, monastery/hall scoring and proper endgame. Verify classic Abbey final-placement ruling separately.
3. Integrate exact ordered choices with authoritative turn phases, wagon/messenger movement, barn scoring and mayor/scarecrow enclosure. Preserve occupied-feature constraints and handle immediate newly placed enclosure.
4. Distinct UID references, fairy assignment/removal, tower custody/ransom and correct special supply returns now pass isolated tests. Shared scoring honors civic majorities and final barn bonuses for fixture states. Still required: attached builder/pig identity, portal options, wagon/messenger score-triggered transfers rather than immediate supply returns, and full cross-expansion phase integration. Barn is not a meeple; modern builder/pig cannot attach to the incompatible civic roles.
5. Full combination and replay matrix, hidden-info equivalence, piece and tile conservation, independent physical/rule audit. No self-play training promotion yet.

This commit is **not** release-ready and does not change ordinary/provisional profile counts (396/180) or training eligibility.

## Classic authoritative path (experimental opt-in)
- The classic rulebook gives one personal Abbey per player and a four-orthogonal-neighbor hole. The original C2 printed rulebook does not define the extra final Abbey round. The [annotated C2 FAQ](https://carcassonne.explain.games/items/mayor?edition=C2&section=footnotes) attributes the later October/November 2024 clarification to the publisher, superseding a 2021 answer: clockwise final round, and mandatory placement if legal when no land card remains. Implemented this interpretation only with explicit `experimentalClassicAbbeyEnd:true`; direct publisher confirmation and independent topology audit are required before promotion.
- Before a land draw, when a hole exists, public `civic.pending.kind="personal"` exposes its coordinates without revealing a card. Session action `{usePersonal:true|false}` selects Abbey or draws a random land respectively. If selected, the current tile is CIV-ABBEY; use normal tile placement and legal monk/large monk/abbot/wagon options. The final round marks `mustPlace:true`; declining then is rejected. No personal turn before the initial River has finished.
- `getValidMeepleSpots` includes mayor and wagon, retaining the usual occupancy rule. Classic Magic Portal can deploy those roles to unfinished unoccupied legal features, but not a barn. Barn on a legal four-field corner is a separate `move.barn={x,y}` action; `getOfficialCivicOptions` exposes the corner options. No farmer may be placed into a barn-controlled field.
- Scoring: completed wagons are removed from the board into a transfer queue, in clockwise order. A public `civic.pending.kind="transfer"` decision exposes options, freshly recalculated after each preceding move; submit `{civicTransfer: target|null}`. Barn immediate and merged-field scoring happen after ordinary completion, so newly completed cities count. Goods on cities closed by Abbey are awarded to actual closer; an Abbey does not extend an existing road/city for a builder.
- UID-aware fairy assignments, portal placements and tower captures/ransoms preserve the correct civic piece inventories. Personal tiles have their own visible supply and are excluded from hidden land samples. Session replay format revision `official-offline-v2.8` (superseded by v2.9 below).
- 288 complete seeded matches and 288 replays tested, with full piece/tile conservation. Final-abbey mandatory and hidden-draw fixture passed; post-fairy-order [CI green](https://github.com/Lepagoss/carcassonne/actions/runs/52769573831).

## Modern authoritative path (experimental opt-in)

- Require `experimentalModernCivic:true`. If Dragon + River or Towers are enabled, their existing independent opt-ins remain necessary. Gate all profiles pending second independent physical topology and endpoint review, and clarification of ordering when the same owner has simultaneous mayor and scarecrow choices. No model training.
- Step 1: before revealing a land card, the personal decision appears if Town Hall remains. `{usePersonal:true|false}`, mandatory once no stack cards remain; players without a hall are skipped. Hall placement closes touching features, crisis-returning adjacent mayors before any enclosure, excludes its own points from city/road/monastery/garden, but still physically completes the monastery. Hall cannot trigger a builder or take a normal piece; watchman in range and appropriate alternative actions remain available. River must finish first. Its optional MMML physical bridge belongs to the River deck, not the normal deck.
- Authoritative placement is **two steps**. Submit coordinates only (`{x,y,rotation,flip?}`) to stage the public tile. Civic owners respond in clockwise order, with `{civicEnclosure:{source,choice}}`; if several eligible figures belong to the same player, that player may choose their order (provisional pending publisher clarification). Then `civic.pending.kind="follower"` exposes the actor. `getOfficialCivicOptions(state)` returns legal figures, tower watchman, portal and recall options. Calling with selected `{meeple/portalMeeple}` also provides attachment eligibility. Submit `{civicFollower:{meeple?,special?,towerAction?,portalMeeple?,recallAbbot?}}`. Newly placed enclosed mayor/scarecrow triggers a further immediate choice before points.
- On scoring a Messenger road, compute explicitly connected road endpoints: a junction connected to incomplete roads, or city at an endpoint, never other roads merely touching the same city. Place on any segment of the destination component, if incomplete; otherwise recall. `{civicTransfer: target|null}`. A Messenger in a city returns at scoring. Early expansion road tables include base and all #1–4 cards.
- Modern standard/big/special civic figures receive UID; attached pigs/builders follow the exact standard/large figure. Builder trigger recorded at placement before mayor conversions; cannot attach special to mayor, messenger or scarecrow. Fairy and dragon supply handling are identity-aware, and fairy can be assigned to civic figures. Held dragon returns at beginning of the holder's next actual turn before Town Hall choice.
- Phase fixture checks existing mayor activation before the other player's follower, crisis without activation, newly placed scarecrow, Messenger road-to-road versus road-to-city routing, Hall goods and linked pig removal; no model training. Session revision `official-offline-v2.9`.

### Dragon destination regression
The full modern matrix exposed an illegal Messenger move onto a dragon hoard (profile #105, seed 13, four players, River + Abbot + Inns + Dragon/Fairy + civic): at decision 360 a Messenger had been transferred to the city's hoard at (-2,-2). The 2025 Dragon & Fairy rulebook p.3 explicitly forbids moving a figure onto any hoard. Destination filtering now excludes any hoard and the currently occupied dragon tile; analogous classic wagon relocation excludes the current dragon tile. The exact failing profile and both isolated regressions pass after the correction. The first 72 non-Dragon/non-Tower profiles passed before the correction; all remaining 216 profiles passed in the full rerun, including 216 complete replays (288/288 games and replays in total). The corrected run recorded 513 Messenger-transfer choices and 423 actual moves, 1,366 enclosure activations, and 2,011 mayor placements. CI remains a separate check; training eligibility is unchanged.

### Offline session decision boundary

[Classic Abbey, p. 2](https://cundco.de/media/3a/d6/82/1715104334/cc-2-1-5-exp-en.pdf?ts=1773928804)
and [2025 Town Hall](https://cundco.de/media/77/0e/dc/1759058891/CC_ERW_5_2025_rules_EN.pdf?ts=1773929081)
replace a normal draw. The two commands are an engine convention. Submit
`{usePersonal:true}` alone, then a legal placement for the selected tile.
Reject extra top-level keys during any pending civic decision, including replay.
[Classic #6, p. 3](https://cundco.de/media/fd/e0/c4/1715104327/cc-2-1-6-exp-en.pdf?ts=1773928804)
retains its separate release before scoring. No scoring order changed.

Run `node tests/civic-decision-boundary.test.mjs` for 20 seeded session prefixes
through personal placement and replay. Both editions exercise Ferries and #9
separately, with King & Robber in classic and Inns for six players.
