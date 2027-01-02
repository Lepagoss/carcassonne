#pragma once
#include "mcts_core.hpp"
#include "search_extras.hpp"
#include <chrono>
namespace base {
using Pair = std::array<double, 2>;
struct Query {
  const Board *board;
  const std::string *key;
  Pair *answer;
  std::vector<double> *policy;
};
struct RootRequest {
  Snapshot input;
  uint32_t seed;
  unsigned budget;
};
struct PhaseTimes {
  using Clock = std::chrono::steady_clock;
  static double ms(Clock::time_point t) {
    return std::chrono::duration<double, std::milli>(Clock::now() - t).count();
  }
  double rules = 0, reply = 0, packing = 0, inference = 0;
};
struct RootAdapter {
  PhaseTimes *times = nullptr;
  virtual void evaluate(const std::vector<Query> &batch) {
    for (auto &q : batch)
      *q.answer = q.policy ? policy(*q.board, *q.key, *q.policy)
                           : value(*q.board, *q.key);
  }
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
  static std::vector<PuctResult> batch(const std::vector<RootRequest> &,
                                       RootAdapter &);
  static std::string key(const Board &);
  static std::string actionKey(const Action &);
  // Experimental root schedule over the same public chance and reply model.
  static HalvingResult gumbel(const Snapshot &, uint32_t seed, unsigned budget,
                              size_t candidates, RootAdapter &);
  static PuctResult run(const Snapshot &, uint32_t seed, unsigned budget,
                        RootAdapter &);
};
} // namespace base
