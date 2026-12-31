# Engine performance on Node 24.22.3

Compared b249a71 and 22ee9fd in separate module trees in one Cloud Node process.
Use the seeds and two-player move policy from tests/engine-performance.bench.mjs.
For full games, time the entire eight-seed loop from createGame through
getValidPlacements, getValidMeepleSpots, applyMove and final getScores.
Before timing, deep comparisons matched all 568 pre-move states, ordered
placement and meeple options, terminal states and score reports.

Two warm-up batches per version preceded nine measured pairs, alternating
which version ran first. Times in ms, in measurement order:

| Batch | Samples | Median |
| --- | --- | --- |
| Original | 645.35, 744.24, 701.11, 751.84, 715.31, 701.67, 739.46, 1069.12, 819.52 | 739.46 |
| Direct edge checks | 662.61, 697.25, 642.42, 686.49, 964.20, 662.60, 797.50, 895.57, 670.40 | 686.49 |

Throughput rose from 10.82 to 11.65 games/s (+7.7%). Six of nine pairs
improved. A concurrent Node suite and timing outliers limit precision.
The earlier 51% time reduction covers placement enumeration alone.

## Copying state

On the same 568 snapshots, median times over nine alternating samples
after two warm-ups were 63.54 ms for structuredClone and 44.44 ms for
JSON serialization followed by parsing. Both produced deeply equal copies
on these base games. JSON drops explicit undefined properties and changes
non-finite numbers to null. The sample cannot establish equivalent behavior
for all callers and expansion states. Keep structuredClone. No full-game
speedup is claimed for the copying experiment.
