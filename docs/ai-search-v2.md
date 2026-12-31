# Experimental AI search v2 (offline only)

Status: not integrated with the UI or production. This small base-game prototype follows the existing public engine API, no new dependencies. It does not claim optimal play. Official expansion and special-decision adapters remain disabled until their correctness tests are complete.

## Implemented
- Enumerates base-game tile placements and all legal meeple/no-meeple options; retains legal fallback under a wall-clock budget. Exact public unknown tile counts are sampled without replacement. Same seeded scenarios for competing root alternatives; equal completed sample counts inside every comparison round. No real future-deck order enters the bot.
- Root sequential-halving racing with optional training Gumbel exploration and a uniform-budget ablation, using own-seat utility in simulations. This is **root search with bounded rollouts**, not yet a full chance-node MCTS tree. A PUCT exploration utility is present for the next implementation. Geometric features use public getFeatureInfo: open ends, near-complete objects and contested ownership.
- Vanilla JS MLP and phase/player-count-conditioned gated value inference for our existing 48-feature checkpoints; optional value/policy callbacks. Inference parity independently checked against the actual privately saved PyTorch weight exports; weights themselves are NOT included in this repository. No claims that such models improve playing strength until paired arena.
- Seeded playout-cap randomization and bounded policy surprise weights for the future training coordinator. These utilities are not yet wired to running Colab/Kaggle jobs.

## Primary research and decisions
- [Carcassonne MCTS](https://arxiv.org/abs/2009.12974): domain-specific MCTS baseline, compare to simple heuristic.
- [Evolution strategy for UCT in Carcassonne](https://arxiv.org/abs/2112.09697): motivates tuning exploration and search hyperparameters in addition to the current heuristic weights, once a search arena is available.
- [Gumbel AlphaZero / MuZero, ICLR 2022](https://openreview.net/pdf?id=bERaNdoegnO): motivates root sampling without replacement and successive halving under small simulation budgets. Our implementation is an inspired simpler version, not a reproduction or mathematical policy-improvement guarantee.
- [KataGo efficient self-play](https://arxiv.org/abs/1902.10565) and [methods](https://github.com/lightvector/KataGo/blob/master/docs/KataGoMethods.md): motivates sparse deep searches, auxiliary targets, priority by surprise and reuse of training data. No claim of KataGo's reported speedup here.
- [OpenSpiel multiplayer MCTS](https://github.com/google-deepmind/open_spiel/blob/master/open_spiel/algorithms/mcts.h): motivates chance outcomes by public probabilities and per-seat vector payoffs. Full chance-aware PUCT remains future work.

## Run small checks
```sh
node tests/search-v2-smoke.mjs
node tests/value-inference-smoke.mjs
```
Node 22+ or an ES-module-capable runtime as used by the repository. No package install. These are isolated functional checks; not a full rule suite, browser test, or strength benchmark. Existing long-running CPU training and server unaffected.

## Next milestones
1. Freeze independent heldout seeds, benchmark uniform, racing, search-only, MLP+search, gated+search and evolved heuristics under equal wall-clock and fixed-simulation budgets. Swap seats and balance opponents. Report win rate (ties shared), paired confidence intervals, point differential, p50/p95 latency, legal failures and fallback rates. Do not select based on heldout test. Do not call classifier accuracy a win rate.
2. Expand to full explicit decision/chance-node tree, PUCT with vector backup, progressive widening, policy prior and public-state hashes; compare against racing.
3. Learn action-ranking policies from sparse deep search / paired rollouts with independent future tile orders; maintain diverse opponent league, include different stages. Optimize search budget based on disagreement and sample cost, not just number of trials.
4. Context-aware graph features and distinct edition/expansion mask with unseen combination holdouts. No production integration until correctness, latency and strength gates; first local unranked practice + postgame analysis worker. 
