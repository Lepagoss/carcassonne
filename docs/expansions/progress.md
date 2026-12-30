# Expansion implementation checkpoint (experimental only)

**Do not deploy, merge into main, or train across unsupported profiles.** This branch is an offline work-in-progress, not a feature release. The live game and its current rated matches must stay on the previous engine.

## Implemented code and tests
- Official base rules (both editions): discard unplaceable tile permanently, exact card conservation; 96 complete matches and forced-discard cases.
- Classic River I: twelve distinct data-only cards from Big Box 2.1 page 22, positional river-tip and alternating bend tracking, road/city/field topology; 96 full game fixtures. Verify the river bend edge cases and physical road/field junctions separately before training.
- Modern River I draft: distinct source road, straight river orientation, lake monastery from Big Box 3.0 page 22. Source junction geometry remains provisional; inspect latest 3.1 rulebook/physical topology before promotion. 192 combined classic/modern full River matches passed. Random testing checks conservation and completion, but cannot by itself prove the field topology is official.
- Abbot in both editions: eight garden variants from both official tile inventories, independent Abbot supply, monastery/garden placement, optional retrieval instead of placement, final/completion scoring, piece conservation. 160 full matches over both editions, with and without River, and explicit return/scoring tests. Garden and abbot remain experimental with unverified modern River. 
- Separate v2 offline session: deterministic replay, hidden deck redaction and eight profile replay tests. Online v1 session remains unchanged; do not use v2 on server or ranked matches.
- Draft picker includes combined classic rivers as an explicit setup; browser CI requested only in expansion branches. Check actual run status, do not claim browser PASS from syntax check alone.

## Next, in strict order
1. Validate 3.1 rulebook against the 3.0 inventory; confirm source tile road and field topology and possible extra river bend restrictions. Add deterministic path tests. Add an exhaustive per-profile test gate and formal rule profile/manifest digest. Ensure bot observations never expose unrevealed order/seed, even through previews.
2. Inns & Cathedrals (#1): two edition manifests, big meeple majority, sixth player, inn/cathedral endings. Combine each with River/Abbot independently (all 8 configurations per edition including off).
3. Traders & Builders (#2): independent builder/pig handling, goods, turn events, old/new distinct behavior. Combine all first four optional modules across 2–6 seats when supported.
4. Proceed numbered #3 through #10 one at a time (classic #7 belongs to earlier edition; add historical profile separately). Add all legal subsets and interaction fixtures as modules finish.
5. Official minis/standalone card packs are a separate wave. Catalog and implement each with edition-specific rules and declared compatibility; do not invent cross-expansion rules where publisher explicitly leaves them undefined. See [official mini index](https://cundco.de/en/rules/cc-mini-expansions).
6. When profiles pass exact rule/manifest acceptance, run independent seeded self-play by edition, combination and seat count; only then train/evolve on those profiles. Do not mix in legacy checkpoint data without a documented transfer experiment. No production release without separate approval.

## Official mini-expansion catalog backlog
Publisher index, retrieved 2026-12-30; this is an inventory of listed families, not a claim of compatibility:
- Dutch Churches, Hansa, Four Seasons (Spring/Summer/Autumn/Winter), Wonders of Humanity, Drawbridges, Bets, Signposts, Gifts, Peasant Revolts, Cathedrals of Germany.
- River (including different River packs), Abbot, Labyrinth, Barber-Surgeons, Watchtower, Fruit-Bearing Trees, Festival, Castles in Germany, Halflings.
- The seven numbered minis: Flying Machines, Messengers, Ferries, Gold Mines, Mage & Witch, Robbers, Crop Circles; some overlap modern numbered expansions by name but not rules.
- Land Surveyors, Houses, Besiegers/Cathars, Wind Roses, School, King and Robber, Count of Carcassonne, Tunnel, Darmstadt. Earlier-only modules need a separate historical edition profile and compatibility review; duplicate modules inside a large expansion may not be enabled twice.
- Anniversary and special edition modules: inspect official base-game index (20th and 25th anniversary), distinguish independent base games from actual expansions.
