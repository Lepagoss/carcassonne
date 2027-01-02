#pragma once
#include "mcts_core.hpp"
#include <functional>

namespace base {
struct Endgame {
  static constexpr unsigned maxBagTiles = 1;
  // Credit for the current player (win=1, draw=0.5). Ties keep legal order.
  double value;
  size_t action;
  static Endgame solve(const Board &);
};

struct HalvingResult {
  size_t action;
  std::vector<unsigned> visits;
};
using ActionSample = std::function<double(size_t, unsigned)>;
// The callback receives the action and its zero-based local visit number.
// Samples are from the root player's perspective, in [0,1].
HalvingResult gumbelHalving(const std::vector<double> &logits, unsigned budget,
                            size_t candidates, uint32_t seed,
                            const ActionSample &sample);
struct PlayoutCap {
  unsigned small = 40, large = 320;
  double largeProbability = 0.25;
  unsigned pick(Random &) const;
};
} // namespace base
