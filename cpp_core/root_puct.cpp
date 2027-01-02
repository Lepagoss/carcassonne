#include "root_puct.hpp"
#include "geometry.hpp"
#include <algorithm>
#include <cmath>
#include <limits>
#include <map>
#include <openssl/sha.h>
#include <stdexcept>
#include <tuple>
namespace base {
namespace {
using std::to_string;
std::string type(const std::string &id) {
  switch (id.at(0)) {
  case 'c':
    return "city";
  case 'r':
    return "road";
  case 'm':
    return "monastery";
  case 'f':
    return "field";
  default:
    throw std::invalid_argument("segment");
  }
}
uint32_t hashSeed(const std::string &text) {
  unsigned char bytes[SHA256_DIGEST_LENGTH];
  if (!SHA256(reinterpret_cast<const unsigned char *>(text.data()), text.size(),
              bytes))
    throw std::runtime_error("digest");
  uint32_t result = 0;
  for (int i = 0; i < 4; i++)
    result = (result << 8) | bytes[i];
  return result;
}
std::vector<int32_t> sample(const std::vector<Action> &moves, uint32_t seed,
                            int width) {
  auto groups = placementGroups(moves);
  Random rng(seed);
  std::vector<int32_t> result;
  while (width-- && !groups.empty()) {
    auto index = rng.pick(groups.size());
    auto group = groups[index];
    groups.erase(groups.begin() + index);
    for (size_t i = group.begin; i < group.end; ++i)
      result.push_back(i);
  }
  if (result.empty())
    throw std::invalid_argument("no placements");
  return result;
}
void validate(Pair v) {
  if (!std::isfinite(v[0] + v[1]) || v[0] < 0 || v[1] < 0 ||
      std::abs(v[0] + v[1] - 1) >= 1e-8)
    throw std::invalid_argument("probabilities");
}
int reply(const Board &state, const std::string &key, RootAdapter &adapter) {
  std::string json = "[\"residual-on-common-reply-v1\",\"";
  for (char c : key) {
    if (c == '"')
      json += '\\';
    json += c;
  }
  auto indices = sample(state.legal(), hashSeed(json + "\"]"), 4);
  std::vector<Pair> scores;
  for (int index : indices) {
    auto child = Afterstate(state, index).canonicalDraw();
    auto v = adapter.rank(child, state.turn());
    if (!std::isfinite(v[0]) || !std::isfinite(v[1]))
      throw std::invalid_argument("rank");
    scores.push_back(v);
  }
  for (int j = 0; j < 2; ++j) {
    double lo = scores.front()[j], hi = lo;
    for (auto v : scores) {
      lo = std::min(lo, v[j]);
      hi = std::max(hi, v[j]);
    }
    for (auto &v : scores)
      v[j] = hi - lo < 1e-12 ? .5 : (v[j] - lo) / (hi - lo);
  }
  auto best =
      std::max_element(scores.begin(), scores.end(), [](Pair a, Pair b) {
        return a[0] + a[1] < b[0] + b[1];
      });
  return indices[best - scores.begin()];
}
} // namespace
std::string RootPuct::actionKey(const Action &a) {
  return "[" + to_string(a.x) + "," + to_string(a.y) + "," + to_string(a.r) +
         "," +
         (a.segment == "-"
              ? "null,null"
              : "\"" + type(a.segment) + "\",\"" + a.segment + "\"") +
         ",null]";
}
// Exact legacy v1 serialization for the standard p1/p2 seats. Never serialize
// future order. Closed features may retain segment history but have zero votes.
std::string RootPuct::key(const Board &b) {
  std::string s = "[1,null,";
  s += b.current == '-' ? "\"finished\"," : "\"playing\",";
  s += to_string(b.cells.size()) + "," +
       (b.current == '-' ? std::string("null")
                         : std::string("\"") + b.current + "\"") +
       "," + to_string(b.player) + ",[";
  for (int i = 0; i < 2; ++i) {
    if (i)
      s += ',';
    s += "[\"p" + to_string(i + 1) + "\"," + to_string(b.scores[i]) + "," +
         to_string(b.stock[i]) + "]";
  }
  s += "],[";
  for (auto &[p, t] : b.cells) {
    if (s.back() != '[')
      s += ',';
    s += "[" + to_string(p.second) + "," + to_string(p.first) + ",\"" + t.id +
         "\"," + to_string(t.r) + ",";
    std::string follower = "null";
    int i = t.offset;
    for (auto &part : geometry::tiles[t.id - 'A'].parts) {
      int seat = b.nodes[i].seat;
      if (seat >= 0 && b.nodes[b.root(i)].votes[seat])
        follower = "[\"p" + to_string(seat + 1) + "\",\"" + type(part.name) +
                   "\",\"" + part.name + "\"]";
      ++i;
    }
    s += follower + "]";
  }
  s += "],[";
  auto counts = b.remaining();
  for (int i = 0; i < 24; i++) {
    if (i)
      s += ',';
    s += "[\"";
    s += char('A' + i);
    s += "\"," + to_string(counts[i]) + "]";
  }
  return s + "]]";
}

PuctResult RootPuct::run(const Snapshot &snapshot, uint32_t seed,
                         unsigned budget, RootAdapter &adapter) {
  return std::move(batch({{snapshot, seed, budget}}, adapter).front());
}
std::vector<PuctResult>
RootPuct::batch(const std::vector<RootRequest> &requests,
                RootAdapter &adapter) {
  struct Tree {
    Board root;
    std::string suffix, rootKey;
    std::vector<double> policy;
    Pair value{};
    std::map<std::string, int> replies;
    std::map<std::string, Pair> leaves;
    Pair *pending = nullptr;
  };
  const size_t count = requests.size();
  if (!count || count > 8)
    throw std::invalid_argument("batch size");
  std::vector<Tree> trees;
  trees.reserve(count);
  std::vector<PuctResult> results(count);
  std::vector<Query> queries;
  for (size_t t = 0; t < count; t++) {
    const auto &[snapshot, seed, budget] = requests[t];
    auto &out = results[t];
    if (!budget || budget > 320)
      throw std::invalid_argument("budget");
    Board root = Board::fromPublic(snapshot);
    const auto moves = root.legal();
    int seat = root.turn();
    auto suffix =
        "," + to_string(snapshot.tiles.size()) + "," + to_string(seat);

    out.indices = sample(moves,
                         hashSeed("[\"residual-on-common-root-v1\"," +
                                  to_string(seed) + suffix + "]"),
                         24);
    std::vector<double> policy(moves.size());

    auto k = key(root);
    trees.push_back({std::move(root), suffix, k, std::move(policy)});
    auto &tree = trees.back();
    queries.push_back({&tree.root, &tree.rootKey, &tree.value, &tree.policy});
  }
  adapter.evaluate(queries);
  for (size_t t = 0; t < count; t++) {
    auto &out = results[t];
    auto &tree = trees[t];
    auto &value = tree.value;
    auto &policy = tree.policy;
    validate(value);
    if (policy.size() != tree.root.legal().size())
      throw std::invalid_argument("policy width");
    double den = 0;
    for (int i : out.indices) {
      double v = policy[i];
      if (!std::isfinite(v) || v < 0)
        throw std::invalid_argument("prior");
      out.priors.push_back(v);
      den += v;
    }
    if (!(den > 0 && std::isfinite(den)))
      throw std::invalid_argument("prior mass");
    for (double &v : out.priors)
      v /= den;
    int n = out.indices.size();
    out.visits.resize(n);
    out.sums.resize(2 * n);
  }
  // Each live tree has at most one outstanding evaluation. Back up
  // before selecting again, including cache hits and terminal leaves.
  std::vector<Board> leavesBatch;
  leavesBatch.reserve(count);
  std::vector<unsigned> completed(count);
  auto backup = [&](size_t t) {
    auto &out = results[t];
    auto q = *trees[t].pending;
    validate(q);
    size_t offset = 12 * completed[t]++;
    int best = out.trace[offset + 1];
    out.trace[offset + 5] = q[0];
    out.trace[offset + 6] = q[1];
    ++out.visits[best];
    for (int p = 0; p < 2; ++p)
      out.sums[2 * best + p] += q[p];
    trees[t].pending = nullptr;
  };
  for (;;) {
    queries.clear();
    leavesBatch.clear();
    for (size_t t = 0; t < count; t++) {
      while (completed[t] < requests[t].budget) {
        unsigned j = completed[t];
        auto seed = requests[t].seed;
        auto &out = results[t];
        auto &[root, suffix, rootKey, policy, value, replies, leaves, pending] =
            trees[t];
        int seat = root.turn(), n = out.indices.size();
        auto mean = [&](int i) {
          return out.sums[2 * i + seat] / out.visits[i];
        };
        double used = 0;
        for (int i = 0; i < n; ++i)
          if (out.visits[i])
            used += out.priors[i];
        double fpu = value[seat] - .12 * std::sqrt(used), max = -INFINITY;
        int best = 0;
        for (int i = 0; i < n; ++i) {
          double score =
              (out.visits[i] ? mean(i) : fpu) +
              1.15 * out.priors[i] * std::sqrt(j + 1) / (out.visits[i] + 1);
          if (score > max) {
            best = i;
            max = score;
          }
        }
        uint32_t chance =
            hashSeed("[\"frontier-value-gate-chance-v1\",\"" + to_string(seed) +
                     "\"" + suffix + "," + to_string(j) + "]");
        auto start = adapter.times ? PhaseTimes::Clock::now()
                                   : PhaseTimes::Clock::time_point{};
        Random rng(chance);
        Board v = Afterstate(root, out.indices[best]).draw(rng).next;
        char first = v.tile();
        bool hit = false;
        std::string replyKey = "null";
        if (first != '-') {
          auto k = key(v);
          auto [it, inserted] = replies.try_emplace(k);
          hit = !inserted;
          if (inserted) {
            auto r = adapter.times ? PhaseTimes::Clock::now()
                                   : PhaseTimes::Clock::time_point{};
            it->second = reply(v, k, adapter);
            if (adapter.times) {
              double elapsed = PhaseTimes::ms(r);
              adapter.times->reply += elapsed;
              adapter.times->rules -= elapsed;
            }
          }
          replyKey = actionKey(v.legal().at(it->second));
          // Play on the original determinization, not on the ranker's canonical
          // bag.
          v.play(it->second);
        }
        auto k = key(v);
        auto [it, inserted] = leaves.try_emplace(k);
        auto &q = it->second;
        auto finalTile = v.tile();
        bool terminal = finalTile == '-';
        if (inserted) {
          if (terminal) {
            const auto winners = v.winners();
            for (int w : winners)
              q[w] = 1. / winners.size();
          } else {
            std::sort(v.deck.begin(), v.deck.end());
            leavesBatch.push_back(std::move(v));
            queries.push_back({&leavesBatch.back(), &it->first, &q, nullptr});
          }
        }
        pending = &q;
        out.replies.push_back(replyKey);
        out.trace.insert(out.trace.end(),
                         {double(chance), double(best), fpu,
                          double(out.visits[best]),
                          out.visits[best] ? mean(best) : -1., q[0], q[1],
                          double(terminal), double(hit), double(!inserted),
                          first == '-' ? -1. : double(first - 'A'),
                          terminal ? -1. : double(finalTile - 'A')});
        if (adapter.times)
          adapter.times->rules += PhaseTimes::ms(start);
        if (inserted && !terminal)
          break;
        backup(t);
      }
    }
    if (queries.empty())
      break;
    adapter.evaluate(queries);
    for (size_t t = 0; t < count; t++)
      if (trees[t].pending)
        backup(t);
  }
  for (size_t t = 0; t < count; t++) {
    auto &out = results[t];
    int n = out.indices.size(), seat = trees[t].root.turn();
    auto mean = [&](int i) { return out.sums[2 * i + seat] / out.visits[i]; };
    int winner = -1;
    for (int i = 0; i < n; ++i)
      if (out.visits[i]) {
        auto rank = [&](int a) {
          return std::make_tuple(out.visits[a], mean(a), out.priors[a]);
        };
        if (winner < 0 || rank(i) > rank(winner))
          winner = i;
      }
    out.selected = out.indices[winner];
  }
  return results;
}
HalvingResult RootPuct::gumbel(const Snapshot &snapshot, uint32_t seed,
                               unsigned budget, size_t candidates,
                               RootAdapter &adapter) {
  const Board board = Board::fromPublic(snapshot);
  const auto domain = board.legal();
  std::vector<double> priors(domain.size());
  Pair value{};
  const auto rootKey = key(board);
  adapter.evaluate({{&board, &rootKey, &value, &priors}});
  validate(value);
  if (priors.size() != domain.size())
    throw std::invalid_argument("policy width");
  std::vector<double> logits;
  for (double p : priors) {
    if (!std::isfinite(p) || p < 0 || p > 1)
      throw std::invalid_argument("prior");
    logits.push_back(std::log(std::max(p, std::numeric_limits<double>::min())));
  }
  std::map<std::string, int> replies;
  std::map<std::string, Pair> leaves;
  return gumbelHalving(
      logits, budget, candidates, seed, [&](size_t action, unsigned visit) {
        Random chance(hashSeed("gumbel-chance-v1," + to_string(seed) + "," +
                               to_string(action) + "," + to_string(visit)));
        auto next = Afterstate(board, action).draw(chance).next;
        if (next.tile() != '-') {
          auto publicKey = key(next);
          auto [it, fresh] = replies.try_emplace(publicKey);
          if (fresh)
            it->second = reply(next, publicKey, adapter);
          next.play(it->second);
        }
        auto leafKey = key(next);
        auto [it, fresh] = leaves.try_emplace(leafKey);
        auto &q = it->second;
        if (fresh) {
          if (next.tile() == '-') {
            auto winners = next.winners();
            for (int w : winners)
              q[w] = 1. / winners.size();
          } else {
            std::sort(next.deck.begin(), next.deck.end());
            adapter.evaluate({{&next, &leafKey, &q, nullptr}});
            validate(q);
          }
        }
        return q[board.turn()];
      });
}
} // namespace base
