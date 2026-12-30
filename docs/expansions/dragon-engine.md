# Expansion #3: experimental mechanics checkpoint

Classic and modern without River are now playable in the experimental offline engine only. The 2025 double River profile is available only under explicit experimental opt-in and not admitted as a verified profile. Neither edition is approved for deployment or training.

## Implemented primitives
- Classic Princess & Dragon: six alternating movement decisions, no repeated cells or entry onto fairy tile, early termination, volcano relocation, delayed dragon draws before arrival, fairy assignment/start and scoring bonuses, optional princess removal targeting the connected city segment, remote portal placement on unoccupied incomplete features away from the dragon.
- 2025 Dragon & Fairy: hoard direction prioritizes contiguous lines containing followers, two straight runs and direction decisions, fairy protects its linked follower and associated special piece, other pieces returned, dragon held and returned by the fairy owner, private initial five-card removal and portal exclusion for hoards.
- Shared storage supports multiple followers and special pieces on separate features of a cell; legacy primary slot retained. Atomic multi-cell placement is a separate geometry primitive for double cards, not a new game action.
- Isolated fixtures cover both rule families, removal, bonus accounting, portal and princess targeting, plus multi-follower scoring. Full regression: 216 Traders, 160 Abbot and 200 Inns completed games, including replay checks.

## Required before playable profiles
1. Classic 30-card topology transcribed from the complete C2 physical inventory and checked against publisher symbol counts; independent geometry review still required. Modern: all 26 C31 normal tiles and both faces of the double lake have been visually inspected and transcribed as abstract topology. Double source/lake and field connectivity independently need review. Do not copy tile artwork.
2. Classic authoritative draw/deferral, actor-by-actor movement before scoring, portal/princess/fairy choices, scoring, and replay are implemented in offline v2.3. Modern normal-land draw interrupts, hidden removals, fairy timing, hoard choice and portal including attached special pieces are integrated; double River has a separate provisional implementation; see [double-river-engine.md](double-river-engine.md).
3. Audit interactions with River, Abbot, Inns, Traders, and all compatible combinations. Recheck rules for big meeples, builders/pigs, fairy assignment, final score, losing ownership and all deferred card cases.
4. Redact hidden draws in previews; validate UI and complete games across every profile and seat count. Keep training off until acceptance.

## Classic integration results
144 complete seeded classic Dragon games across all 72 Dragon-enabled profiles; 72 full replays, 8,035 dragon steps, 442 remote placements, 133 princess removals, 4,154 fairy assignments, 864 volcano placements. Regression checks cover card and follower conservation, previews, legal actors, and deck-order invariance. 216 distinct offline profiles total; all train-disabled.

## Modern without River integration results
108 complete seeded games on all 36 non-River profiles, 36 full replays, 2,133 orientation decisions, 77 dragon returns, 1,238 fairy assignments, 350 remote placements, 29 portal-attached specials, 646 hoards, 124 pig decisions. 1,178 paired real-profile positions with different hidden removals produced identical observations, previews and sampled worlds. 252 ordinary offline profiles plus 36 explicitly provisional double River profiles; all training-disabled. A literal draw triggers dragon movement before checking a blocked tile; the unplaceable-symbol edge case awaits independent official ruling.

## Modern double River provisional results
72 complete games over 36 opt-in Dragon+River profiles, 36 full replays, 864 paired hidden-information checks. 560 river-only start trials with both lake faces: 558 ordinary closed results; in two trials the final double lake could not be legally placed. General unplaceable-card fallback is implemented only in this experimental opt-in and records open river ends. No claim of official acceptance.

## Hidden information acceptance (2025)
The five face-down land cards removed during setup are private (see [publisher's 2025 rules, p. 1](https://cundco.de/media/4c/6e/bc/1759058778/CC_ERW_3_2025_rules_EN.pdf?ts=1773929081#page=1)). This is an integration risk, not an observed production leak: Dragon is not yet a playable profile.

- Separate privileged authoritative state/replay from an explicitly allowlisted observation; do not spread arbitrary state fields into the public object.
- The player may know the public unseen multiset, hidden-removal count and current land-deck length, not identities of the five cards or true post-removal per-type counts. Sample possible future draw orders from public information, with a separate seeded search RNG.
- Add a paired-state regression: identical public board, actor, current draw and public history, but differing hidden removed identities and compatible draw orders. Serialized observations, legal moves, previews and fixed-budget policy outputs must be identical under the same independent search seed. A synthetic paired-state fixture now passes in `tests/official-observation.test.mjs`, covering different removals, observations, legal placements/meeple options, previews and fixed-seed sampled-policy outputs. Now also repeated on real modern non-River profiles; real trained policy output still requires independent acceptance before training promotion.
- Keep exact identities in authorized replay only. Never condition post-game analysis of a decision on hidden facts unavailable when it was made.
- Promote a trained policy only on independent held-out match blocks, rotating seats and reporting win rate separately per edition and combination; predictive calibration alone is insufficient.

## UX handoff
When the engine reports that a connected road already has a meeple, show an occupied-feature explanation and optionally highlight the connected road. A newly placed tile merging two previously occupied roads may contain both players' meeples through their existing pieces; neither player can add another to that road. Both tied majority holders score the full feature. This is a future UI handoff, not a game-rule change or live release.

Sources: publisher's [large expansion rules index](https://cundco.de/en/rules/cc-big-expansions), [classic tile inventory cross-check](https://wikicarpedia.com/car/The_Princess_and_The_Dragon#Tile_distribution), and [modern rule cross-check](https://wikicarpedia.com/car/Dragon_and_Fairy). 
