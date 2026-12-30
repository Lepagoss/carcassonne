# Large expansions 1–2: versioned rules and acceptance fixtures

Both expansions now implemented in the experimental offline engine. Neither is released or admitted into training. Classic sources: [Inns & Cathedrals 2.1](https://cundco.de/media/46/a4/fe/1715104333/cc-2-1-1-exp-en.pdf?ts=1773928804), [Traders & Builders 2.1](https://cundco.de/media/83/0d/e3/1715104336/cc-2-1-2-exp-en.pdf?ts=1773928804). Modern: [Inns 2025](https://cundco.de/media/4a/71/bb/1759057873/CC_ERW_1_2025_rules_EN.pdf?ts=1759057873), [Traders 2025](https://cundco.de/media/0d/dd/f6/1759057910/CC_ERW_2_2025_rules_EN.pdf?ts=1773929081), [official 2025 compatibility FAQ](https://cundco.de/media/cc/c6/4c/1758720966/CC_expansions_FAQ.pdf?ts=1758720966).

## Expansion 1
- Classic includes 18 extra normal tiles; 2025 box 24 incl one optional river card. Abstract segment data now follows the official 2.1 and 3.1 p.22 tables and rulebook exceptions. Classic EI short stubs cannot be occupied; modern stubs are scoreable and the new roundabout has one four-way road. Both editions contain two garden tiles in this expansion, which are Abbot-eligible. No artwork is copied.
- Both versions: completed road with ≥1 inn (2 * unique road tiles); completed city with ≥1 cathedral (3 * (unique city tiles + shields)). Multiple markers don't multiply bonus. Ordinary unmarked features keep base scoring.
- Difference: classic incomplete marked roads/cities yield 0 at final; modern gives standard incomplete scoring. Centralize in a versioned score modifier, not the UI.
- Big meeple separate inventory, one per player, strength 2 for majority of its role. Same placement conditions as normal follower. All tied majorities get full points. Return after scoring. It may attach to legal roles under later version-specific rules. No double-counting piece on multi-branch tiles.
- Sixth seat now supported in offline v2 only; v1 still rejects it. UI/server integration remains separate.
- Tests: marked road 1/2 inns, marked city 2 cathedrals, repeated same tile counts, shield, incomplete across profiles, tie 1 big vs 2 normals; legal return & score on combined feature; gardens/inn-associated segment edge fixtures; six-color and player count invariants.

## Expansion 2 – classic
- 24 extra land tiles (wine, grain, cloth goods symbols, 20 tokens). Person closing city collects the matching tokens even if an opponent scores the city or it is unoccupied. Final majority in each goods category pays 10 per tied leader (empty pool scores zero: no player has collected a token in that category).
- Builder is a standalone special figure (strength 0): may be placed instead of ordinary meeple on newly placed road/city that already contains own follower. It remains if own follower stays, can be on a different tile in the same component. Extending its occupied feature on first part of turn grants exactly one extra full turn; may complete feature and return builder, then deploy again in the bonus turn, but no chain of third draw.
- Pig placed instead of standard meeple onto own occupied farm; adds nothing to majority. Final majority holder with its own pig gets 4 rather than 3 per adjacent complete distinct city, even shared majority. Other players' pigs don't affect points. If own farmers removed, pig returns.
- Follow actual printed tile geometry, including field mid-segments and bridges/tunnels as separate road groups.

## Expansion 2 – modern
- 24 land tiles including optional River tile, 20 tokens (chicken, grain, cloth). Tokens collected by completing city, independent of majority. Final ties with positive goods holdings get 10 per category; empty categories score zero.
- Builder attaches when placing a traveler or knight, not a later standalone action. Must never stand without linked piece; if it's moved/removed, return builder. Extending its feature on a later turn moves builder to pending extra-turn area; after score, return it to reserve and play one more turn. No trigger from newly placed builder and no recursive double turn.
- Pig attaches when placing farmer. Completing a city with a shield triggers separate pig scoring after normal city scoring. Each pig yields 3 per completed city touching its field, not controlled by majority. Resolve from active player clockwise; return pig and optionally its linked farmer. Pig itself yields no final points. If linked piece removed, pig returns.
- Later FAQ: builder/pig can attach to large meeple of proper role, not special figures without that role; city cathedral doesn't increase goods count. Dragon/removal must return attachments as required; builders can't attach to mayors or messengers; bridges extending road can trigger builder (future module).

## Cross-version tests
1. Closing a city owned by opponent yields goods to closer, only feature points to majority holder; repeated same tile symbol deduplication follows explicit printed counts. Goods tied categories, absent goods, protected no double award from scoring.
2. Compare classic standalone builder placement vs modern attach, illegal new-placement trigger, later extension and completion; extra-turn, complete feature scoring and return before next decision; no chain; game-end exhausted pile; spectator/reconnect sees phase and active player consistently.
3. Compare classic final pig 4 per city (requires majority) vs modern shield-trigger 3 per adjacent complete city irrespective of majority. Test skip optional farmer return, multiple pigs tied or different fields, no shield city, pig with big follower, attachment ends on removal.
4. River I plus 2025 module gets expansion-specific river card only when river is enabled; verify unselected river cards stay outside both decks. Abbot/garden interactions and independent piece inventory.
5. Model observations identify version-specific flags and actions; no hidden tiles. Add transcript fixtures and seeded complete games on every implemented combination before marking the module playable.


## Offline implementation (engine v2.2)
- Abstract 24-tile manifests, based on the 2.1 / 3.1 p.23 diagrams and rule clarifications; modern special river tile MTT is only included with River. Nine wine/chicken, six grain and five cloth symbols in each full physical set. Independent visual field/road review is still required before training.
- Classical standalone special action: `move.special={type:"builder"|"pig",segmentId}`, instead of ordinary placement or abbot recall; validates an existing own qualified follower. In modern play the same action is an attachment to the newly placed qualified normal/large follower. Special pieces use their own inventory and do not count for majority.
- The builder triggers only if its existing feature extends, and cannot create a chain of three tiles. Classic opt-out `takeExtraTurn:false`; modern builder waits outside the board until the bonus turn. Goods are awarded to the actual tile placer, not majority holder. A newly completed shielded city invokes modern pig scoring even unoccupied (publisher 2025 quick overview p.6).
- Modern pig decision queue is handled in clockwise order. Public snapshot exposes `decisionActorId` and pending choices, no future draws. The respective actor submits `{returnFarmer:true|false}`; the game cannot draw another tile until all decisions resolve. Replay verifies actor order and revision.
- Full games: 216 matches across all 72 expansion-2-enabled configurations (both editions, River/Abbot/Inns toggled, 2–6 seats when supported), 72 complete save/replay checks, 780 builders, 862 pigs, 282 pig choices, and 272 collected goods. Tests also cover positive/empty goods majority, multiple goods, no bonus-turn chain, large meeple attachment, and pig scoring/ownership.

### Independent preview-review checkpoint (2026-12-30)
- MIV corresponds to V3.1-EV in the official Big Box 3.1 p.22 [tile inventory](https://cundco.de/media/26/95/90/1773929268/CC_BigBox_3.1_rule.pdf?ts=1773929331). Its city is a radial projection, not a shallow north cap. All three roads end at its walls; the two southern fields f3/f4 touch c1 in the space between the road endpoints. Keep all four city-contact entries.
- CII and MII correspond to EI. Both internal roads r3/r4 partition fields and should be visually depicted. Classic CII has non-interactive short segments; in 2025 they are claimable and each completed stub is worth one point. This is a deliberate rule change, not a rendering bug.
- Targeted regressions in `tests/inns-geometry-review.test.mjs`: both MIV southern farm scores and both stubs in each edition. No other tile manifest or release changes.
