#pragma once
#include <array>
#include <bitset>
#include <map>
#include <string>
#include <vector>
namespace base {
struct Snapshot;
struct Action {
  int x, y, r;
  std::string segment;
};
struct Component {
  int parent, open, shields;
  char kind;
  std::bitset<83> cells;
  std::array<int, 2> votes{};
  bool has_barn = false;
  unsigned barnOwners = 0;
  unsigned settledOwners = 0;
  int seat = -1; // original segment, active only while its root has votes
};
class Board {
  friend struct RuleFixtures;
  friend struct GraphV31;
  friend class Afterstate;
  friend struct RootPuct;
  friend struct NativeSearch;
  friend struct KifuReplay;
  friend struct Reanalyse;
  struct Cell {
    char id;
    int r, offset;
  };
  using Pos = std::pair<int, int>; // y,x for JS enumeration
  std::map<Pos, Cell> cells;
  std::vector<Component> nodes;
  std::string deck, riverDeck;
  bool modern = false, official = false, barns = false;
  unsigned usedBarns = 0;
  Pos tip{0, 0};
  int flow = 2, lastBend = 0;
  int riverExit(char id, int r) const;
  int cornerField(Pos p, int corner) const;
  char current = '-';
  int player = 0;
  std::array<int, 2> scores{}, stock{7, 7};
  std::array<std::array<int, 4>, 2> categoryPoints{};
  int root(int i) const;
  bool fits(Pos p, char id, int r) const;
  void connect(Pos p, char id, int r);
  void place(char id, const Action &a);
  void settle(bool final, int placedBarn = -1);
  void draw(std::string *skippedOut = nullptr);
  void advance(size_t index);

public:
  explicit Board(unsigned seed);
  static Board river(unsigned seed, bool modern);
  void enableBarns() { barns = true; }
  static Board fromPublic(const Snapshot &);
  // Explicit bottom-to-top draw order for fixtures.
  explicit Board(std::string order);
  std::vector<Action> legal() const;
  void play(size_t index);
  std::array<int, 24> remaining() const;
  char tile() const { return current; }
  auto points() const { return scores; }
  auto meeples() const { return stock; }
  int turn() const { return player; }
  std::vector<int> winners() const;
};
} // namespace base
