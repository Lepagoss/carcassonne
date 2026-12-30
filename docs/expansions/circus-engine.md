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
