#pragma once
#include "board_dsu.hpp"
#include <cstdint>
namespace base {
// Raw engine observations only. No inferred v3.1 indices or normalization.
struct PublicContext {
  std::array<int, 24> remaining;
  std::array<int, 2> points, meeples;
  int player;
  char current;
};
PublicContext observe(const Board &);
int rotatePort(int port, int quarterTurns);
int oppositePort(int port);
struct GraphBuffers {
  size_t width;
  std::vector<float> features;
  std::vector<int32_t> source, target, relation;
};
struct GraphV31 {
  virtual GraphBuffers encode(const Board &) const = 0;
  virtual ~GraphV31() = default;
};
} // namespace base
