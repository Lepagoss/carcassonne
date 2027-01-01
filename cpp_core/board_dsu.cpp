#include "board_dsu.hpp"
#include <algorithm>
#include <cstdint>
#include <set>
#include <stdexcept>
namespace base {
namespace {
struct Part {
  std::string name;
  int shields, open;
  std::vector<int> cities;
};
struct Tile {
  int count;
  std::array<int, 12> ports;
  std::vector<Part> parts;
};
const Tile tiles[] = {
#include "tiles.inc"
};
static_assert(std::size(tiles) == 24);
int port(char id, int r, int d, int half = -1) {
  int side = (d + 4 - r) % 4;
  return tiles[id - 'A'].ports[half < 0 ? side : 4 + 2 * side + half];
}
using Pos = std::pair<int, int>;
Pos neighbor(Pos p, int d) {
  constexpr int dy[] = {-1, 0, 1, 0}, dx[] = {0, 1, 0, -1};
  return {p.first + dy[d], p.second + dx[d]};
}
void shuffleDeck(std::string &deck, const std::string &seed) {
  uint32_t state = 2166136261u;
  for (char c : seed)
    state = (state ^ c) * 16777619u;
  for (size_t n = deck.size(); n > 1; --n) {
    state += 0x6d2b79f5u;
    uint32_t x = (state ^ (state >> 15)) * (state | 1u);
    x ^= x + (x ^ (x >> 7)) * (x | 61u);
    std::swap(deck[n - 1], deck[(uint64_t(x ^ (x >> 14)) * n) >> 32]);
  }
}
std::string ordered(unsigned seed) {
  std::string result;
  for (char c = 'A'; c <= 'X'; ++c)
    result.append(tiles[c - 'A'].count - (c == 'D'), c);
  shuffleDeck(result, std::to_string(seed));
  return result;
}
} // namespace
Board::Board(unsigned seed) : Board(ordered(seed)) {}
Board::Board(std::string order) : deck(order) {
  if (order.size() > 71 ||
      order.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWX") != std::string::npos)
    throw std::invalid_argument("deck");
  place('D', {0, 0, 0, "-"});
  draw();
}
int Board::root(int i) const {
  while (nodes[i].parent != i)
    i = nodes[i].parent;
  return i;
}
bool Board::fits(Pos p, char id, int r) const {
  auto edge = [](char t, int rot, int d) {
    int i = port(t, rot, d);
    return i < 0 ? 'f' : tiles[t - 'A'].parts[i].name.front();
  };
  for (int d = 0; d < 4; ++d) {
    auto it = cells.find(neighbor(p, d));
    if (it == cells.end())
      continue;
    auto b = it->second;
    if (edge(id, r, d) != edge(b.id, b.r, d ^ 2))
      return false;
  }
  return true;
}
void Board::connect(Pos p, char id, int r) {
  int offset = nodes.size();
  for (auto &s : tiles[id - 'A'].parts) {
    Component c{int(nodes.size()), s.open, s.shields, s.name.front(), {}};
    c.cells.set(cells.size());
    nodes.push_back(c);
  }
  for (int d = 0; d < 4; ++d) {
    auto it = cells.find(neighbor(p, d));
    if (it == cells.end())
      continue;
    auto b = it->second;
    for (int h = -1; h < 2; ++h) {
      int i = port(id, r, d, h);
      if (i < 0)
        continue;
      int a = root(offset + i),
          z = root(b.offset + port(b.id, b.r, d ^ 2, h < 0 ? -1 : 1 - h));
      // A loop consumes both ends even when both already share a root.
      if (h < 0)
        nodes[a].open -= 2;
      if (a == z)
        continue;
      auto &dst = nodes[a];
      auto &src = nodes[z];
      src.parent = a;
      dst.open += src.open;
      dst.cells |= src.cells;
      dst.shields += src.shields;
      for (int k = 0; k < 2; ++k)
        dst.votes[k] += src.votes[k];
    }
  }
}
std::vector<Action> Board::legal() const {
  std::vector<Action> out;
  if (current == '-')
    return out;
  std::set<Pos> frontier;
  for (auto &row : cells)
    for (int d = 0; d < 4; ++d) {
      auto p = neighbor(row.first, d);
      if (!cells.count(p))
        frontier.insert(p);
    }
  Board probe = *this;
  for (auto p : frontier)
    for (int r = 0; r < 4; ++r) {
      if (!fits(p, current, r))
        continue;
      out.push_back({p.second, p.first, r, "-"});
      if (!stock[player])
        continue;
      probe.nodes = nodes;
      probe.connect(p, current, r);
      int i = nodes.size();
      for (auto &s : tiles[current - 'A'].parts) {
        auto votes = probe.nodes[probe.root(i++)].votes;
        if (!votes[0] && !votes[1])
          out.push_back({p.second, p.first, r, s.name});
      }
    }
  return out;
}
void Board::place(char id, const Action &a) {
  Pos p{a.y, a.x};
  int offset = nodes.size();
  connect(p, id, a.r);
  cells[p] = {id, a.r, offset};
  for (auto &s : tiles[id - 'A'].parts) {
    if (s.name == a.segment) {
      nodes[root(offset)].votes[player]++;
      stock[player]--;
    }
    ++offset;
  }
  settle(false);
}
void Board::settle(bool final) {
  std::map<int, std::set<int>> cities;
  for (auto &[pos, b] : cells) {
    int i = b.offset;
    for (auto &part : tiles[b.id - 'A'].parts) {
      if (part.name == "monastery") {
        int missing = 9;
        for (int y = -1; y <= 1; ++y)
          for (int x = -1; x <= 1; ++x)
            missing -= cells.count({pos.first + y, pos.second + x});
        nodes[i].open = missing;
      }
      if (final)
        for (int local : part.cities) {
          int city = root(b.offset + local);
          if (!nodes[city].open)
            cities[root(i)].insert(city);
        }
      ++i;
    }
  }
  for (int i = 0; i < int(nodes.size()); ++i) {
    auto &c = nodes[i];
    if (c.parent != i || (!final && (c.open || c.kind == 'f')))
      continue;
    int points = c.cells.count() + c.shields;
    if (c.kind == 'c' && !c.open)
      points *= 2;
    if (c.kind == 'm')
      points = 9 - c.open;
    if (c.kind == 'f')
      points = 3 * cities[i].size();
    int best = std::max(c.votes[0], c.votes[1]);
    for (int k = 0; k < 2; ++k) {
      if (best && c.votes[k] == best)
        scores[k] += points;
      if (!final) {
        stock[k] += c.votes[k];
        c.votes[k] = 0;
      }
    }
  }
}
void Board::draw() {
  auto original = deck;
  std::string skipped;
  while (!deck.empty()) {
    current = deck.back();
    deck.pop_back();
    if (!legal().empty()) {
      if (!skipped.empty()) {
        deck += skipped;
        std::string seed;
        for (char c : original) {
          if (!seed.empty())
            seed += ',';
          seed += c;
        }
        shuffleDeck(deck, seed);
      }
      return;
    }
    skipped += current;
  }
  deck = original;
  current = '-';
  settle(true);
}
void Board::play(size_t index) {
  auto moves = legal();
  place(current, moves.at(index));
  player ^= 1;
  draw();
}
std::array<int, 24> Board::remaining() const {
  std::array<int, 24> bag{};
  for (char c : deck)
    ++bag[c - 'A'];
  return bag;
}
std::vector<int> Board::winners() const {
  if (current != '-')
    return {};
  if (scores[0] == scores[1])
    return {0, 1};
  return {scores[0] > scores[1] ? 0 : 1};
}
} // namespace base
