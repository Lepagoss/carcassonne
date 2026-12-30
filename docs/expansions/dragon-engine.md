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

Sources: publisher's [large expansion rules index](https://cundco.de/en/rules/cc-big-expansions), [classic tile inventory cross-check](https://wikicarpedia.com/car/The_Princess_and_The_Dragon#Tile_distribution), and [modern rule cross-check](https://wikicarpedia.com/car/Dragon_and_Fairy). 
