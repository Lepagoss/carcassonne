#include "native_search.hpp"
#include <algorithm>
#include <iostream>

using namespace base;
namespace {
struct Fake final : BatchBackend {
  int mode = 0;
  Replies infer(const Packed &p) override {
    Replies rows;
    for (size_t i = 0; i < p.states.size(); i++) {
      const auto &s = p.states[i].context;
      Outputs h;
      h["valueLogits"] = {.01 * (s.current - 'A'), .1 * s.player};
      h["margin"] = h["oldLogits"] = {0., 0.};
      if (p.policy) {
        auto a = p.placementOffset[i], b = p.placementOffset[i + 1];
        h["placementLogits"].resize(b - a);
        h["meepleLogits"].resize(p.actionOffset[b] - p.actionOffset[a]);
      }
      rows.emplace_back(i, std::move(h));
    }
    std::reverse(rows.begin(), rows.end());
    if (mode == 1)
      rows.front().first = rows.back().first;
    if (mode == 2)
      rows.pop_back();
    if (mode == 3)
      rows.front().second.at("valueLogits").clear();
    return rows;
  }
};
} // namespace
int main() {
  uint32_t dims[] = {16, 1, 1, 0};
  double champion[154]{};
  std::fill(champion + 55, champion + 103, 1.);
  NativeSearch solver(dims, nullptr, 0, nullptr, 0, champion, 154, false);
  Fake fake;
  solver.backend = &fake;
  std::vector<RootRequest> jobs;
  for (unsigned i = 1; i <= 8; i++)
    jobs.push_back({NativeSearch::snapshot(Board(i)), i, i});
  auto batch = RootPuct::batch(jobs, solver);
  for (size_t i = 0; i < jobs.size(); i++) {
    const auto &j = jobs[i];
    auto b = RootPuct::run(j.input, j.seed, j.budget, solver);
    const auto &a = batch[i];
    if (a.trace != b.trace || a.visits != b.visits ||
        a.selected != b.selected || a.replies != b.replies)
      throw std::runtime_error("row mismatch");
  }
  for (fake.mode = 1; fake.mode <= 3; fake.mode++) {
    try {
      RootPuct::batch(jobs, solver);
    } catch (const std::invalid_argument &) {
      continue;
    }
    throw std::runtime_error("accepted invalid backend result");
  }
  std::cout << "Reordered replies and malformed batches PASS\n";
}
