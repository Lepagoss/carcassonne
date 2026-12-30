# Expansion roadmap — two official rulesets

**Development branch only.** Neither room creation, main, online deployment nor bot training switches to this prototype. The currently deployed base game and its saves remain untouched. The owner chose two separate official editions; classic is suggested default when the feature is eventually released.

## Source of truth and rule versions

- [Official rules index](https://cundco.de/en/rules/cc-basegame-expansions) has separate 2.1 (2015–2021) and 3.0/3.1 (2021 onwards) collections. [Publisher announcement](https://www.hans-im-glueck.de/en/?news=a-new-carcassonne-world) confirms revised expansions released September 2025.
- Classic ruleset: [2.1 base + supplements](https://cundco.de/media/06/fa/39/1715104334/base-game-2-1-rules.pdf?ts=1773928788); each classic expansion's corresponding 2.1 rule and combination clarifications. Modern ruleset: [3.0 base + supplements](https://cundco.de/media/db/e5/fa/1715104325/cc-3-0-rules-supplemental.pdf?ts=1773928855) + ten 2025 expansion rulebooks and [official multi-expansion FAQ](https://cundco.de/media/cc/c6/4c/1758720966/CC_expansions_FAQ.pdf?ts=1758720966). No silently combining versions.
- Existing deployed engine currently returns and reshuffles an unplaceable tile; both official base rulebooks instead discard a tile that cannot be placed and draw again. Preserve legacy v1 behavior for existing games/replays and previously trained checkpoints; implement the official discard as part of the new version, with explicit event and deck conservation test. This is a separate migration, not a bug fix on live rooms. Confirm equality on ordinary legal moves and document the expected statistical change for bot training.
- Current 2–5 player base remains; official sixth seat becomes available when expansion 1 supplies the extra color (only after UI/engine/server support is tested). No other unofficial rule toggles hidden in official profiles.
- **Not all mechanics have been audited at full tile/edge level.** Official English rulebooks and the modern FAQ have been downloaded and audited at textual-rule level; see [rule audit](all-major-rule-audit.md) and [source manifest](source-manifest.json). Physical card topology and cross-module cases remain to be verified before implementations become playable. No protected scans or copied card artwork are added.

## Catalog

| # | Classic 2.1 | Modern 2025 | Primary implementation concern |
|---|---|---|---|
| mini | River I | River I | Start phase, water edges, divided fields |
| mini | Abbot | Abbot | Garden locations, separate reserve and retrieval action |
| 1 | Inns & Cathedrals | Inns & Cathedrals | Majority strength and conditional scoring; classic uncompleted marked features score zero, modern ordinary final score |
| 2 | Traders & Builders | Traders & Builders | Goods, extra turn, pig; attachment/return lifecycle differs |
| 3 | Princess & Dragon | Dragon & Fairy | Moving neutral piece, protection, portals; old vs new mechanics separate |
| 4 | Tower | Towers & Thieves | Classic capture/ransom vs modern watchman/thief scoring |
| 5 | Abbey & Mayor | Messengers & Mayors | Different figures, personal tiles, alternate ending |
| 6 | Count, King & Robber | Jousts & Crests | Classic alternative starts/awards vs modern tournaments, staged draw |
| 7 | — (old Catapult belongs to earlier edition) | Siege & Defence | Fortress and defense interactions; text audited, geometry pending |
| 8 | Bridges, Castles & Bazaars | Castles & Bridges | Modified topology/overlay; auction vs new castle/barn mechanisms |
| 9 | Hills & Sheep | Sheep & Shepherds | Random sheep pool, cash out and revised field rules |
| 10 | Under the Big Top | Circus & Artists | Circus/pyramid special scoring and return actions |

The two mini expansions and 1,2 ship first in the development line. The official index has no 2.1 expansion 7; do not silently insert the 2008 edition Catapult into that profile. Later support additional official mini-expansions as version-specific manifests. Unknown editions, incompatible starts and unreviewed combinations must be denied, not improvised.

## UX – before creating a room

1. Choose edition (Classic or 2025). Changing it clears incompatible selections and requests confirmation if a draft has selected modules.
2. Select basics and numbered expansions with short rules summaries, enabled previews, status, approximate tile count once verified; optional preset Base / River & Abbot / Starter Box / custom.
3. Display selected start mode and player limit, settings from current room (timer, visibility, remaining tile list), ruleset summary/version, and availability/compatibility explanation. Classic River I, River II, combined River I+II, and Count city are separate draft start profiles; the combined rivers use one source and lake. Count city cannot be combined with rivers. Expansion 6 retains its submodules only after official interactions are checked.
4. Lock the normalized ruleset at room creation and show it on the join card, room preview, HUD, history and results. Matchmaking and Elo buckets must not compare different rulesets without a deliberate policy. No changes after the first move; invitees see all settings beforehand.
5. Planned modules can be explored in a draft UI, but cannot create a playable room. Release gate requires authoritative engine full tests and explicit user approval, no accidental deployment.

## Pure engine design

Separate a versioned catalog from engine implementation. Each expansion version owns tile definitions (shape/ports/features/tags), piece kinds (standard vs big vs specialist vs attachment), setup hooks, legal decision generators, event reducers, invariants, score hooks, and official source IDs. Engine derives one composition graph from selected edition + modules; hooks follow documented timing rather than arbitrary import order or UI conventions.

- Geometry cannot assume C/R/F only: add water edge while maintaining independent field segment ports; allow composite tiles and overlays, including roads crossing without connecting. Preserve the existing start D and 72-tile legacy configuration in replay readers.
- State with stable piece IDs and occupancy arrays, not exactly one meeple per tile; role, strength, support attachment, owner, location/feature and handling of neutral tokens distinct. Score events include immutable feature identity and owner deltas; no double scoring when a feature merges/completes.
- State machine supports draw, pre-placement events and chance, optional alternate draw tokens, tile placement, additional choices by current/other actors, meeple/attachment placements, scoring, extra turn and terminal. A legal action is tagged with a phase and revision; replay stores each accepted decision/chance result, not just one combined old-style move. Existing v1 adapter remains readable and playable.
- Decks and pools by type, explicit discard, river stack, sheep/other token draws; use authoritative seeded random source for tests. Public observers see only legitimately visible current tile, counts or public discard facts; private emblems and hidden score/tile information cannot leak in UI, API or bot inputs.
- For each module and pair/triple, declare supported/unsupported semantics, official references and regression fixture. Use an explicit compatibility matrix; do not blanket-enable merely because the box says combinable. In official FAQ the same figure may be a meeple but not a specific role, and special figures may have strength zero. Encoding role permissions is mandatory.

Source examples for [classic Inns](https://cundco.de/media/46/a4/fe/1715104333/cc-2-1-1-exp-en.pdf?ts=1773928804), [classic Traders](https://cundco.de/media/83/0d/e3/1715104336/cc-2-1-2-exp-en.pdf?ts=1773928804), [2025 Inns](https://cundco.de/media/4a/71/bb/1759057873/CC_ERW_1_2025_rules_EN.pdf?ts=1759057873), [2025 Traders](https://cundco.de/media/0d/dd/f6/1759057910/CC_ERW_2_2025_rules_EN.pdf?ts=1773929081), [2025 Dragon](https://cundco.de/media/4c/6e/bc/1759058778/CC_ERW_3_2025_rules_EN.pdf?ts=1773929081), [2025 Towers](https://cundco.de/media/40/61/3b/1759058680/CC_ERW_4_2025_rules_EN.pdf?ts=1773929081). All others are linked at the official index.

## Branch policy

- `expansions/rules-framework`: typed catalog, pure selection contract, curriculum plan.
- `expansions/lobby-picker`: draft-only UI, no real room API calls.
- `expansions/river-abbot`: independent first mini-module rules and fixtures.
- `expansions/inns-traders`: separate first large-module design and fixtures.
- Next modules independent branches after common contract is agreed. No merge to main, Pages update or VPS rollout until owner gives explicit permission. PRs may target the development framework branch if desired.
