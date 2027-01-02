#include "board_dsu.hpp"
#include "gen2.hpp"
#include "graph_v31.hpp"
#include "mcts_core.hpp"
#include "native_search.hpp"
#include "root_puct.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <node_api.h>
#include <sstream>
#include <type_traits>
namespace {
napi_value buffers(napi_env, const base::GraphBuffers &);
uint32_t number(napi_env env, napi_value v) {
  double x;
  if (napi_get_value_double(env, v, &x) != napi_ok || !std::isfinite(x) ||
      x < 0 || x > UINT32_MAX || std::floor(x) != x)
    throw std::invalid_argument("expected uint32");
  return uint32_t(x);
}
template <bool withGraph>
napi_value replay(napi_env env, napi_callback_info info) {
  try {
    size_t n = 2;
    napi_value args[2];
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != 2)
      throw std::invalid_argument("expected seed, indices");
    base::Board b(number(env, args[0]));
    uint32_t length;
    if (napi_get_array_length(env, args[1], &length) != napi_ok || length > 71)
      throw std::invalid_argument("invalid history");
    for (uint32_t i = 0; i < length; ++i) {
      napi_value v;
      if (napi_get_element(env, args[1], i, &v) != napi_ok)
        throw std::invalid_argument("missing action");
      b.play(number(env, v));
    }
    if constexpr (withGraph)
      return buffers(env, base::GraphV31{}.encode(b));
    std::ostringstream out;
    out << b.tile() << ' ' << b.points()[0] << ' ' << b.points()[1];
    for (auto &a : b.legal())
      out << '\n' << a.x << ' ' << a.y << ' ' << a.r << ' ' << a.segment;
    napi_value result;
    if (napi_create_string_utf8(env, out.str().c_str(), NAPI_AUTO_LENGTH,
                                &result) != napi_ok)
      return nullptr;
    return result;
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
template <class T, class A>
void buffer(napi_env env, napi_value object, const char *key,
            const std::vector<T, A> &data) {
  napi_value storage, view;
  void *dst;
  size_t bytes = data.size() * sizeof(T);
  if (napi_create_arraybuffer(env, bytes, &dst, &storage) != napi_ok)
    throw std::runtime_error("allocation");
  if (bytes)
    std::memcpy(dst, data.data(), bytes);
  if (napi_create_typedarray(env,
                             std::is_same_v<T, double>  ? napi_float64_array
                             : std::is_same_v<T, float> ? napi_float32_array
                                                        : napi_int32_array,
                             data.size(), storage, 0, &view) != napi_ok ||
      napi_set_named_property(env, object, key, view) != napi_ok)
    throw std::runtime_error("array");
}
napi_value buffers(napi_env env, const base::GraphBuffers &g) {
  napi_value result;
  if (napi_create_object(env, &result) != napi_ok)
    throw std::runtime_error("object");
  buffer(env, result, "features", g.features);
  buffer(env, result, "edges", g.edges);
  buffer(env, result, "masks", g.masks);
  buffer(env, result, "ports", g.ports);
  buffer(env, result, "actions", g.actions);
  buffer(env, result, "merges", g.merges);
  buffer(env, result, "contacts", g.contacts);
  buffer(env, result, "pairs", g.pairs);
  buffer(env, result, "variants", g.variants);
  buffer(env, result, "fractions", g.fractions);
  buffer(env, result, "diagnostics", std::vector<int32_t>{g.multiports});
  return result;
}
base::Snapshot snapshot(napi_env env, napi_value input) {
  size_t len = 0;
  char text[8192];
  if (napi_get_value_string_utf8(env, input, text, sizeof text, &len) !=
          napi_ok ||
      len >= sizeof(text) - 1)
    throw std::invalid_argument("snapshot");
  std::istringstream in(std::string(text, len));
  base::Snapshot s{};
  auto &c = s.context;
  in >> c.current >> c.player;
  for (int i = 0; i < 2; ++i) {
    in >> c.points[i] >> c.meeples[i];
    if (c.points[i] < 0 || c.points[i] > 10000 || c.meeples[i] < 0 ||
        c.meeples[i] > 7)
      throw std::invalid_argument("player");
  }
  for (int &count : c.remaining)
    in >> count;
  int size;
  if (!(in >> size) || size < 1 || size > 72)
    throw std::invalid_argument("size");
  s.tiles.resize(size);
  for (auto &t : s.tiles)
    if (!(in >> t.x >> t.y >> t.id >> t.rotation >> t.seat >> t.segment))
      throw std::invalid_argument("cell");
  std::string extra;
  if (in >> extra)
    throw std::invalid_argument("unexpected data");
  return s;
}
std::vector<int32_t> context(const base::PublicContext &c) {
  std::vector<int32_t> out{c.current == '-' ? -1 : c.current - 'A',
                           c.player,
                           c.points[0],
                           c.meeples[0],
                           c.points[1],
                           c.meeples[1]};
  out.insert(out.end(), c.remaining.begin(), c.remaining.end());
  return out;
}

napi_value chance(napi_env env, napi_callback_info info) {
  try {
    size_t n = 3;
    napi_value args[3];
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != 3)
      throw std::invalid_argument("expected snapshot, action, seed");
    auto root = base::Board::fromPublic(snapshot(env, args[0]));
    base::Afterstate state(root, number(env, args[1]));
    base::Random rng(number(env, args[2]));
    auto mass = state.mass();
    auto draw = state.draw(rng);
    auto out = buffers(env, base::GraphV31{}.encode(draw.next));
    buffer(env, out, "beforeDraw", context(state.context()));
    buffer(env, out, "afterDraw", context(base::observe(draw.next)));
    buffer(env, out, "playable",
           std::vector<int32_t>(mass.playable.begin(), mass.playable.end()));
    std::vector<int32_t> returned;
    for (char id : draw.returned)
      returned.push_back(id - 'A');
    buffer(env, out, "returned", returned);
    return out;
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}

class JsEvaluator final : public base::Evaluator {
  napi_env env;
  napi_value callback;

public:
  JsEvaluator(napi_env env, napi_value fn) : env(env), callback(fn) {}
  base::Evaluation evaluate(const base::EvaluationRequest &request) override {
    // Release all handles associated with a leaf before asking for the next
    // one.
    struct Scope {
      napi_env env;
      napi_handle_scope scope;
      explicit Scope(napi_env e) : env(e) {
        if (napi_open_handle_scope(env, &scope) != napi_ok)
          throw std::runtime_error("scope");
      }
      ~Scope() { napi_close_handle_scope(env, scope); }
    } scope(env);
    napi_value recv, result;
    auto leaf = buffers(env, request.graph);
    buffer(env, leaf, "state", context(request.state));
    buffer(env, leaf, "request",
           std::vector<int32_t>{int(request.actionIndex), request.actor});
    double score;
    if (napi_get_undefined(env, &recv) != napi_ok ||
        napi_call_function(env, recv, callback, 1, &leaf, &result) != napi_ok ||
        napi_get_value_double(env, result, &score) != napi_ok)
      throw std::invalid_argument("expected numeric evaluator");
    return {score, {}};
  }
};

napi_value mixedChoose(napi_env env, napi_callback_info info) {
  try {
    constexpr size_t count = 4;
    size_t n = count;
    napi_value args[count], result;
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != 4)
      throw std::invalid_argument("expected snapshot, seed, k, evaluator");
    auto root = base::Board::fromPublic(snapshot(env, args[0]));
    base::Random rng(number(env, args[1]));
    JsEvaluator eval(env, args[3]);
    auto index = base::mixed::choose(root, rng, number(env, args[2]), eval);
    if (napi_create_uint32(env, index, &result) != napi_ok)
      throw std::runtime_error("index");
    return result;
  } catch (const std::exception &e) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending)
      napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
napi_value graph(napi_env env, napi_callback_info info) {
  try {
    size_t n = 1;
    napi_value input;
    if (napi_get_cb_info(env, info, &n, &input, nullptr, nullptr) != napi_ok ||
        n != 1)
      throw std::invalid_argument("expected snapshot");
    auto s = snapshot(env, input);
    auto g = base::GraphV31{}.encode(s);
    return buffers(env, g);
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
napi_value stringValue(napi_env env, const std::string &str) {
  napi_value v;
  if (napi_create_string_utf8(env, str.data(), str.size(), &v) != napi_ok)
    throw std::runtime_error("string");
  return v;
}
struct JsRoot final : base::RootAdapter {
  napi_env env;
  napi_value fn;
  JsRoot(napi_env e, napi_value f) : env(e), fn(f) {}
  base::Pair call(const char *role, const base::Board &b,
                  const std::string &key,
                  std::vector<double> *policy = nullptr) {
    struct Scope {
      napi_env env;
      napi_handle_scope scope;
      explicit Scope(napi_env e) : env(e) {
        if (napi_open_handle_scope(env, &scope) != napi_ok)
          throw std::runtime_error("scope");
      }
      ~Scope() { napi_close_handle_scope(env, scope); }
    } scope(env);
    napi_value receiver, result;
    auto g = buffers(env, base::GraphV31{}.encode(b));
    buffer(env, g, "state", context(base::observe(b)));
    if (policy) {
      napi_value list;
      if (napi_create_array(env, &list) != napi_ok)
        throw std::runtime_error("domain");
      unsigned i = 0;
      for (auto &a : b.legal())
        if (napi_set_element(env, list, i++,
                             stringValue(env, base::RootPuct::actionKey(a))) !=
            napi_ok)
          throw std::runtime_error("action");
      if (napi_set_named_property(env, g, "keys", list) != napi_ok)
        throw std::runtime_error("keys");
    }
    if (std::strcmp(role, "rank") == 0 &&
        napi_set_named_property(env, g, "publicKey",
                                stringValue(env, base::RootPuct::key(b))) !=
            napi_ok)
      throw std::runtime_error("rank key");
    napi_value args[] = {stringValue(env, role), stringValue(env, key), g};
    if (napi_get_undefined(env, &receiver) != napi_ok ||
        napi_call_function(env, receiver, fn, 3, args, &result) != napi_ok)
      throw std::runtime_error("adapter");
    napi_typedarray_type type;
    size_t len;
    void *data;
    if (napi_get_typedarray_info(env, result, &type, &len, &data, nullptr,
                                 nullptr) != napi_ok ||
        type != napi_float64_array ||
        len != 2 + (policy ? policy->size() : 0) || !data)
      throw std::invalid_argument("expected Float64Array response");
    auto values = static_cast<double *>(data);
    if (policy)
      std::copy(values + 2, values + len, policy->begin());
    return {values[0], values[1]};
  }
  base::Pair policy(const base::Board &b, const std::string &k,
                    std::vector<double> &p) override {
    return call("policy", b, k, &p);
  }
  base::Pair value(const base::Board &b, const std::string &k) override {
    return call("value", b, k);
  }
  base::Pair rank(const base::Board &b, int actor) override {
    return call("rank", b, std::to_string(actor));
  }
};
napi_value packSearch(napi_env env, const base::PuctResult &result) {
  napi_value out;
  if (napi_create_object(env, &out) != napi_ok)
    throw std::runtime_error("output");
  buffer(env, out, "indices", result.indices);
  buffer(env, out, "priors", result.priors);
  buffer(env, out, "visits", result.visits);
  buffer(env, out, "sums", result.sums);
  buffer(env, out, "trace", result.trace);
  buffer(env, out, "selected", std::vector<int32_t>{result.selected});
  napi_value replies;
  if (napi_create_array(env, &replies) != napi_ok)
    throw std::runtime_error("replies");
  for (unsigned i = 0; i < result.replies.size(); i++)
    if (napi_set_element(env, replies, i,
                         stringValue(env, result.replies[i])) != napi_ok)
      throw std::runtime_error("reply");
  if (napi_set_named_property(env, out, "replies", replies) != napi_ok)
    throw std::runtime_error("reply list");
  return out;
}
napi_value rootSearch(napi_env env, napi_callback_info info) {
  try {
    size_t n = 4;
    napi_value args[4];
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != 4)
      throw std::invalid_argument("expected snapshot, seed, budget, adapter");
    JsRoot adapter(env, args[3]);
    auto result =
        base::RootPuct::run(snapshot(env, args[0]), number(env, args[1]),
                            number(env, args[2]), adapter);
    return packSearch(env, result);
  } catch (const std::exception &e) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending)
      napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
napi_value packed(napi_env env, napi_callback_info info) {
  try {
    size_t n = 2;
    napi_value args[2], result;
    uint32_t width;
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != 2 || napi_get_array_length(env, args[0], &width) != napi_ok ||
        !width || width > 8)
      throw std::invalid_argument("pack");
    base::Packed p(number(env, args[1]) != 0);
    for (unsigned i = 0; i < width; i++) {
      napi_value v;
      if (napi_get_element(env, args[0], i, &v) != napi_ok)
        throw std::invalid_argument("pack input");
      auto state = snapshot(env, v);
      if (state.context.current == '-')
        throw std::invalid_argument("terminal");
      p.add(state, base::GraphV31{}.encode(state));
    }
    if (napi_create_object(env, &result) != napi_ok)
      throw std::runtime_error("pack");
    buffer(env, result, "x", p.x);
    buffer(env, result, "weight", p.weight);
    buffer(env, result, "f", p.f);
    buffer(env, result, "actionFeat", p.actionFeat);
    buffer(env, result, "src", p.src);
    buffer(env, result, "dst", p.dst);
    buffer(env, result, "rel", p.rel);
    buffer(env, result, "nodeOffset", p.nodeOffset);
    buffer(env, result, "edgeOffset", p.edgeOffset);
    buffer(env, result, "players", p.players);
    buffer(env, result, "global", p.global);
    buffer(env, result, "seat", p.seat);
    buffer(env, result, "placementNode", p.placementNode);
    buffer(env, result, "rotation", p.rotation);
    buffer(env, result, "placementOwner", p.placementOwner);
    buffer(env, result, "placementOffset", p.placementOffset);
    buffer(env, result, "actionOffset", p.actionOffset);
    buffer(env, result, "targetOffset", p.targetOffset);
    buffer(env, result, "targets", p.targets);
    buffer(env, result, "masks", p.masks);
    buffer(env, result, "maskOffset", p.maskOffset);

    return result;
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
napi_value endgame(napi_env env, napi_callback_info info) {
  try {
    size_t n = 1;
    napi_value input, result;
    if (napi_get_cb_info(env, info, &n, &input, nullptr, nullptr) != napi_ok ||
        n != 1)
      throw std::invalid_argument("expected snapshot");
    auto solved =
        base::Endgame::solve(base::Board::fromPublic(snapshot(env, input)));
    if (napi_create_object(env, &result) != napi_ok)
      throw std::runtime_error("output");
    buffer(env, result, "selected",
           std::vector<int32_t>{int32_t(solved.action)});
    buffer(env, result, "value", std::vector<double>{solved.value});
    return result;
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
template <bool search, bool batch = false, bool gumbel = false>
napi_value gen2(napi_env env, napi_callback_info info) {
  try {
    constexpr size_t count = search ? 8 : 4;
    size_t n = count;
    napi_value args[count], result;
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != count)
      throw std::invalid_argument("gen2 arguments");
    auto start = base::PhaseTimes::Clock::now();
    base::Snapshot input{};
    std::vector<base::RootRequest> requests;
    if constexpr (batch) {
      uint32_t width;
      if (napi_get_array_length(env, args[0], &width) != napi_ok || width < 1 ||
          width > 8)
        throw std::invalid_argument("batch width");
      auto at = [&](int arg, uint32_t i) {
        napi_value v;
        if (napi_get_element(env, args[arg], i, &v) != napi_ok)
          throw std::invalid_argument("batch element");
        return v;
      };
      for (uint32_t i = 0; i < width; i++)
        requests.push_back({snapshot(env, at(0, i)), number(env, at(5, i)),
                            number(env, at(6, i))});
    } else
      input = snapshot(env, args[0]);
    auto read = [&](int i, napi_typedarray_type expected, size_t &len) {
      napi_typedarray_type type;
      void *data;
      if (napi_get_typedarray_info(env, args[i], &type, &len, &data, nullptr,
                                   nullptr) != napi_ok ||
          type != expected || (!data && len))
        throw std::invalid_argument("tensor input");
      return data;
    };
    size_t a, b, c;
    auto dims = static_cast<uint32_t *>(read(1, napi_uint32_array, a));
    auto weights = static_cast<float *>(read(2, napi_float32_array, b));
    auto patch = static_cast<double *>(read(3, napi_float64_array, c));
    if (a != 4)
      throw std::invalid_argument("dims");
    if constexpr (search) {
      size_t len;
      auto champ = static_cast<double *>(read(4, napi_float64_array, len));
      auto option = number(env, args[7]);
      bool audit = option != 0 && !gumbel;
      base::NativeSearch adapter(dims, weights, b, patch, c, champ, len,
                                 audit && !batch);
      if constexpr (gumbel) {
        auto budget = number(env, args[6]);
        if (!budget || budget > 320)
          throw std::invalid_argument("budget");
        auto selected = base::RootPuct::gumbel(input, number(env, args[5]),
                                               budget, option, adapter);
        if (napi_create_object(env, &result) != napi_ok)
          throw std::runtime_error("output");
        buffer(env, result, "selected",
               std::vector<int32_t>{int32_t(selected.action)});
        buffer(env, result, "visits",
               std::vector<int32_t>(selected.visits.begin(),
                                    selected.visits.end()));
        return result;
      }
      if constexpr (batch) {
        base::PhaseTimes times;
        if (audit)
          adapter.times = &times;
        double inputMs = base::PhaseTimes::ms(start);
        auto begin = base::PhaseTimes::Clock::now();
        auto outputs = base::RootPuct::batch(requests, adapter);
        auto searchMs = base::PhaseTimes::ms(begin);
        auto packStart = base::PhaseTimes::Clock::now();
        napi_value list;
        if (napi_create_array(env, &list) != napi_ok)
          throw std::runtime_error("batch");
        for (size_t i = 0; i < outputs.size(); i++)
          if (napi_set_element(env, list, i, packSearch(env, outputs[i])) !=
              napi_ok)
            throw std::runtime_error("batch output");
        if (audit) {
          double conversion = inputMs + base::PhaseTimes::ms(packStart);
          buffer(env, list, "widths", adapter.widths);
          buffer(env, list, "phaseMs",
                 std::vector<double>{times.rules, times.reply, times.packing,
                                     times.inference,
                                     searchMs - times.rules - times.reply -
                                         times.packing - times.inference,
                                     conversion});
        }
        return list;
      }
      auto result =
          packSearch(env, base::RootPuct::run(input, number(env, args[5]),
                                              number(env, args[6]), adapter));
      if (audit) {
        buffer(env, result, "ranks", adapter.ranks);
        napi_value calls;
        if (napi_create_array(env, &calls) != napi_ok)
          throw std::runtime_error("calls");
        for (unsigned i = 0; i < adapter.calls.size(); i++)
          if (napi_set_element(env, calls, i,
                               stringValue(env, adapter.calls[i])) != napi_ok)
            throw std::runtime_error("call");
        if (napi_set_named_property(env, result, "calls", calls) != napi_ok)
          throw std::runtime_error("calls");
      }
      return result;
    }
    auto out = base::forward(input, dims, weights, b, patch, c);
    if (napi_create_object(env, &result) != napi_ok)
      throw std::runtime_error("output");
    for (auto &[key, v] : out)
      buffer(env, result, key.c_str(), v);
    return result;
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
napi_value init(napi_env env, napi_value exports) {
  const napi_property_descriptor methods[] = {
      {"replay", nullptr, replay<false>, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"replayGraph", nullptr, replay<true>, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"graph", nullptr, graph, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"chance", nullptr, chance, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"packBatch", nullptr, packed, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"nativeBatch", nullptr, gen2<true, true>, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"endgame", nullptr, endgame, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"nativeGumbel", nullptr, gen2<true, false, true>, nullptr, nullptr,
       nullptr, napi_default_jsproperty, nullptr},
      {"nativeSearch", nullptr, gen2<true>, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"gen2", nullptr, gen2<false>, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"rootSearch", nullptr, rootSearch, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr},
      {"mixedChoose", nullptr, mixedChoose, nullptr, nullptr, nullptr,
       napi_default_jsproperty, nullptr}};
  if (napi_define_properties(env, exports, std::size(methods), methods) !=
      napi_ok)
    return nullptr;
  return exports;
}
} // namespace
NAPI_MODULE(cpp_core, init)
