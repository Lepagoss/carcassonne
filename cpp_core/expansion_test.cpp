#include "board_dsu.hpp"
#include <algorithm>
#include <iostream>
#include <stdexcept>
namespace base {
#define expect(ok) check((ok), __LINE__)
void check(bool ok, int line) {
  if (!ok)
    throw std::runtime_error("expansion mismatch line " + std::to_string(line));
}
struct RuleFixtures {
  static void barn() {
    Board b("B");
    b.nodes.clear();
    b.cells.clear();
    b.enableBarns();
    b.place('E', {0, 0, 0, "f1"});
    b.place('E', {0, -1, 2, "-"});
    b.player = 1;
    b.place('B', {1, 0, 0, "-"});
    auto options = [&]() {
      std::vector<Action> result;
      for (auto a : b.legal())
        if (a.x == 1 && a.y == 1 && a.r == 0 && a.segment.find("barn") == 0)
          result.push_back(a);
      return result;
    };
    expect(options().empty());
    b.place('B', {0, 1, 0, "-"});
    auto acts = options();
    expect(acts.size() == 1 && acts[0].segment == "barn0");
    b.place('B', acts[0]);
    int field = b.cornerField({1, 1}, 0);
    expect(field >= 0 && b.nodes[field].has_barn && b.usedBarns == 2);
    expect(b.stock[0] == 7 && b.scores[0] == 3 && b.scores[1] == 0);
    b.player = 0;
    for (auto a : b.legal())
      if (a.x == 2 && a.y == 1)
        expect(a.segment != "f1" && a.segment.find("barn") != 0);
    b.place('B', {3, 1, 0, "f1"});
    b.place('B', {2, 1, 0, "-"});
    expect(b.stock[0] == 7 && b.scores[0] == 4);
    b.settle(true);
    expect(b.scores[1] == 4 && b.scores[0] == 4);
  }
};
void river() {
  int seed, modern;
  for (int g = 0; g < 12; g++) {
    expect(bool(std::cin >> seed >> modern));
    auto b = Board::river(seed, modern);
    for (int ply = 1;; ply++) {
      int code, s0, m0, s1, m1, n, index;
      expect(bool(std::cin >> code >> s0 >> m0 >> s1 >> m1 >> n >> index));
      auto moves = b.legal();
      if (code != b.tile() || b.points() != std::array<int, 2>{s0, s1} ||
          b.meeples() != std::array<int, 2>{m0, m1} || int(moves.size()) != n) {
        std::cerr << seed << " " << modern << " ply " << ply << " tile " << code
                  << " " << int(b.tile()) << " legal " << n << " "
                  << moves.size() << " scores " << s0 << " " << s1 << " vs "
                  << b.points()[0] << " " << b.points()[1] << "\n";
        expect(false);
      }
      if (!n) {
        expect(ply >= 12 && b.tile() == '-');
        break;
      }
      int selected = -1;
      for (int j = 0; j < n; j++) {
        Action a;
        expect(bool(std::cin >> a.x >> a.y >> a.r >> a.segment));
        auto found =
            std::find_if(moves.begin(), moves.end(), [&](const Action &x) {
              return a.x == x.x && a.y == x.y && a.r == x.r &&
                     a.segment == x.segment;
            });
        expect(found != moves.end());
        if (j == index)
          selected = found - moves.begin();
        found->segment = "consumed";
      }
      expect(selected >= 0);
      b.play(selected);
    }
  }
}
} // namespace base
int main() {
  base::RuleFixtures::barn();
  base::river();
  std::cout << "Expansion fixtures passed\n";
}
