# #10 — Under the Big Top / Circus & Artists: isolated primitives

No official profile, live lobby, or model-training admission. This is a draft foundation, not a complete expansion. The legal 20-card manifest and authoritative shared turn adapter must follow after the sheep combinations.

## Publisher evidence
- [C2 rulebook](https://cundco.de/media/97/84/b1/1715104337/cc-2-1-10-exp-en.pdf), pp1–6: 12 circus and 8 acrobat land cards; 16 hidden animal tokens with multiset 1, 3×4, 4×5, 5×3, 6×2, 7; separate ringmaster, without extra normal meeples.
- [2025 rulebook](https://cundco.de/media/f3/33/8b/1759059311/CC_ERW_10_2025_rules_EN.pdf), pp1–6: 11 ordinary circus, 8 acrobat and one optional circus River. Same token points, two additional ordinary meeples per player and a ringmistress. The special sites terminate roads and separate fields.
- [2025 FAQ](https://cundco.de/media/cc/c6/4c/1758720966/CC_expansions_FAQ.pdf): count modern shepherd and watchmen for performance; ignore builders, pigs, defense posts, barn farmers and castle maidens. Ringmistress cannot be nominated, defend, be attacked by siege or join barn during play; final field scoring counts her. Portal can deploy ordinary acrobat and ringmistress. A dragon may remove individual acrobats, with an individually attached fairy protecting only its own acrobat. Classic fairy protects the whole pyramid. Modern bridge does not obstruct acrobat site, unlike classic bridge/pyramid exclusivity.

## Draft primitives

`src/engine/circus-rules.js` validates token custody, private seeded order, public multiset, hidden active value, one-time performance at each site, eligible spectator counts (one per piece, classic castle counted once even across its two cells), one-time final performance before other final returns, standard-only acrobat supply and identity, 3-member reusable pyramids, deferred optional pyramid scoring (C2 any actor, 2025 requires own acrobat), individual acrobat removal, adjacency/portal/bridge legality, ringmaster neighborhood score. No artwork or text copied into the code. 
`tests/circus-rules.test.mjs`: two-edition fixtures with synthetic abstract tile definitions, conservation/redaction, old/new follower counts, removal and reuse, same-turn prohibition and final order. These tests are isolated; they do not prove physical geometry or complete sessions.

## Explicit next steps
1. Inspect physical faces in both editions, encode topology/terminators/fields and optional River. Independently validate all 40 physical cards and rotations. Distinguish the classic 20 normal cards from the modern 19 normal plus optional River.
2. Connect ringmaster as ordinary-strength follower in feature scoring, supply/return, field view, portal and all classic special uses. Modern role excludes builder/pig attachment; modern ordinary-majority/final farmer behavior must follow printed rules. Verify bonus when returned outside ordinary completion (classic Barn, castle, Count, dragon capture interactions).
3. Integrate Big Top only after normal scoring and before final ordinary returns, never preview hidden value; persistent public tokens, score ledger and exact replay; acrobat/pyramid action must be mutually exclusive with other Step 2 actions. Handle proper fairy/tower/dragon/siege interactions via real per-piece custody and return (not merely deleting).
4. Register only explicit offline candidate profiles. Full matrix by edition, seat count, prior-module subsets and alternative start variants, then independent geometry/rule review. No training until approved.

## Physical manifest candidate

Viewed every lettered physical tile front (A–P) in [C2 inventory](https://carcassonne.explain.games/items/circus-artists-inventory?edition=C2#tiles) and [C3.1 inventory](https://carcassonne.explain.games/items/circus-artists-inventory?edition=C3.1#tiles). Counts 20 each (C31 19 normal plus optional River F); 16 distinct faces per edition, 40 physical cards and 128 rotation checks. The C31 catalog's caption L incorrectly calls the two circular arenas acrobat sites; the physical front is a circus, matching the publisher's 8 acrobat/11 ordinary circus/1 River totals. Both A/G gardens are visible, C2 O has the catalog's isolated city-touching inner field; C31 O differs and has no inner field. C31 F is east–west River with a south road and split south bank; C2 F is an ordinary south road. C31 P has separate east/south road ends whereas C2 P has only the east road. All circus/acrobat road ends have separate scoring components while endpoint links model the junction demanded by the 2025 Messenger rules. Independent geometry review still required, especially the C2 O internal field, C31 F crossing and field partition, and adjacency of city walls to isolated fields.

`data/tiles-circus.js` is not imported by the tile registry. `tests/circus-manifest.test.mjs` verifies inventory, site counts, field/road/city ports, target references and all rotations. No scans or third-party artwork in code.


## Base / Abbot / River / Inns & Cathedrals game adapter

Explicit `experimentalCircus:true` with standard/single River starts, both editions, Abbot and Inns/Cathedrals optional. All 72 candidate profiles (2–6 legal seats) complete one full seeded game and exact save/replay on the final adapter. 7,760 moves, 938 acrobats, 181 pyramids, 846 performances, 275 ringmasters, 53 completed ringmaster returns, 140 Abbot recalls and 556 preview equality checks; all River tips terminate. Modern River F included once in River deck, never ordinary land; classic includes its regular F. Extra two modern normal pieces, both-edition ringmaster supply and ordinary-strength majority, independent ringmaster bonus even lost majority. Stage II acrobat or pyramid is an exclusive alternative to ordinary follower/recall. Normal score/returns resolve first; then Big Top draws hidden token, reveals previous, with public multiset only. Preview does not reveal the active value or future token, even when actual hidden order is altered. Final performance before final acrobat/ordinary scoring, incomplete pyramids 5 per figure. Targeted loss-of-majority, illegal combined action and public preview fixtures pass. Training remains gated; #2 and later interactions separate.

Offline engine version advanced to v2.23 because earlier provisional #9 tournament chart omitted the #9 land tiles; prior provisional saves are not promised compatibility. Main and live v1 games are unchanged.


## Traders & Builders + Circus

All 72 additional profiles in both editions, earlier River/Abbot/Inns subsets and legal seats complete seeded sessions and exact replay. 9611 decisions, 839 acrobat placements, 153 pyramids, 846 performance scorings, 296 pigs, 286 builders, 142 pig choices, 94 bonus turns, 691 preview checks. Modern ringmistress cannot attach a pig or builder; classic ringmaster retains normal uses. Acrobat/pyramid alternative cannot simultaneously place a special. Big Top now resolves after all ordinary scoring and pig decisions: targeted actual shield-city completion with both players' pigs proves the audience excludes the farmer returned before performance. No hidden data leaks in preview. 144 total candidate identities through #2; training/production remain gated. Dragon/Fairy next.

## Dragon/Fairy + Circus

All 144 new candidate profiles across both editions, earlier River/Abbot/Inns/Traders subsets and legal seats including modern double River completed full seeded sessions and exact replay: 28,965 decisions, 1,957 acrobat placements, 429 pyramids, 1,636 performances, 902 ringmasters, 5,878 dragon decisions, 2,599 acrobat fairy assignments, 366 portal acrobats, 628 removed acrobats observed by test event counters. Classic fairy protects the whole pyramid and scores each own member at turn start, no C2 3-point pyramid/final bonus; modern fairy protects only the linked acrobat, repels dragon while others are removed, final attachment bonus 3. No modern pyramid feature-scoring fairy bonus (provisional interpretation, since pyramid score is not a land feature). Portal ringmaster and standard acrobat, distinct identity, modern double River circus tile once. Hoard/volcano alternate acrobat/pyramid action is restricted conservatively pending clarification. Targeted dragon protection, individual return, classic group start points and final fairy fixture pass. Legacy 30 games/2,130 moves and invalid-null-move error contract verified after fixing optional action guard; earlier base/trader branch snapshots lack this guard. Training and production still gated. Next Towers.

## Towers + Circus

288/288 additional full seeded games and exact replays through both editions, all earlier-module subsets and legal seats. 52,332 decisions, 3,309 acrobat placements, 590 pyramids, 3,328 performances, 3,671 tower-floor actions, 2,919 watchmen, 253 acrobat captures and 1,114 ransoms counted. Classic ringmaster may watch a tower but does not earn a feature neighborhood bonus there; modern watchmen are ordinary pieces only. Individual acrobats enter ordinary prisoner custody or return to own supply; group fairy attachment persists on a surviving classic pyramid member. Targeted custody and final scoring tests pass. Training/production still gated; next Civic.

## Civic + Circus

576 additional candidate identities. 16 representative complete seeded matches and exact replays pass locally (4,971 decisions), including classic Abbey/Barn and all six seats in modern full prior-module combinations. Classic Barn returns a ringmaster and awards the independent neighborhood bonus; modern Civic staged follower action exposes adjacent acrobat, pyramid and portal actions, exclusive with ordinary placement or specials. Town Hall conservatively forbids circus alternatives until publisher clarification. Targeted actual barn, staged acrobat and Town Hall fixtures pass; full CI matrix configured. Training and production still gated.

## Classic Count, King/Robber, Cultists and River II + Circus

6,336 distinct candidate identities verified by digest. Local representative complete matches/replays include Count City with and without flags, River II and civic combinations. The classic ringmaster uses ordinary Count districts, retains identity upon release, has no neighborhood bonus while resident in the city, and receives ordinary feature bonus when scored on land. Targeted district admission, supply custody and disqualifying own points fixture passes. Performance or other own points disqualify entry under the actual-score ledger; publisher ordering of cross-expansion points and shrine challenge remains provisional. Fixed the inherited legal-special query: a classic barn action can never also offer a pig/builder. Full CI matrix configured, training/production gated.

Completed 26 representative full matches/replays (3,637 decisions, 21 Count entries, 15 releases, one market release); 6,336/6,336 distinct profile IDs. One sampled case found the classic Barn/pig query conflict; fixed and reran all four complex samples in that shard successfully.

## Modern Jousts + Circus

576 additional candidate identities, 20 complete representative games and exact replays. Modern tournament chart includes the 19 ordinary Circus land cards, not the optional River card. Ringmistress excluded from nominations and acrobat/pyramid actions unavailable on prize placements. Targeted actual tournament chart, nominee exclusion and prize-stage fixture passes; full CI matrix configured. Mixed full prior-module, double River and six-seat samples pass. Training/production still gated.

## Modern Siege + Circus

864 additional candidate identities. Modern siege and circus add two ordinary meeples apiece (11 total; combined inventory interpretation pending independent publisher signoff). Acrobat alternative and ringmistress are not eligible to invest a defense post; off-board defenders do not count as an audience. Targeted actual inventory and eligibility checks pass. Representative full matches/replays include full six-seat prior-module combinations and Jousts. Full CI configured; no training or production.

16/16 representative completed games/replays (4,729 decisions, 538 defender investments and 161 victim decisions). Full complex six-seat and River insertion samples pass.

## Buildings + Circus

1,152 standard candidate identities plus 576 classic no-bidding Bazaar variants. 24/24 standard representative games and 2/2 draft matches complete with exact save/replay; 6,209 decisions across samples. Classic bridges cannot be built on a tile occupied by an acrobat; classical acrobat cannot occupy bridged site; modern permits coexistence. Classic ringmaster may become a castle resident, counts once as an audience member, and does not receive a ringmaster bonus on castle score. Ordinary verified castle cap geometries retained; Circus physical cap classification still needs review. Modern ringmistress excluded from Barn and castle conversion; modern bridge staging preserves acrobat options. Targeted actual custody and scoring fixture passes. Full CI configured. Complex #6–8 and #9 combinations outstanding; production/training gated.

## Hills/Sheep + Circus

1,152 candidate identities through Civic, both editions. Staged Sheep follower decisions now expose Circus acrobat, pyramid and portal alternatives; mutually exclusive with shepherd and other Step 2 figures. Circus choice counts as ordinary follower, preserving existing flock grow/herd phase timing. Modern shepherd is an audience member, classic is not. Non-scarecrow farmer placement, including ringmistress, must respect modern shepherd occupancy. Hidden flock and performance inventories are independently conserved/redacted. Targeted actual staged dual-action rejection and known non-wolf audience test passes. Representative complete games/replays and full CI configured. Complex #6–8 with Sheep and Circus still require their own gates and testing; production/training remain gated.

## Complex profile coverage

The eleven additional combinations cover Buildings with Count/Joust/Siege; Sheep with Count/Joust/Siege; Sheep with Buildings (standard and draft); and Sheep+Buildings with Count/Joust/Siege. Classic Count+Buildings is separately enumerated for auctions and drafts. The shared Sheep follower phase also exercises actual modern castle maiden options. First and last profile in each group run to completion with exact session replay checks (draft endpoints run separately). The normalized union test verifies 49,536 unique keys, not 49,536 completed games. Exhaustive seeded runs can be dispatched in three mutually exclusive groups via `circus-complex-full.yml`; push CI exercises the representative endpoints only. No training/release admission.

The no-River Joust+Siege dual starting landscape is still blocked pending publisher guidance. Earlier historical Catapult and standalone mini modules are not included. Ambiguous source geometries, River fallbacks, and interaction-specific scoring order must be independently reviewed before marking profiles eligible.

Local endpoint validation: 26/26 complete seeded games/replays, including four auction/draft variants at the boundaries of both Count+Buildings groups.

## #10 × Ferries — offline coverage

| Edition | Seats | Sessions with exact replay | New ferries / relocations | Acrobats / shows |
|---|---|---:|---:|---:|
| [Under the Big Top, pp. 2–5](https://cundco.de/media/97/84/b1/1715104337/cc-2-1-10-exp-en.pdf) | 2–6 | 9 | 72 / 66 | 76 / 108 |
| [Circus & Artists, pp. 2–5](https://cundco.de/media/f3/33/8b/1759059311/CC_ERW_10_2025_rules_EN.pdf?ts=1773929081) | 2–6 | 9 | 72 / 66 | 65 / 99 |

Both experimental flags are required. Only Inns & Cathedrals may be added
to this pair, and is required for six seats. No River in these sessions,
so the 2025 circus River tile stays out of play. Other combinations retain
their existing gates. This branch does not enable Ferries + Sheep + Circus.

[The Ferries, p. 2](https://cundco.de/media/d9/e0/0d/1715104326/1.0_Mini_3_The_Ferries_rule.pdf?ts=1781191478)
puts relocation before feature scoring. Both circus editions resolve the
previous show after ordinary scoring. The shared turn sequence therefore
uses the final road graph and counts only spectators still present.
This follows the individual rules. No pair-specific FAQ is assumed.

Run `node tests/ferries-circus-interactions.test.mjs`. For manual replay in
the offline session, use the opening fixture in the test. Place circus G
south of lake H with rotation 2. Leaving the south–west ferry scores three
road points and four site points, returning the ringmaster before the show.
Redirecting north–west leaves the road open. The ringmaster stays and earns
only the old token's value. Check that the old token remains hidden until
the ferry decision, and that the tent moves to G once.

The fixture uses existing road endpoints and adjacency. No new physical
geometry was inferred. Independent lake field review and live lobby controls
remain outside this test. Save format and public command names are unchanged.
