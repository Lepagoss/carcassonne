# Large expansions 1–2: versioned rules and acceptance fixtures

Planning branch, not enabled. Classic sources: [Inns & Cathedrals 2.1](https://cundco.de/media/46/a4/fe/1715104333/cc-2-1-1-exp-en.pdf?ts=1773928804), [Traders & Builders 2.1](https://cundco.de/media/83/0d/e3/1715104336/cc-2-1-2-exp-en.pdf?ts=1773928804). Modern: [Inns 2025](https://cundco.de/media/4a/71/bb/1759057873/CC_ERW_1_2025_rules_EN.pdf?ts=1759057873), [Traders 2025](https://cundco.de/media/0d/dd/f6/1759057910/CC_ERW_2_2025_rules_EN.pdf?ts=1773929081), [official 2025 compatibility FAQ](https://cundco.de/media/cc/c6/4c/1758720966/CC_expansions_FAQ.pdf?ts=1758720966).

## Expansion 1
- Classic includes 18 extra normal tiles; 2025 box 24 incl one optional river card. Audit each road/city/field/monastery component, decorative garden and inn/cathedral feature association from the correct edition; don't copy art.
- Both versions: completed road with ≥1 inn (2 * unique road tiles); completed city with ≥1 cathedral (3 * (unique city tiles + shields)). Multiple markers don't multiply bonus. Ordinary unmarked features keep base scoring.
- Difference: classic incomplete marked roads/cities yield 0 at final; modern gives standard incomplete scoring. Centralize in a versioned score modifier, not the UI.
- Big meeple separate inventory, one per player, strength 2 for majority of its role. Same placement conditions as normal follower. All tied majorities get full points. Return after scoring. It may attach to legal roles under later version-specific rules. No double-counting piece on multi-branch tiles.
- Sixth seat supported by expansion component set; expand engine/UI/server separately with tests rather than silently allow six online.
- Tests: marked road 1/2 inns, marked city 2 cathedrals, repeated same tile counts, shield, incomplete across profiles, tie 1 big vs 2 normals; legal return & score on combined feature; gardens/inn-associated segment edge fixtures; six-color and player count invariants.

## Expansion 2 – classic
- 24 extra land tiles (wine, grain, cloth goods symbols, 20 tokens). Person closing city collects the matching tokens even if an opponent scores the city or it is unoccupied. Final majority in each goods category pays 10 per tied leader (confirm zero-token category handling from the rule examples/clarification, don't award an empty pool).
- Builder is a standalone special figure (strength 0): may be placed instead of ordinary meeple on newly placed road/city that already contains own follower. It remains if own follower stays, can be on a different tile in the same component. Extending its occupied feature on first part of turn grants exactly one extra full turn; may complete feature and return builder, then deploy again in the bonus turn, but no chain of third draw.
- Pig placed instead of standard meeple onto own occupied farm; adds nothing to majority. Final majority holder with its own pig gets 4 rather than 3 per adjacent complete distinct city, even shared majority. Other players' pigs don't affect points. If own farmers removed, pig returns.
- Follow actual printed tile geometry, including field mid-segments and bridges/tunnels as separate road groups.

## Expansion 2 – modern
- 24 land tiles including optional River tile, 20 tokens (chicken, grain, cloth). Tokens collected by completing city, independent of majority. Final goods majority ties get full reward of 10 per category; check clarified zero-token categories.
- Builder attaches when placing a traveler or knight, not a later standalone action. Must never stand without linked piece; if it's moved/removed, return builder. Extending its feature on a later turn moves builder to pending extra-turn area; after score, return it to reserve and play one more turn. No trigger from newly placed builder and no recursive double turn.
- Pig attaches when placing farmer. Completing a city with a shield triggers separate pig scoring after normal city scoring. Each pig yields 3 per completed city touching its field, not controlled by majority. Resolve from active player clockwise; return pig and optionally its linked farmer. Pig itself yields no final points. If linked piece removed, pig returns.
- Later FAQ: builder/pig can attach to large meeple of proper role, not special figures without that role; city cathedral doesn't increase goods count. Dragon/removal must return attachments as required; builders can't attach to mayors or messengers; bridges extending road can trigger builder (future module).

## Cross-version tests
1. Closing a city owned by opponent yields goods to closer, only feature points to majority holder; repeated same tile symbol deduplication follows explicit printed counts. Goods tied categories, absent goods, protected no double award from scoring.
2. Compare classic standalone builder placement vs modern attach, illegal new-placement trigger, later extension and completion; extra-turn, complete feature scoring and return before next decision; no chain; game-end exhausted pile; spectator/reconnect sees phase and active player consistently.
3. Compare classic final pig 4 per city (requires majority) vs modern shield-trigger 3 per adjacent complete city irrespective of majority. Test skip optional farmer return, multiple pigs tied or different fields, no shield city, pig with big follower, attachment ends on removal.
4. River I plus 2025 module gets expansion-specific river card only when river is enabled; verify unselected river cards stay outside both decks. Abbot/garden interactions and independent piece inventory.
5. Model observations identify version-specific flags and actions; no hidden tiles. Add transcript fixtures and seeded complete games on every implemented combination before marking the module playable.
