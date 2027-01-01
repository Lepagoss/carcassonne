#pragma once
#include "graph_v31.hpp"
#include <map>
#include <memory_resource>
#include <stdexcept>
namespace base {
using Outputs = std::map<std::string, std::vector<double>>;
// Prefix offsets count rows, not scalars. Edges and action nodes are global.
struct Packed {
  bool policy;
  std::pmr::vector<float> x, weight, f, actionFeat;
  std::pmr::vector<int32_t> src, dst, rel, nodeOffset, edgeOffset, players,
      global, seat, placementNode, rotation, placementOwner, placementOffset,
      actionOffset, targetOffset, targets, masks, maskOffset;
  std::vector<GraphBuffers> graphs;
  std::vector<Snapshot> states;
  explicit Packed(bool root = true, std::pmr::memory_resource *r =
                                        std::pmr::get_default_resource())
      : policy(root), x(r), weight(r), f(r), actionFeat(r), src(r), dst(r),
        rel(r), nodeOffset(r), edgeOffset(r), players(r), global(r), seat(r),
        placementNode(r), rotation(r), placementOwner(r), placementOffset(r),
        actionOffset(r), targetOffset(r), targets(r), masks(r), maskOffset(r) {
    for (auto p : {&nodeOffset, &edgeOffset, &placementOffset, &actionOffset,
                   &targetOffset, &maskOffset})
      p->push_back(0);
  }
  void add(Snapshot s, GraphBuffers g);
};
void finishBatch(const Packed &, std::vector<Outputs> &, const double *, size_t,
                 unsigned);
struct BatchBackend {
  // One synchronous frame in flight. Its row is the request ID.
  // An asynchronous implementation must finish all work before returning.
  using Replies = std::vector<std::pair<size_t, Outputs>>;
  virtual ~BatchBackend() = default;
  virtual Replies infer(const Packed &) = 0;
  std::vector<Outputs> ordered(const Packed &p) {
    auto rows = infer(p);
    if (rows.size() != p.states.size())
      throw std::invalid_argument("reply count");
    std::vector<Outputs> out(rows.size());
    std::vector<bool> seen(rows.size());
    for (auto &[id, heads] : rows) {
      if (id >= rows.size() || seen[id])
        throw std::invalid_argument("reply id");
      seen[id] = true;
      out[id] = std::move(heads);
    }
    return out;
  }
  virtual std::pmr::memory_resource *allocator() {
    return std::pmr::get_default_resource();
  }
};
std::vector<Outputs> forwardBatch(const Packed &, const uint32_t *,
                                  const float *, size_t, const double *,
                                  size_t);
Outputs forward(const Snapshot &, const uint32_t *, const float *, size_t,
                const double *, size_t);
} // namespace base
