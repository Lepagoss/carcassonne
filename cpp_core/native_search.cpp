#include "native_search.hpp"
#include "gen2.hpp"
#include "geometry.hpp"
#include <algorithm>
#include <cmath>
#include <stdexcept>
namespace base {
NativeSearch::NativeSearch(const uint32_t *d, const float *w, size_t count,
                           const double *p, size_t len, const double *c,
                           size_t n, bool debug)
    : dims(d), weights(w), patch(p), champ(c), size(count), length(len),
      audit(debug) {
  // Seven heuristic coefficients, two 48-vectors, H rows, H biases,
  // H output coefficients and the scalar output bias.
  if (n <= 104 || (n - 104) % 50)
    throw std::invalid_argument("Champion shape");
  hidden = (n - 104) / 50;
}
Snapshot NativeSearch::snapshot(const Board &b) {
  Snapshot s{observe(b), {}};
  for (auto &[pos, t] : b.cells) {
    PublicTile tile{pos.second, pos.first, t.r, t.id};
    int i = t.offset;
    for (auto &part : geometry::tiles[t.id - 'A'].parts) {
      int seat = b.nodes[i].seat;
      if (seat >= 0 && b.nodes[b.root(i)].votes[seat]) {
        tile.seat = seat;
        tile.segment = part.name;
      }
      ++i;
    }
    s.tiles.push_back(tile);
  }
  return s;
}
Pair NativeSearch::policy(const Board &b, const std::string &k,
                          std::vector<double> &prior) {
  if (audit)
    calls.push_back("p" + k);
  auto z = forward(snapshot(b), dims, weights, size, patch, length);
  prior = std::move(z.at("joint"));
  auto &v = z.at("valueProbs");
  return {v[0], v[1]};
}
Pair NativeSearch::value(const Board &b, const std::string &k) {
  if (audit)
    calls.push_back("v" + k);
  auto z = forward(snapshot(b), dims, weights, size, patch, length);
  auto &v = z.at("patchedProbs");
  return {v[0], v[1]};
}
Pair NativeSearch::rank(const Board &b, int actor) {
  if (audit)
    calls.push_back("r" + std::to_string(actor) + RootPuct::key(b));
  auto g = GraphV31{}.encode(b);
  double raw[2][11]{}, score[2]{};
  const double phase = g.features[31];
  for (int i = 0; i < 2; i++) {
    auto p = g.features.data() + 180 * (1 + i);
    auto v = raw[i];
    v[0] = b.points()[i];
    v[1] = round(p[11] * 60);
    v[2] = round(p[10] * 60);
    v[3] = round(p[13] * 60);
    v[4] = round(p[12] * 60);
    v[5] = 2 * b.meeples()[i];
    v[10] = round(p[14] * 100);
    score[i] = v[0];
    for (int j = 0; j < 4; j++)
      score[i] += champ[j] * v[1 + j];
    score[i] += std::min(champ[6], (1 - phase) * champ[4]) * b.meeples()[i];
  }
  for (auto &t : snapshot(b).tiles)
    if (t.seat >= 0)
      raw[t.seat][6 + std::string("crmf").find(t.segment.front())]++;
  double q[48];
  int j = 0;
  for (double mul : {1., phase})
    for (int rep = 0; rep < 2; rep++)
      for (int k = 0; k < 11; k++)
        q[j++] = (raw[actor][k] - raw[1 - actor][k]) * mul;
  q[44] = actor != b.turn();
  q[45] = q[44] * (1 - phase);
  q[46] = phase;
  q[47] = .4;
  if (audit)
    ranks.insert(ranks.end(), q, q + 48);
  for (int i = 0; i < 48; i++)
    q[i] = (q[i] - champ[7 + i]) / champ[55 + i];
  const double *w = champ + 103;
  const double *bias = w + 48 * hidden;
  double pred = 0;
  for (size_t i = 0; i < hidden; i++) {
    double t = 0;
    for (int k = 0; k < 48; k++)
      t += q[k] * w[48 * i + k];
    t += bias[i];
    double y = t >= 0 ? t / (1 + exp(-t)) : t * exp(t) / (1 + exp(t));
    pred += y * bias[hidden + i];
  }
  Pair result{score[actor] - champ[5] * score[1 - actor],
              pred + bias[2 * hidden]};
  if (audit)
    ranks.insert(ranks.end(), result.begin(), result.end());
  return result;
}
} // namespace base
namespace base {
void NativeSearch::evaluate(const std::vector<Query> &queries) {
  auto start =
      times ? PhaseTimes::Clock::now() : PhaseTimes::Clock::time_point{};
  if (times)
    widths.push_back(queries.size());
  Packed batch(queries.front().policy != nullptr,
               backend ? backend->allocator()
                       : std::pmr::get_default_resource());
  for (auto &q : queries) {
    if (audit)
      calls.push_back((q.policy ? "p" : "v") + *q.key);
    auto s = snapshot(*q.board);
    batch.add(s, GraphV31{}.encode(s));
  }
  if (times) {
    times->packing += PhaseTimes::ms(start);
    start = PhaseTimes::Clock::now();
  }
  auto outputs = backend
                     ? backend->ordered(batch)
                     : forwardBatch(batch, dims, weights, size, patch, length);
  if (backend)
    finishBatch(batch, outputs, patch, length, dims[3]);
  if (times)
    times->inference += PhaseTimes::ms(start);
  if (outputs.size() != queries.size())
    throw std::runtime_error("batch length");
  for (size_t i = 0; i < queries.size(); i++) {
    auto &q = queries[i];
    auto &o = outputs[i];
    if (q.policy)
      *q.policy = std::move(o.at("joint"));
    auto &v = o.at(q.policy ? "valueProbs" : "patchedProbs");
    *q.answer = {v.at(0), v.at(1)};
  }
}
} // namespace base
