# ML roadmap and offline value-model pilot

Status 2026-12-30: offline synthetic experiment only, not a released AI or a strength claim. See [bot-design.md](bot-design.md) and [review-design.md](review-design.md). No training on the game VPS, user histories or third-party game records. Browser and server runtime remain dependency-free.

## Measured pilot

Using the actual engine at commit 4941b374378d0b9921633c0c2f0fcb974670ba68, generated 600 seeded two-player games: 42,600 accepted moves, 7,200 sampled positions (turns 6,12,...,66,70), 16 draws. On the local test CPU generation took 29.31 s. Moves choose random legal placements and a randomly selected legal meeple with a game-varying probability. They are intentionally weak synthetic agents, not expert play.

Split by complete game: 400 train, 100 validation, 100 held-out test. Features are public current score, four pending-score differences, remaining meeples, side to move and interactions with stage. No future order, seed or later state in any feature. Targets: final share of winning place (one for a win, half for a tie). Mirrored seats in training; no test games in training. Ties excluded only from winner-classification accuracy, included in probabilistic loss.

| Model | Held-out Brier loss (lower better) | Held-out log loss | Correct winner, excluding ties |
|---|---:|---:|---:|
| Always 50% | 0.2450 | 0.6931 | 48.0% (tie in prediction resolves to seat 1) |
| Calibrated virtual-score margin, phase | 0.1029 | 0.3345 | 85.2% |
| Logistic, more public features | 0.0984 | 0.3241 | 84.9% |
| Small MLP (24,12 hidden units) | 0.1036 | 0.3410 | 85.8% |

Validation Brier: margin .0757, logistic .0776, MLP .0887. The MLP reached its 100-iteration cap without convergence. The paired game-level bootstrap 95% interval for logistic minus margin Brier was [-.0101,+.0011]: no clear incremental improvement. Rich-feature logistic winner accuracy by stage: 72.7% (turn 6–24), 86.2% (30–48), 95.9% (54–70); the combined accuracy is heavily influenced by endgame predictability. These are outcome predictions conditional on the synthetic policies, not bot win rates and not real-human calibration.

**Decision:** start with the simpler calibrated margin baseline; train stronger labels and test neural models before selecting any production model. No claim that this MLP improves decisions. On this isolated machine the logistic fit took ~0.04 s and MLP ~4.47 s. Generating games and search labels, not fitting small models, becomes the bottleneck.

### Repeat

From repo root, Node 24 and offline Python with numpy 2.3.5 / scikit-learn 1.8.0 available (development experiment only, never add these to the app runtime):
```sh
node experiments/value-pilot.mjs 600 /tmp/tilearena-value-pilot.json
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python experiments/train-value-pilot.py /tmp/tilearena-value-pilot.json
```
The raw synthetic JSON and trained weights are not committed. Split is fixed to 600 games for this pilot. Future runs should record engine/feature version, seeds, policy definitions and hashes, environment and metrics.

## Next architecture — cheap first, stronger later

1. **Teacher with no ML:** legal actions + fast heuristic + chance-aware MCTS, with robust opponent pool (greedy, heuristic variants, MCTS versions). Reproducible arena and profiling. Then generate a larger diverse corpus offline (start 5–10k fast-policy games; 100k only after throughput and quality checks). At observed *weak-policy* speed 10k games would take ~8 minutes on one comparable core and 100k ~81 minutes; stronger search is far slower. Measure it rather than extrapolate random-play speed to self-play.
2. **Learn evaluation:** use publicly visible partial board data, connected features from the engine (control, completion prospects, remaining compatible tiles, monastery neighborhoods, field potential, current/pending scores, reserve meeples and phase). Predict first-place share as a masked softmax over 2–5 seats, final expected scores as an auxiliary head; do not make a single zero-sum scalar assumption for 3+ players. Seat normalization and board rotations/reflections must respect geometry, train/validation/test groups are complete games with disjoint seeds and opponent pools. Test probabilistic calibration per phase and number of players.
3. **Learn a policy to shortlist actions:** encode the candidate action (cell, rotation, meeple decision) using board-local/connected-feature summaries and actor/opponent context, shared small scorer over the variable list of engine-legal moves rather than fixed output size. Distill teacher MCTS visit distributions (masked softmax / cross entropy). Always keep exploration in search; ground-truth legality comes only from the engine. A sparse graph neural net is a later option if the small feature model is weak; it represents irregular board adjacencies and connected regions without a fixed board size.
4. **AlphaZero-like self-play loop:** freeze model version, play seeded games with chance-aware search and public observations, record state + legal candidate policy + final multi-player outcome, train new version on a mix of old/new games, test in paired arena against frozen champion and hand-coded baselines, promote only on pre-registered improvements. Sample draws weighted by remaining types; never use the true future order during lookahead. Add exploration during training only. Full AlphaZero-scale training is unnecessary for the first usable review. [Carcassonne MCTS research](https://arxiv.org/abs/2009.12974), [Carcassonne GNN self-play experiment design](https://github.com/EvilBwala/Carcassonne/blob/main/README_ALGORITHM.md), [stochastic planning with learned models](https://openreview.net/pdf/f49fc80947707469997960f573102cea38cafb0f.pdf) are references; do not adopt unverified results or external code.
5. **Ship inference, not training:** export tiny portable versioned weights and pure JS math with parity tests against offline implementation. Browser Worker inference + search with elapsed-time budgets, legal fallback; no new VPS computation, cloud GPU spend or external provider calls. If fast baseline is insufficient, measure search throughput and then decide whether GPU or larger offline compute is warranted.

## Promotion criteria

Separate predictive accuracy from actual playing strength. Require held-out paired game results (seat/seed balancing, confidence intervals, no-tie and tie-aware win shares, score margin) against multiple opponents at equal time budgets; record p50/p95 browser/mobile latency and memory. Require calibration and small exact-endgame correctness, public-only feature invariance to hidden deck permutations, and deterministic seeded reproducibility. Only suggest rated human skill after independent appropriately designed evaluation. Do not update player Elo from bot games.

## Larger mixed-policy training and evolutionary selection (in progress)

The offline scripts under `experiments/` add:
- `value-mixed.mjs`: 2–5 player synthetic games, four policies (random, builder, field-focused, attacker); public features for each seat, relative score differences, progress and remaining followers. Search uses a canonical public deck multiset, never the authoritative order. Three sampled legal placements with no-meeple and a legal meeple candidate produce a cheap teacher.
- `train-value-mixed.py`: group split stratified by player count (70/15/15 by game), shared masked softmax over the seats; margin-only baseline, richer linear model and small shared MLP selected by validation log loss; report held-out calibration and accuracy by phase/player count. `value-arena.mjs` tests the selected model as an actual player against the builder baseline on 48 new paired seeds (96 matches, equal candidate budget). Neither outcome prediction nor a weak-policy victory is equivalent to expert playing strength.
- `evolution-run.mjs`: population of 16 policies, 16 children with mutations of 1–3 bounded feature weights; three paired selection matchups per candidate against baseline, champion and alternate heuristic. Keep the 16 best diverse policies including the incumbent. Champion candidate is then tested on another 24 paired seeds (48 games); promote only if score share ≥60% and the paired bootstrap confidence interval lower bound >50%. This selection is exploratory (many repeated tests); it does not replace a final independent fixed holdout.
- Current 20-generation run: initial four pilot generations, then resume to generation 20. The first legacy checkpoint records the champion and top candidate but not retained population; continuation restarts diversity from these elites with new seeded mutations, then persists full population. Treat the first step as an experimental bootstrap, not a fully identical continuous trajectory. Later checkpoints retain the population.
- Training/evolution are offline only. Before exposing any policy, perform fixed, fresh final opponent and multi-player tests plus hidden-order invariance and browser performance checks.

Commands (write generated data, reports and weights only outside the repository):

```sh
# Split 3200 games across eight independent 400-game shards.
mkdir -p /tmp/tilearena-mixed
for i in 0 1 2 3 4 5 6 7; do
  node experiments/value-mixed.mjs "$((20000+i*400))" 400 "/tmp/tilearena-mixed/shard-$i.json"
done
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python experiments/train-value-mixed.py /tmp/tilearena-mixed
node experiments/value-arena.mjs /tmp/tilearena-mixed/weights.json /tmp/tilearena-mixed/arena.json 4
node experiments/value-mixed.test.mjs
node experiments/evolution-run.mjs /tmp/tilearena-evolution.json 4 3 --pilot
node experiments/evolution-run.mjs /tmp/tilearena-evolution.json 20 6 --resume
```

Early measured result, first generation (32 candidates, 192 selection and 48 independent validation matches): mutated reserve-meeple cap 3 → approximately 2.06; scored 62.5% tie-aware match share and mean +4 points versus previous champion (paired bootstrap interval 52.1–72.9%). Passed the exploratory promotion gate. Additional generations and held-out comparisons pending; no deployment or human-skill claim.
