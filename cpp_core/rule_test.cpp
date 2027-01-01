#include "graph_v31.hpp"
#include <iostream>
#include <stdexcept>
namespace base {
void require(bool ok) {
  if (!ok)
    throw std::runtime_error("rule fixture failed");
}
template <class T> void golden(T actual) {
  T js{};
  require(bool(std::cin >> js) && actual == js);
}
struct RuleFixtures {
  static void run() {
    for (int p = 0; p < 8; ++p) {
      golden(oppositePort(p));
      for (int r = 0; r < 4; ++r)
        golden(rotatePort(p, r));
    }
    try {
      rotatePort(0, 4);
      require(false);
    } catch (const std::out_of_range &) {
    }
    for (bool gates : {true, false}) {
      Board b("");
      b.nodes.clear();
      b.cells.clear();
      b.place(gates ? 'S' : 'A', {0, 0, 0, "-"});
      b.place(gates ? 'T' : 'U', {0, 1, gates ? 2 : 0, "-"});
      auto field = [&](int y, int f) {
        auto c = b.cells.at({y, 0});
        // S,T have city and road before fields. A has road and monastery, U
        // just road.
        return b.root(c.offset + (c.id == 'U' ? 1 : 2) + f);
      };
      int first = field(gates ? 0 : 1, 0);
      golden(int(first == field(1, 1)));
      golden(int(first == field(1, 0)));
    }
    for (auto order : {"ABC", "C"}) {
      Board b(std::string(order) + "D");
      auto moves = b.legal();
      size_t i = 0;
      for (auto &a : moves) {
        if (a.x == 0 && a.y == -1 && a.r == 2 && a.segment == "-")
          break;
        ++i;
      }
      b.play(i);
      golden(b.tile());
      golden(b.deck);
      if (b.tile() == '-') {
        require(b.legal().empty() && b.winners() == std::vector<int>({0, 1}));
        try {
          b.play(0);
          require(false);
        } catch (const std::out_of_range &) {
        }
      }
    }
  }
};
} // namespace base
int main() { base::RuleFixtures::run(); }
