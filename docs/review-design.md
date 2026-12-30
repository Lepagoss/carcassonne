# TileArena Review — proposed product and analysis contract

Status: design, not implemented. Builds on [bot-design.md](bot-design.md) and the existing accepted-move replay. Product goal: a Chess.com-like review that explains decisions without confusing a bad draw with a bad move. It must support 2–5 players. Ratings, live hints in competitive rooms, and server-side compute are out of scope.

## References and adaptation

| Product | Useful mechanism | Adaptation |
|---|---|---|
| [AlphaMeeple Zero](https://carcassonne.gg/news/?news=AlphaMeeple-Zero-launched) | Move-level win chances, best alternatives, endgame solving, self-play bots | Multi-player probability vector, shared browser evaluator for bots and reviews, optional exact small endgames |
| [Carcassonne Lab](https://carcassonne.gg/news/?news=Meet-Carcassonne-Lab) | History, annotations, alternate moves and tile sequences | Separate immutable original replay and sandbox variation tree; retry key mistakes, compare alternative sampled futures |
| [Chess.com](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc) / [Lichess](https://lichess.org/page/accuracy) | Move grading based on outcome probability lost; key moves and accuracy | Decision-only regret using the tile actually visible during the decision; confidence-aware categories |
| [GNU Backgammon](https://www.gnu.org/software/gnubg/manual/gnubg.pdf) | Separate skill errors from chance events | Draw luck vs average achievable value before drawing, not retrospective outcome |
| [GTO Wizard](https://help.gtowizard.com/how-to-use-the-hand-history-analyzer/) | Sort mistakes by expected-value loss | Filter top missed opportunities per player and phase |

Neither the internals nor the license of AlphaMeeple Zero's engine have been verified. This is independent design, no dependency on another service or its private code.

## 1. Public observation and objective

At revision r: immutable board, scores, meeples, active player, visible tile (if already drawn), publicly deducible remaining multiset, rule version. Never pass the actual server deck, seed, future draws or future moves to the evaluator. Reconstruct from the accepted replay, validating final state against the game server. A branch only modifies a copy of the position. Replaying a known historical future is allowed only as a clearly labeled retrospective sandbox, never used for move grades.

For each simulated terminal state, award 1/k win credit to each of k players tied for first, zero to others. Mean over simulations yields each player's estimated share of victory (sums to one), plus a separate outright-win probability, tie probability, expected final points and rank distribution. Use share of victory as primary decision objective and expected score margin as tie-breaker within the uncertainty tolerance. Selection in multi-player search is from each actor's own perspective; do not model opponents as a single cooperating minimizer. No-spoiler rollout policies choose based only on what that actor knows at the time.

## 2. Split draw luck and move quality

Let E_i(s,t,a) denote estimated share of first for player i after choosing legal full action a in public state s with visible tile t. The full action includes orientation, location and meeple/no-meeple.
- Define B_i(s,t) = max over legal a of E_i(s,t,a), estimated with equal comparably budgeted simulations.
- Let p(t|s) be the actual public drawing distribution: remaining counts normalized over placeable types, consistent with the engine's redraw/shuffle rule; if no remaining types are placeable, apply terminal scoring. The pre-draw estimate is A_i(s) = sum_t p(t|s)*B_i(s,t).
- Luck_i = B_i(s,t_actual) - A_i(s). Regret_i = max(0, B_i(s,t_actual) - E_i(s,t_actual,a_played)).
- Example (illustrative, not measured): pre-draw 40%, best move with actual tile 55%, played move 43%; draw luck +15 pp and decision regret 12 pp.
- These are model-relative contributions, not proof of causal attribution to final score. Do not equate aggregate regret or luck with a counterfactual match result, nor with Elo. The graph shows each player's share of first under a coherent policy before/after events; the actor's best-action diagnostic is separate and labeled.

Compare player action and all shortlisted alternatives on the same sampled future tile scenarios where feasible. Always include the actual action even if not shortlisted. Separate candidate selection from independent validation samples to reduce winner's curse; use paired differences and uncertainty bands. If confidence is weak, mark unclear instead of grading it. If other tile types were not evaluated adequately, mark draw luck unavailable; don't silently replace it with a result-conditioned estimate.

## 3. Grading and accuracy

Provisional thresholds in win-share percentage points (to calibrate on seeded games and human feedback, not claimed objective):
- best/equivalent: ≤1;
- good: >1 to 3;
- inaccuracy: >3 to 7;
- mistake: >7 to 15;
- blunder: >15.
If uncertainty crosses a relevant boundary, show a range or uncertain label; if the loss is indistinguishable from zero, show equivalent/uncertain. Forced choices are tagged forced and excluded from decision accuracy. A unique strong move requires a clear verified gap from the second-best, not merely a high search estimate.
For each player show confidence-qualified average regret in percentage points, number analyzed / eligible, and most costly moves. A 0–100 accuracy index may be derived from a fixed monotonic transform of average regret (e.g. 100*exp(-5*mean regret as a fraction)); the factor is a draft calibration, not a Chess.com score or skill rating. Do not display precision beyond evidence. Persist evaluator version and budget; results from different versions are not directly comparable.

## 4. Review UI

- Completed-match summary: each player's estimated accuracy, mean and total decision regret, draw luck, coverage and final points; flag unfinished analysis.
- Timeline: 2–5 lines for estimated win share with an uncertainty band when available; score graph as a separate view. Mark draw events separately from decisions. Arrow keys, slider, jump to highest-loss decisions.
- Position card: played placement + meeple versus top three alternatives (when justified), estimated share/score changes, actual chance contribution, confidence and simulation count. Visualize choices without modifying the saved match.
- Template explanations based on measurable features: completed object points, stolen/shared feature majority, meeple availability/return, field access/scoring, number of compatible remaining tile types, monastery coverage. Do not promise particular future draws or invent causal explanations. Show uncertain reasons if no direct feature supports a claim.
- Retry mode hides best move until the player tries; show alternatives and compare. Sandbox variations can choose another move and another draw, or sample independent futures; label them hypothetical and keep analysis and original replay distinct.
- Later: optional shareable selected turn and puzzle from past games only when a clear best choice is verified. Public sharing and data retention need separate review.

## 5. Compute and integration

Keep `src/ai/` pure ES modules, reuse legal action enumeration, scoring and transition API. Provide versioned public observation, evaluator, deterministic seeded search and review Worker message contracts. Worker returns incremental progress, top candidates, estimates, coverage and uncertainty; cancellation/timeouts must preserve legal fallback. Search never runs on shared production VPS. 
- Stage A: enumerate all legal actions; inexpensive greedy score, calibrate against seeded self-play. Initially show **heuristic** suggestions without pretending they are win probabilities.
- Stage B: chance-aware MCTS with short rollouts/progressive widening and shared scenarios. Analyze important turns first, then refine in background. Initial stronger-bot budget 1–3 s per move as an engineering target; mobile benchmarks determine actual presets. Whole-game review is cancellable; deep review on demand.
- Stage C: bounded chance-aware exact endgame search + transposition cache when remaining state space fits a hard node/time budget. Memoize canonical public state and remaining multiset (not actual future tile order). All terminal outcomes use official scoring, including ties. No claim of exactness if a branch was cut off.
- Stage D: if performance warrants it, offline self-play training and evaluation. Deploy a small browser model only after establishing stronger play, calibration and latency. Neural training is not required for initial Review.
- Difficulty: beginner samples among legal reasonable candidates; normal uses greedy + modest search; advanced uses more search; always honest legal moves, no reading unrevealed draws. Bot practice is unranked, no in-match advice for competitive play. Client-generated review never updates leaderboard or authoritative scores.

## 6. Acceptance criteria

- Repeated review of identical public positions with distinct hidden future deck orders produces identical seeded results. Historical replay revision and draw order unavailable to workers; exact actual historical tile visible at its turn is passed, not later tiles.
- 2–5 player legal actions, ties, remaining multiset/redraw, no placeable tiles, forced moves, AFK/technical end (no normal competitive decision grade for technical termination). Branch/review never alters room or match.
- Validate a small exact endgame against independent exhaustive enumeration; calibration/reliability plots and paired seeded self-play against greedy/random (≥50 paired seeds per comparison), p50/p95 latency, memory, timeout and worker cancellation. Use held-out evaluation scenarios for comparison. Low sample confidence must be displayed.
- Run desktop and mobile replay regression, no console errors and no online/server load changes; test that saved review cache keys include replay hash/rule version/evaluator version/budget. Local cache bounded and user-clearable.
- Do not enable rated results, upload private histories to outside services, or make production deployment changes as part of this design.
