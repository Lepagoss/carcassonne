# Expansion implementation checkpoint (experimental only)

**Do not deploy, merge into main, or train across unsupported profiles.** This branch is an offline work-in-progress, not a feature release. The live game and its current rated matches must stay on the previous engine.

## Implemented code and tests
- Official base rules (both editions): discard unplaceable tile permanently, exact card conservation; 96 complete matches and forced-discard cases.
- Classic River I: twelve distinct data-only cards from Big Box 2.1 page 22, positional river-tip and alternating bend tracking, road/city/field topology; 96 full game fixtures. Verify the river bend edge cases and physical road/field junctions separately before training.
- Modern River I: rechecked enlarged 3.1 official tile table p.22; source road over the headwater separates three fields, lake monastery retained. Updated river bend constraints (3.1 p.9 forbids consecutive same-direction bends and turning against source flow), added explicit fixtures. 192 combined classic/modern full River matches passed; independent geometry review still required before training.
- Abbot in both editions: eight garden variants from both official tile inventories, independent Abbot supply, monastery/garden placement, optional retrieval instead of placement, final/completion scoring, piece conservation. 160 full matches over both editions, with and without River, and explicit return/scoring tests. Garden and abbot remain experimental with unverified modern River. 
- Separate v2 offline session: deterministic replay, hidden deck redaction, previews no longer draw hidden future cards, eight baseline profile replay tests. Old experimental saves without an engine revision are rejected to prevent silently replaying different rules. Online v1 session remains unchanged; do not use v2 on server or ranked matches.
- Draft picker includes combined classic rivers as an explicit setup. GitHub Actions run 52746400024 verified real Chromium/Playwright browser smoke and all prior engine tests.
- Inns & Cathedrals #1: both tile manifests (18 classic; 23 normal + 1 optional modern river), independent large meeple strength/return, completed inn/cathedral scoring and edition-specific final scoring, special stubs / roundabout, six-player offline setup. 200 complete seeded games on all 40 expansion-enabled profiles (2 editions × 4 River/Abbot combinations × 5 seat counts), 40 full replays, 530 large-piece placements.
- Traders & Builders #2: both 24-card manifests, goods ownership/final majority, classic standalone and modern attached special pieces, single double-turn, modern pig choice queue and classic final farm bonus, optional river card, independent piece inventories. 216 complete seeded games on all 72 expansion-2-enabled profiles, 72 full replays, 780 builders placed, 862 pigs, 282 pig choices, 272 goods.
- 144 distinct offline profiles including all combinations of the first four modules, with six seats only when Inns is on. SHA-256 profile/manifest/engine identity; training gate remains false until independent geometry and interaction review.

- Classic Princess & Dragon #3: 29 types / 30 land cards, six-step actor decisions, deferral, portal, princess, fairy and scoring connected to authoritative offline game/session. 144 complete games on 72 classic profiles, 72 full replays, 8,035 dragon steps. **216 total offline profiles**, all training-disabled. Modern Dragon & Fairy: exact 26 normal cards integrated; 108 complete seeded games on 36 non-River profiles, 36 full replays, 1,178 hidden-removal paired checks. **252 total offline profiles**, all training-disabled; double River implemented provisionally as a separate opt-in: 72 complete games, 36 replays, 864 hidden-information paired checks, 560 setup trials (2 final-lake placement failures recorded as open ends; official ruling pending). **36 provisional profiles**, 288 total including candidates; none eligible for training. See [dragon-engine.md](dragon-engine.md).

- Tower #4 isolated mechanics: classic floor supplies, range/capture, self-capture, reciprocal prisoner choice and ransom; 2025 shared floor growth, watchman replacement, thief rewards, stolen tile and replacement stack, final watchman scoring. Both fixture sets pass, and all 18 classic and 18 modern physical cards (including separate tower stack and river card) are transcribed and geometry/value fixtures pass. Classic Tower now connected to authoritative turn/decision logic: 144 complete games on 144 new profiles, 144 replays, 2,051 captures, 675 ransoms. **396 ordinary experimental profiles** plus 36 provisional double-river candidates. Modern Tower connected with separate private tower stack, thief/guard/growth decisions and final scoring; 144 full matches, 144 replays, 621 hidden-removal and 626 tower-order pairs. Mandatory foundation can appear with zero shared floors (31 observed; six targeted reproductions); explicit provisional opt-in only. 144 modern Tower candidates plus 36 prior double River candidates = **576 total** including 180 provisional; 396 ordinary experimental. See [tower-engine.md](tower-engine.md). Dragon double River [CI green](https://github.com/Lepagoss/carcassonne/actions/runs/52761193266); modern no-River [CI green](https://github.com/Lepagoss/carcassonne/actions/runs/52760637193).

- #5 civic rule primitives added for both editions, including personal-card placement, mayor strengths, barn scoring, wagon transfers, modern mayor/scarecrow choices and explicit messenger endpoint destinations. Isolated fixtures pass. Both 12-card manifests plus six personal tiles per box are transcribed, with topology, rotations, explicit road ends and two-shield scoring fixtures. Independent geometry audit, full authoritative integration, role interactions and profile promotion remain pending; see [civic-engine.md](civic-engine.md).


- #5 classic Abbey & Mayor: authoritative before-draw personal tile choice, final-round opt-in, regular mayor/wagon and portal placement, scored-wagon movement decisions, barn corner and field scoring, UID-aware fairy and tower interactions, and Abbey-side goods closure integrated. 288 new provisional profile identities across earlier-module subsets and legal seat counts; 288 complete matches and 288 complete replays passed; 1,082 personal choices including 573 mandatory final Abbeys, 855 Barnes, 2,191 mayors, 1,976 wagons, 831 transfer choices and 656 moves. [CI green](https://github.com/Lepagoss/carcassonne/actions/runs/52769573831). The 2024 final Abbey clarification is reported in the annotated C2 FAQ and remains provisional pending direct publisher verification. See [civic-engine.md](civic-engine.md).


- #5 modern Messengers & Mayors: authoritative staged land placement, enclosure choices before follower action, immediate newly deployed mayor/scarecrow activation, mandatory final Town Hall turns, Messenger road/city continuation and explicit endpoints on all earlier compatible road tiles, correct UID-linked attachments and Town Hall goods/monastery rules. 288 additional provisional candidate identities; 12 full smoke games and replays plus the all-modules six-player test and phase-specific fixtures passed. Full matrix completed following a destination-filter correction. **1,152 profiles including 756 provisional**; no training approval.


- #5 2025 matrix exposed Messenger transfer onto a dragon hoard (exact profile 105, seed 13). Regression fixed and reproduced successfully; first 72 non-Dragon profiles unaffected, the remaining 216 full profiles and replays passed following the correction (288/288 overall); corrected [CI green](https://github.com/Lepagoss/carcassonne/actions/runs/52771821157). The related classic Wagon dragon-tile filter also has a regression fixture.
- #6 rule primitives: King/Robber records, Count district reservations/releases, shrine challenges, Jousts setup charts (all 50 rows), ranking/ties, nominations and statue bonus tested in isolation. Draft abstract inventory covers all 43 ordinary-size physical cards, including 12 prizes and optional River cards; the two large boards have exterior-only footprints. Inventory/geometry invariants pass; no #6 registered tiles or playable profile yet; [rules and next steps](count-jousts.md).

- #6 partial classic King & Robber: five land cards; authoritative record ownership from every new completion, including unclaimed features, ties and final bonuses; public state, preview, deterministic replay and explicit partial-mode identity. 576 new provisional candidate identities; initial smoke/legacy tests and all 576 complete games/replays in [CI green](https://github.com/Lepagoss/carcassonne/actions/runs/52775285215). Full classic #6 and modern #6 still fail closed.

- #6 partial classic Cultists and combined King/Robber + Cultists: authoritative shrine placement restrictions, adjacency challenges, complete/tie/loss/return pipeline, four piece types, portal and wagon reoccupation, Abbey interaction and unresolved final scoring. Targeted phase tests and 16 complete matches/replays (including all enabled earlier modules) passed. 1,152 additional provisional candidates; full 1,152-game/replay [CI matrix green](https://github.com/Lepagoss/carcassonne/actions/runs/52775866119). River II, Count city and modern #6 remain disabled.

- #6 River II, classic and combined River I+II: authoritative fork, two tips and legal edge/bend checks, no-meeple volcanic lake and same-player normal turn, optional Inn and pigsty (farmer scoring including Barn-triggered scoring, not barn final multiplier). Strict 600 setup trials expose 109 blocked cases; explicit provisional fallback completed 600 starts with 25 unfinished rivers, 16 full games/replays and targeted scoring tests pass. Full 2,304-case matrix configured; do not train. Count city and modern #6 still disabled.

- #6 Count-city draft: 12-cell abstract footprint with explicit setup-only graph links; closed core, external city fragments and entrance roads/field sectors. Isolated clockwise completed-feature release queue with exact UID/target custody, explicit simultaneous-feature order, final market circulation. Both fixture sets pass; actual session integration and independent physical audit remain pending.

- #6 Count authoritative partial mode: 12-cell flagged/flagless setup, distinct optional King/Robber and Cultists modules, staged clockwise releases and entry, final market, exterior portal/dragon/tower, public observation/replay. 24 complete games/replays and targeted phases passed, 1,152 provisional profile identities, full sharded matrix configured. Abbey/Barn interaction and independent physical review not yet enabled.

- #6 Count + Abbey & Mayor: market releases on barn-triggered fields, Count entry after barn scoring, Mayor/Wagon transfer, final market into barn (one-point farmer return) and setup corner restriction. 24 complete games/replays and targeted phases passed, 1,152 additional candidate identities, full sharded matrix configured. Classic #6 submodules and legal start types now have experimental engine paths; independent geometry/rule sign-off and full CI remain pending.

- Classic #6 full profile-specific CI: 6,336 games and replays across King/Robber, Cultists, River II, Count and Count+Civic matrices; all profile shards green. Independent rule/geometry review and preceding regression verify jobs separate.
- #6 modern Jousts: both large-board graphs defined, plain tournament board integrated with hidden nominations/reveal, prize stack/winners/redraw, statues, final prize turns, viewer redaction and session replay. Base, Abbot, Inns and Traders subsets (36 additional candidate identities) completed 36 games/replays, 462 nominations and 213 prize placements. Pig and bonus-turn interaction tests pass; no River/Dragon/Tower/Civic admission yet.
- [Expansion-conditioned bot curriculum](../expansion-bot-generalization.md) and tested covering-array planner: 12, 22, 42 abstract ten-toggle selections cover all 2-, 3-, 4-way tuples. Training gate stays fail-closed; all legal verified profiles require separate performance evaluation.

- Modern Jousts first-bend River insertion geometry tested for both tournament orientations/four directions, with exterior matching and outward continuation. Helper is isolated; next connect the authoritative River draw, choice/replay/nomination pipeline, then Dragon/Tower/Civic.

- Modern Jousts + single-tip River: 36 additional candidates, 36 complete seeded matches/replays, 36 tournament board insertions, zero blocked River draws in this matrix. Explicit choice/replay/nomination on the board, forced outward bend, one scoring phase for both. Double River/Dragon next; physical review and training remain gated.

## Next, in strict order
1. Modern River 3.1, preview redaction, manifest and profile tests implemented; independently audit geometry before promoting profiles.
2. Inns & Cathedrals (#1) implemented and tested offline; no training enablement yet. Audit all new segment topology against source diagrams, including junctions, fields, multiple inns, cathedrals and closed road stubs.
3. Traders & Builders (#2) implemented and tested offline over all first-four-module combinations. Independent physical topology and cross-module rule review follows before training promotion; old pre-v2.2 experimental saves are intentionally rejected.
4. #3 classic and modern without River integrated offline; modern double River implemented as opt-in only, with exact reproducible open-end cases awaiting a publisher ruling (see [double-river-engine.md](double-river-engine.md)). Proceed #4 through #10 one at a time; carry forward this gate and do not treat provisional profiles as official or training-ready. Then proceed #4 through #10 one at a time (classic #7 belongs to earlier edition; add historical profile separately). Add all legal subsets and interaction fixtures as modules finish.
5. Official minis/standalone card packs are a separate wave. Catalog and implement each with edition-specific rules and declared compatibility; do not invent cross-expansion rules where publisher explicitly leaves them undefined. See [official mini index](https://cundco.de/en/rules/cc-mini-expansions).
6. When profiles pass exact rule/manifest acceptance, run independent seeded self-play by edition, combination and seat count; only then train/evolve on those profiles. Do not mix in legacy checkpoint data without a documented transfer experiment. No production release without separate approval.

## Official mini-expansion catalog backlog
Publisher index, retrieved 2026-12-30; this is an inventory of listed families, not a claim of compatibility:
- Dutch Churches, Hansa, Four Seasons (Spring/Summer/Autumn/Winter), Wonders of Humanity, Drawbridges, Bets, Signposts, Gifts, Peasant Revolts, Cathedrals of Germany.
- River (including different River packs), Abbot, Labyrinth, Barber-Surgeons, Watchtower, Fruit-Bearing Trees, Festival, Castles in Germany, Halflings.
- The seven numbered minis: Flying Machines, Messengers, Ferries, Gold Mines, Mage & Witch, Robbers, Crop Circles; some overlap modern numbered expansions by name but not rules.
- Land Surveyors, Houses, Besiegers/Cathars, Wind Roses, School, King and Robber, Count of Carcassonne, Tunnel, Darmstadt. Earlier-only modules need a separate historical edition profile and compatibility review; duplicate modules inside a large expansion may not be enabled twice.
- Anniversary and special edition modules: inspect official base-game index (20th and 25th anniversary), distinguish independent base games from actual expansions. [25th Anniversary Edition](https://cundco.de/en/carcassonne-25-years-anniversary-edition-english/) includes the named mini-expansion **The Pixel Fountains**; catalog separately and verify compatibility, not a third default edition.
- Distinguish publisher-validated combinations from those allowed at players' discretion without official interaction guidance (see [Summer rules](https://cundco.de/media/a5/d0/34/1743156024/Der%20Sommer%20Regel.pdf?ts=1743156024#page=1)); do not silently mark the latter training-eligible.

- Modern Jousts + Dragon/Fairy: 72 more candidate identities, 72 completed seeded matches/replays (including double River); dragon symbol before prize, private held card, immediate emblem return on removal, fairy protection/return, portal to prize, dual-tip board insertion. Four discarded River cards in this matrix (provisional blocked draw fallback), no unresolved open ends. Geometry and hidden-five stack interpretation remain provisional; 0 new training-eligible profiles. Next: Tower/Thieves then Civic.

- Modern Jousts + Towers/Thieves: 144 additional candidates, 144 seeded games/replays, 513 watchmen, 1,271 thefts, 69 growth decisions, 19 provisional empty-floor fallbacks. Hidden tower replacement and prize order tested; all 72 River setups inserted the six-cell board. No production or training admission. Next: Civic.

- Modern Jousts + Messengers/Mayors: all 288 further candidate profiles completed full seeded matches/replays in six shards (827 halls, 479 mandatory, 1,923 enclosures, 698 messenger transfers), bringing #6 modern to 576 tested candidate identities. Prize precedes hall, empty-stack hall option, nomination returns on mayor replacement, prize enclosure/transfer before normal draw. 26 provisional empty foundation cases, 0 training-eligible profiles. Expansion #7 is next; no classic 2.1 #7.

- #7 2025 Siege & Defense: physical audit of 18 cards and both 2–3/4+ fortress sides, capacity correction (monks have no dark extra square), isolated authoritative post/attack/counter-attack/victim primitives tested. Full board/feature and icon order audit plus turn integration pending, no playable or training candidate admitted.

- #7 2025 Siege & Defense: full-resolution photo sources, corrected all 18 abstract card geometries and icon orders, 12-cell fortress setup with source/lake and six linked farm sectors. 432/432 local full seeded matches/replays across all base/Abbot/Inns/Traders/Tower/Civic and single River or Dragon (no combined double-source) candidates; 14,066 defender investments/returns and 5,153 victim decisions. No unresolved River tips. Joust and double-source composition next, no training or production.

- #7 Siege + double-source River and Jousts: 432 further complete seeded games/replays, all 288 tournament board insertions, 15,145 defenders, 5,734 victim choices; 135 River discards and 3 open ends (provisional). Total 864 tested #7 profiles. No-River Joust+Siege remains blocked by ambiguous dual starting landscape; zero training admission and no main/VPS updates. Next: #8 classic and modern.

- #8 both editions: isolated bridge alternatives and score units, classic castle owner/six-cell payout/chain, modern castle/maiden and barn farmer custody/score, linked pig/fairy/nomination rules and classic Bazaar auction custody/negative bid transfers tested. C1 topology evidence, corrected C2 catalog and partial 2025 physical observations only; full manifest and authoritative turn pipeline pending, zero playable/training candidates.

- #8 candidate manifests complete: viewed all 11 corrected C2 and 16 C31 lettered physical images, transcribed their abstract topology into data/tiles-buildings.js (28 physical cards, 27 faces, 108 rotation/port checks green). Independent topology review and authoritative turn pipeline pending; no playable/training profile yet.

- #8 bridge-only sandbox: physical alias registry, legal alternatives and atomic supply/board/follower placement, actual road scoring, public remaining-card accounting and replay. All 32 full games/replays (2 editions, 2–5 players, Abbot/Traders subsets), 340 bridges and explicit builder/adjacent-placement fixtures. No official profile/training admission; modern castle/barn stage next.

- #8 2025 complete bridge/castle/maiden/barn turn in standard-start experiment (base/Abbot/Traders, 2–5 seats): 16/16 full games/replays, 192 bridges, 96 castles, 90 barns, 83 maiden placements and 87 redemptions. Public options, supply/physical-card conservation, preview and save/replay; all other interactions and training remain gated. Classic castle owner and Bazaar game flow next.

- #8 classic standard-start experiment (base/Abbot/Traders, 2–5 seats): 16/16 full games/replays, 148 bridges, 18 castles, 96 auctions and 458 bids. Authoritative owner decisions and later-turn castle payout, farm scoring, reserved Bazaar cards, German publisher turn order and builder continuations; explicit provisional castle cap/chain and unplaceable-award rules remain. Both editions #8 have limited offline gameplay, not training or production profiles.

- #8 plus Inns/Cathedrals: 40/40 additional full games/replays (2–6 seats, both editions, Abbot/Traders subsets), 436 bridges, 141 castles, 118 barns, 124 auctions. Classic Inn road doubles bridge as a physical tile; 2025 bridge units remain fixed at 3 separately. 72 full standard-start profiles total, no admission for production/training. Single River next.

- #8 plus single River: 72/72 additional full games/replays (32 without Inns, 40 with Inns); all river tips terminated, 776 bridges, 247 castles, 216 barns and 220 auctions. Optional C31 river card MBP and actual bridge-over-lake terminal aliases checked. Total 144 distinct playable offline candidate identities across both editions, all first-four-module subsets and legal seats; 144 full games/replays (plus 32 separate bridge-only sandbox games). All remain provisional/training-ineligible. Next: Dragon/Fairy and Towers, then other prior modules (Count city and Siege/Joust special starts), and the no-bidding Bazaar variant.

- #8 + #3 (classic Princess/Dragon with or without single River; 2025 Dragon/Fairy without River): 108/108 full seeded matches and exact session replays across all applicable first-four-module subsets/seats. 4,832 Dragon decisions, 1,120 bridges, 267 castles, 182 barns, 475 auctions, 59 protected-barn observations. Added castle fairy custody, modern barn protection, actual Dragon-aware Bazaar draw, public-preview equality. Modern double River next; no training or production.

- #8 + #3 modern double River: 36/36 additional full seeded games/replays, 432 bridges, 216 castles, 205 barns, 926 Dragon decisions. Targeted atomic bridge over double-lake hoard half and second-half barn scored after orientation; optional MBP River inventory exactly once. 10 provisional River discards/virtual cells and one unresolved open end. Total 144 #8+Dragon identities, 288 #8 identities with/without Dragon. Next: Towers/Thieves; no training or production.

- #8 + #4 Towers/Thieves: 288/288 additional full games/replays (both editions, all first-four-module combinations, with/without Dragon, single/double River, 2–6 seats). 3,104 bridges, 911 castles, 758 barns, 942 auctions, 1,652 captures, 587 ransoms and 62 growth decisions; six provisional River discards, no open tips, 33 provisional empty-floor foundations. 576 full #8 candidates through Towers. Next: Abbey/Mayor and Messengers/Mayors; training and production remain gated.

- #8 + #5 Abbey/Mayor and Messengers/Mayors: staged bridge and building pipeline, castle-wagon fief relocation, Barn/castle scores, Abbey closure and bazaar-builder choice, scarecrow barn and pig reuse. 576/576 complete local matches/replays; 24/24 shards complete, zero failures; eight high-complexity representative rechecks passed after targeted fixes. All 576 new identities provisional/training-ineligible. Continue matrix and #6 interactions next.

- #8 classic no-bidding Bazaar variation: explicit draft mode, immediate known-card placement before next chooser, preserved interrupt and replay custody; 11 complete representative games/replays pass, 576 distinct draft profiles remain training-ineligible. Full matrix CI prepared. Next: #6 interactions.

- #8 + classic #6 (Count, King/Robber, Cultists, River II and Count-city): 116/116 sampled auction games/replays and 16/16 no-bidding draft games/replays; 12,672 distinct candidate keys across both Bazaar modes, full matrix CI on dedicated branch. King excludes castle conversion; Count release precedes conversion; five provisional open River-II end observations. All remain training-ineligible. Next: modern Jousts/Siege.

- #8 + modern #6 Jousts and #7 Siege: 224/224 representative seeded games and exact replay; 2,688 bridges, 1,344 castles, 937 barns, 322 nominated-farmer moves to barns, 2,279 nominations, 1,467 siege victims, 3,444 investments; 15 provisional River discards and no open tips. 1,440 candidate identities, full CI matrix; no training or production. Next: #9 sheep/hills/geese/vineyards.

- #9 both editions: tested isolated shepherd bag/custody, merged wolf/cashout, public redaction, authority stage order, modern same-turn wolf redeploy, geese/vineyards, hidden hill card/tie, explicit city-edge seam topology (classic offset union versus modern centered separation). Six physical C2 cards and four 2025 rulebook example faces abstracted; complete atlas, game/session integration and independent review remain open. No playable/training profile. Ordinary engine 30-game/2,130-move regression passed.

- #9 full candidate physical manifest: all 16 C2 and 18 C3.1 catalogue groups individually viewed; split L variants separately identified. 37 cards/35 distinct faces, 140 rotation and all edge/port/count checks passed. C2 8 hills/8 vineyards/2 monasteries; 2025 9 normal geese/8 vineyards/1 monastery/1 optional geese River. Independent review, authoritative turn integration and full combination tests pending; no training/production.

- #9 standard-start experimental full game (base/Abbot, both editions): 32/32 seeded matches and exact session replays, 16 profile digests, 467 shepherd placements, 333 grow/223 herd choices, 126 wolves, 52 goose points, 116 hidden covered hills and one naked last hill, 74 Abbot recalls. Actual completed-vineyard and early-recall fixtures pass. No training/production; single River and Inns next.

- #9 + single River/Inns and Abbot: 88/88 full games/replays on corrected final manifest (32 prior base, 56 new profiles, total 72 candidates through #1), 1,312 shepherd placements, 1,030 grow/607 herd, 355 wolves, 141 goose points, 326 covered hills, 4 naked last hills, 243 recalls. All river tips terminated. Explicit MSHR physical inventory and six-player big follower/hill tiebreak tested. Decorative highwaymen F are not gardens; C2 E sole garden, no modern #9 garden. Training remains gated. Next Traders/Builders.

- #9 + Traders & Builders: 72/72 seeded games/replays, all 72 early-module combinations in both editions; staged trigger, bonus continuation, goods/pig scoring and pig/shepherd distinction. 144 total #9 candidate identities through #2; no training/production. Next #3.


- #9 + #3 Dragon/Fairy: 144/144 full seeded matches and exact session replays across both editions, all earlier-module subsets and legal seats including modern double River; 51,064 decisions, 2,683 shepherds, 292 dragon-removed shepherds, 34 fairy repels, 53 portal shepherds. All 160 prior #9 regression games green after shared scoring refactor. Three provisional River discards, no unresolved tips; 288 candidate identities through #3, none training-eligible. Next #4 Towers.


- #9 + #4 Towers/Thieves: 88 sampled complete games/replays, 421 captures, 683 watchmen, 238 ransoms. 288 further candidate profiles (576 total through #4); full matrix queued locally and configured in CI. Seven provisional River discards, no open tips, 24 depleted-floor fallbacks. No training or production. Next: Civic #5.


- #9 + #5 Abbey/Mayor and Messengers/Mayors: 48 complete sampled matches/replays in completed shards; 185 personal tiles, 135 enclosures and 121 transfers, plus targeted barn/scarecrow/hall/civic activation. 576 further candidates (1,152 through #5), full CI matrix configured, training/production gated. Next classic Count and modern Jousts.


- #9 + classic #6 Count, Cultists, King/Robber, River II: 20 complete sampled seeded matches and exact replays in completed shards; 6,336 candidate profiles, targeted fork restoration/volcanic continuation, full CI matrix configured. Four provisional discarded River cards in completed shards. Count/own sheep points precedence remains provisional. Next modern Jousts.


- #9 + modern #6 Jousts/Crests: 16 complete sampled seeded matches and exact replays in completed shards, 140 nominations, 68 prizes, 69 reveals, 4 River board insertions. Targeted prize does not grow/herd shepherds; 576 additional candidate profiles, full CI configured. No training or production. Next Siege.


- #9 + modern #7 Siege: 12 sampled complete seeded games/replays in completed shards, 296 defender investments, 143 victim decisions. 864 further candidate identities and full CI. Shepherd immune to siege attack and cannot trigger defender investment, targeted tested. Next #8. No training or production.


- #9 + #8 Buildings: 16 complete sampled matches/replays in completed standard shards, 181 bridges, 62 castles, 25 barns, 24 auctions; 2 additional draft games and targeted hill/bridge custody. 1,152 standard and 576 draft profiles, full CI configured. Corrected Joust additional-land chart for #9; complex #6–7 samples and CI next. No training or production.


- #10 Circus/Artists: isolated rule primitives and full candidate physical inventory (40 cards, 32 faces, 128 rotations) pass. Official modern 8 acrobat/11 ordinary circus/1 River distribution confirmed visually; the catalogue mistakenly labels two L circus faces as acrobats. Token custody, hidden values, audience, 3-figure pyramid, ringmaster neighborhood, edition-specific extra supply and final scoring order tested in isolation. No engine admission, no training or production. Continue #9 complex CI before integrating full #10 turn path.


- #9 + complex #8/6/7: 7 completed representative games/replays; full CI for both classic auction/draft Count starts (12,672 keys) and modern Joust/Siege (1,440 keys) configured, plus rerun of corrected #9 Joust/Siege chart. Total 24,768 enumerated provisional #9 candidate identities, not all tested yet. Count identity-only 6,336/6,336 green. No training or production; #10 isolated foundations complete and ordinary engine adapter in development.


- #10 base + Abbot/River/Inns: all 72 seeded games and exact replays on final ordinary adapter, 7,760 placements, 938 acrobats, 181 pyramids, 846 performances, 275 ringmasters, 556 hidden-value preview checks. Both editions, legal seats and all subsets; explicit profile gate, no training or production. Next Traders/Builders, then later expansions. Offline engine v2.23 rejects older provisional saves after previous tournament chart correction.


- #10 + #2 Traders/Builders: 72/72 additional seeded complete games/replays (9611 decisions, 296 pigs, 286 builders, 142 pig choices, 846 performances), targeted pig-return-before-performance and classic/modern ringmaster distinction pass. All 144 candidate identities through #2; no training or production. Next Dragon/Fairy.

- #10 + #3 Dragon/Fairy: 144/144 full games and exact replays through both editions and all early modules, 28,965 decisions, 429 pyramids, 1,636 performances, 2,599 acrobat fairy assignments, 366 portal acrobats. Targeted classic group/modern individual fairy custody and final bonus; legacy regression 30 games/2,130 moves green after null-action guard. 288 #10 candidate identities through #3. No training or production. Next Towers.

- #10 + #4 Towers: 288/288 further full games and exact replays, 52,332 decisions, 253 acrobat captures, 1,114 ransoms; classic and modern custody, watchmen and group fairy targeted fixtures pass. 576 #10 candidate identities through #4. No training or production. Next Civic.
- #9 + #4 Towers full local matrix subsequently completed 288/288, 96,499 decisions; earlier SHA unchanged.

- #10 + #5 Civic: 16 representative complete games/replays (4971 decisions), 576 additional candidate identities, full CI configured. Classic barn bonus and modern staged Circus follower custody targeted fixtures pass. 1,152 identities through #5; only 592 completed local games across milestones thus far. Next classic Count and modern Jousts. No training or production.

- #10 + classic #6 Count, King/Robber, Cultists and River II: 6,336 distinct candidate identities verified, representative complete games/replays and targeted ringmaster district custody. Full CI configured; Count/performance scoring order remains provisional. Corrected classic Barn special-option exclusivity discovered in full #5 testing. No training or production.
  Local sample final result: 26/26, including the corrected complex shard.

- #10 + modern #6 Jousts: 20/20 representative complete games/replays, 576 candidate identities. Correct tournament chart includes 19 Circus land cards; ringmistress nomination and prize-stage exclusivity verified. Full CI configured. No training or production. Next Siege.

- #10 + modern #7 Siege: 864 candidate identities, representative full matches/replays and targeted 11-meeple supply and defender exclusions. Full CI configured; independent combined supply and rule review remain required. No training or production. Next Buildings.
  Local sample final result: 16/16 (4729 decisions).

- #10 + #8 Buildings: 24/24 standard + 2/2 no-bidding representative games/replays (6209 decisions), 1152 standard and 576 draft identities. Targeted classic bridge/pyramid exclusion, modern coexistence, and ringmaster castle audience/score custody pass. Full CI configured; complex #6–8 and Sheep next. No training or production.

- #10 + #9 Sheep through #5: 1,152 additional candidate identities, staged follower exclusivity and classic/modern audience verified, full CI configured. Representative full matches/replays pass; complex #6–8 profiles with and without Sheep remain. No training or production.

- #10 + #5 Civic corrected full local matrix completed: 576/576 games and exact replays, 163,729 decisions, 7,746 acrobats, 1,514 pyramids, 7,190 performances, 820 barns. Includes reruns of three shards after the classic Barn/pig option fix.
- #10 + #9 through Civic: final local sample 26/26, including the last four complex six-player profiles; 7,830 decisions, 234 shepherds, 98 grow/73 herd choices.
- #10 complex integration: normalized union of all enumerated Circus profiles, with and without Sheep, has 49,536 distinct profile keys (24,768 each), including edition, start mode, seat count, classic Count settings and Bazaar variants. Selected endpoint games cover the eleven remaining complex groups. The automatic workflow tests endpoint games; the separate Circus complex full matrix workflow is partitioned into three dispatch groups with limited concurrency to avoid flooding shared CI. Full seeded validation of every candidate is pending, as are independent physical geometry and publisher rule ambiguities. No candidate is training-eligible or released. Historical Catapult and independent minis remain outside this matrix.

- Complex local endpoint result: 26/26 completed with exact replays, including both classic no-bid endpoints in both Count groups.

- Mini #1 Flying Machines: both Big Box catalogues visually audited, 16 physical faces total, 64 rotations, 192 directional targets and fair die mapping, occupied incomplete vs completed/empty/garden landing tested. Abstract manifests only; authoritative follower commitment/roll/landing stage, full gameplay and cross-pack interactions still pending. No new playable/training profile.

- Mini #1 Flying Machines + Abbot/River/Inns: all 72 seeded matches and exact session replays pass, including six seats, both Big Box editions. Authoritative committed dice stage, normal/large follower custody, occupied incomplete landing and empty-target failure; public observation redacts private RNG; preview cannot reveal future roll. Legacy regression and 1,152 prior profile identities unchanged. No production/training; Traders and later interactions next.

- Mini #1 + Traders/Builders: 72/72 additional seeded complete sessions/replays; targeted real multi-follower road landing with existing builder, optional classic decline and mandatory modern continuation, no builder/pig action with flight. First #2 matrix retry corrected a test-only choice when only the large follower was available. Further interactions still gated; no training or production.

- Mini #1 + Dragon/Fairy: 144/144 seeded games and exact replays, 26,451 decisions, 532 flights with 433 successful landings (92 occupied); 5,749 dragon decisions and 807 fairy choices. Corrected inherited ambiguous selection of untagged figure beside a UID-tagged flown follower; targeted both identity choices and single bonus. Provisional dragon/hoard landing exclusion and double-River still subject to official clarification. No training or production. Tower next.

- Mini #1 + Towers: 288/288 additional full games and exact session replays; targeted classic capture distinguishes flown UID versus untagged occupant and preserves ordinary prisoner custody. All earlier-only subsets and legal seats in both editions. No training or production. Civic next.

- Mini #1 + Abbey/Mayor and Messengers/Mayors: 576/576 full local seeded games/replays, including both editions, the 2025 staged follower choice and all early subsets. Actual mutually exclusive flight step and UID landing beside an occupied road verified. Explicit messenger endpoints for six continuous Flying roads. Still no training or production; next #6 Count/Joust and #7 Siege.

- Mini #1 + classic #6 Count, Cultists, King/Robber and River II: 20/20 representative complete seeded matches/replays, including both start alternatives, classic six-player civic games and Count release choices. Actual occupied shrine challenge and inaccessible core targeted checks pass. 6,336 candidate profiles, separate full matrix workflow with limited concurrency. Provisional shrine/Count and combination interpretation remain gated; no training or production.

- Mini #1 + modern #6 Jousts: 576 candidate profiles, targeted actual tournament chart threshold includes all eight additional land cards; prize placement rejects flight. Representative complete games/replays cover River insertion, dragon, towers and civic staged placement. Full matrix configured, no production or training.

- Mini #1 + 2025 Siege: 20/20 representative full sessions/replays, including Joust/River and complex six-player profiles. Actual nine ordinary followers, fortress landing prohibition, and provisional exclusive defender/flight choice verified. 864 additional candidate profiles, full CI configured. No production or training.

- Mini #1 + Buildings/Bridges/Bazaars: 28/28 standard +4/4 draft representative full games/replays, 7526 decisions, 105 flights, 248 bridges, 34 castles. Targeted actual bridge/flight in both editions and maiden exclusion pass. 1152 standard +576 draft candidate profiles, full CI configured. No production or training. Sheep next.

- Mini #1 + Sheep through Civic: 28/28 representative complete matches and exact session replays; flight and shepherd mutually exclusive in actual shared staged follower menu. Private covered hill card conservation and withheld flock options while flying. 1152 candidate profiles, full CI configured; no training or production. Circus next.

- Mini #1 + Circus through Civic: 28/28 representative full matches/replays, 6219 decisions, 9 classical ringmaster flights and 197 acrobats. Targeted classic normal-equivalent ringmaster and modern just-placed-tile restriction, separate UID and mutually exclusive acrobat placement pass. 1152 candidate profiles, full CI configured. Complex unions with other late modules pending; no training or production.

- Mini #1 complex unions: all 50/50 representative endpoint games passed exact replay (19282 decisions,192 flights,161 landings,288 shepherds,210 acrobats,512 defenders,378 Bazaar decisions). 99,072 normalized candidate keys, exhaustive verification not yet run. The separate manual full matrix workflow is configured with bounded concurrency. No production or training. Next: Mini #2, Messages.

- Mini #2 Messages foundations: both distinct eight-card inventories and score-marker/hidden draw kernel tested in isolation. Classic per-award split, other-player collision and reward chain versus modern single-marker/one-message rule; exact figure return and final consolidation. No authoritative session or training admission yet.

- Mini #2 Messages + early modules: 72/72 seeded sessions and exact replay through base, Abbot, River and Inns, including six players. Hidden message deck never enters public observation; targeted authoritative city completion/marker decision/reveal/extra turn in both editions. No training or production. Flying and Traders next.

- Mini #2 Messages + Flying: 72/72 additional seeded complete sessions and exact replay; targeted actual flight onto a monastery, ordinary road scoring, then card 8 return of the exact flown figure UID. Flight commitment, privacy and marker choice kept separate. Traders/Builders next; no training or production.

- Mini #2 Messages + Traders/Builders: 144/144 seeded complete games and exact replay, with or without Flying. 19,168 decisions, 366 messages, 229 pig decisions, 205 builder-turn observations. Actual three consecutive turns and persistent multi-owner score ledger verified. No production or training; Dragon/Fairy next.

- Mini #2 Messages + Dragon/Fairy: 288/288 seeded complete games and exact replay through earlier modules, with or without Flying/Traders and modern double River. 61,462 decisions, 1583 messages, 11,644 dragon decisions, 1810 fairy choices. The classical fairy award ledger and modern resumption after marker decisions tested; combined timing and card-8 fairy interpretation remain provisional. No production or training.

- Mini #2 Messages + modern Towers & Thieves: final corrected matrix 288/288 seeded complete games/exact session replay, 49,144 decisions, 937 messages, 1,665 watchman placements, 113 growth choices. Separate classic Tower gate: two-marker ransom payment allocation unspecified in official sources. No production or training.

- Mini #2 Messages + Civic: 864 candidate identities excluding classic Tower; final representative matrix 24/24 and exact replays, 5,928 decisions, 49 personal tiles, 33 transfers, 27 enclosures, 15 barn placements. Exact classic barn score allocation and modern standing/lying scarecrow, corrected card-8 individual pig/fairy final value. Full matrix configured and underway; no production or training.

- Mini #2 Messages + Civic full local matrix completed: 864/864 games and exact session replays, 258,801 decisions, 19,114 marker allocations, 3058 message cards, 3264 personal tiles, 2223 enclosures, 1689 transfers, 711 classical barns. No production or training; classic Tower payment still gated.

- Mini #2 Messages + classic #6 Count, Cultists, King/Robber and River II: 6336/6336 distinct candidate identities, excluding unresolved classic Tower. 12/12 representative seeded full matches and exact session replays, 1402 decisions, 9 Count entries, 7 releases and one market release. Targeted actual road score and marker allocation precede Count entry without double counting. Full matrix available through bounded manual dispatch; no production or training.

- Mini #2 Messages + modern Jousts: 1152 distinct candidate profiles and 18/18 representative complete seeded matches/exact replay. Actual final prize scores city, resolves marker/message and finalizes once. Full matrix configured; no production or training.

- Mini #2 Messages + modern Siege: 1728 distinct candidate profiles, 18/18 representative complete sessions and exact replay, 6235 decisions, 800 defender choices, 255 attack victims. Targeted attack awards survive victim interruption. Defence-post figures remain distinct from land knights, provisional. Full matrix configured, no production or training.

- Mini #2 Messages + modern Buildings: 1,152 distinct early-module candidates, 14/14 representative full sessions and exact replay, 4059 decisions, 24 castles, 4 barns, 25 maiden actions. Targeted maiden/barn score ledger and exact minority return. Full matrix configured, no production or training.

- Mini #2 Messages + classical Buildings no-payment Bazaar draft: 576 distinct early-module candidates, 15/15 representative complete matches/exact replay, 3041 decisions, 356 draft choices. Targeted queue isolation for host and award recipients. Classical payment auction and Tower remain gated. Full matrix configured, no production or training.

- Mini #2 Messages + Sheep: 1728 distinct early-module candidates, 18/18 representative games/exact session replay. Shared herd awards and exact minority shepherd return conserve all physical flock tokens and hide future draw order; no production or training.

- Mini #2 Messages + Circus: 1728 distinct early-module candidates, 18/18 representative complete games/replays, 5383 decisions, 900 allocations, 136 messages. Targeted performance/return/extra draw accounting. Full matrix configured; no production or training.

- Mini #3 Ferries foundation: both Big Box catalogues checked, 16 abstract faces, 216 rotated pair and graph split tests; first eligible ferry path search. No live game/training admission. Original standalone official rule resolves mandatory placement even without follower; combined timing pending tests.

- Mini #3 Ferries base adapter: 72 experimental identities, River/Abbot/Inns subsets; mandatory setup, optional nearest relocation, atomic actions, score-after-choice and complete replay. No production or model training.

- Mini #3 Ferries + Traders: targeted actual tile extension versus ferry-only builder trigger; no double turn from reposition alone. Offline profiles only, no production or model training.

- Mini #2 Messages complex through Sheep/Circus: 71,424 unique candidate identities across 25 groups, including the three Building groups previously sampled; 44/44 new endpoint matches/exact replay, 19,562 decisions. Full bounded manual matrix provided. Classical Tower and paid Bazaar remain gated; no training or production.

- Mini #3 Ferries + Flying/Messages (each alone or combined): 432/432 full seeded games and exact replay, 57,986 decisions; targeted flight→ferry relocation and ferry→score→message ordering in both editions. Cumulative branch includes previously verified Messages complex candidate matrix. No production or model training.

- Mini #3 Ferries + Dragon/Fairy: 576/576 complete seeded games/exact replays, 123,839 decisions; target verifies remote closure after ferry relocation, correct fairy assignment and no duplicate scoring. Both editions, modern double River, prior early minis. No production or training.

- Mini #3 Ferries + Tower: 864/864 complete matches and exact replays, 156,206 decisions, actual capture and modern watchman message-ledger ordering. Classic Tower + Messages remains gated; no production or training. Distributed learning plan recorded in docs/expansions/distributed-training.md, not activated.

- Mini #3 Ferries + Civic: 2,016 candidate identities, 21/21 endpoint games/exact replay and targeted modern messenger lake endpoint/mandatory ferry-stage case. Full local matrix in progress (756 complete); no production or training.

- Mini #3 Ferries + Classic Count: 19,008 distinct normalized candidates, 60/60 representative complete seeded matches and exact session replay. Targeted actual Robber record and Count entry after ferry placement, full manual test pending. No production or training.
