#pragma once
#include "mcts_core.hpp"
namespace base {
using Pair = std::array<double, 2>;
struct RootAdapter {
  virtual ~RootAdapter() = default;
  // Policy is indexed by the full legal domain. Both values use absolute seats.
  virtual Pair policy(const Board &, const std::string &,
                      std::vector<double> &) = 0;
  virtual Pair value(const Board &, const std::string &) = 0;
  // Raw heuristic and learned score for one canonical reply successor.
  virtual Pair rank(const Board &, int actor) = 0;
};
struct PuctResult {
  std::vector<int32_t> indices, visits;
  std::vector<double> priors, sums, trace;
  std::vector<std::string> replies;
  int selected = -1;
};
struct RootPuct {
  static std::string key(const Board &);
  static std::string actionKey(const Action &);
  static PuctResult run(const Snapshot &, uint32_t seed, unsigned budget,
                        RootAdapter &);
};
} // namespace base
