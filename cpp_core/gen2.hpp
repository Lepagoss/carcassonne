#pragma once
#include "graph_v31.hpp"
#include <map>
namespace base {
using Outputs = std::map<std::string, std::vector<double>>;
Outputs forward(const Snapshot &, const uint32_t *, const float *, size_t,
                const double *, size_t);
} // namespace base
