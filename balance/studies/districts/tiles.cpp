// Enumerate square packings without a clear straight cut across the whole block.
#include <cstdio>
#include <cstdlib>
#include <vector>

struct Cell {
  int x, y, w;
};
int width, height, found, limit, attempts;
int grid[26], remaining[6];
std::vector<Cell> blocks;

void search(int gap, int start) {
  if (found >= limit || ++attempts > 20000000) return;
  int y = start;
  while (y < height && grid[y] == (1 << width) - 1) y++;
  if (y >= height) {
    int columns = 0, lines = 0;
    for (auto c : blocks) {
      int bits = (1 << (c.w - 1)) - 1;
      columns |= bits << c.x;
      lines |= bits << c.y;
    }
    if (columns != (1 << (width - 1)) - 1 || lines != (1 << (height - 1)) - 1) return;
    for (auto c : blocks) std::printf("%d,%d,%d ", c.x, c.y, c.w);
    std::printf("\n");
    found++;
    return;
  }
  // All earlier rows are full. Each placed square covering a later row also
  // covers this row, so one mask test suffices for a candidate footprint.
  int x = __builtin_ctz(~grid[y]);
  for (int w : {5, 4, 3}) {
    if (!remaining[w] || w > width - x || w > height - y) continue;
    int mask = ((1 << w) - 1) << x;
    if (grid[y] & mask) continue;
    for (int j = y; j < y + w; j++) grid[j] ^= mask;
    blocks.push_back({x, y, w});
    remaining[w]--;
    search(gap, y);
    blocks.pop_back();
    remaining[w]++;
    for (int j = y; j < y + w; j++) grid[j] ^= mask;
  }
  if (gap) {
    grid[y] ^= 1 << x;
    search(gap - 1, y);
    grid[y] ^= 1 << x;
  }
}

int main(int argc, char **argv) {
  if (argc != 7) return 1;
  width = std::atoi(argv[1]);
  height = std::atoi(argv[2]);
  limit = std::atoi(argv[6]);
  if (width < 1 || width > 26 || height < 1 || height > 26 || limit <= 0) return 1;
  int gap = width * height;
  for (int s : {3, 4, 5}) {
    remaining[s] = std::atoi(argv[s]);
    if (remaining[s] < 0 || remaining[s] > 100) return 1;
    gap -= s * s * remaining[s];
  }
  if (gap >= 0) search(gap, 0);
  std::fprintf(stderr, "%d × %d  %d,%d,%d gap=%d found=%d attempts=%d\n",
               width, height, remaining[3], remaining[4], remaining[5], gap, found, attempts);
}
