#include "mcts_core.hpp"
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
  static void chanceCases() {
    // D rotated 180 degrees closes the only city edge. C cannot be drawn.
    Board first("AABCD"), second("CBAAD");
    const auto moves = first.legal();
    size_t i = 0;
    for (const auto &move : moves) {
      if (move.x == 0 && move.y == -1 && move.r == 2 && move.segment == "-")
        break;
      ++i;
    }
    const Afterstate state(first, i), permuted(second, i);
    auto mass = state.mass();
    require(mass.total == 3 && mass.playable[0] == 2 && mass.playable[1] == 1 &&
            mass.playable[2] == 0);
    require(state.context().player == 1 && state.context().current == '-');
    require(state.resolve('A').remaining()[0] == 1);
    require(state.resolve('B').remaining()[2] == 1);
    for (char invalid : {'C', 'X', '-'}) {
      try {
        state.resolve(invalid);
        require(false);
      } catch (const std::invalid_argument &) {
      }
    }
    for (unsigned seed = 0; seed < 64; ++seed) {
      Random a(seed), b(seed);
      auto x = state.draw(a), y = permuted.draw(b);
      require(x.next.tile() == y.next.tile() && x.returned == y.returned);
      const auto forced = state.resolve(x.next.tile());
      require(x.next.remaining() == forced.remaining() &&
              x.next.points() == forced.points());
      require(x.next.remaining()[2] == 1);
    }
    // A blocked final bag must not trigger final scoring during placement.
    const Afterstate blocked(Board("CD"), i);
    require(!blocked.mass().total);
    Random rng(0);
    auto draw = blocked.draw(rng);
    require(draw.returned == "C" && draw.next.tile() == '-' &&
            draw.next.remaining()[2] == 1);
    require(blocked.resolve('-').winners() == draw.next.winners());
    Board last("B");
    auto options = last.legal();
    size_t monastery = 0;
    while (options.at(monastery).segment != "monastery")
      ++monastery;
    const Afterstate empty(last, monastery);
    require(empty.context().points[0] == 0 && empty.context().meeples[0] == 6);
    require(empty.resolve('-').points()[0] == 2);
    require(empty.draw(rng).next.points()[0] == 2);
    require(last.tile() == 'B' && last.meeples()[0] == 7);
  }
  static void run() {
    chanceCases();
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
