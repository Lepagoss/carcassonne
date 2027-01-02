#include "search_extras.hpp"
#include <algorithm>
#include <cmath>
#include <iostream>
#include <numeric>
#include <stdexcept>

namespace {
void require(bool ok) {
  if (!ok)
    throw std::runtime_error("search extras test");
}

// Reference uses a floating-point expectation and evaluates all branches.
// Perspective remains fixed rather than alternating signs.
double reference(const base::Board &board, size_t index, int seat) {
  base::Afterstate after(board, index);
  const auto mass = after.mass();
  if (!mass.total) {
    auto points = after.resolve('-').points();
    return points[seat] == points[seat ^ 1]  ? 0.5
           : points[seat] > points[seat ^ 1] ? 1.
                                             : 0.;
  }
  double expected = 0;
  for (size_t t = 0; t < mass.playable.size(); ++t) {
    if (!mass.playable[t])
      continue;
    auto next = after.resolve(char('A' + t));
    double best = next.turn() == seat ? 0. : 1.;
    auto legal = next.legal();
    for (size_t i = 0; i < legal.size(); ++i) {
      auto value = reference(next, i, seat);
      best =
          next.turn() == seat ? std::max(best, value) : std::min(best, value);
    }
    expected += best * mass.playable[t];
  }
  return expected / mass.total;
}
} // namespace
int main() {
  for (const std::string deck : {"B", "UD", "VE", "AB"}) {
    base::Board board(deck);
    auto actual = base::Endgame::solve(board);
    auto legal = board.legal();
    double best = -1;
    size_t winner = 0;
    for (size_t i = 0; i < legal.size(); ++i) {
      const auto score = reference(board, i, board.turn());
      if (score > best + 1e-12) {
        best = score;
        winner = i;
      }
    }
    require(actual.action == winner && std::abs(actual.value - best) < 1e-12);
  }
  for (const base::Board &board : {base::Board("VVA"), base::Board(1)}) {
    bool rejected = false;
    try {
      base::Endgame::solve(board);
    } catch (const std::invalid_argument &) {
      rejected = true;
    }
    require(rejected);
  }

  for (unsigned budget : {1, 2, 7, 40, 160, 320})
    for (unsigned width : {1, 3, 8, 24}) {
      std::vector<unsigned> seen(width);
      auto check = [&](size_t action, unsigned visit) {
        require(visit == seen.at(action)++);
        return action == 0 ? 1. : 0.;
      };
      std::vector<double> logits(width, -1.);
      logits[0] = 100.;
      const auto result =
          base::gumbelHalving(logits, budget, width, 734, check);
      require(result.action == 0 && result.visits == seen);
      require(std::accumulate(seen.begin(), seen.end(), 0u) == budget);
    }
  base::Random rng(1);
  require(base::PlayoutCap{40, 320, 0}.pick(rng) == 40);
  require(base::PlayoutCap{40, 320, 1}.pick(rng) == 320);
  std::cout << "Exact endgame and seeded root halving PASS\n";
}
