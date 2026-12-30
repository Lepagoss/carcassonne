# Experimental 2025 Dragon & Fairy double River
No deployment. No training. No claim of official interaction acceptance.

## Physical rules and implementation
Publisher [2025 Dragon & Fairy rules, pp. 1–3](https://cundco.de/media/4c/6e/bc/1759058778/CC_ERW_3_2025_rules_EN.pdf?ts=1773929081): replace the normal source with double source; shuffle the ordinary river lake into the middle; add double lake as last draw; choose either open river end until the ordinary lake is placed; flip the double lake to either face; each double card acts as two adjacent cells. Garden/farmer placement is on bend half only; dragon is placed and oriented on hoard half. Source city and monastery are represented on separate virtual cells. The two river branches track independent start-flow axis and previous bend. Footprints rotate atomically; the alternate lake face is an alias of the same physical cell, not a second copy.

The [Big Box 3.1 base rules p. 9](https://cundco.de/media/26/95/90/1773929268/CC_BigBox_3.1_rule.pdf?ts=1773929331) prohibit successive bends directly in the same direction or a bend back against source flow. Its general tile placement rule (p. 3) discards a tile that cannot match anywhere. The special case of a physically unplaceable mandatory double lake or a discarded ordinary lake in this two-tip setup has not been explicitly resolved in the publisher material checked. Accordingly, the implementation below is **provisional** rather than silently making a rule choice for an official profile.

## Fail-closed gate
- `createOfficialBaseGame` and `offlineProfile` reject Dragon+River by default.
- `experimentalDoubleRiver:true` deliberately enables an experimental fixture. `enumerateDoubleRiverCandidates` is separate from the 252 normal offline profiles and emits 36 candidate profiles. Training eligibility stays false.
- The provisional interpretation applies the ordinary discard rule to river draws, and explicitly records discarded endpoints and open ends on stack exhaustion. It never silently claims a lake was placed. No hidden-deck-dependent move pruning or changes to the published matching/bend constraints.
- Both physical cards are stored as two virtual cells with a shared card key. The flipped bend alias counts as the same card. Preview and actual action use the same atomic footprint, and cannot place a meeple on the hoard half.

## Verified testing
- 72 complete seeded matches across all 36 candidate profiles, including two to six players, 36 full replay checks, 864 paired hidden-removal invariance checks; both lake faces used (27/45), three ordinary river discards, no open ends in these full matches.
- 560 dedicated start trials (70 seeds x 8 module combinations): 252 flipped and 306 unflipped final lakes legally placed; two final-lake impossibility cases recorded, with 186 discarded virtual cells total. Reproducible: seed 19, random legal moves seeded identically, Dragon+River both without/with Abbot (masks 0/1). At failure the open tip was (1,-1) directed W; source axis N, last bend left. Both lake faces failed legal adjacency/bend checks. Under the trial fallback the double lake was discarded and the open end explicitly recorded.
- Profile digests distinguish all 288 normal plus candidate profiles. No training on any profile until independent physical and interaction acceptance, and no use of provisional fallback in ranked/official setups.

Next: independently verify double source field continuity, lake face geometry, and obtain an authoritative ruling for blocked mandatory river ends before removing the opt-in gate. Continue the numbered expansion branches without treating this gate as resolved.
