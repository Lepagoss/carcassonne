#include "graph_v31.hpp"
#include <stdexcept>
namespace base {
PublicContext observe(const Board &b) {
  return {b.remaining(), b.points(), b.meeples(), b.turn(), b.tile()};
}
int rotatePort(int p, int r) {
  if (p < 0 || p >= 8 || r < 0 || r >= 4)
    throw std::out_of_range("port or rotation");
  return (p + 2 * r) % 8;
}
int oppositePort(int p) { return rotatePort(p, 2) ^ 1; }
} // namespace base
