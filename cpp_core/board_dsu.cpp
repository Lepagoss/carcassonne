#include "board_dsu.hpp"
#include "geometry.hpp"
#include "random.hpp"
#include <algorithm>
#include <cstdint>
#include <set>
#include <stdexcept>
#include <string_view>
namespace base {
using namespace geometry;
namespace {
void shuffleDeck(std::string &deck, const std::string &seed) {
  uint32_t state = 2166136261u;
  for (char c : seed)
    state = (state ^ c) * 16777619u;
  Random(state).shuffle(deck);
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
Board Board::river(unsigned seed, bool modern) {
  Board b("A");
  b.cells.clear();
  b.nodes.clear();
  b.modern = modern;
  b.official = true;
  b.deck = ordered(seed);
  char source = 'Y' + (modern ? 12 : 0);
  b.place(source, {0, 0, 0, "-"});
  for (int j = 1; j <= 10; j++)
    b.riverDeck += char(source + j);
  shuffleDeck(b.riverDeck, "river:" + std::to_string(seed));
  b.riverDeck.insert(b.riverDeck.begin(), char(source + 11));
  b.draw();
  return b;
}
int Board::riverExit(char id, int r) const {
  auto &w = tiles[id - 'A'].water;
  for (int d = 0; d < 4; d++)
    if (d != (flow ^ 2) && w[(d + 4 - r) % 4])
      return d;
  return -1;
}
// Corner indices NW, NE, SE, SW. Both ports at each corner must be field.
int Board::cornerField(Pos p, int corner) const {
  int field = -1;
  Pos center = {p.first + (corner >= 2),
                p.second + (corner == 1 || corner == 2)};
  for (int c = 0; c < 4; c++) {
    auto it = cells.find(
        {center.first - (c >= 2), center.second - (c == 1 || c == 2)});
    if (it == cells.end())
      return -1;
    auto b = it->second;
    for (int h = 0; h < 2; h++) {
      int local = port(b.id, b.r, (c + 4 - h) % 4, h);
      if (local < 0)
        return -1;
      int component = root(b.offset + local);
      if (field >= 0 && field != component)
        return -1;
      field = component;
    }
  }
  return field;
}
int Board::root(int i) const {
  while (nodes[i].parent != i)
    i = nodes[i].parent;
  return i;
}
bool Board::fits(Pos p, char id, int r) const {
  auto edge = [](char t, int rot, int d) {
    if (tiles[t - 'A'].water[(d + 4 - rot) % 4])
      return 'w';
    int i = port(t, rot, d);
    return i < 0 ? 'f' : tiles[t - 'A'].parts[i].name.front();
  };
  if (id >= 'Y') {
    if (p != neighbor(tip, flow))
      return false;
    int out = riverExit(id, r);
    if (out >= 0) {
      int bend = (out + 4 - flow) % 4;
      if ((bend && bend == lastBend) || (modern && out == 0) ||
          cells.count(neighbor(p, out)))
        return false;
    }
  }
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
      dst.has_barn |= src.has_barn;
      dst.barnOwners |= src.barnOwners;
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
      if (!stock[player] && !barns)
        continue;
      probe.nodes = nodes;
      probe.connect(p, current, r);
      int i = nodes.size();
      for (auto &s : tiles[current - 'A'].parts) {
        auto &component = probe.nodes[probe.root(i++)];
        if (!stock[player] || component.has_barn)
          continue;
        auto votes = component.votes;
        if (!votes[0] && !votes[1])
          out.push_back({p.second, p.first, r, s.name});
      }
      if (barns && !(usedBarns & (1u << player))) {
        probe.cells.emplace(p, Cell{current, r, int(nodes.size())});
        for (int c = 0; c < 4; c++) {
          int field = probe.cornerField(p, c);
          if (field >= 0 && !probe.nodes[field].has_barn)
            out.push_back({p.second, p.first, r, "barn" + std::to_string(c)});
        }
        probe.cells.erase(p);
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
      nodes[offset].seat = player;
      nodes[root(offset)].votes[player]++;
      stock[player]--;
    }
    ++offset;
  }
  int field = -1;
  if (barns && a.segment.rfind("barn", 0) == 0) {
    field = cornerField(p, a.segment.at(4) - '0');
    if (field < 0 || nodes[field].has_barn)
      throw std::logic_error("illegal barn");
    nodes[field].has_barn = true;
    nodes[field].barnOwners = 1u << player;
    usedBarns |= 1u << player;
  }
  settle(false, field);
}
void Board::settle(bool final, int placedBarn) {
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
      if (final || barns)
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
    if (c.parent != i || (!final && !c.has_barn && (c.open || c.kind == 'f')))
      continue;
    int points = c.cells.count() + c.shields;
    if (c.kind == 'c' && !c.open)
      points *= 2;
    if (c.kind == 'm')
      points = 9 - c.open;
    if (c.kind == 'f')
      points = (c.has_barn && i != placedBarn ? 1 : 3) * cities[i].size();
    int best = std::max(c.votes[0], c.votes[1]);
    for (int k = 0; k < 2; ++k) {
      if (final && (c.barnOwners & (1u << k))) {
        scores[k] += 4 * cities[i].size();
        categoryPoints[k][3] += 4 * cities[i].size();
      }
      if (best && c.votes[k] == best) {
        scores[k] += points;
        categoryPoints[k][std::string_view("crmf").find(c.kind)] += points;
        c.settledOwners |= 1u << k;
      }
      if (!final) {
        stock[k] += c.votes[k];
        c.votes[k] = 0;
      }
    }
  }
}
void Board::draw(std::string *skippedOut) {
  if (!riverDeck.empty()) {
    current = riverDeck.back();
    riverDeck.pop_back();
    if (legal().empty())
      throw std::runtime_error("RIVER_BLOCKED");
    return;
  }
  auto original = deck;
  std::string skipped;
  while (!deck.empty()) {
    current = deck.back();
    deck.pop_back();
    if (!legal().empty()) {
      if (!official && !skipped.empty()) {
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
    if (skippedOut)
      skippedOut->push_back(current);
  }
  if (!official)
    deck = original;
  current = '-';
  settle(true);
}
void Board::advance(size_t index) {
  auto moves = legal();
  auto &a = moves.at(index);
  if (current >= 'Y') {
    int out = riverExit(current, a.r);
    if (out >= 0) {
      int bend = (out + 4 - flow) % 4;
      if (modern || bend)
        lastBend = bend;
      flow = out;
      tip = {a.y, a.x};
    }
  }
  place(current, a);
  player ^= 1;
  current = '-';
}
void Board::play(size_t index) {
  advance(index);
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
