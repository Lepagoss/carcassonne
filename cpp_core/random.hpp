#pragma once
#include <cstddef>
#include <cstdint>
#include <stdexcept>
#include <utility>
namespace base {
// Numeric initialization used by value-mixed.rng. The deck seed is separately
// hashed in board_dsu.cpp before it reaches this generator.
class Random {
  uint32_t state;

public:
  explicit Random(uint32_t seed) : state(seed) {}
  uint32_t next() {
    state += 0x6d2b79f5u;
    uint32_t x = (state ^ (state >> 15)) * (state | 1u);
    x ^= x + (x ^ (x >> 7)) * (x | 61u);
    return x ^ (x >> 14);
  }
  size_t pick(size_t n) {
    if (!n || n > UINT32_MAX)
      throw std::out_of_range("random domain");
    return (uint64_t(next()) * n) >> 32;
  }
  template <class Sequence> void shuffle(Sequence &sequence) {
    for (size_t n = sequence.size(); n > 1; --n)
      std::swap(sequence[n - 1], sequence[pick(n)]);
  }
};
} // namespace base
