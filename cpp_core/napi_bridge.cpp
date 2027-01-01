#include "board_dsu.hpp"
#include <cmath>
#include <node_api.h>
#include <sstream>
namespace {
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
napi_value init(napi_env env, napi_value exports) {
  napi_value fn;
  if (napi_create_function(env, "replay", NAPI_AUTO_LENGTH, replay, nullptr,
                           &fn) != napi_ok ||
      napi_set_named_property(env, exports, "replay", fn) != napi_ok)
    return nullptr;
  return exports;
}
} // namespace
NAPI_MODULE(cpp_core, init)
