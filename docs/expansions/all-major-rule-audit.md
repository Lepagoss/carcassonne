# Major expansion mechanics audit: classic 2.1 / 2025

Authoritative sources: [publisher rule index](https://cundco.de/en/rules/cc-basegame-expansions); each entry below refers to the corresponding edition PDF, page ranges included. The [2025 combining FAQ](https://cundco.de/media/cc/c6/4c/1758720966/CC_expansions_FAQ.pdf?ts=1758720966) applies only to modern. Classic combination clauses appear in the older modules' last pages. This document paraphrases mechanics for engineering; do not commit scans, artwork, or original rulebook text. **Audit is not implementation.** Full physical tile manifest, illustrated placement exceptions, and combination-specific priority cases still require fixture-by-fixture verification. All modules remain disabled for online and training until tested. No main merge.

## Sequential order and gates

1. Base: legacy version unchanged; official 2.1 + 3.0 discard impossible draw, final scoring, ties, feature ports.
2. [River I + Abbot](river-abbot.md). Mini-only variants first, then combinations.
3. [Inns + Traders (two editions)](inns-traders.md).
4. Expansion 3 through 10 below, one module at a time; each requires deterministic setup, legal-action, scoring, conservation, cross-expansion replay and full-game simulation fixtures before it can train bots. Each rule action has explicit actor/phase, score and piece deltas, chance visibility and stable IDs.

### 3. Classic — Princess & Dragon

[Rulebook](https://cundco.de/media/37/c7/21/1715104337/cc-2-1-3-exp-en.pdf?ts=1773928804), pp.1–6. 30 cards (6 volcano, 12 dragon, 6 princess, 6 portal), one neutral dragon and fairy.
- Volcanic tile places/moves dragon onto board, cannot place follower on it, fairy movement is possible. Earlier dragon-symbol draws are held outside active deck until first volcano, then returned and shuffled. This deck exception precedes ordinary impossible-card handling.
- On a dragon-symbol tile, place tile and optionally piece normally, then each player in clockwise order moves dragon by one orthogonal adjacent occupied cell. Maximum six steps, no repeat cell in that movement, stop for dead end; fairy tile forbidden. Entered cells lose eligible pieces to owners' supplies, not captured inventory. Attachment returns and protected locations use classic compatibility rules. Resolve normal scoring after dragon event.
- Princess extending an occupied city can eject any one knight; if ejection chosen, suppress ordinary follower, all special placements and fairy on that turn. Portal allows placement on any earlier unused incomplete legal feature; no placement on completed feature or occupied one, no portal for builder/pig/barn.
- Fairy can be moved to own figure when no placement/movement chosen; start-of-turn +1 if still attached, not repeated for builder extra turn, +3 when its feature scores even without majority; protects all pieces on the fairy's tile from dragon (not tower capture). Its physical tile remains when original follower returned; encode distinction between location and current beneficiary.
- Fixture: dragon before volcano, six moves in three-player alternating controllers, no revisits and protection, returning builder/pig when last eligible owner removed; princess blocks another role; portal legal remote feature; independent monk within city, road tunnel continuity without connecting farms; fairy bonus and double-turn exclusion.

### 3. Modern — Dragon & Fairy

[Rulebook](https://cundco.de/media/4c/6e/bc/1759058778/CC_ERW_3_2025_rules_EN.pdf?ts=1759058778), pp.1–8.
- 26 land cards; double source and double lake only when River enabled. River becomes two open ends from source, regular lake can close either, double lake is last. Dragon assigned to hoard, oriented toward adjacent visible meeple if possible, otherwise any adjacent occupied tile. Remove five random ordinary cards during setup as instructed. No follower on dragon hoard; special double-lake river half has permitted normal follower.
- Dragon symbol acts before placing drawn card. If neutral piece present, perform two straight-line traversals; each goes until last occupied cell along current direction, removing eligible meeples, then active actor chooses valid orientation. No arbitrary reorientation upon later follower placement. If dragon absent, ignore symbol.
- Fairy earned after normal scoring by active player completing a road/city without scoring on at least one such completion; assign to one own eligible piece; +3 when that piece's feature is scored (even no majority), +3 at final if still attached. Dragon entering fairy cell removes other eligible pieces, spares linked piece, terminates movement and is held by protected owner. At owner's next turn redeploy at chosen hoard then orient. Removal of protected follower clears fairy.
- Portal: eligible figure on unoccupied incomplete feature elsewhere; never hoard tile, castle/barn, watchman or fortress post per FAQ.
- Fixture: two opposed river ends, hoard/line-of-sight and gap, two movements before placement, fairy chase and later redeploy, hoard during held state, no-owner distinction, attachment protection.

### 4. Classic — Tower

[Rulebook](https://cundco.de/media/b3/fd/26/1715104332/cc-2-1-4-exp-en.pdf?ts=1773928804), pp.1–4. 18 foundation cards, 30 shared-at-setup floors distributed per seat count: 10/9/7/6/5 each for 2/3/4/5/6.
- After normal tile placement, select ordinary follower, floor on foundation/open tower anywhere, or follower capping open tower; or skip. Floor increases cardinal range from tower by height; capture at most one eligible piece incl own, gaps/towers don't stop range. Opponent piece held as prisoner, own returns immediately.
- Capping prevents additional floors until cap piece removed; the piece stays and earns no tower points. Mutual prisoners exchange immediately, owners select if choices; own-turn ransom at most the allowed rule action: pay 3 score to captor, cannot go below zero, recovered follower available immediately.
- Classic permission matrix: big follower may cap; abbot/wagon/mayor cannot cap; ordinary, large, abbot, wagon, mayor, bridge follower capturable; builder/pig/barn, shepherd, protected Count/castle figures and neutral items exempt. Fairy doesn't protect from capture.
- Fixture: height2 across gap, no diagonal, capped tower, exchange choices and score transfer, insufficient ransom, interaction with dragon/bridges.

### 4. Modern — Towers & Thieves

[Rulebook](https://cundco.de/media/40/61/3b/1759058680/CC_ERW_4_2025_rules_EN.pdf?ts=1759058680), pp.1–6. 13 cards incl optional river foundation, five dedicated tower cards, 20 floor pool.
- Foundation placement obligatorily adds one floor if available; follower action may deploy ordinary watchman on tower if just-placed land cell in its cardinal height-range. Existing watchman replaced and returned, displaced opponent +2. Gap cells count, own replacement no opponent award. No big/special roles watchmen.
- Thief symbol resolves before placement: empty towers grow up to five floors from pool, active chooses recipients if scarce. With no watchmen, thief card becomes pending stolen card; discard previous pending one, draw tower card if any, otherwise normal card. With watchmen, score each by current thief printed value plus pending stolen value, return all watchmen, discard pending stolen, place current card. Final scores 5 per watchman plus pending stolen reward per watchman. Guard chained draws until a legal actual card.
- Fixture: no towers/no watchmen, stolen card replacement, limited floors, watchman capture vs replacement difference, final pending reward, pre-prize thief ordering.

### 5. Classic — Abbey & Mayor

[Rulebook](https://cundco.de/media/3a/d6/82/1715104334/cc-2-1-5-exp-en.pdf?ts=1773928804), pp.1–6. 12 land cards, personal abbey, mayor, wagon, barn.
- Abbey instead of draw fills orthogonally surrounded empty cell, seals neighboring edges without joining their features, acts like monastery; optional monk and normal scoring. Personal reserve tracked separately.
- Mayor only placed on unoccupied city, majority weight number of shields; a city with zero shields and only zero-strength mayors scores nobody. Other normal majority/ties stand.
- Barn instead of follower at newly created four-field corners; no prior barn in connected field. Immediately farm scoring 3 per completed city and return all farmers. If pre-existing barn field later joins farmer field, connected farmers score 1 per completed city and return in scoring phase; barn remains. Barn final each scores 4 per adjacent completed city, shared barns each full. Pig increments farm scoring where applicable; castles add point as old rules specify.
- Wagon strength1 on road/city/monastery/abbey, never farm; after completion choose return or move to unoccupied incomplete feature on same/orthogonal/diagonal tile relative to wagon location. Multiple wagons clockwise from current player. Verify target after earlier wagon moves.
- Fixture: wildcard hole; mayor comparison 0/1/3 shields and big follower; barn initial vs merged reward and multi-barn; wagon legal relocation and order, role/capture matrix.

### 5. Modern — Messengers & Mayors

[Rulebook](https://cundco.de/media/77/0e/dc/1759058891/CC_ERW_5_2025_rules_EN.pdf?ts=1759058891), pp.1–8. 12 land incl optional river, each player personal town hall, mayor, messenger and scarecrow.
- Town hall substitutes for draw, can fit at any adjacent cell, closes touching edges without joining fields or contributing points to road/city or monastery/garden. Newly placed hall causes neighboring mayors to return without triggering. Mandatory remaining halls at end until no player can place, skipping others.
- Mayor weight0, can enter occupied city; ordinary knight cannot enter an occupied feature. Four orthogonal neighbors around mayor's cell trigger optional swap opponent's standard figure for own available standard piece, then mayor returned regardless. If already four neighbors when placed, resolve immediately. Multiple mayors in actor-clockwise order; mayor may score unopposed per modern rule rather than classic's zero-strength special case. Not a knight.
- Scarecrow may enter occupied field, weight0 while standing. Four-neighbor trigger: replace by own standard farmer, lay down (weight1, farmer), or return. Multiple in active-clockwise order. A standard farmer cannot enter occupied scarecrow field. Lying scarecrow counts farmer for scoring; standing weight0.
- Messenger enters unoccupied road, normal strength1. After completed road score, may move to incomplete road ending at same local junction, or incomplete city at road end, even occupied; otherwise return. City completion returns it. Junction excludes cities/fields/halls; modern circus/acrobats added by FAQ. Multiple messengers clockwise.
- Fixture: hall closing but not scoring as tile, townhall ending phase; mayor exact role vs strength, zero-only score, occupied placement, swap then return, hall suppression, scarecrow state types, messenger remote target via graph endpoint.

### 6. Classic — Count, King & Robber

[Rulebook](https://cundco.de/media/fd/e0/c4/1715104327/cc-2-1-6-exp-en.pdf?ts=1773928804), pp.1–6. Submodules: 12 River II cards, 2 composite city panels (each 2x3 cells), Count, 5 shrine cards, 5 other land cards, King/Robber markers. Separate start choices: standard, River I, River II, combined River I+II (official allows with one source/lake), Count city with/without flags. **River II with Count city prohibited by rulebook**; don't generate invalid training cases. Combined River I+II currently unimplemented.
- River II: source, first fork, then two open ends; never connect the two branches or same-direction bend; volcano-lake last can't take piece, grants another ordinary turn. Inn/dragon/pigsty symbols active only with relevant modules. Count city panels align to six-cell grid each.
- Count: completing feature that scores opponent and not active actor grants optional one reserve follower in matching city district and optional Count shift. Before completed feature scoring, non-current players then active may release eligible followers from matching unblocked district, changing majority; Count-blocked district cannot release. At game end market deployment to fields in order; other district pieces do not score. Count city feature counts for farm/barn scoring. Protected from dragon/capture/portals.
- King/Robber: completer of longest finished city/road gets marker independent of owner; only strict size record changes, final one point per completed city/road (no multiplier from inns/cathedrals; count city special, castles excluded).
- Shrines: monastery-like but no multiple adjacent opposite religious sites per placement rule. Monk/heretic duel if positions adjacent; first completed wins full 9 and other returns no score; simultaneous completion both full; unresolved final partial scoring normal. Abbey/shrine/vineyard interaction.
- Fixture: fork starts, both valid ends and combined deck cardinality, invalid Count+RiverII, district response order, Count blockage, majorities after mobilization, king size vs score, record ties, shrine simultaneous.

### 6. Modern — Jousts & Crests

[Rulebook](https://cundco.de/media/67/27/d3/1759058750/CC_ERW_6_2025_rules_EN.pdf?ts=1759058750), pp.1–8 and [FAQ charts](https://cundco.de/media/cc/c6/4c/1758720966/CC_expansions_FAQ.pdf?ts=1758720966), pp.10–11.
- Nine land incl optional river, twelve prizes, six-cell tournament panel, crown, each player's five hidden emblem values 0/1/2/3/5. Without River panel replaces D; with River panel inserted before first bend (ensure away from panel), crown initialized according to setup chart. Divide deck into sequential stacks according to player count and number of added land cards; prizes on top of later stacks, excess final prizes. The official chart must be encoded exactly from illustrated starting crown symbols; don't guess.
- Continuing own traveler/knight/farmer's feature permits nominating one by secret unused emblem in tile-placement phase; no majority requirement; field nominee constrained by surrounding cell count. Removing/moving nominee returns emblem. Town halls and specialist roles excluded per FAQ; prize/tournament card nomination exceptions.
- Empty active land stack triggers tournament in crown category. Actor clockwise selects/reveals eligible own emblem; value = emblem + road/city unique tile count or farmer neighborhood count (if eight surrounding cells, include outer sixteen). Top two (three for five+ seats) draw prizes in rank then clockwise order; if tied group exceeds available prizes none of tied get one. Sole first keeps revealed emblem for statue, others discard. Unassigned prizes routed to last stack; rotate crown then next stack.
- On next turn draw/reveal land card, resolve any draw triggers, place held prize first, optionally attach won emblem face down on statue, then ordinary card, no ordinary follower on prize. Final tournament and prize-only turns finish before scoring; each emblem on statue scores 3 per shield in its city even unfinished; multiple emblems each count; hidden values never read by other players/bots before reveal.
- Fixture: per-seat/total-card schedule chart, no nominees, tie rank vs limited prizes, hidden emblems and mixed info sets, removed nominee, double-turn restrictions, town hall timing, endgame prize placement.

### 7. Modern only — Siege & Defence

[Rulebook](https://cundco.de/media/e8/6b/5e/1759059142/CC_ERW_7_2025_rules_EN.pdf?ts=1759059142), pp.1–8. 18 land incl river, two 6-cell fortress panels with side picked by seat count, three neutral catapults, two additional ordinary followers per player.
- Fortress start replacement; source plus lake cap when River off; source and separate river pile if on. First river bend extends away. Other fortress/panel combinations require explicit setup fixture from official texts, not an invented placement priority.
- Three post roles: traveler, knight, monk/abbot. After placing corresponding role can invest another available normal follower in post row, farmer can invest in stack on any post's marked farmer cell. Row capacity depends on seat-count printed marks; farmer stack unlimited. Fill last row space triggers counterattack before usual scoring, 3 per invested normal piece to each owner, clear all invested and catapult. Final counterattacks at all posts regardless row fullness, before regular final scoring. Fortress counts as completed city for qualifying farm/pig.
- Draw siege icon before card placement: place catapult on corresponding post; question icon active choice; two icons left-to-right. Existing catapult causes attack: all invested pieces earn 3/return and catapult removed; each player without any invested piece at attacked post must choose and return one matching role on board if any, clockwise. Specialists excluded by role-specific FAQ; nominated removed returns emblem. 
- Fixture: posts for 2–6, simultaneous icon order, uncovered/covered defense, counterattack vs attack timing, standard vs specialist exemption, source/lake without River, dragon/fortress passage and protected defenders.

### 8. Classic — Bridges, Castles & Bazaars

[Rulebook](https://cundco.de/media/06/8f/b0/1715104334/cc-2-1-8-exp-en.pdf?ts=1773928804), pp.1–6. 12 cards incl eight bazaars, twelve bridges/castles. Per player 3 of each at 2–4, 2 at 5–6.
- One bridge on newly placed or neighboring tile, opposite field-only ends (no diagonal), can allow otherwise-invalid road→field join, bridge must repair mismatch same turn; successive adjacent bridges allowed. Road topology overlay separate from underlying farms/cities; normal road point contribution. Legal follower on bridge of new card.
- Small completed city exactly two tile segments with follower owner may instead overlay castle, defers 4 points. Castle earns value of first subsequent completed feature in six-cell neighborhood including castle's cells (even empty), mandatory, owner can score same normal feature too; if several simultaneous features scoring order choice, chain adjacent castles resolves once. Return follower after scoring; empty castle stays; unfinished castle at end zero; fields value castle 4 instead of 3.
- Bazaar after normal turn draws/reveals equal to player count; skip if insufficient deck. Sequential one-card auction: left player selects & bids, one clockwise bid/pass each eligible, chooser buys from highest bidder or sells to highest bidder using score transfer; if only chooser bid score fee leaves system. Negatives allowed. Winner removed from auction; last gets final free card. In buyer order place auction cards, no recursive bazaar, then original clockwise sequence. Classic builder extra turn after auction; dragon on auction placement immediate.
- Fixture: bridge repairs mismatch and adjacent overlay, castle six-cell boundary, multiple score/chain and farm bonus, tower/dragon protection, negative bids and public choices, no recursive auction, builder timing.

### 8. Modern — Castles & Bridges

[Rulebook](https://cundco.de/media/cf/b0/0d/1759059133/CC_ERW_8_2025_rules_EN.pdf?ts=1759059133), pp.1–8. 16 cards incl optional river, common pool six barns, six castles, twelve bridges. **One building max per turn** (bridge or castle or barn).
- Bridge only on newly played tile with two opposite field edges when connecting open road, mandatory overlay for this alternative placement. Adjacent bridges may not touch. A completed road scores +3 per bridge as unit instead of ordinary point; if underlying same road crosses its own bridge, also count ordinary road tile. Final bridge unit 1; FAQ inns interaction needs explicit scoring precedence fixture, not silent stacking.
- Castle optional over just-completed exactly two-city-segment city if not blocked by specialist; convert existing ordinary knight to maiden, no city score; actor may place ordinary maiden if empty. On later turn instead of any placement/abbot withdrawal retrieve own maiden and score 1 for it plus 1 per knight/maiden on board regardless owner. Cannot retrieve maiden created that turn. Castle city still contributes regular farm 3. Maidens protected from dragon; no fairy/portal.
- Barn optional at new fourth all-field corner junction on field containing own unbarned farmer. Move that farmer onto barn immediately, score in phase3 one per farmer of every color boardwide including barn occupants. Each barn scores once, farms and barn farmers remain normal final majority. Not old eviction or 4 points per city. No direct placement or move between barns. Specialist eligibility per FAQ.
- Fixture: limited pool, one building constraint, bridge nonadjacency + scoring, no castle on city connected to hall, specialist prohibition, maiden retrieval choice, barn score and role filter, pig/fairy/emblem detachments, no building from prize placement.

### 9. Classic — Hills & Sheep

[Rulebook](https://cundco.de/media/98/e3/12/1715104334/cc-2-1-9-exp-en.pdf?ts=1773928804), pp.1–6. 18 cards, shepherd special figure, bag 16 sheep tokens (4×1,5×2,5×3,2×4), two wolves.
- Shepherd can coexist with farmer (both directions), not another shepherd at placement; draw token immediately. Own field extension after follower phase permits grow vs score flock. Wolf clears merged flock and all shepherds, scores nobody, returns tokens; cashout all participating shepherd owners earn total sheep each, no majority. Any fully enclosed field automatically resolves flock, no final sheep points.
- Hill card consumes one unrevealed normal tile under itself before placement. Hill follower breaks tie only among tied majority; no score increase otherwise. Hidden covered card never visible to bot. Vineyards award +3 per adjacent vineyard to completed monastery only, no unfinished bonus; abbot early recall or garden not eligible in classic. Shrine and abbey combination noted.
- Fixture: occupied farm, shepherd attach restrictions, pool conservation, wolf/cashout merged, automatic enclosure, final zero, hill hidden draw and tie, vineyard completed vs early return.

### 9. Modern — Sheep & Shepherds

[Rulebook](https://cundco.de/media/65/10/dd/1759059301/CC_ERW_9_2025_rules_EN.pdf?ts=1759059301), pp.1–6. 19 cards incl river-geese, same bag composition. Shepherd is now meeple.
- Can enter occupied field excluding other shepherd; farmer cannot enter field with shepherd. Immediate token draw on placement; extending own shepherd's field in placement phase chooses growth or later cashout. Fully enclosed field must cash out after placement per official timing. Merged sheep owner payouts and wolf loss as above; no final sheep.
- Geese: +1 per depicted tile in shepherd's cell/neighborhood when active shepherd owner cashes out; other participants get only sheep, number of birds on tile irrelevant. Vineyards +3 adjacent to scoring monastery OR garden with monk/abbot, including normal early abbot scoring, but none during final scoring. Hills removed from modern module.
- Fixture: occupied vs reverse prohibition, draw timing before follower, wolf then redeploy allowed, active-only goose reward, modern garden/early recall versus classic, FAQ on dragon removal only that shepherd's tokens and portal.

### 10. Classic — Under the Big Top

[Rulebook](https://cundco.de/media/97/84/b1/1715104337/cc-2-1-10-exp-en.pdf?ts=1773928804), pp.1–6. 20 cards (12 circus, eight acrobat), hidden 16 animal tokens, ringmasters.
- Circus site after completed-feature scoring reveals previous token, pays its value per eligible piece in nine-cell ring without removing them, discards token, places next hidden token/tent. First placement only sets up, final last circus before final normal scoring. Classical shepherd/builder/pig/barn exempt; eligible special figure table.
- Acrobat placement on own site or existing orthogonal/diagonal neighbor instead of follower; only ordinary pieces, maximum 3 mixed owner. Completed pyramid waits; on any later turn instead of piece action, any actor can score a complete pyramid (even if no own participant), each participant 5 per piece then returns. Final incomplete acrobat pieces each 5.
- Ringmaster ordinary role/strength except acrobat; on feature completion or final adds 2 per circus or acrobat card itself or neighborhood independent of majority. Circus/acrobat sites close roads/partition fields. Old fairy protects all acrobats on one tile, tower can capture chosen acrobat, classic bridge on acrobat only if vacant.
- Fixture: score order removes normal follower before circus pay; hidden random token; pyramid early/public vs final incomplete; old zero-own scoring allowed; ringmaster bonuses after barn; tower/dragon/bridge interactions.

### 10. Modern — Circus & Artists

[Rulebook](https://cundco.de/media/f3/33/8b/1759059311/CC_ERW_10_2025_rules_EN.pdf?ts=1759059311), pp.1–6. 20 cards incl one river circus, two extra standard followers/player, ringmistress, performance token pool 1×1,4×3,5×4,3×5,2×6,1×7.
- After ordinary scoring on new circus card place new hidden performance and move tent then reveal old token, pay each eligible meeple nearby without return. Final last performance before other final scoring. Modern shepherd/watchman eligible; fortress posts, maidens/barn-occupants excluded, builder/pig weight zero not meeple. 
- Standard acrobat placement and 3-piece formation as above. Later scoring requires active owner participates; cannot simultaneously place new piece/retrieve abbot; score before usual features/tent. All acrobat pieces 5 in final even incomplete.
- Ringmistress strength1, +2 per circus/acrobat site in nine-cell neighborhood on normal feature scoring/final; not farmer/knight/traveler/monk in normal phase (farmer only in final). Role-specific restrictions apply. Modern bridges may coexist with occupied acrobat and circus, fairy protects only linked acrobat when dragon enters.
- Fixture: 2 new reserve pieces, performance counts by type, old/new acrobat ownership restriction, specialist role/eligibility and final ordering.

## Combination design gates

- Every allowed setup is a typed edition/profile, never a mixture of rules versions; classic optional submodules and starts have their own flags. 2.1 has no official refreshed #7. The earlier 2008 Catapult is a separate historical module not automatically part of the 2015 profile. Modern tower/dragon/tournament and fortress river mutations require exact ordered setup. Any physically/semantically ambiguous profile is listed as pending, not guessed legal.
- Source explicit exception for #6 classic River I+River II: catalog should add a distinct combined start profile using only one source/lake. Reject Count with River II. Until implementation, these remain design choices not playable.
- Modern FAQ provides concrete pair interaction table + tournament layout charts; transcribe into test fixtures by rule IDs and verify graphics for crown/fortress capacity and multi-cell boundary. Add a non-conflicting composition fixture for triples (#2+3+8 attachment removals; #5+6+7 draw/terminal timing; #3+4+10 neutral removals and scoring).
- Randomness and private data: classic hills cover card, sheep/drama/circus draw pools, modern secret emblems/prizes, staged decks. Bots receive information sets not server hidden sequence, and views filter player-private choices. Use common random scenarios in offline analysis; replays record only revealed events under appropriate authorization.
- Extension matrix cardinality grows beyond binary toggles because classic #6 has start/submodules and bazaar variation. Enumerate semantic legal variants, test deterministic setup and accepted moves for each implemented configuration, sample balanced curriculum rather than pretend every unchecked combination is correct. Keep classic and modern model checkpoints distinct or explicit edition-conditioned features.
- More mini-expansions beyond River/Abbot (Big Box official modules, promotional sets) are separate waves, version-specific rules at [official mini expansion index](https://cundco.de/en/rules/cc-mini-expansions). Do not combine standalone games and unofficial fan rules. Major modules plus River/Abbot are the first full target; other official minis can be cataloged after major acceptance.
