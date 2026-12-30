# Expansion #5 — civic rule primitives (not yet a playable profile)

Sources: [classic Abbey & Mayor](https://cundco.de/media/3a/d6/82/1715104334/cc-2-1-5-exp-en.pdf?ts=1773928804), [2025 Messengers & Mayors](https://cundco.de/media/77/0e/dc/1759058891/CC_ERW_5_2025_rules_EN.pdf?ts=1759058891). Do not combine the two editions' roles as if they were interchangeable.

Implemented in isolation:
- personal card inventory and placement option checks (classic Abbey hole; modern Town Hall adjacent position), including the modern crisis meeting and monastery-point exclusion predicate;
- per-player piece inventories, role-specific placement restrictions, strength and majority;
- distinct same-segment piece identities via UID, allowing the modern conversion to coexist with another piece;
- barn corner checks, immediate and merge scoring, final barn bonus and classic pig interaction;
- wagon destination checks and transfer choice primitives;
- modern mayor and scarecrow surround/enclosure choices and messenger destinations, using explicit road endpoint metadata, not visual proximity guesses.

Acceptance: `node tests/civic-rules.test.mjs`, `node tests/tower-rules.test.mjs`, `node tests/dragon-rules.test.mjs` locally. CI runs all prior expansion checks plus civic fixtures.

Still required before making any civic profile playable:
1. Transcribe physical edition-specific tile inventory, register personal wildcards with graph and placement, validate road/city/field geometry. For modern Messenger, annotate every compatible road's explicit terminating edges/junctions for base and prior expansions, including stubs.
2. Before-draw personal tile choice, final personal-card turns and player skipping, monastery/hall scoring and proper endgame. Verify classic Abbey final-placement ruling separately.
3. Integrate exact ordered choices with authoritative turn phases, wagon/messenger movement, barn scoring and mayor/scarecrow enclosure. Preserve occupied-feature constraints and handle immediate newly placed enclosure.
4. Distinct UID propagation through fairy assignment, piece removal, attached builder/pig, tower custody and dragon capture/portal. Return the correct special supply. Barn is not a meeple; modern builder/pig cannot attach to the incompatible civic roles.
5. Full combination and replay matrix, hidden-info equivalence, piece and tile conservation, independent physical/rule audit. No self-play training promotion yet.

This commit is **not** release-ready and does not change ordinary/provisional profile counts (396/180) or training eligibility.
