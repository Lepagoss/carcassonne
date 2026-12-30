# Expansion #3: experimental mechanics checkpoint

This is not a playable expansion and must not be added to the supported profiles, served online, or used for training yet.

## Implemented primitives
- Classic Princess & Dragon: six alternating movement decisions, no repeated cells or entry onto fairy tile, early termination, volcano relocation, delayed dragon draws before arrival, fairy assignment/start and scoring bonuses, optional princess removal targeting the connected city segment, remote portal placement on unoccupied incomplete features away from the dragon.
- 2025 Dragon & Fairy: hoard direction prioritizes contiguous lines containing followers, two straight runs and direction decisions, fairy protects its linked follower and associated special piece, other pieces returned, dragon held and returned by the fairy owner, private initial five-card removal and portal exclusion for hoards.
- Shared storage supports multiple followers and special pieces on separate features of a cell; legacy primary slot retained. Atomic multi-cell placement is a separate geometry primitive for double cards, not a new game action.
- Isolated fixtures cover both rule families, removal, bonus accounting, portal and princess targeting, plus multi-follower scoring. Full regression: 216 Traders, 160 Abbot and 200 Inns completed games, including replay checks.

## Required before playable profiles
1. Transcribe physical topology of each edition into separate manifests. Classic inventory: 30 physical cards; community tile table with distinct physical images can assist topology cross-checks, but verify against publisher rules and cards. 2025 inventory: 26 normal cards plus separate double source/lake cards as described by official rules; the community index does not yet have a complete normal tile table. Do not invent missing geometry or copy copyrighted tile artwork.
2. Connect draw/deferred/hidden-card accounting, explicit actor and decision phases, scoring and special-piece timing, portal and fairy eligibility, and multi-cell placement to the authoritative offline state and replay protocol (separate engine revision).
3. Audit interactions with River, Abbot, Inns, Traders, and all compatible combinations. Recheck rules for big meeples, builders/pigs, fairy assignment, final score, losing ownership and all deferred card cases.
4. Redact hidden draws in previews; validate UI and complete games across every profile and seat count. Keep training off until acceptance.

## Hidden information acceptance (2025)
The five face-down land cards removed during setup are private (see [publisher's 2025 rules, p. 1](https://cundco.de/media/4c/6e/bc/1759058778/CC_ERW_3_2025_rules_EN.pdf?ts=1773929081#page=1)). This is an integration risk, not an observed production leak: Dragon is not yet a playable profile.

- Separate privileged authoritative state/replay from an explicitly allowlisted observation; do not spread arbitrary state fields into the public object.
- The player may know the public unseen multiset, hidden-removal count and current land-deck length, not identities of the five cards or true post-removal per-type counts. Sample possible future draw orders from public information, with a separate seeded search RNG.
- Add a paired-state regression: identical public board, actor, current draw and public history, but differing hidden removed identities and compatible draw orders. Serialized observations, legal moves, previews and fixed-budget policy outputs must be identical under the same independent search seed. Existing deck-order invariance tests do not cover differing removal identities.
- Keep exact identities in authorized replay only. Never condition post-game analysis of a decision on hidden facts unavailable when it was made.
- Promote a trained policy only on independent held-out match blocks, rotating seats and reporting win rate separately per edition and combination; predictive calibration alone is insufficient.

## UX handoff
When the engine reports that a connected road already has a meeple, show an occupied-feature explanation and optionally highlight the connected road. A newly placed tile merging two previously occupied roads may contain both players' meeples through their existing pieces; neither player can add another to that road. Both tied majority holders score the full feature. This is a future UI handoff, not a game-rule change or live release.

Sources: publisher's [large expansion rules index](https://cundco.de/en/rules/cc-big-expansions), [classic tile inventory cross-check](https://wikicarpedia.com/car/The_Princess_and_The_Dragon#Tile_distribution), and [modern rule cross-check](https://wikicarpedia.com/car/Dragon_and_Fairy). 
