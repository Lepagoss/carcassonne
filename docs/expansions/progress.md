# Expansion implementation checkpoint (experimental only)

**Do not deploy, merge into main, or train across unsupported profiles.** This branch is an offline work-in-progress, not a feature release. The live game and its current rated matches must stay on the previous engine.

## Implemented code and tests
- Official base rules (both editions): discard unplaceable tile permanently, exact card conservation; 96 complete matches and forced-discard cases.
- Classic River I: twelve distinct data-only cards from Big Box 2.1 page 22, positional river-tip and alternating bend tracking, road/city/field topology; 96 full game fixtures. Verify the river bend edge cases and physical road/field junctions separately before training.
- Modern River I: rechecked enlarged 3.1 official tile table p.22; source road over the headwater separates three fields, lake monastery retained. Updated river bend constraints (3.1 p.9 forbids consecutive same-direction bends and turning against source flow), added explicit fixtures. 192 combined classic/modern full River matches passed; independent geometry review still required before training.
- Abbot in both editions: eight garden variants from both official tile inventories, independent Abbot supply, monastery/garden placement, optional retrieval instead of placement, final/completion scoring, piece conservation. 160 full matches over both editions, with and without River, and explicit return/scoring tests. Garden and abbot remain experimental with unverified modern River. 
- Separate v2 offline session: deterministic replay, hidden deck redaction, previews no longer draw hidden future cards, eight baseline profile replay tests. Old experimental saves without an engine revision are rejected to prevent silently replaying different rules. Online v1 session remains unchanged; do not use v2 on server or ranked matches.
- Draft picker includes combined classic rivers as an explicit setup. GitHub Actions run 52746400024 verified real Chromium/Playwright browser smoke and all prior engine tests.
- Inns & Cathedrals #1: both tile manifests (18 classic; 23 normal + 1 optional modern river), independent large meeple strength/return, completed inn/cathedral scoring and edition-specific final scoring, special stubs / roundabout, six-player offline setup. 200 complete seeded games on all 40 expansion-enabled profiles (2 editions × 4 River/Abbot combinations × 5 seat counts), 40 full replays, 530 large-piece placements.
- Traders & Builders #2: both 24-card manifests, goods ownership/final majority, classic standalone and modern attached special pieces, single double-turn, modern pig choice queue and classic final farm bonus, optional river card, independent piece inventories. 216 complete seeded games on all 72 expansion-2-enabled profiles, 72 full replays, 780 builders placed, 862 pigs, 282 pig choices, 272 goods.
- 144 distinct offline profiles including all combinations of the first four modules, with six seats only when Inns is on. SHA-256 profile/manifest/engine identity; training gate remains false until independent geometry and interaction review.

- Dragon/Fairy #3 isolated mechanics and shared multiple-follower cell support implemented; classic six-step and modern two-run movement, fairy, princess, portal, and atomic multi-cell footprint fixtures pass. **Not playable yet:** exact tile manifests and authoritative game-phase integration are pending. Existing 144 profiles remain unchanged, no training enabled. See [dragon-engine.md](dragon-engine.md).

## Next, in strict order
1. Modern River 3.1, preview redaction, manifest and profile tests implemented; independently audit geometry before promoting profiles.
2. Inns & Cathedrals (#1) implemented and tested offline; no training enablement yet. Audit all new segment topology against source diagrams, including junctions, fields, multiple inns, cathedrals and closed road stubs.
3. Traders & Builders (#2) implemented and tested offline over all first-four-module combinations. Independent physical topology and cross-module rule review follows before training promotion; old pre-v2.2 experimental saves are intentionally rejected.
4. Finish #3 physical manifests and authoritative phase integration, then proceed #4 through #10 one at a time (classic #7 belongs to earlier edition; add historical profile separately). Add all legal subsets and interaction fixtures as modules finish.
5. Official minis/standalone card packs are a separate wave. Catalog and implement each with edition-specific rules and declared compatibility; do not invent cross-expansion rules where publisher explicitly leaves them undefined. See [official mini index](https://cundco.de/en/rules/cc-mini-expansions).
6. When profiles pass exact rule/manifest acceptance, run independent seeded self-play by edition, combination and seat count; only then train/evolve on those profiles. Do not mix in legacy checkpoint data without a documented transfer experiment. No production release without separate approval.

## Official mini-expansion catalog backlog
Publisher index, retrieved 2026-12-30; this is an inventory of listed families, not a claim of compatibility:
- Dutch Churches, Hansa, Four Seasons (Spring/Summer/Autumn/Winter), Wonders of Humanity, Drawbridges, Bets, Signposts, Gifts, Peasant Revolts, Cathedrals of Germany.
- River (including different River packs), Abbot, Labyrinth, Barber-Surgeons, Watchtower, Fruit-Bearing Trees, Festival, Castles in Germany, Halflings.
- The seven numbered minis: Flying Machines, Messengers, Ferries, Gold Mines, Mage & Witch, Robbers, Crop Circles; some overlap modern numbered expansions by name but not rules.
- Land Surveyors, Houses, Besiegers/Cathars, Wind Roses, School, King and Robber, Count of Carcassonne, Tunnel, Darmstadt. Earlier-only modules need a separate historical edition profile and compatibility review; duplicate modules inside a large expansion may not be enabled twice.
- Anniversary and special edition modules: inspect official base-game index (20th and 25th anniversary), distinguish independent base games from actual expansions.
