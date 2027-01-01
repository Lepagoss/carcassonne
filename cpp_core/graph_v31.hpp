#pragma once
#include "board_dsu.hpp"
#include <cstdint>
namespace base {
struct PublicContext {
  std::array<int, 24> remaining;
  std::array<int, 2> points, meeples;
  int player;
  char current;
};
PublicContext observe(const Board &);
int rotatePort(int port, int quarterTurns);
int oppositePort(int port);
struct PublicTile {
  int x, y, rotation;
  char id;
  int seat = -1;
  std::string segment = "-";
};
struct Snapshot {
  PublicContext context;
  std::vector<PublicTile> tiles;
};
struct GraphBuffers {
  static constexpr int width = 180, relations = 47;
  std::vector<double> features;
  std::vector<int32_t> edges, masks, ports, actions, merges, contacts, pairs,
      variants;
  std::vector<double> fractions;
  int multiports = 0;
  int add(int flag);
  void link(int a, int b, int forward, int reverse, int weight = 1);
};
struct GraphV31 {
  GraphBuffers encode(const Board &) const;
  GraphBuffers encode(const Snapshot &) const;

private:
  GraphBuffers build(const Board &, const PublicContext &) const;
};
} // namespace base
