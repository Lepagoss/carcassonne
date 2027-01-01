#pragma once
#include "gen2.hpp"
#include <memory>
namespace base {
#ifdef CORE_TORCH
// Explicit device only. Keep the module alive across calls, one batch in
// flight.
std::unique_ptr<BatchBackend> loadTorchBatch(const std::string &path,
                                             const std::string &device);
#endif
} // namespace base
