#pragma once
#include "board_dsu.hpp"
namespace base::geometry {
struct Part {
  std::string name;
  int shields, open;
  std::vector<int> cities, labels;
};
struct Tile {
  int count;
  std::array<int, 12> ports;
  std::vector<Part> parts;
  std::array<int, 4> water;
};
inline const Tile tiles[] = {
#include "tiles.inc"
};
static_assert(std::size(tiles) == 48);
inline int port(char id, int r, int d, int half = -1) {
  int side = (d + 4 - r) % 4;
  return tiles[id - 'A'].ports[half < 0 ? side : 4 + 2 * side + half];
}
using Pos = std::pair<int, int>;
inline Pos neighbor(Pos p, int d) {
  constexpr int dy[] = {-1, 0, 1, 0}, dx[] = {0, 1, 0, -1};
  return {p.first + dy[d], p.second + dx[d]};
}
} // namespace base::geometry
