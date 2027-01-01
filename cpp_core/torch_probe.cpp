#include "native_search.hpp"
#include "torch_batch.hpp"
#include <iostream>
#include <stdexcept>

// Optional, explicit ABI smoke test only. No game decisions or real fixtures.
int main(int argc, char **argv) {
  try {
    if (argc != 3)
      throw std::invalid_argument("torch_probe FILE.pt cpu|cuda");
    auto backend = base::loadTorchBatch(argv[1], argv[2]);
    for (bool policy : {true, false}) {
      base::Packed packed(policy, backend->allocator());
      for (unsigned i = 1; i <= 8; ++i) {
        base::Board b(i);
        auto s = base::NativeSearch::snapshot(b);
        packed.add(s, base::GraphV31{}.encode(s));
      }
      auto outputs = backend->ordered(packed);
      base::finishBatch(packed, outputs, nullptr, 0, 0);
      std::cout << (policy ? "policy" : "leaf") << " shapes OK\n";
    }
    return 0;
  } catch (const std::exception &e) {
    std::cerr << e.what() << '\n';
    return 1;
  }
}
