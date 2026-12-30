# Bot and post-game analysis: proposed approach

Status (2026-12-30): research and temporary local experiments only. No bot implementation or server rollout is implied. Local/unrated practice first. Keep rules in the existing pure engine; coordinate any UI integration with its maintainer.

## Algorithm

Carcassonne is a stochastic perfect-public-state placement game: the current drawn tile, board, players and known type counts are public; the future order is not. Comparing it to poker is useful for chance decisions, not hidden opponent hands or bluffing. Enumerating all future placements and tile draws is impractical.

1. Enumerate legal placements and all legal meeple/no-meeple options using the public engine API. Score actions using points secured, approximate end-game score, meeple reserve and opponent benefit. Never reimplement rules in the bot.
2. Keep a configurable shortlist (initially 8–16), preserve some exploration of other legal moves. Tune weights and shortlist against measured game results.
3. For harder play, sample future orders from the **public** remaining tile multiset; use chance-aware Monte Carlo Tree Search (UCT/progressive widening), with a deterministic seeded RNG in tests. Future simulated decisions must see only their currently drawn tile and public state, not the sampled future order. Use short rollouts with a heuristic endpoint initially, then extend within the compute budget. For 3–5 players choose each player's own utility relative to opponents, not a two-player minimax assumption.
4. Return best-so-far under a hard time budget, with a legal fallback. Run in a browser Web Worker on the player's device, not on the shared small VPS. The first target for stronger play is a configurable 1–3 s budget; measure on representative mobile devices before promising responsiveness.
5. For completed games, reconstruct the position, public counts and tile visible on that turn from the accepted replay. Never inspect a hidden future draw sequence to score an earlier move. Show estimated value, top alternatives, and uncertainty rather than calling a sampled result an exact optimal move. Deep analysis is optional, local, and cancelable.

## Measurements on the existing engine

Exploratory local measurements (not a reproducible formal benchmark yet):
- Three seeded games (17, 61, 97) at 25 placed tiles: 69 / 114 / 211 legal tile+meeple actions, 4–6 ms enumeration, 37–126 ms full preview. Branching varies substantially.
- 20 random full rollouts (different game stages) took roughly 0.49–0.98 s total, or 25–49 ms per rollout on the test machine.
- A simple greedy heuristic (confirmed points + 0.8 times estimated pending score, plus a bounded reserve-meeple value, maximizing score difference) won 8/8 games against a uniformly random opponent, alternating seats across four seeds (17, 61, 97, 131). Mean margin about 90 points; median move time 89 ms, 95th percentile 445 ms. This is only an exploratory baseline against a weak opponent; it does not establish human strength or validate a future search implementation.

## Implementation and validation gates

- Pure `src/ai/` modules for public observation, candidate estimation, seeded search and a worker adapter; no dependence on DOM, live session or authoritative deck. Do not mutate input states.
- Test legal decisions, no-meeple and no-playable-tile cases, 2–5 players, and identical public positions with different hidden deck orders (same seed/budget must produce same decision). Verify worker cancellation and fallback.
- Reproducible benchmark: paired seeds, swapped seats, at least 50 paired games against random and greedy baselines, report win/tie rates and score margin, p50/p95 move latency, timeouts and memory. Add tiers only after a stronger search reliably beats the simpler baseline under a stated budget.
- First integration: separate practice mode, unranked, no production server search and no disruption to online game flows. After that, offline post-game analysis using the same evaluator.

## Prior work

- [Playing Carcassonne with Monte Carlo Tree Search (2020)](https://arxiv.org/abs/2009.12974): reported strong results for MCTS vs Star2.5 in the authors' experimental setup.
- [Evolution of UCT on Carcassonne (2021)](https://arxiv.org/abs/2112.09697): further UCT variants; useful as research, not a measured result for this engine.
