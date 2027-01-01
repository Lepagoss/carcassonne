#pragma once
#include "graph_v31.hpp"
#include "random.hpp"
#include <memory>
namespace base {

// An afterstate has no current tile. It must not be evaluated or treated as a
// final Board before a draw (possibly exhausting all playable copies).
struct ChanceMass {
  std::array<int, 24> playable{};
  int total = 0;
};
struct Draw {
  Board next;
  std::string returned;
};
class Afterstate {
  Board board;

public:
  Afterstate(const Board &, size_t action);
  PublicContext context() const { return observe(board); }
  ChanceMass mass() const;
  Board resolve(char tile) const;
  Draw draw(Random &) const;
  Board canonicalDraw() const;
};

// Half-open ranges into the full joint action list, including no follower.
struct PlacementGroup {
  size_t begin, end;
};
std::vector<PlacementGroup> placementGroups(const std::vector<Action> &);
struct Evaluation {
  double value;
  std::vector<double> policy;
};
struct EvaluationRequest {
  size_t actionIndex;
  int actor;           // value perspective
  PublicContext state; // player to move can differ from actor
  GraphBuffers graph;
  std::vector<Action> actions;
};
struct Evaluator {
  virtual Evaluation evaluate(const EvaluationRequest &) = 0;
  virtual ~Evaluator() = default;
};

// Only the one-ply evaluator path of experiments/value-mixed.mjs.
// This sampler is not a specification of tree expansion.
namespace mixed {
std::vector<size_t> candidates(const std::vector<Action> &, Random &, size_t k);
size_t choose(const Board &, Random &, size_t k, Evaluator &);
} // namespace mixed
struct TorchScriptLoader {
  virtual std::unique_ptr<Evaluator> loadCpu(const std::string &ptPath) = 0;
  virtual ~TorchScriptLoader() = default;
};
struct RootStats {
  std::vector<unsigned> visits;
  std::vector<double> values;
};
struct Search {
  virtual RootStats run(const Snapshot &, const GraphV31 &, Evaluator &,
                        unsigned budget) = 0;
  virtual ~Search();
};
struct Reranker {
  virtual size_t select(const std::vector<Action> &, const RootStats &) = 0;
  virtual ~Reranker() = default;
};
} // namespace base
