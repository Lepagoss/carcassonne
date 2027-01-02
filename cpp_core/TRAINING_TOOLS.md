# CPU training tools

## KIFU conversion

The input is the base72 archive from [the sharakussonne 1.0 release](https://github.com/kuboyoo/sharakussonne/releases/tag/v1.0.0). The importer uses the [KIFU notation](https://github.com/kuboyoo/ccarcassonne/blob/main/docs/PROTOCOL.md) and this repository's C++ geometry and scoring. It verifies the archive SHA-256, streams individual games, checks every legal move, compares every game's final scores and verifies the resulting files by reading them through mmap. The archive license is GPL-3.0. Keep the source archive and generated data separate from the code checkout.

```sh
cmake -S cpp_core -B /tmp/cpu-training-build -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/cpu-training-build --target kifu_import -j2
python3 cpp_core/import_kifu.py kifu-dataset-10k.zip \
  /tmp/cpu-training-build/kifu_import /tmp/kifu-v1
```

Python 3.11 or later is required. The output directory must be new. A successful import publishes the verified directory by rename. The manifest contains byte lengths and SHA-256 digests for every column file. Each sequence below is packed without padding and uses little-endian integers and IEEE binary16.

| File | Row width | Fields in order |
|---|---:|---|
| `games.bin` | 32 | uint32 first move and first feature row, uint16 move and feature counts, int16 final scores for both seats and 8 final category totals |
| `moves.bin` | 63 | uint32 hole offset, uint16 hole count and feature prefix length, int16 x, y and actor score lead, float16 actor value, int16[8] pre-move category totals, uint8 tile index, clockwise rotation, actor, local segment index, stocks for both seats, lock duration, uint8[24] public bag counts |
| `features.bin` | 6 | uint16 final root index within the game's feature slice, uint8 feature kind, completion, majority mask and return ply |
| `holes.bin` | 2 | uint8 x+71 and y+71 for coordinates in the pre-move frontier that were still empty at the end |

Each seat's category totals are ordered city, road, monastery, field. Value uses 0/0.5/1 from final points and treats equal scores as draws. The row records board context before the chosen move. A positive local segment index is one-based in the engine's tile segment order. Zero indicates no meeple. Lock duration is zero for a return on the placement turn, 254 for no meeple, and 255 for a meeple that stayed through the end. Feature indices use DSU creation order including the starting tile, so a move's feature prefix addresses the segments already present. The completion value is 0 for open, 1 for complete and 2 for fields where geometric closure is undefined. The majority mask uses bits 0 and 1 for the seats credited for that feature, including ties. Return ply uses zero-based placement turns and 255 for an absent return. The sparse list of unfilled cells only ranges over the pre-move orthogonal frontier.

KIFU records use north-positive y and tile-specific reference orientations. The reader normalizes both. KIFU also records explicit discards. During replay those draws must be unplaceable and are removed from the replay bag. Their replay treatment follows the dataset protocol. Search on our public state uses the project's return-to-bag rules.

## Search interfaces

`Endgame::solve` requires a decision state and accepts at most one tile in the public bag in addition to the current tile. It evaluates exact expected win credit, splitting a draw equally. Search alternates the decision seat, branches by playable tile multiplicity, and includes the end rule when all remaining tiles are blocked. Integer arithmetic keeps branch comparisons exact. Legal action order breaks ties. The exhaustive solver has no timing cutoff.

`gumbelHalving` accepts finite root logits and a callback for bounded root-perspective action estimates. It samples seeded Gumbel noise once per action, selects candidates by perturbed logits, allocates simulations across successive halving rounds, and ranks by perturbed logits plus scaled mean action value. Candidate width is reduced when needed to afford all rounds. The returned visits count every callback and the total matches the budget. `PlayoutCap` samples an independent budget between configurable small and large caps. These interfaces are opt-in. The existing Gen2 root search is still the default. Tests exercise exact branch enumeration on short bags and seeded allocation for N40, N160 and N320.

For Node.js, `model.searchGumbel(input, champion, seed, budget, candidates)`
runs the opt-in schedule with the native evaluator and reply model.
`bridge.endgame(input)` returns one selected index and exact value as typed
arrays. Both use the same public snapshot and legal order as nativeSearch.

## Combined value training

`train_combined.py` starts a new public-state policy and value model. It uses all four
rotations, game-level validation splits, KIFU final outcome credit and an
N320 teacher target. By default the teacher contribution on N320 examples
is 25% of the visit-weighted action Q. The auxiliary heads use final
score lead, KIFU ownership and completion, and follower duration plus
a flag for followers that remain through game end. The auxiliary weight
defaults to 0.10. Unknown labels are masked. The script's own checkpoints
contain optimizer state and can be resumed with `--resume`. Existing
Gen3 checkpoints have a separate architecture and checkpoint format.

Supply the N320 export as JSONL, one position per line. Each record must
have `schema: "tilearena-n320-v1"`, a stable string `game` ID, and the fields
below. Rows from the same game are always assigned to the same split.
Both data sources need at least one game in each split. The trainer
checks the configured budget from the visit counts.

| Field | Contract |
|---|---|
| `cells` | `[x,y,tile,rotation,seat,segment]` arrays. North-negative coordinates, zero-based A–X and clockwise quarter turns, seat −1/0/1, segment 0 for absent or one-based native part index |
| `state` | `seat`, `current` tile index, `stock` in seat order, 24 public `bag` counts, and pre-move actor `lead` |
| `outcome`, `finalLead` | Outcome and final point lead for the seat to move |
| `visits`, `q` | Parallel arrays with 320 total visits. Q is mean win credit for the seat to move in [0,1] |

The dry run requires Python 3.11+ and NumPy. Training also requires a
working PyTorch install for the selected device. Choose a new output
directory for each run. These commands illustrate PowerShell usage with
Python accessible as `py`.

```powershell
git fetch origin feat/cpu-training-tools
git switch --create cpu-training-tools --track origin/feat/cpu-training-tools
tar -xzf .\kifu-v1-final.tar.gz
py -3 cpp_core/train_combined.py --kifu .\kifu-v1-final --teacher .\teacher-n320.jsonl --dry-run
py -3 cpp_core/train_combined.py --kifu .\kifu-v1-final --teacher .\teacher-n320.jsonl --out .\combined-policy-v2 --device cuda --epochs 8
```

## Paired CPU search arena

`search_arena.mjs` uses identical Gen2 and reply weights for both arms.
Each block clones one starting state and exchanges seats. It records
per-game margins and per-mode latency to JSONL. The default `--prefix 0`
runs full games. A positive prefix generates a seeded opening and measures
only the continuation. The default `--exact 1` uses the solver at its maximum
supported threshold. `--exact 0` uses the solver only on the last placement.
A timeout or failure excludes the unfinished block, including its first
game, from the output. `--start` reproduces an individual block.

```sh
node cpp_core/search_arena.mjs --bridge /path/to/bridge.node \
  --manifest /path/to/frontier-export.json --weights /path/to/frontier-export.bin \
  --residual /path/to/field-residual.json --champion /path/to/weights.json \
  --coefficients /path/to/coefficients.json --blocks 16 --prefix 65 --exact 1
```

The coefficients file is a JSON array with the seven coefficients for the
same Champion reply model used in both arms. Performance results from
continuations apply to the selected openings and threshold.

## Windows preparation and training

From an existing checkout, fetch `feat/cpu-training-tools`, switch to
that branch and run `./scripts/run_pc_pipeline.ps1`. The branch contains
the public KIFU reference manifest. Training outputs stay under
`%LOCALAPPDATA%/TileArena/cpu-training-tools` by default. This command uses
Git, Node.js, CMake with a C++17 compiler, Python 3.11+ with NumPy and
CUDA-enabled PyTorch, and the installed NVIDIA driver with `nvidia-smi`.
The importer-only CMake target has no OpenSSL dependency.

The script discovers matching `*n320*.jsonl[.gz]` or
`*teacher*.jsonl[.gz]` under the checkout, its working directory and
`TILEARENA_LOCAL_DATA` if set. Use `-DataRoot` for another local folder
or `-Teacher` to select exact export shards. Each shard can contain
canonical rows or JSONL game objects with `schema: "tilearena-n320-game-v1"`,
`game` and `positions` containing the row fields. Sources in other formats
need an export to this contract. The orchestrator validates budgets and
targets, deduplicates by game and ply, and rejects conflicting records.
It inspects any local `epoch008-step00004976*.pt` for numeric metrics
available through PyTorch's weights-only loader.

The script uses an existing verified mmap directory or the packed Library
archive when found. Otherwise it downloads the public KIFU release and
checks the source and converted dataset against SHA-256. A present but
damaged dataset causes a clear error with its path. Run with
`-PrepareOnly` to perform the input dry run without CUDA.

The training command selects the RTX 3060, checks for existing CUDA
processes, and polls its temperature every two seconds. At 72 °C, or if
the sensor fails, it stops training. Rerunning resumes the last complete
epoch after checking the data identities. A stricter limit can be set with
`-MaxGpuC`. The final CPU smoke test loads epoch 8 and ranks legal moves in
three seeded positions using the new checkpoint. The smoke fixtures use
fixed draws and check plumbing, legality and finite scores.

## Reanalysis run and limitations

Run from the checkout with a full Release build and the verified KIFU directory.
Keep the generated GPL-3.0 data outside the checkout. The committed manifest
identifies the gzip file and the uncompressed batches.

```sh
python cpp_core/audit_kifu.py ../kifu > ../audit.json
python -c 'import json; a=json.load(open("../audit.json")); a["ranked"]=[r for r in a["ranked"][1024:] if r[3]==0]; json.dump(a,open("../cities.json","w"))'
python cpp_core/generate_n320.py ../kifu ../audit.json /tmp/core/reanalyse ../batches 1024 3
python cpp_core/generate_n320.py ../kifu ../cities.json /tmp/core/reanalyse ../city 1024 3
python cpp_core/pack_reanalyse.py ../reanalyse-n320.jsonl.gz ../batches ../city
```

Ranking uses placed followers from both seats in the final component, with
component segment count divided by (1 + absolute current lead / 10). Take
one root per game. The top 1024 were fields, so select another 1024 cities.
This retrospective proxy favors large fields and cannot prove a forced swing.
Hole fraction counts frontier cell observations still empty at game end.
Lock statistics exclude absent followers and separate right-censored placements.

Each worker reconstructs a public prefix. Gumbel sequential halving allocates
320 visits across up to 32 candidates. Each visit samples a new bag and two
uniform replies. Q averages sigmoid(projected final margin / 10) from the
root seat. Ignore zero-visit placeholders. This is a shallow heuristic
teacher, without a MuZero network or learned dynamics. A separate shuffled
continuation samples 12 legal moves per turn with replacement and picks the
best projected score, switching to exact play at bag size 1 or 0.
The chosen root action, actual final margin and its follower lock belong
to that continuation. No claim of strength against the existing champion.

```powershell
$manifest = Get-Content -Raw ./cpp_core/reanalyse-n320.jsonl.manifest.json | ConvertFrom-Json
./scripts/run_pc_pipeline.ps1 -ReanalyseShard ../reanalyse-n320.jsonl.gz -ShardSha256 $manifest.sha256
```

This selects explicit input. Pass other exports with -Teacher. The trainer
reads plain JSONL after pipeline decompression. Groups kifu:N inherit game
N's split. Policy CE averages four marginal CEs (x,y,rotation,segment)
using visits or the KIFU action. Legacy records without actions are masked.
The shard preserves joint visits. Value and policy have weight 1.0.
Shared gradients use symmetric PCGrad for these two losses and project
conflicting auxiliary gradients off their sum. Reported conflicts precede
projection. The lock multiplier uses normalized final-lead standard deviation
divided by the square root of the summed duration and freeze variances.

cpu-pilot.json compares three auxiliary scales with seed 734, batch 48,
two epochs, the first eight plies of the first eight games and the first
32 examples of each batch family (four rotations). At epoch two 0.05 gave
the lowest validation policy CE and 0.15 the lowest value CE. Retain 0.10
as a compromise. This small pilot cannot establish an optimum or guarantee
monotonic validation on a full run. Use fresh v2 checkpoints.

## Expansion fixtures

Board::river(seed, modern) uses the JS tile registry data for a 12-tile
opening and the official discard rule. The oracle compares every legal
action, score and follower supply over six seeds per edition. enableBarns()
adds barn0 through barn3 clockwise from NW, instead of a follower. Majority
pays 3 per completed city on placement, 1 on later connection and each barn
scores 4 per completed city at final scoring. The barn fixtures are hand
calculated. Expansion boards are for rules testing, outside the base-only
graph and training format.
