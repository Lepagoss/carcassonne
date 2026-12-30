# Expansion #5 — civic rule primitives (not yet a playable profile)

Sources: [classic Abbey & Mayor](https://cundco.de/media/3a/d6/82/1715104334/cc-2-1-5-exp-en.pdf?ts=1773928804), [2025 Messengers & Mayors](https://cundco.de/media/77/0e/dc/1759058891/CC_ERW_5_2025_rules_EN.pdf?ts=1759058891). Do not combine the two editions' roles as if they were interchangeable.

Implemented in isolation:
- personal card inventory and placement option checks (classic Abbey hole; modern Town Hall adjacent position), including the modern crisis meeting and monastery-point exclusion predicate;
- per-player piece inventories, role-specific placement restrictions, strength and majority;
- distinct same-segment piece identities via UID, allowing the modern conversion to coexist with another piece;
- barn corner checks, immediate and merge scoring, final barn bonus and classic pig interaction;
- wagon destination checks and transfer choice primitives;
- modern mayor and scarecrow surround/enclosure choices and messenger destinations, using explicit road endpoint metadata, not visual proximity guesses.

Physical inventory transcribed in `data/tiles-civic.js`: classic CAB B–M, modern MMM B–M (MMM L optional River), six separately supplied Abbey/Town Hall cards. Crossed-city and tunnel-road topology, modern river field separation and two coats of arms on a tile are covered by fixtures. The geometry is hand-transcribed, not independently accepted; all artwork remains external. Modern road endpoint metadata is attached to these twelve cards and explicitly mapped for all base and Abbot-variant road cards. Previous numbered expansions and River still need separate tables.

Acceptance: `node tests/civic-manifest.test.mjs`, `node tests/civic-rules.test.mjs`, `node tests/tower-rules.test.mjs`, `node tests/dragon-rules.test.mjs` locally. CI runs all prior expansion checks plus civic fixtures.

Still required before making any civic profile playable:
1. Independently validate the transcribed physical inventory and road/city/field geometry. Personal wildcards now register for explicitly constructed civic states, are excluded from generic draws, close adjacent features and allow later placements. A complete monastery with a neighboring Town Hall correctly scores eight points. The normal profile factory is still closed. For modern Messenger, complete explicit terminating edges/junctions for prior expansions, including stubs; base and Abbot variants are mapped.
2. Before-draw personal tile choice, final personal-card turns and player skipping, monastery/hall scoring and proper endgame. Verify classic Abbey final-placement ruling separately.
3. Integrate exact ordered choices with authoritative turn phases, wagon/messenger movement, barn scoring and mayor/scarecrow enclosure. Preserve occupied-feature constraints and handle immediate newly placed enclosure.
4. Distinct UID references, fairy assignment/removal, tower custody/ransom and correct special supply returns now pass isolated tests. Shared scoring honors civic majorities and final barn bonuses for fixture states. Still required: attached builder/pig identity, portal options, wagon/messenger score-triggered transfers rather than immediate supply returns, and full cross-expansion phase integration. Barn is not a meeple; modern builder/pig cannot attach to the incompatible civic roles.
5. Full combination and replay matrix, hidden-info equivalence, piece and tile conservation, independent physical/rule audit. No self-play training promotion yet.

This commit is **not** release-ready and does not change ordinary/provisional profile counts (396/180) or training eligibility.
