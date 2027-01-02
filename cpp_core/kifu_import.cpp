#include "geometry.hpp"
#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <numeric>
#include <set>
#include <stdexcept>
#include <string_view>

namespace base {
namespace {
constexpr std::string_view types = "crmf";
constexpr std::string_view directions = "NESW";
constexpr std::string_view halves[] = {"NNW", "NNE", "ENE", "ESE",
                                       "SSE", "SSW", "WSW", "WNW"};
// Per-type rotation of our zero orientation into KIFU's zero orientation.
constexpr unsigned rotationOffset[] = {2, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0,
                                       1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0};

void require(bool ok, const char *reason) {
  if (!ok)
    throw std::runtime_error(reason);
}

struct Writer {
  std::ofstream file;
  Writer(const std::filesystem::path &path) : file(path, std::ios::binary) {
    file.exceptions(std::ios::failbit | std::ios::badbit);
  }
  void u8(int x) {
    require(x >= 0 && x <= 255, "uint8 overflow");
    file.put(char(x));
  }
  void u16(int x) {
    require(x >= -32768 && x <= 65535, "int16/uint16 overflow");
    auto v = uint16_t(x);
    u8(v & 255);
    u8(v >> 8);
  }
  void u32(uint32_t x) {
    u16(x & 65535);
    u16(x >> 16);
  }
};
struct Row {
  int tile, player, x, y, rotation, segment;
  std::array<int, 2> points{}, stock{};
  std::array<std::array<int, 4>, 2> categories{};
  std::array<int, 24> bag{};
  int prefix, node = -1;
  std::vector<std::pair<int, int>> frontier;
};
struct Files {
  Writer games, moves, features, holes;
  uint32_t rows = 0, nodes = 0, coords = 0;
  explicit Files(const std::filesystem::path &d)
      : games(d / "games.bin"), moves(d / "moves.bin"),
        features(d / "features.bin"), holes(d / "holes.bin") {}
};
} // namespace

struct KifuReplay {
  Board board{std::string{}};
  std::set<int> locked;
  std::vector<int> release;
  std::vector<Row> records;
  int discards = 0;

  KifuReplay() {
    for (char c = 'A'; c <= 'X'; ++c)
      board.deck.append(geometry::tiles[c - 'A'].count - (c == 'D'), c);
  }

  void take(char tile) {
    auto i = board.deck.find(tile);
    require(i != std::string::npos, "tile count");
    board.deck.erase(i, 1);
    board.current = tile;
  }

  void discard(std::string_view tiles) {
    for (char c : tiles) {
      take(c);
      require(board.legal().empty(), "discard was playable");
      ++discards;
    }
  }

  void move(char tile, int player, int x, int north, int rotation,
            const std::string &mark, const std::string &discarded) {
    require(tile >= 'A' && tile <= 'X' && player == board.turn() &&
                rotation >= 0 && rotation < 4,
            "move header");
    require(x >= -71 && x <= 71 && north >= -71 && north <= 71, "coordinates");
    if (discarded != "-")
      discard(discarded);
    take(tile);
    int y = -north;
    int r = (rotation + rotationOffset[tile - 'A']) % 4;
    int local = -1;
    const auto &parts = geometry::tiles[tile - 'A'].parts;
    if (mark == "M") {
      for (size_t i = 0; i < parts.size(); ++i)
        if (parts[i].name == "monastery")
          local = i;
    } else if (mark.size() == 2 && (mark[0] == 'R' || mark[0] == 'C')) {
      auto side = directions.find(mark[1]);
      require(side != directions.npos, "edge");
      local = geometry::port(tile, r, side);
      require(local >= 0 &&
                  parts[local].name[0] == (mark[0] == 'R' ? 'r' : 'c'),
              "edge kind");
    } else if (mark.size() == 4 && mark[0] == 'F') {
      auto h = std::find(std::begin(halves), std::end(halves),
                         std::string_view(mark).substr(1));
      require(h != std::end(halves), "half edge");
      int half = h - std::begin(halves);
      local = geometry::port(tile, r, half / 2, half % 2);
      require(local >= 0 && parts[local].name[0] == 'f', "field kind");
    }
    require(mark == "-" || local >= 0, "meeple tag");
    auto legal = board.legal();
    auto found = std::find_if(legal.begin(), legal.end(), [&](const Action &a) {
      return a.x == x && a.y == y && a.r == r &&
             a.segment == (local < 0 ? "-" : parts[local].name);
    });
    require(found != legal.end(), "illegal placement");

    Row row{tile - 'A',
            player,
            x,
            y,
            r,
            local + 1,
            board.points(),
            board.meeples(),
            board.categoryPoints,
            board.remaining(),
            int(board.nodes.size())};
    std::set<std::pair<int, int>> perimeter;
    for (const auto &[pos, cell] : board.cells)
      for (int d = 0; d < 4; ++d) {
        auto q = geometry::neighbor(pos, d);
        if (!board.cells.count(q))
          perimeter.insert(q);
      }
    row.frontier.assign(perimeter.begin(), perimeter.end());
    if (local >= 0) {
      row.node = row.prefix + local;
      locked.insert(row.node);
    }
    board.place(tile, *found);
    board.current = '-';
    board.player ^= 1;
    release.resize(board.nodes.size(), 255);
    const int ply = records.size();
    for (auto it = locked.begin(); it != locked.end();) {
      const auto &component = board.nodes[board.root(*it)];
      if (component.kind != 'f' && !component.open) {
        release[*it] = ply;
        it = locked.erase(it);
      } else
        ++it;
    }
    records.push_back(std::move(row));
  }

  void finish(Files &out, int first, int second) {
    for (char tile : board.deck) {
      board.current = tile;
      require(board.legal().empty(), "record ended with playable tile");
    }
    board.current = '-';
    board.settle(true);
    require(board.points() == std::array<int, 2>{first, second},
            "final score mismatch");
    for (size_t seat = 0; seat < 2; ++seat) {
      const auto &c = board.categoryPoints[seat];
      require(std::accumulate(c.begin(), c.end(), 0) == board.scores[seat],
              "score categories");
    }

    out.games.u32(out.rows);
    out.games.u32(out.nodes);
    out.games.u16(records.size());
    out.games.u16(board.nodes.size());
    for (int p : board.points())
      out.games.u16(p);
    for (const auto &seat : board.categoryPoints)
      for (int points : seat)
        out.games.u16(points);

    for (size_t i = 0; i < board.nodes.size(); ++i) {
      const auto &c = board.nodes[board.root(i)];
      out.features.u16(board.root(i));
      out.features.u8(types.find(c.kind));
      out.features.u8(c.kind == 'f' ? 2 : c.open != 0 ? 0 : 1);
      out.features.u8(c.settledOwners);
      out.features.u8(release[i]);
    }
    out.nodes += board.nodes.size();

    for (size_t ply = 0; ply < records.size(); ++ply) {
      const auto &row = records[ply];
      unsigned count = 0;
      for (auto [y, x] : row.frontier)
        if (!board.cells.count({y, x})) {
          out.holes.u8(x + 71);
          out.holes.u8(y + 71);
          ++count;
        }
      out.moves.u32(out.coords);
      out.moves.u16(count);
      out.coords += count;
      out.moves.u16(row.prefix);
      out.moves.u16(row.x);
      out.moves.u16(row.y);
      out.moves.u16(row.points[row.player] - row.points[row.player ^ 1]);
      // Binary16 value targets use the exact bit patterns for 0, 0.5 and 1.
      out.moves.u16(first == second                         ? 0x3800
                    : (first > second) == (row.player == 0) ? 0x3c00
                                                            : 0);
      for (const auto &seat : row.categories)
        for (int p : seat)
          out.moves.u16(p);
      for (int k : {row.tile, row.rotation, row.player, row.segment,
                    row.stock[0], row.stock[1]})
        out.moves.u8(k);
      out.moves.u8(row.node < 0               ? 254
                   : release[row.node] == 255 ? 255
                                              : release[row.node] - ply);
      for (int n : row.bag)
        out.moves.u8(n);
      ++out.rows;
    }
  }
};
} // namespace base

int main(int argc, char **argv) {
  if (argc != 2) {
    std::cerr << "usage: kifu_import OUTPUT_DIR < normalized-game-stream\n";
    return 2;
  }
  std::string game;
  unsigned games = 0, ties = 0, discarded = 0;
  try {
    base::Files output(argv[1]);
    while (std::cin >> game) {
      int n = 0, a = 0, b = 0;
      base::require(bool(std::cin >> n >> a >> b) && n > 0 && n <= 71,
                    "game header");
      base::KifuReplay replay;
      for (int ply = 0; ply < n; ++ply) {
        char tile = '-';
        int player = 0, x = 0, y = 0, r = 0;
        std::string mark, discards;
        base::require(
            bool(std::cin >> tile >> player >> x >> y >> r >> mark >> discards),
            "move syntax");
        try {
          replay.move(tile, player, x, y, r, mark, discards);
        } catch (const std::exception &e) {
          throw std::runtime_error("ply " + std::to_string(ply + 1) + " " +
                                   e.what());
        }
      }
      replay.finish(output, a, b);
      ++games;
      ties += a == b;
      discarded += replay.discards;
    }
    std::cout << games << ' ' << output.rows << ' ' << ties << ' ' << discarded
              << ' ' << output.nodes << ' ' << output.coords << '\n';
  } catch (const std::exception &e) {
    std::cerr << game << ": " << e.what() << '\n';
    return 1;
  }
}
