#pragma once
#include "gen2.hpp"
#include "root_puct.hpp"
namespace base {
struct NativeSearch final : RootAdapter {
  const uint32_t *dims;
  const float *weights;
  const double *patch, *champ;
  size_t size, length, hidden;
  bool audit;
  std::vector<int32_t> widths;
  BatchBackend *backend = nullptr;
  void evaluate(const std::vector<Query> &) override;
  std::vector<std::string> calls;
  std::vector<double> ranks;
  NativeSearch(const uint32_t *, const float *, size_t, const double *, size_t,
               const double *, size_t, bool);
  static Snapshot snapshot(const Board &);
  Pair policy(const Board &, const std::string &,
              std::vector<double> &) override;
  Pair value(const Board &, const std::string &) override;
  Pair rank(const Board &, int) override;
};
} // namespace base
