#include "graph_v31.hpp"
#include <iostream>
#include <stdexcept>
using namespace base;
int seed, step;
template <class T> void check(T expected) {
  T actual{};
  if (!(std::cin >> actual) || actual != expected) {
    std::cerr << "seed " << seed << " step " << step << " JS " << actual
              << " C++ " << expected << "\n";
    throw std::runtime_error("fixture mismatch");
  }
}
int main(int argc, char **argv) {
  std::ios::sync_with_stdio(false);
  std::cin.tie(nullptr);
  int count = argc == 2 ? std::stoi(argv[1]) : 500;
  if (count <= 0)
    return 1;
  size_t states = 0, actions = 0, ties = 0;
  for (seed = 1; seed <= count; ++seed) {
    Board b(seed);
    for (step = 0;; ++step) {
      ++states;
      auto ctx = observe(b);
      check(ctx.current);
      check(ctx.player);
      check(b.winners().size());
      for (int k : b.winners())
        check(k);
      for (int k = 0; k < 2; ++k) {
        check(ctx.points[k]);
        check(ctx.meeples[k]);
      }
      for (int n : ctx.remaining)
        check(n);
      auto moves = b.legal();
      actions += moves.size();
      check(moves.size());
      size_t choice;
      if (!(std::cin >> choice))
        return 1;
      for (auto &a : moves) {
        check(a.x);
        check(a.y);
        check(a.r);
        check(a.segment);
      }
      if (b.tile() == '-') {
        ties += b.winners().size() == 2;
        break;
      }
      b.play(choice);
    }
  }
  std::string extra;
  if (std::cin >> extra)
    return 1;
  std::cout << count << " games " << states << " states " << actions
            << " ordered actions " << ties << " ties\n";
}
