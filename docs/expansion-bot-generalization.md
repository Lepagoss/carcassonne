# Expansion-conditioned bot: one policy, coverage and worst-case evaluation

Status: planning only; no model training until the official engine profiles are independently signed off. Keep the existing stopped training stopped. This is not a claim of optimal play in every configuration.

## Combinatorial correction

For ten independently toggled expansions the number of enabled sets is 2^10 = 1,024, not 11! = 39,916,800 orders. River and Abbot as two additional optional flags give 2^12 = 4,096 abstract sets per edition. Real legal profiles are constrained by edition-specific modules, setup choice, seat count, mutually exclusive alternatives (Count city and River), and nested submodules. Do not mix the 2015–2021 and 2025 rules into a single invented edition. Order of runtime effects still matters and belongs to the engine tests.

`src/ai/expansion-curriculum.js` plans a constrained covering array from reviewed profiles, with group-level holdout. No unapproved profile is admitted; currently the official profile API returns `trainingEligible:false`, so the planner returns `blocked-no-verified-profiles`. A synthetic ten-flag run with base, single-expansion and full-set anchors gave:

| Coverage strength | Distinct training-start examples | Feasible tuples |
| --- | ---: | ---: |
| pairwise | 12 | 180 |
| three-way | 22 | 960 |
| four-way | 42 | 3360 |

These are **coverage examples**, not a sufficient training budget or a guarantee of play strength. The real planner must use the exact verified configuration list; it separates held-out whole combinations across seats, not only random game seeds.

## Policy and search

- One parameter-shared policy/value model, conditioned on edition, enabled functions, current decision type, number of players, visible game stage and score/inventory state. Treat new role types as optional features/masks, not new independent models. Keep a distinct semantic rule version and digest for every environment used in training.
- Graph of board tiles, connected features and frontier placements; encode completed/pending structures, open borders, available pieces, expected tile availability, turn budget and local tactical threats. Use actor-relative seat features or equivariant player ordering, not a fixed opponent number. Include public-only information and the active viewer's own emblems, if authenticated; never read true hidden stacks or opponents' face-down values. Use the existing pure engine to enumerate legal action candidates; a variable-size action scorer can rank moves, choices of piece, tournaments and other optional decisions without an exponentially large output head.
- Start with a shared linear/MLP evaluator and tactical heuristics, then add stronger graph/attention model only when paired benchmarks justify cost. Value head predicts normalized score/rank vector or each seat's relative outcome; policy head ranks valid actions. Chance-aware MCTS uses public conditional sampling of the remaining deck, private information beliefs and independent seeded randomness. It must not expose the simulated future to later simulated decision makers. Progressive widening and hard per-turn budgets maintain responsiveness.
- Transfer learning: preserve a base checkpoint; introduce each new module only when its legal profiles and hidden-state invariants pass. Replay older domains when adding new ones to reduce forgetting. Conditioned heads or small adapters may be useful for rare mechanics but use shared state/value representation; do not make a separate trained model per combination.

## Curriculum and population

1. Warm-up base, every single expansion, all legal player counts; then 3-/4-way covering sets and dense combinations to exercise interaction patterns. Add targeted publisher-rule corner cases (forced discard, simultaneous completions, hidden tournament decisions, special transfers) rather than assuming a randomly generated party sees them.
2. Each training batch mixes the coverage set, broad random legal combinations and underperforming/uncertain combinations. A suggested initial allocation is 30/40/30, adjusted by measured learning curves, not a fixed guarantee. Sample configurations across different expansion counts and seating; prevent frequent easy cases from crowding out rare cases.
3. For the requested evolutionary population: retain 100 parents and produce up to 100 mutated/crossed offspring in early experiments. Do not force a full 19,900-pair round robin every generation: paired seeds, rotating seats, Swiss/stratified opponents and archived baselines; allocate more matches to uncertain rankings. Select on robust multi-domain score and lower-tail performance. For neural weights, use PBT-style checkpoint copying + hyperparameter perturbation; interpolate weights only in controlled experiments with aligned representations. Keep multiple elites to avoid collapse/forgetting.
4. Use held-out configuration groups only for validation, not training. Tune sampling with a separate development split; lock a final untouched test split and fresh seeds. Compare against strong fixed baseline, prior champion and MCTS under a common time/simulation budget.

## Worst-case acceptance, not only average Elo

- Evaluate *every legal verified profile* eventually, including seats and rule edition; no need to train separately on each one. Track score margin, placement rank, paired win rate, calibration and legality/timeout rates, broken down by configuration. Explicitly list configurations not yet tested. Report worst 5–10%, minimum and tail mean alongside mean. One weak configuration must not be hidden by high mean performance elsewhere.
- Sequential evaluation: quick broad sweep of each configuration against fixed baselines, then add independent paired seeds where the margin is weak or confidence interval wide. Since thousands of configurations create multiple-comparison risk, do not claim a universal win-rate lower bound without simultaneous confidence control. Confidence-adjusted worst-case promotion criteria and final evaluation budget must be agreed before model selection.
- If a held-out configuration fails, learn on related *training* configurations and repair shared features/search logic; do not repeatedly tune directly on the final holdout. Once chosen, rerun a fresh locked test sweep. Track score/time trade-offs and Pareto curves, not only raw win rate.
- Absolute optimality is not established by empirical tests, in particular with stochastic, multiplayer and hidden-information variants; aim for high robust performance in every tested legal configuration and explicit uncertainty. Do not call a stochastic search estimate exact optimal play.

## Research basis

- [Ludii and Polygames, general game representations and MCTS](https://arxiv.org/abs/2101.09562): a useful architecture analogy, not evidence that our shared model already generalizes.
- [Population Based Training](https://arxiv.org/abs/1711.09846): population selection and perturbation under a fixed compute budget.
- [NIST combinatorial testing methodology](https://csrc.nist.gov/projects/automated-combinatorial-testing-for-software/software-testing-methodology/dos-and-don-ts-of-testing): coverage arrays help select interaction cases; pairwise alone is not sufficient. Their fault-detection evidence is not a proof of model strength.
- Existing Carcassonne MCTS research and our earlier measured baseline in `docs/bot-design.md`. Keep all training off the shared VPS and out of ranked games.
