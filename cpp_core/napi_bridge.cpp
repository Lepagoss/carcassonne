#include "board_dsu.hpp"
#include "graph_v31.hpp"
#include <cmath>
#include <cstring>
#include <node_api.h>
#include <sstream>
#include <type_traits>
namespace {
napi_value buffers(napi_env, const base::GraphBuffers &);
template <bool withGraph>
napi_value replay(napi_env env, napi_callback_info info) {
  try {
    size_t n = 2;
    napi_value args[2];
    if (napi_get_cb_info(env, info, &n, args, nullptr, nullptr) != napi_ok ||
        n != 2)
      throw std::invalid_argument("expected seed, indices");
    auto number = [&](napi_value v) {
      double x;
      if (napi_get_value_double(env, v, &x) != napi_ok || !std::isfinite(x) ||
          x < 0 || x > UINT32_MAX || std::floor(x) != x)
        throw std::invalid_argument("expected uint32");
      return uint32_t(x);
    };
    base::Board b(number(args[0]));
    uint32_t length;
    if (napi_get_array_length(env, args[1], &length) != napi_ok || length > 71)
      throw std::invalid_argument("invalid history");
    for (uint32_t i = 0; i < length; ++i) {
      napi_value v;
      if (napi_get_element(env, args[1], i, &v) != napi_ok)
        throw std::invalid_argument("missing action");
      b.play(number(v));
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
template <class T>
void buffer(napi_env env, napi_value object, const char *key,
            const std::vector<T> &data) {
  napi_value storage, view;
  void *dst;
  size_t bytes = data.size() * sizeof(T);
  if (napi_create_arraybuffer(env, bytes, &dst, &storage) != napi_ok)
    throw std::runtime_error("allocation");
  if (bytes)
    std::memcpy(dst, data.data(), bytes);
  if (napi_create_typedarray(env,
                             std::is_same_v<T, double> ? napi_float64_array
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
napi_value graph(napi_env env, napi_callback_info info) {
  try {
    size_t n = 1, len = 0;
    napi_value input;
    char text[8192];
    if (napi_get_cb_info(env, info, &n, &input, nullptr, nullptr) != napi_ok ||
        n != 1 ||
        napi_get_value_string_utf8(env, input, text, sizeof text, &len) !=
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
    auto g = base::GraphV31{}.encode(s);
    return buffers(env, g);
  } catch (const std::exception &e) {
    napi_throw_error(env, nullptr, e.what());
    return nullptr;
  }
}
napi_value init(napi_env env, napi_value exports) {
  napi_value fn;
  if (napi_create_function(env, "replay", NAPI_AUTO_LENGTH, replay<false>,
                           nullptr, &fn) != napi_ok ||
      napi_set_named_property(env, exports, "replay", fn) != napi_ok)
    return nullptr;
  if (napi_create_function(env, "graph", NAPI_AUTO_LENGTH, graph, nullptr,
                           &fn) != napi_ok ||
      napi_set_named_property(env, exports, "graph", fn) != napi_ok)
    return nullptr;
  if (napi_create_function(env, "replayGraph", NAPI_AUTO_LENGTH, replay<true>,
                           nullptr, &fn) != napi_ok ||
      napi_set_named_property(env, exports, "replayGraph", fn) != napi_ok)
    return nullptr;
  return exports;
}
} // namespace
NAPI_MODULE(cpp_core, init)
