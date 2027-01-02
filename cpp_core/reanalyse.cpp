#include "geometry.hpp"
#include "search_extras.hpp"
#include <algorithm>
#include <cmath>
#include <iostream>
#include <stdexcept>
namespace base {
struct Reanalyse {
  static int segment(char t, const Action &a) {
    int i = 0;
    for (auto &p : geometry::tiles[t - 'A'].parts) {
      ++i;
      if (p.name == a.segment)
        return i;
    }
    return 0;
  }
  static void step(Board &b, const Action &a) {
    b.place(b.current, a);
    b.player ^= 1;
    b.draw();
  }
  static double estimate(Board b, int seat) {
    if (b.tile() != '-')
      b.settle(true);
    return 1 / (1 + std::exp((b.scores[1 - seat] - b.scores[seat]) / 10.0));
  }
  static void run(unsigned seed) {
    Random rng(seed);
    int n, t, seat, lead, s0, s1;
    std::cin >> n >> t >> seat >> lead >> s0 >> s1;
    if (!std::cin || n < 18 || n > 48 || t < 0 || t >= 24 || seat < 0 ||
        seat > 1)
      throw std::invalid_argument("invalid root");
    Board root("A");
    for (int j = 1; j < n; j++) {
      int x, y, id, r, s, p;
      std::cin >> x >> y >> id >> r >> s >> p;
      if (!std::cin || id < 0 || id >= 24 || r < 0 || r >= 4 ||
          p != (j - 1) % 2 || x < -71 || x > 71 || y < -71 || y > 71 || s < 0 ||
          s > 8 || root.cells.count({y, x}) || !root.fits({y, x}, 'A' + id, r))
        throw std::invalid_argument("invalid prefix");
      root.player = p;
      root.place('A' + id,
                 {x, y, r, s ? geometry::tiles[id].parts.at(s - 1).name : "-"});
    }
    root.current = 'A' + t;
    root.player = seat;
    root.deck.clear();
    for (int i = 0; i < 24; i++) {
      int count;
      std::cin >> count;
      if (!std::cin || count < 0 || count > 9 ||
          root.deck.size() + count > 71 - n)
        throw std::invalid_argument("invalid bag");
      root.deck.append(count, 'A' + i);
    }
    if (!std::cin || root.stock[0] != s0 || root.stock[1] != s1 ||
        root.scores[seat] - root.scores[1 - seat] != lead)
      throw std::runtime_error("replay mismatch");
    auto actions = root.legal();
    std::vector<double> prior(actions.size()), sum(actions.size());
    for (size_t i = 0; i < actions.size(); i++) {
      Board b = root;
      b.place(b.current, actions[i]);
      prior[i] = 6 * (estimate(b, seat) - .5);
    }
    auto result =
        gumbelHalving(prior, 320, 32, rng.next(), [&](size_t i, unsigned) {
          Board b = root;
          rng.shuffle(b.deck);
          step(b, actions[i]);
          // Sample two replies, scoring the resulting public position with
          // final scoring.
          for (int d = 0; d < 2 && b.tile() != '-'; d++) {
            auto moves = b.legal();
            step(b, moves[rng.pick(moves.size())]);
          }
          double v = estimate(b, seat);
          sum[i] += v;
          return v;
        });
    std::cout << actions.size() << " " << result.action << "\n";
    for (size_t i = 0; i < actions.size(); i++) {
      auto &a = actions[i];
      auto count = result.visits[i];
      std::cout << a.x << " " << a.y << " " << a.r << " "
                << segment(root.tile(), a) << " " << count << " "
                << (count ? sum[i] / count : 0) << "\n";
    }
    rng.shuffle(root.deck);
    int node = actions[result.action].segment == "-"
                   ? -1
                   : int(root.nodes.size()) +
                         segment(root.tile(), actions[result.action]) - 1;
    int lock = node < 0 ? 254 : 255;
    for (int d = 0; root.tile() != '-'; d++) {
      auto moves = root.legal();
      size_t best = result.action;
      if (d && root.deck.size() <= 1)
        best = Endgame::solve(root).action;
      else if (d) {
        double high = -1;
        for (int k = 0; k < 12; k++) {
          size_t i = rng.pick(moves.size());
          Board b = root;
          b.place(b.current, moves[i]);
          double value = estimate(b, root.player);
          if (value > high) {
            high = value;
            best = i;
          }
        }
      }
      step(root, moves.at(best));
      if (lock == 255 && !root.nodes[root.root(node)].votes[seat])
        lock = d;
    }
    std::cout << root.scores[seat] - root.scores[1 - seat] << " " << lock
              << std::endl;
  }
};
} // namespace base
int main() {
  unsigned seed;
  while (std::cin >> seed)
    base::Reanalyse::run(seed);
}
