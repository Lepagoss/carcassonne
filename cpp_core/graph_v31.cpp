#include "graph_v31.hpp"
#include "geometry.hpp"
#include <algorithm>
#include <numeric>
#include <set>
#include <stdexcept>
namespace base {
PublicContext observe(const Board &b) {
  return {b.remaining(), b.points(), b.meeples(), b.turn(), b.tile()};
}
int rotatePort(int p, int r) {
  if (p < 0 || p >= 8 || r < 0 || r >= 4)
    throw std::out_of_range("port or rotation");
  return (p + 2 * r) % 8;
}
int oppositePort(int p) { return rotatePort(p, 2) ^ 1; }
using namespace geometry;
int GraphBuffers::add(int flag) {
  int n = features.size() / width;
  features.resize(features.size() + width);
  features[n * width + flag] = 1;
  return n;
}
void GraphBuffers::link(int a, int b, int f, int r, int weight) {
  edges.insert(edges.end(), {a, b, f, weight, b, a, r, weight});
}
namespace {
using Votes = std::array<int, 2>;
using Ids = std::vector<int>;
void uniquePush(Ids &v, int id) {
  if (std::find(v.begin(), v.end(), id) == v.end())
    v.push_back(id);
}
int leader(Votes v) { return v[0] == v[1] ? -1 : int(v[1] > v[0]); }
int terrain(char id, int r, int d) {
  int i = port(id, r, d);
  return i < 0 ? 0 : tiles[id - 'A'].parts[i].name.front() == 'r' ? 1 : 2;
}
struct Feature {
  int root = 0, kind = 0, segments = 0, ports = 0;
  Ids members, seats, cities;
  std::map<int, Ids> fronts;
  std::vector<Pos> missing;
};
struct CellInfo {
  int node = 0;
  std::array<int, 24> masks{};
  std::array<int, 8> lanes{};
};
struct Group {
  Ids contacts;
  Ids roots;
  std::vector<std::pair<int, int>> variants;
};
struct Risk {
  int a, b;
  std::vector<std::pair<int, int>> variants;
};
int copies(int types, const PublicContext &ctx) {
  int n = 0;
  for (int t = 0; t < 24; ++t)
    if (types & (1 << t))
      n += ctx.remaining[t];
  return n;
}
} // namespace
Board Board::fromPublic(const Snapshot &s) {
  const auto &ctx = s.context;
  auto valid = [](char id) { return id >= 'A' && id <= 'X'; };
  if (s.tiles.empty() || s.tiles.size() > 72 || ctx.player < 0 ||
      ctx.player > 1 || (ctx.current != '-' && !valid(ctx.current)))
    throw std::invalid_argument("base state");
  Board b("");
  b.cells.clear();
  b.nodes.clear();
  b.current = ctx.current;
  b.player = ctx.player;
  b.scores = ctx.points;
  b.stock = ctx.meeples;
  std::array<int, 24> counts{};
  for (int t = 0; t < 24; ++t) {
    int n = ctx.remaining[t];
    if (n < 0 || n > tiles[t].count)
      throw std::invalid_argument("inventory");
    counts[t] = tiles[t].count - n;
    b.deck.append(n, 'A' + t);
  }
  if (valid(ctx.current))
    --counts[ctx.current - 'A'];
  for (auto &t : s.tiles) {
    Pos p{t.y, t.x};
    if (!valid(t.id) || t.rotation < 0 || t.rotation > 3 || t.x < -72 ||
        t.x > 72 || t.y < -72 || t.y > 72 || t.seat < -1 || t.seat > 1 ||
        b.cells.count(p) || --counts[t.id - 'A'] < 0 ||
        !b.fits(p, t.id, t.rotation))
      throw std::invalid_argument("tile or seam");
    int start = b.nodes.size();
    b.connect(p, t.id, t.rotation);
    b.cells[p] = {t.id, t.rotation, start};
    if (t.seat >= 0) {
      auto &parts = tiles[t.id - 'A'].parts;
      auto it = std::find_if(parts.begin(), parts.end(), [&](auto &part) {
        return part.name == t.segment;
      });
      if (it == parts.end())
        throw std::invalid_argument("segment");
      int i = start + int(it - parts.begin());
      b.nodes[i].seat = t.seat;
      b.nodes[b.root(i)].votes[t.seat]++;
    }
  }
  if (std::any_of(counts.begin(), counts.end(), [](int v) { return v != 0; }))
    throw std::invalid_argument("inventory mismatch");
  return b;
}
GraphBuffers GraphV31::encode(const Snapshot &s) const {
  return encode(Board::fromPublic(s));
}
GraphBuffers GraphV31::encode(const Board &b) const {
  return build(b, observe(b));
}
GraphBuffers GraphV31::build(const Board &b, const PublicContext &ctx) const {
  if (b.official || b.barns)
    throw std::invalid_argument("graph-v31 requires a base game");
  int remaining =
      std::accumulate(ctx.remaining.begin(), ctx.remaining.end(), 0);
  int current = ctx.current == '-' ? -1 : ctx.current - 'A';
  GraphBuffers g;
  auto row = [&](int i) { return g.features.data() + i * g.width; };
  g.add(6);
  for (int i = 0; i < 24; ++i)
    row(0)[7 + i] = ctx.remaining[i] / 10.;
  row(0)[31] = (b.cells.size() - 1) / 71.;
  row(0)[32] = 2. / 5;
  row(0)[33] = current < 0;
  row(0)[34] = (current + 1) / 24.;
  for (int i = 0; i < 2; ++i) {
    int n = g.add(5);
    auto a = row(n);
    a[7] = ctx.points[i] / 100.;
    a[8] = ctx.meeples[i] / 7.;
    a[9] = (i ^ ctx.player) / 5.;
    a[14] = a[7];
    g.link(0, n, 4, 4);
  }
  std::map<Pos, int> tileNodes;
  std::map<Pos, CellInfo> frontier;
  auto registerCell = [&](Pos p) {
    if (!b.cells.count(p))
      frontier.try_emplace(p);
  };
  for (auto &[p, t] : b.cells) {
    int n = g.add(0);
    tileNodes[p] = n;
    auto a = row(n);
    a[7 + t.id - 'A'] = 1;
    a[43] = p.second / 12.;
    a[44] = p.first / 12.;
    a[46 + t.r] = 1;
    for (int d = 0; d < 4; ++d) {
      a[31 + 3 * d + terrain(t.id, t.r, d)] = 1;
      registerCell(neighbor(p, d));
    }
  }
  for (auto &[p, n] : tileNodes)
    for (int d : {1, 2}) {
      auto q = neighbor(p, d);
      if (tileNodes.count(q))
        g.link(n, tileNodes.at(q), 0, 0);
    }
  // Assign components by first segment in coordinate order, monasteries last.
  std::map<int, int> nodeOf;
  std::map<int, Feature> objects;
  for (bool monastery : {false, true})
    for (auto &[p, t] : b.cells) {
      int i = t.offset;
      for (auto &part : tiles[t.id - 'A'].parts) {
        int seg = i++, root = b.root(seg);
        auto &c = b.nodes[root];
        if ((c.kind == 'm') != monastery)
          continue;
        int kind = c.kind == 'c'   ? 1
                   : c.kind == 'r' ? 2
                   : c.kind == 'f' ? 3
                                   : 4;
        if (!nodeOf.count(root))
          nodeOf[root] = g.add(kind);
        auto &f = objects[nodeOf.at(root)];
        f.root = root;
        f.kind = kind;
        ++f.segments;
        uniquePush(f.members, tileNodes.at(p));
        int seat = b.nodes[seg].seat;
        if (seat >= 0 && c.votes[seat])
          uniquePush(f.seats, seat);
        for (int city : part.cities)
          uniquePush(f.cities, b.root(t.offset + city));
        if (monastery) {
          row(tileNodes.at(p))[45] = 1;
          for (int x = -1; x <= 1; ++x)
            for (int y = -1; y <= 1; ++y) {
              Pos q{p.first + y, p.second + x};
              if (!b.cells.count(q)) {
                registerCell(q);
                f.missing.push_back(q);
              }
            }
        }
      }
    }
  int pending[2][4]{};
  for (auto &[n, f] : objects) {
    auto &c = b.nodes[f.root];
    auto a = row(n);
    int open = f.kind == 4 ? int(f.missing.size()) : c.open;
    bool closed = f.kind != 3 && !open;
    int points = f.members.size() + c.shields;
    if (f.kind == 1 && closed)
      points *= 2;
    if (f.kind == 4)
      points = 9 - open;
    if (f.kind == 3) {
      points = 0;
      for (int city : f.cities)
        if (!b.nodes[city].open)
          points += 3;
    }
    a[7] = f.segments / 20.;
    a[8] = open / 12.;
    a[9] = points / 60.;
    a[10] = closed;
    a[11] = c.shields / 10.;
    a[12] = f.cities.size() / 10.;
    a[13] = (c.votes[0] + c.votes[1]) / 7.;
    for (int member : f.members)
      g.link(n, member, 1, 1);
    for (int seat : f.seats) {
      g.link(n, 1 + seat, 3, 3, c.votes[seat]);
      if (current >= 0 && !closed && c.votes[seat] >= c.votes[1 - seat])
        pending[seat][f.kind - 1] += points;
    }
  }
  for (int i = 0; i < 2; ++i) {
    int total = ctx.points[i];
    for (int j = 0; j < 4; ++j) {
      row(i + 1)[10 + j] = pending[i][j] / 60.;
      total += pending[i][j];
    }
    row(i + 1)[14] = total / 100.;
  }
  for (auto &[n, f] : objects)
    for (int city : f.cities)
      g.link(n, nodeOf.at(city), 2, 2);
  for (auto &[p, cell] : frontier) {
    int n = cell.node = g.add(56);
    auto a = row(n);
    a[43] = p.second / 12.;
    a[44] = p.first / 12.;
    int adjacent = 0, total = 0;
    for (int d = 0; d < 4; ++d) {
      auto q = neighbor(p, d);
      if (!b.cells.count(q))
        continue;
      auto t = b.cells.at(q);
      ++adjacent;
      a[105 + 3 * d + terrain(t.id, t.r, d ^ 2)] = 1;
      g.link(n, tileNodes.at(q), 5 + d, 9 + d);
    }
    for (int t = 0; t < 24; ++t) {
      int &mask = cell.masks[t];
      if (adjacent)
        for (int r = 0; r < 4; ++r)
          if (b.fits(p, 'A' + t, r))
            mask |= 1 << r;
      g.masks.push_back(mask);
      if (mask) {
        a[57 + t] = 1;
        a[81 + t] = ctx.remaining[t] / 72.;
        total += ctx.remaining[t];
      }
    }
    int now = current < 0 ? 0 : cell.masks[current];
    for (int r = 0; r < 4; ++r)
      a[117 + r] = (now >> r) & 1;
    a[121] = remaining ? double(total) / remaining : 0;
    a[122] = total / 72.;
    a[123] = adjacent / 4.;
    a[124] = remaining / 72.;
    a[125] = adjacent && current >= 0 && !total && !now;
  }
  for (auto &move : b.legal()) {
    int index = 0;
    for (auto &part : tiles[current].parts) {
      if (move.segment == "-")
        break;
      ++index;
      if (part.name == move.segment)
        break;
    }
    g.actions.insert(g.actions.end(),
                     {frontier.at({move.y, move.x}).node, move.r, index});
  }
  // Port order follows the manifest, not sorted compass directions.
  auto expose = [&](int n, CellInfo &cell, int rel, int rev) {
    auto &f = objects.at(n);
    ++f.ports;
    f.fronts[cell.node].push_back(rel);
    g.link(cell.node, n, rel, rev);
  };
  for (auto &[p, t] : b.cells) {
    int i = t.offset;
    for (auto &part : tiles[t.id - 'A'].parts) {
      int n = nodeOf.at(b.root(i++));
      for (int label : part.labels) {
        int lane = oppositePort(rotatePort(label, t.r));
        auto q = neighbor(p, (lane / 2) ^ 2);
        if (!frontier.count(q))
          continue;
        auto &c = frontier.at(q);
        if (part.name.front() == 'f') {
          c.lanes[lane] = n;
          expose(n, c, 21 + lane, 29 + lane);
        } else
          expose(n, c, 13 + lane / 2, 17 + lane / 2);
      }
    }
  }
  for (auto &[n, f] : objects)
    for (auto p : f.missing)
      expose(n, frontier.at(p), 37, 38);
  for (auto &[n, f] : objects) {
    auto a = row(n);
    for (auto &[front, rels] : f.fronts)
      for (int rel : rels)
        g.ports.insert(g.ports.end(), {front, n, rel});
    a[126] = f.fronts.size() / 72.;
    a[127] = f.ports / 72.;
    if (f.kind != 3)
      a[128] = a[126];
  }
  auto annotate = [&](int n, const Ids &fields) {
    auto a = row(n);
    Votes votes{};
    std::set<int> cities;
    for (int field : fields) {
      auto &f = objects.at(field);
      for (int i = 0; i < 2; ++i)
        votes[i] += b.nodes[f.root].votes[i];
      cities.insert(f.cities.begin(), f.cities.end());
    }
    int owner = leader(votes), done = 0, labels[2][3]{}, owners[2][2]{};
    for (int city : cities) {
      auto &c = b.nodes[city];
      int other = leader(c.votes), open = c.open != 0;
      done += !open;
      int label = owner < 0 || other < 0 ? 2 : int(owner != other);
      ++labels[open][label];
      if (other >= 0)
        ++owners[open][other];
    }
    a[130] = done / 72.;
    a[131] = (cities.size() - done) / 72.;
    a[132] = a[130];
    a[133] = cities.size() / 72.;
    for (int i = 0; i < 2; ++i) {
      a[134 + i] = votes[i] / 7.;
      a[139 + i] = (votes[i] - votes[1 - i]) / 7.;
      a[144 + i] = votes[i] && votes[i] >= votes[1 - i];
      a[149 + i] = 1;
      for (int j = 0; j < 3; ++j)
        a[163 + 3 * i + j] = labels[i][j] / 72.;
      for (int j = 0; j < 2; ++j)
        a[169 + 5 * i + j] = owners[i][j] / 72.;
    }
    a[161] = votes[0] && votes[1];
    a[162] = ((votes[0] > 0) + (votes[1] > 0)) / 5.;
  };
  for (auto &[n, f] : objects)
    if (f.kind == 3) {
      row(n)[129] = 1;
      annotate(n, {n});
      for (int city : f.cities) {
        int rel = b.nodes[city].open ? 41 : 39;
        g.link(n, nodeOf.at(city), rel, rel + 1);
      }
    }
  for (auto &[p, cell] : frontier) {
    std::vector<Group> groups;
    for (int t = 0; t < 24; ++t) {
      if (!ctx.remaining[t] && t != current)
        continue;
      for (int r = 0; r < 4; ++r)
        if (cell.masks[t] & (1 << r)) {
          int segment = 0;
          for (auto &part : tiles[t].parts) {
            ++segment;
            if (part.name.front() != 'f')
              continue;
            Ids roots, lanes;
            for (int label : part.labels) {
              int lane = rotatePort(label, r), field = cell.lanes[lane];
              if (field) {
                uniquePush(roots, field);
                lanes.push_back(lane);
              }
            }
            if (lanes.size() > roots.size())
              ++g.multiports;
            if (roots.size() < 2)
              continue;
            std::sort(roots.begin(), roots.end());
            auto it = std::find_if(groups.begin(), groups.end(),
                                   [&](auto &v) { return v.roots == roots; });
            if (it == groups.end()) {
              groups.push_back({{}, roots, {}});
              it = groups.end() - 1;
            }
            it->variants.emplace_back(t, r);
            for (int lane : lanes)
              it->contacts.insert(it->contacts.end(),
                                  {cell.node, int(it - groups.begin()), t, r,
                                   segment, lane, cell.lanes[lane]});
          }
        }
    }
    // Preserve first-seen placement order across groups, including transitive
    // joins.
    using Placement = std::pair<int, int>;
    std::vector<Placement> order;
    std::map<Placement, std::vector<Ids>> byPlacement;
    for (auto &group : groups) {
      g.contacts.insert(g.contacts.end(), group.contacts.begin(),
                        group.contacts.end());
      int n = g.add(154), types = 0, mask = 0;
      for (auto v : group.variants) {
        auto [t, r] = v;
        if (ctx.remaining[t])
          types |= 1 << t;
        if (t == current)
          mask |= 1 << r;
        if (!byPlacement.count(v))
          order.push_back(v);
        byPlacement[v].push_back(group.roots);
      }
      int count = copies(types, ctx);
      auto a = row(n);
      a[43] = p.second / 12.;
      a[44] = p.first / 12.;
      a[155] = count / 72.;
      for (int r = 0; r < 4; ++r)
        a[156 + r] = (mask >> r) & 1;
      a[160] = group.roots.size() / 8.;
      a[179] = remaining ? double(count) / remaining : 0;
      annotate(n, group.roots);
      g.link(cell.node, n, 45, 46);
      for (int field : group.roots)
        g.link(field, n, 43, 44);
      g.merges.insert(g.merges.end(), {cell.node, n, types, mask, count});
    }
    std::vector<Risk> risks;
    for (auto v : order) {
      std::map<int, int> parent;
      auto find = [&](int id) {
        while (parent.at(id) != id)
          id = parent.at(id);
        return id;
      };
      for (auto &ids : byPlacement.at(v)) {
        for (int id : ids)
          parent.emplace(id, id);
        for (int id : ids)
          parent[find(id)] = find(ids.front());
      }
      for (auto [a, _] : parent)
        for (auto [z, unused] : parent)
          if (a < z && find(a) == find(z)) {
            auto it = std::find_if(risks.begin(), risks.end(), [&](auto &item) {
              return item.a == a && item.b == z;
            });
            if (it == risks.end()) {
              risks.push_back({a, z, {}});
              it = risks.end() - 1;
            }
            it->variants.push_back(v);
          }
    }
    for (auto &risk : risks) {
      int types = 0, mask = 0;
      for (auto [t, r] : risk.variants) {
        if (ctx.remaining[t])
          types |= 1 << t;
        if (t == current)
          mask |= 1 << r;
        g.variants.insert(g.variants.end(), {t, r});
      }
      int count = copies(types, ctx);
      g.pairs.insert(g.pairs.end(), {cell.node, risk.a, risk.b, types, mask,
                                     count, int(risk.variants.size())});
      g.fractions.push_back(remaining ? double(count) / remaining : -1);
    }
  }
  return g;
}
} // namespace base
