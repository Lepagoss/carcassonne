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

`Endgame::solve` requires a decision state and accepts up to four tiles in the public bag in addition to the current tile. It evaluates exact expected win credit, splitting a draw equally. Search alternates the decision seat, branches by playable tile multiplicity, and includes the end rule when all remaining tiles are blocked. Integers scaled by powers of 12 keep all branch comparisons exact. Legal action order breaks ties. The exhaustive solver has no timing cutoff.

`gumbelHalving` accepts finite root logits and a callback for bounded root-perspective action estimates. It samples seeded Gumbel noise once per action, selects candidates by perturbed logits, allocates simulations across successive halving rounds, and ranks by perturbed logits plus scaled mean action value. Candidate width is reduced when needed to afford all rounds. The returned visits count every callback and the total matches the budget. `PlayoutCap` samples an independent budget between configurable small and large caps. These interfaces are opt-in. The existing Gen2 root search is still the default. Tests exercise exact branch enumeration on short bags and seeded allocation for N40, N160 and N320.

For Node.js, `model.searchGumbel(input, champion, seed, budget, candidates)`
runs the opt-in schedule with the native evaluator and reply model.
`bridge.endgame(input)` returns one selected index and exact value as typed
arrays. Both use the same public snapshot and legal order as nativeSearch.
