#include "gen2.hpp"
#include "geometry.hpp"
#include <algorithm>
#include <cmath>
#include <set>
#include <stdexcept>
namespace base {
namespace {
using V = std::vector<float>;
using D = std::vector<double>;
double sigmoid(double x) {
  return x >= 0 ? 1 / (1 + exp(-x)) : exp(x) / (1 + exp(x));
}
void activate(V &a) {
  for (auto &x : a)
    x = float(x * sigmoid(x));
}
D softmax(const D &a) {
  D v;
  double hi = *std::max_element(a.begin(), a.end()), sum = 0;
  for (double x : a) {
    v.push_back(exp(x - hi));
    sum += v.back();
  }
  for (auto &x : v)
    x /= sum;
  return v;
}
struct Linear {
  int in, out;
  const float *w, *b;
  V operator()(const V &x) const {
    if (x.size() % in)
      throw std::invalid_argument("shape");
    V result(x.size() / in * out);
    for (size_t n = 0; n < x.size() / in; n++)
      for (int i = 0; i < out; i++) {
        auto p = w + i * in;
        auto a = x.data() + n * in;
        double sum = b ? b[i] : 0;
        int j = 0;
        for (; j + 3 < in; j += 4)
          sum += double(a[j]) * p[j] + double(a[j + 1]) * p[j + 1] +
                 double(a[j + 2]) * p[j + 2] + double(a[j + 3]) * p[j + 3];
        for (; j < in; j++)
          sum += double(a[j]) * p[j];
        result[n * out + i] = float(sum);
      }
    return result;
  }
};
struct Reader {
  const float *p;
  size_t left;
  const float *take(size_t n) {
    if (n > left)
      throw std::invalid_argument("short weights");
    auto q = p;
    p += n;
    left -= n;
    return q;
  }
  Linear linear(int a, int b, bool bias = true) {
    return {a, b, take(a * b), bias ? take(b) : nullptr};
  }
};
struct Head {
  Linear a, b;
  V operator()(const V &input) const {
    auto x = a(input);
    activate(x);
    return b(x);
  }
};
D fields(const GraphBuffers &g, int seat, int remain, int stock) {
  D f(32);
  std::set<int> cities;
  auto at = [&](int n, int i) { return g.features[n * 180 + i]; };
  auto count = [&](int n, int i) { return int(round(7 * at(n, 134 + i))); };
  auto leads = [&](int n) { return at(n, 144 + seat) > 0; };
  for (int n = 0; n < int(g.features.size() / 180); ++n)
    if (at(n, 129)) {
      int a = count(n, seat), b = count(n, 1 - seat);
      if (!a && !b) {
        f[16]++;
        f[17] = std::max(f[17], at(n, 133));
        f[18] += at(n, 132);
      }
      if (!a)
        continue;
      f[0] += a;
      f[8] += a - b;
      if (!leads(n)) {
        f[4]++;
        continue;
      }
      f[1]++;
      f[a > b ? 2 : 3]++;
      f[5] += at(n, 132);
      f[6] += at(n, 133);
      f[7] += at(n, 131);
      if (b)
        f[9] += at(n, 132);
      for (int j = 0; j < 6; j++)
        f[10 + j] += at(n, 163 + j);
      f[30] += b;
      f[31] += at(n, 133);
    }
  for (size_t i = 0; i < g.edges.size(); i += 4)
    if (g.edges[i + 2] == 41 && leads(g.edges[i]))
      cities.insert(g.edges[i + 1]);
  int matches = 0;
  for (int n : cities) {
    f[26] += at(n, 128);
    int prev = -1;
    for (size_t i = 0; i < g.ports.size(); i += 3)
      if (g.ports[i + 1] == n && prev != g.ports[i]) {
        prev = g.ports[i];
        f[27] += at(prev, 121);
        ++matches;
      }
  }
  f[26] /= std::max<size_t>(1, cities.size());
  f[27] /= std::max(1, matches);
  for (size_t i = 0; i < g.pairs.size(); i += 7) {
    int a = g.pairs[i + 1], b = g.pairs[i + 2],
        x = count(a, seat) + count(b, seat),
        y = count(a, 1 - seat) + count(b, 1 - seat);
    if (!x)
      continue;
    if ((leads(a) && count(b, 1 - seat)) || (leads(b) && count(a, 1 - seat))) {
      double v = std::max(0., g.fractions[i / 7]);
      f[19]++;
      f[20] += v;
      f[21] = std::max(f[21], v);
      f[22] += g.pairs[i + 4] != 0;
    }
    bool prior = leads(a) || leads(b);
    f[23] += prior && x < y;
    f[24] += !prior && x >= y;
    f[25] += x == y;
  }
  for (int i : {0, 8, 30})
    f[i] /= 7;
  for (int i : {1, 2, 3, 4, 16, 19, 20, 22, 23, 24, 25})
    f[i] /= 72;
  f[28] = stock / 7.;
  f[29] = remain / 72.;
  return f;
}
} // namespace
Outputs forward(const Snapshot &s, const uint32_t *dims, const float *weights,
                size_t size, const double *patch, size_t length) {
  for (int i = 0; i < 4; i++)
    if (dims[i] > 4096 || (!dims[i] && i < 3))
      throw std::invalid_argument("dimensions");
  int h = dims[0], depth = dims[1], old = dims[2], r = dims[3];
  if (depth > 64 || length != size_t(r ? 36 * r + 3 : 0))
    throw std::invalid_argument("model");
  auto b = Board::fromPublic(s);
  Outputs out;
  if (b.tile() == '-') {
    auto winners = b.winners();
    out["valueProbs"].resize(2);
    for (auto i : winners)
      out["valueProbs"][i] = 1. / winners.size();
    return out;
  }
  auto g = GraphV31{}.encode(b);
  int n = g.merges.empty() ? g.features.size() / 180 : g.merges[1];
  auto row = [&](int i) { return g.features.data() + 180 * i; };
  Reader reader{weights, size};
  V input, degree(n);
  for (int i = 0; i < n; i++)
    input.insert(input.end(), row(i), row(i) + 129);
  auto x = reader.linear(129, h)(input);
  activate(x);
  auto &e = g.edges;
  size_t end = 0;
  while (end < e.size() && e[end + 2] < 39) {
    degree[e[end + 1]] += e[end + 3];
    end += 4;
  }
  for (int block = 0; block < depth; block++) {
    auto msg = reader.linear(h, h, false)(x), next = reader.linear(h, h)(x);
    auto gate = reader.take(39 * h), scale = reader.take(h),
         bias = reader.take(h);
    V agg(n * h), factor(39 * h);
    for (int i = 0; i < 39 * h; i++)
      factor[i] = float(2 * sigmoid(gate[i]));
    for (size_t i = 0; i < end; i += 4)
      for (int j = 0; j < h; j++)
        agg[e[i + 1] * h + j] +=
            (msg[e[i] * h + j] * factor[e[i + 2] * h + j]) * e[i + 3];
    for (int i = 0; i < n; i++) {
      double mean = 0, var = 0;
      for (int j = i * h; j < (i + 1) * h; j++) {
        float v = next[j] + agg[j] / std::max(1.f, degree[i]);
        next[j] = x[j] + float(v * sigmoid(v));
        mean += next[j];
      }
      mean /= h;
      for (int j = i * h; j < (i + 1) * h; j++) {
        double d = next[j] - mean;
        var += d * d;
      }
      double inv = 1 / sqrt(var / h + 1e-5);
      for (int j = 0; j < h; j++)
        x[i * h + j] =
            float((next[i * h + j] - mean) * inv * scale[j] + bias[j]);
    }
  }
  V pool(h);
  for (int i = 0; i < n * h; i++)
    pool[i % h] += x[i];
  for (auto &v : pool)
    v /= n;
  auto mean = reader.take(48), scale = reader.take(48);
  Head frozen{reader.linear(48, old), reader.linear(old, 1)};
  auto rot = reader.take(96),
       tile = reader.take(800) + 32 * (b.tile() - 'A' + 1);
  auto head = [&](int in, int width) {
    return Head{reader.linear(in, h), reader.linear(h, width)};
  };
  auto value = head(3 * h + 48, 2), pl = head(3 * h + 56, 1),
       me = head(4 * h + 77, 1);
  if (reader.left)
    throw std::invalid_argument("extra weights");
  auto node = [&](V &v, int id) {
    v.insert(v.end(), x.begin() + id * h, x.begin() + (id + 1) * h);
  };
  int remaining = 0;
  for (int a : b.remaining())
    remaining += a;
  double raw[2][11]{};
  for (int i = 0; i < 2; i++) {
    auto a = row(1 + i);
    auto v = raw[i];
    v[0] = b.points()[i];
    v[1] = round(a[11] * 60);
    v[2] = round(a[10] * 60);
    v[3] = round(a[13] * 60);
    v[4] = round(a[12] * 60);
    v[5] = 2 * b.meeples()[i];
    v[10] = round(a[14] * 100);
  }
  for (auto &t : s.tiles)
    if (t.seat >= 0)
      raw[t.seat][6 + std::string("crmf").find(t.segment.front())]++;
  for (int i = 0; i < 2; i++) {
    V f, q;
    double progress = row(0)[31], relative = i != b.turn();
    for (double mul : {1., progress})
      for (int repeat = 0; repeat < 2; repeat++)
        for (int k = 0; k < 11; k++)
          f.push_back((raw[i][k] - raw[1 - i][k]) * mul);
    for (double v : {relative, relative * (1 - progress), progress, .4})
      f.push_back(v);
    for (int j = 0; j < 48; j++)
      q.push_back((f[j] - mean[j]) / scale[j]);
    float baseline = frozen(q)[0];
    V v;
    node(v, i + 1);
    node(v, 0);
    v.insert(v.end(), pool.begin(), pool.end());
    v.insert(v.end(), f.begin(), f.end());
    auto z = value(v);
    double logit = float(baseline + z[0]);
    out["oldLogits"].push_back(baseline);
    out["margin"].push_back(z[1]);
    out["valueLogits"].push_back(logit);
    auto field = fields(g, i, remaining, b.meeples()[i]);
    out["fields"].insert(out["fields"].end(), field.begin(), field.end());
    double delta[3]{};
    if (r) {
      for (int j = 0; j < r; j++) {
        double t = 0;
        for (int k = 0; k < 32; k++)
          t += field[k] * patch[k * r + j];
        double a = tanh(t + patch[32 * r + j]);
        for (int k = 0; k < 3; k++)
          delta[k] += a * patch[33 * r + 3 * j + k];
      }
      for (int k = 0; k < 3; k++)
        delta[k] += patch[36 * r + k];
    }
    out["patchedLogits"].push_back(logit + delta[0]);
    out["patchedMargin"].push_back(z[1] + delta[1]);
    out["fieldAuxPoints"].push_back(216 * delta[2]);
  }
  out["valueProbs"] = softmax(out["valueLogits"]);
  out["patchedProbs"] = softmax(out["patchedLogits"]);
  auto &actions = g.actions;
  if (actions.empty())
    throw std::invalid_argument("no actions");
  for (size_t i = 0; i < actions.size();) {
    int id = actions[i], rotation = actions[i + 1];
    V prefix;
    for (int k : {id, 0, b.turn() + 1})
      node(prefix, k);
    auto embed = [&](V &v) {
      v.insert(v.end(), rot + rotation * 24, rot + rotation * 24 + 24);
      v.insert(v.end(), tile, tile + 32);
    };
    V placement = prefix;
    embed(placement);
    out["placementLogits"].push_back(pl(placement)[0]);
    D logits;
    while (i < actions.size() && actions[i] == id &&
           actions[i + 1] == rotation) {
      int seg = actions[i + 2];
      i += 3;
      V a(19), avg(h);
      std::set<int> targets;
      if (!seg)
        a[0] = 1;
      else {
        auto &part = geometry::tiles[b.tile() - 'A'].parts.at(seg - 1);
        int kind = std::string("-crfm").find(part.name.front());
        a[kind] = 1;
        a[17] = part.shields;
        a[18] = part.cities.size() / 4.;
        for (int label : part.labels) {
          int lane = rotatePort(label, rotation);
          a[kind == 3 ? 9 + lane : 5 + lane / 2] = 1;
          for (size_t j = 0; j < g.ports.size(); j += 3)
            if (g.ports[j] == id &&
                g.ports[j + 2] == (kind == 3 ? 21 + lane : 13 + lane / 2) &&
                row(g.ports[j + 1])[kind])
              targets.insert(g.ports[j + 1]);
        }
      }
      for (int t : targets)
        for (int j = 0; j < h; j++)
          avg[j] += x[t * h + j];
      if (!targets.empty())
        for (auto &v : avg)
          v /= targets.size();
      V v = prefix;
      v.insert(v.end(), avg.begin(), avg.end());
      embed(v);
      v.insert(v.end(), a.begin(), a.end());
      v.push_back(!targets.empty());
      v.push_back(targets.size() / 4.);
      logits.push_back(me(v)[0]);
    }
    auto probs = softmax(logits);
    out["meepleLogits"].insert(out["meepleLogits"].end(), logits.begin(),
                               logits.end());
    out["meepleProbs"].insert(out["meepleProbs"].end(), probs.begin(),
                              probs.end());
    out["sizes"].push_back(logits.size());
  }
  out["placementProbs"] = softmax(out["placementLogits"]);
  int j = 0;
  for (size_t i = 0; i < out["sizes"].size(); i++)
    for (int k = 0; k < out["sizes"][i]; k++)
      out["joint"].push_back(out["placementProbs"][i] *
                             out["meepleProbs"][j++]);
  return out;
}
} // namespace base
