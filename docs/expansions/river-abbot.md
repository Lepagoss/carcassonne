# River I and Abbot — first mini module implementation checklist

Draft, no gameplay implementation yet. Identical core mechanisms in classic [2.1 supplement, last page](https://cundco.de/media/06/fa/39/1715104334/base-game-2-1-rules.pdf?ts=1773928788) and modern [3.0 supplement, last page](https://cundco.de/media/db/e5/fa/1715104325/cc-3-0-rules-supplemental.pdf?ts=1773928855). Preserve separate version manifests, particularly when adding other expansions.

## River I alone
- River consists of twelve special cards: one source, one lake, ten in the middle; set aside the regular start card. Source is placed at setup, middle ten shuffled, lake last. The 71 regular draw tiles remain in the subsequent pile (total board tiles 83 including source, assuming no discard).
- Use a separate river phase with water edge ports, exact land/road/city matching and field boundaries. Each placement extends the open river end; no repeated same-direction bend forming a U shape. Track river path direction and latest bend sign in the authoritative state, not just match four edge labels. Confirm any blocked river draw or special multi-end FAQ before supporting additional river packs.
- Players can place normal pieces on eligible features of river tiles but not water. Complete and score any normal features. Play passes normally between river placements; no extra turn at the end of river.
- In modern expansion combinations extra river cards belong to the separate river stack only when selected; Dragon & Fairy changes source/lake to multi-cell geometry; Jousts & Crests introduces tournament tile during river; Towers & Thieves may begin tower foundations on river. These are separate compatibility hooks; do not activate them from a mini-only game.

## Abbot
- One independent piece per player; gardens are data-defined scoring locations. Garden is exclusively an abbot placement; ordinary monastery accepts monk or abbot. All other occupancy and placement rules remain.
- Complete monastery/garden gives 9 and returns figure; partial monastery/garden score is 1 + adjacent occupied cells incl diagonals. At follower-placement phase choose either ordinary legal placement, abbot placement, skip, or withdraw existing own abbot and score partial location. Withdrawal is mutually exclusive with new piece placement; ordinary feature scoring still occurs in that turn.
- Abbots use own inventory, cannot declare fields/roads/cities. Invalid target rejected. If abbot has already returned due to scoring, no second return or score. Gardens simply decorative when Abbot disabled.

## Acceptance fixtures (both editions)
1. Standard start vs River I deck size, source not duplicated, lake last, correct active player after river phase and regular draw. Rotate all middle tile types and test forbidden adjacent water mismatch and bend combinations; ordinary land edges still checked. Verify independent RNG and public counts; no deck future leak.
2. Water splits fields; roads/bridges and north/east/west/south field ports audited for every printed tile. Fixture: two farms separated by river must not share points; city-touch deduplication preserved. River itself cannot hold a piece.
3. Garden 0/1/8 neighbors; same completed garden returns abbot exactly once; monk placement refused. Seven normal meeples plus one independent abbot. Withdrawal after four surrounding tiles yields five points and blocks simultaneous normal placement. Malformed commands, occupied garden/monastery, no reserve, wrong owner rejected.
4. Save/replay deterministic through river-to-main phase, then abbots; compatibility with both first large expansions. Run legal combinations 2–5 seats, then sixth only with expansion1. No legacy save schema mutation or online rollout.
5. Official base discard vs current legacy redraw version is inherited from framework; add conservation accounting for discarded cards before these modules count as eligible for bot training.
