#include "mcts_core.hpp"
#include "geometry.hpp"
#include <algorithm>
#include <cmath>
#include <limits>
#include <tuple>

namespace base {
Search::~Search() = default;

Afterstate::Afterstate(const Board &root, size_t action) : board(root) {
  // Forget any replay permutation. Only the public multiset can affect search.
  std::sort(board.deck.begin(), board.deck.end());
  board.advance(action);
}

ChanceMass Afterstate::mass() const {
  const auto counts = board.remaining();
  ChanceMass result;
  // A uniformly shuffled deck with blocked cards set aside chooses each
  // playable copy with equal probability. Count each type once, not per move.
  for (int i = 0; i < 24; ++i) {
    if (!counts[i])
      continue;
    bool found = false;
    for (const auto &[pos, cell] : board.cells) {
      for (int d = 0; d < 4 && !found; ++d) {
        const auto p = geometry::neighbor(pos, d);
        if (board.cells.count(p))
          continue;
        for (int r = 0; r < 4; ++r)
          if (board.fits(p, 'A' + i, r)) {
            found = true;
            break;
          }
      }
      if (found)
        break;
    }
    if (found) {
      result.playable[i] = counts[i];
      result.total += counts[i];
    }
  }
  return result;
}

Board Afterstate::resolve(char tile) const {
  Board next = board;
  if (tile == '-') {
    if (mass().total)
      throw std::invalid_argument("playable tiles remain");
    next.settle(true);
  } else {
    const auto at = next.deck.find(tile);
    if (at == std::string::npos)
      throw std::invalid_argument("tile absent");
    next.current = tile;
    if (next.legal().empty())
      throw std::invalid_argument("blocked tile");
    next.deck.erase(at, 1);
  }
  return next;
}

Draw Afterstate::draw(Random &rng) const {
  Draw result{board, {}};
  rng.shuffle(result.next.deck);
  result.next.draw(&result.returned);
  return result;
}

Board Afterstate::canonicalDraw() const {
  Board next = board;
  next.draw();
  return next;
}

std::vector<PlacementGroup> placementGroups(const std::vector<Action> &moves) {
  std::vector<PlacementGroup> groups;
  auto key = [](const Action &a) { return std::tie(a.x, a.y, a.r); };
  for (size_t i = 0; i < moves.size(); ++i) {
    if (!i || key(moves[i]) != key(moves[i - 1])) {
      if (moves[i].segment != "-")
        throw std::invalid_argument("missing pass option");
      groups.push_back({i, i + 1});
    } else
      ++groups.back().end;
  }
  return groups;
}

namespace mixed {
std::vector<size_t> candidates(const std::vector<Action> &moves, Random &rng,
                               size_t k) {
  auto groups = placementGroups(moves);
  std::vector<size_t> indices;
  for (size_t j = 0; j < k && !groups.empty(); ++j) {
    size_t i = rng.pick(groups.size());
    auto [first, end] = groups[i];
    // Preserve the order left by JS splice, including its RNG consumption.
    groups.erase(groups.begin() + i);
    indices.push_back(first);
    if (end > first + 1)
      indices.push_back(first + 1 + rng.pick(end - first - 1));
  }
  return indices;
}

size_t choose(const Board &root, Random &rng, size_t k, Evaluator &evaluator) {
  auto moves = root.legal();
  auto indices = candidates(moves, rng, k);
  if (indices.empty())
    throw std::invalid_argument("no candidates");
  double best = -std::numeric_limits<double>::infinity();
  size_t selected = indices.front();
  for (auto i : indices) {
    auto next = Afterstate(root, i).canonicalDraw();
    auto evaluation = evaluator.evaluate(
        {i, root.turn(), observe(next), GraphV31{}.encode(next), next.legal()});
    if (!std::isfinite(evaluation.value))
      throw std::invalid_argument("nonfinite evaluation");
    if (evaluation.value > best) {
      best = evaluation.value;
      selected = i;
    }
  }
  return selected;
}
} // namespace mixed
} // namespace base
