# 2025 #7 — Siege & Defense (draft, offline only)

Official [rulebook](https://cundco.de/media/e8/6b/5e/1759059142/CC_ERW_7_2025_rules_EN.pdf) pp. 1–8 and the publisher interaction FAQ are authoritative. Classical 2.1 lacks #7; the 2008 first-edition Catapult is a distinct dexterity expansion, not this implementation.

## Physical inventory audit

- Publisher [product page](https://cundco.de/en/carcassonne-7.-exp.-siege-defense-english/) confirms 18 individual land tiles, two double-sided fortress panels, 3 catapults, 12 ordinary figures (two each). A publicly posted [photo of the actual 4+ player physical set](https://boardgamegeek.com/image/9163867/carcassonne-siege-and-defense) shows all 18 cards and reverse fortress layout. Rulebook p1 shows the 2–3 side. Secondary [indexed physical inventory](https://carcassonne.explain.games/items/siege-and-defense?edition=Final) names A–Q and R for river.
- `data/tiles-siege-audit.js` transcribes candidate exterior edges, features, symbols and uncertain printed order from that photo using stable photo-index identifiers. These are **not playable tile definitions**. The 4×3 footprint features two 2×3 panels and matching river ports; the central fortress is one completed city for farms/pigs. Internal field/road connectivity, exact layout at panel seams, official catalog letter mapping, and ambiguous two-symbol ordering remain unverified; authoritative registry remains closed.
- The two sides have asymmetric row capacities (confirmed visually against rulebook p5): 2 players knights/travelers/monks = 4/4/4; 3 = 5/5/4; 4 = 6/6/5; 5–6 = 7/7/5. Only knight/traveler rows carry the dark extra square. The farmer stack has no cap.

## Implemented primitives (not yet a playable profile)

`src/engine/siege-rules.js`:
- Extra 2 normal meeples per player; defender rows and unrestricted farmer spaces store separate custody rather than ordinary board followers.
- After actual eligible ordinary/large role or Abbot placement, standard reserve can enter appropriate row; farmer chooses any stacked post. Caller must supply the actual authoritative placement, not arbitrary client data. Magic portal and civic specialties cannot trigger this action.
- Full row triggers separate counterattack scored BEFORE ordinary scoring; 3 points and return each defender incl farmer-stack, remove catapult. Final counterattack on all posts before final scoring.
- One/two icons resolve sequentially before tile placement, wildcard chooses post. Advance to empty catapult position; repeated icon triggers attack. Score defended players immediately; uncovered board-followers are chosen clockwise starting with active player, with only corresponding roles, including big/Abbot. Civic specialties exempt; no fortress defender targeted by dragon, portal or fairy. Removed board follower cleans linked specials and fairy, returns supply and any Joust emblem. Score/return defender custody only once.
- Local tests cover rows/seat capacities, unlimited farmer stacking, supply, ordered draw, wildcard, clockwise losses, exemptions, big follower, emblem return, final counterattack.

## Integration order / training gates

1. Confirm all card rotations, symbols, field partitions and road endings from higher-resolution physical references; map IDs to catalog A–R and hand off to UI. Validate each physical manifest, then full 12-cell fortress geometry and source/lake placement (River optional). First bend must go away from fortress; combine River with the double river and Joust board only after explicit setup fixture from official clarifications.
2. Add separate siege decision phases to ordinary and River draw, including discarded/drawn-card rules. When Jousts enabled resolve all icons and victims before prize. Integrate post options only after actual Step 2 figure; counter before normal scoring. Score fortress as completed city exactly once per connected field; pig bonus, tower range 12 cells, dragon path across fortress without consuming post pieces.
3. Save/replay and observation custody (no hidden land leak); enumerate 2–6 seats and prior module subsets for both River choices. Test full seeded games and targeted fixtures for every interaction. Until physical and rule interpretations signed off, keep all profiles fail-closed and **not training eligible**.

No artwork or photos added to repository. No `main`, Pages, or VPS changes.
