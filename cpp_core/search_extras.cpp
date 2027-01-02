#include "search_extras.hpp"
#include "root_puct.hpp"
#include <algorithm>
#include <cmath>
#include <limits>
#include <numeric>
#include <stdexcept>
#include <unordered_map>

namespace base {
namespace {
// 12 is divisible by every possible playable count. The scale below
// preserves exact comparisons through draws and terminal blocked bags.
constexpr int scale[] = {1, 12};
unsigned remaining(const Board &board) {
  const auto counts = board.remaining();
  return std::accumulate(counts.begin(), counts.end(), 0u);
}
struct Solver {
  std::unordered_map<std::string, int> memo;
  int action(const Board &board, size_t index, unsigned n) {
    Afterstate after(board, index);
    auto mass = after.mass();
    if (!mass.total) {
      auto points = after.resolve('-').points();
      auto seat = board.turn();
      return scale[n] * ((points[seat] > points[seat ^ 1]) -
                         (points[seat] < points[seat ^ 1]));
    }
    int sum = 0;
    for (size_t i = 0; i < mass.playable.size(); ++i)
      if (mass.playable[i])
        sum += mass.playable[i] * (-value(after.resolve(char('A' + i)), n - 1));
    return sum * (12 / mass.total);
  }
  int value(const Board &board, unsigned n) {
    auto key = RootPuct::key(board);
    auto it = memo.find(key);
    if (it != memo.end())
      return it->second;
    int best = -scale[n];
    const auto legal = board.legal();
    for (size_t i = 0; i < legal.size(); ++i) {
      best = std::max(best, action(board, i, n));
      if (best == scale[n])
        break;
    }
    memo.emplace(std::move(key), best);
    return best;
  }
};
} // namespace
Endgame Endgame::solve(const Board &board) {
  auto n = remaining(board);
  auto legal = board.legal();
  if (n > Endgame::maxBagTiles || legal.empty())
    throw std::invalid_argument("endgame domain");
  Solver solver;
  int best = -scale[n] - 1;
  size_t selected = 0;
  for (size_t i = 0; i < legal.size(); ++i) {
    int score = solver.action(board, i, n);
    if (score > best) {
      best = score;
      selected = i;
    }
    if (best == scale[n])
      break;
  }
  return {(1. + double(best) / scale[n]) / 2., selected};
}

HalvingResult gumbelHalving(const std::vector<double> &logits, unsigned budget,
                            size_t candidates, uint32_t seed,
                            const ActionSample &sample) {
  if (!budget || !candidates || logits.empty() || !sample)
    throw std::invalid_argument("halving domain");
  Random rng(seed);
  std::vector<size_t> active(logits.size());
  std::iota(active.begin(), active.end(), 0);
  std::vector<double> priority, sums(logits.size());
  for (double logit : logits) {
    if (!std::isfinite(logit))
      throw std::invalid_argument("nonfinite logit");
    double u = (rng.next() + 0.5) / 4294967296.;
    priority.push_back(logit - std::log(-std::log(u)));
  }
  auto compare = [&](size_t a, size_t b) {
    return priority[a] != priority[b] ? priority[a] > priority[b] : a < b;
  };
  std::sort(active.begin(), active.end(), compare);
  active.resize(std::min({active.size(), candidates, size_t(budget)}));
  const auto minimumCost = [](size_t width) {
    size_t cost = 0;
    for (; width > 1; width = (width + 1) / 2)
      cost += width;
    return cost;
  };
  while (minimumCost(active.size()) > budget)
    active.pop_back();
  HalvingResult result{0, std::vector<unsigned>(logits.size())};
  auto evaluate = [&](size_t i) {
    double x = sample(i, result.visits[i]);
    if (!std::isfinite(x) || x < 0 || x > 1)
      throw std::invalid_argument("sample");
    sums[i] += x;
    ++result.visits[i];
    --budget;
  };
  const auto perturbed = priority;
  while (active.size() > 1) {
    unsigned rounds = 0;
    for (size_t left = active.size(); left > 1; left = (left + 1) / 2)
      ++rounds;
    const auto reserve = minimumCost((active.size() + 1) / 2);
    const auto perAction =
        std::min(std::max<size_t>(1, budget / rounds / active.size()),
                 (budget - reserve) / active.size());
    for (unsigned i = 0; i < perAction && budget >= active.size(); ++i)
      for (size_t a : active)
        evaluate(a);
    const auto maximum =
        *std::max_element(result.visits.begin(), result.visits.end());
    for (size_t a : active)
      priority[a] = perturbed[a] +
                    (50. + maximum) *
                        (result.visits[a] ? sums[a] / result.visits[a] : 0.);
    std::sort(active.begin(), active.end(), compare);
    active.resize((active.size() + 1) / 2);
  }
  result.action = active.front();
  while (budget)
    evaluate(result.action);
  return result;
}
unsigned PlayoutCap::pick(Random &rng) const {
  if (!small || large < small || !std::isfinite(largeProbability) ||
      largeProbability < 0 || largeProbability > 1)
    throw std::invalid_argument("playout cap");
  return rng.next() / 4294967296. < largeProbability ? large : small;
}
} // namespace base
