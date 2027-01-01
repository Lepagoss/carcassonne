#pragma once
#include "graph_v31.hpp"
#include <memory>
namespace base {
struct Evaluation {
  float value;
  std::vector<float> policy;
};
struct Evaluator {
  virtual Evaluation evaluate(const GraphBuffers &,
                              const std::vector<Action> &) = 0;
  virtual ~Evaluator() = default;
};
struct TorchScriptLoader {
  virtual std::unique_ptr<Evaluator> loadCpu(const std::string &ptPath) = 0;
  virtual ~TorchScriptLoader() = default;
};
struct RootStats {
  std::vector<unsigned> visits;
  std::vector<double> values;
};
struct Search {
  virtual RootStats run(const Board &, const GraphV31 &, Evaluator &,
                        unsigned budget) = 0;
  virtual ~Search();
};
struct Reranker {
  virtual size_t select(const std::vector<Action> &, const RootStats &) = 0;
  virtual ~Reranker() = default;
};
} // namespace base
