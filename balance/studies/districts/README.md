# A player can build a competitive village by repeating one block

**Build nine 14×14 districts with two Towers each.** That plan earns 99.5% of the earlier 23-Tower strip village’s income across ten Vault stages. Its weakest stage still earns 94.6%. A second plan uses four 22×22 quadrants with 19 Towers in total and beats the strip by 4.7% overall.

These results use the [guaranteed shared 1.31× proposal](../../league.mjs). Every Tower multiplies income once per distinct nearby non-Tower type. Each other business receives the best nearby multiplier once. Changing a shop’s kind changes the bonus it can provide, even when it occupies the same space.

## The simplest district

![The 14×14 district with two Towers, one Factory and eleven smaller shops](district-14-repeat-6-2.svg)

Coordinates under each name give the left and top offsets in tiles, starting at zero. Repeat the picture three times across and three times down **without rotating it**.

You can try one complete block on its own. Both Towers see all six types and all twelve supporting businesses receive the full bonus before you build a second district. The block that shares space with Town Hall needs its neighbors because it loses its Market.

1. Put Town Hall in the upper-left corner of the 44×44 field.
2. Start each block at column 2, 16 or 30 and row 2, 16 or 30. The first block’s Market overlaps Town Hall, so leave that Market out.
3. For the simulation’s purchase order, build Lemonade Stands first. Continue with Supermarkets, Factories, Newspapers, Pizza Shops, Coffee Shops and Towers. Take the blocks from top to bottom in one column before moving right. Within each block, build the uppermost shop of that kind first and break ties from the left.

All 18 Towers reach six business types. All 107 supporting businesses get full coverage. There are 45 Lemonade Stands, 27 Newspaper Stalls, nine Pizza Shops, nine Coffee Shops, eight Supermarkets and nine Factories. The layout leaves **181 buildable tiles unused**.

## What changes as the Vault grows?

Each column shows median income in billions of dollars per second at the highest ordinary Tower level unlocked. Each village keeps its own plots, purchases and random rolls through ten stages. Numbers below cover the first five. The second cycle gives the same broad pattern at roughly eight times the income.

| Village | 41 | 42 | 43 | 44 | 45 | Relative income over 10 stages |
|---|---:|---:|---:|---:|---:|---:|
| Earlier 23-Tower strips | 65.6 | 121.5 | 171.8 | 203.5 | 342.1 | 100.0% |
| 18 Towers in nine districts | 67.0 | 124.9 | 176.3 | 196.8 | 323.7 | 99.5% |
| 19 Towers in four quadrants | 63.5 | 120.0 | 182.4 | 238.0 | 364.6 | 104.7% |
| 23 Towers in four quadrants | 72.5 | 123.0 | 173.9 | 218.7 | 356.5 | 104.1% |

The 18-Tower plan leads the strip through the first three stages, then loses ground. The 19-Tower plan wins **78.3%** of independent matchups at stage 44 and earns 16.9% more at the median. The two quadrant plans are close. Their difference in the overall score is too small to claim that one precise Tower count is best.

All three illustrated plans cover every supporting shop with at least one six-kind Tower. Two of the 19 Towers only reach five types themselves, yet the village stays competitive. Full coverage of valuable shops can matter more than a perfect checklist on every Tower.

At the tested storage of 512 times the individual upgrade limit, the nine-district village fills from empty before eight hours in up to 6.1% of the trials at one stage. Other checks include five comparison villages and the full distributions in [results.json](results.json).

## The stronger quadrants

Repeat the chosen picture four times, starting at columns 0 and 22 and rows 0 and 22. **Replace only the upper-left Tower of the first quadrant with Town Hall.** Each full-field plan uses 1,899 of 1,920 buildable tiles.

### 19 Towers and 56 Lemonades

![Quadrant with five Towers, two Factories and a large group of lemonade shops](district-22-repeat-4-3.svg)

### 23 Towers and 40 Lemonades

![Quadrant with six Towers and one Factory](district-22-repeat-1-6.svg)

## How the test works

- [tiles.cpp](tiles.cpp) places square footprints in small boxes. Every internal horizontal and vertical cut through a candidate block must cross a building. This prevents full-width or full-height strips inside a block.
- [designs.mjs](designs.mjs) tries repeating, reflecting or rotating blocks. A heuristic assigns shop types by footprint and proximity. [compare.mjs](compare.mjs) then substitutes equal-size Newspapers for selected Lemonade plots and tests 216 candidates on 48 runs each at stages 41–45.
- The holdout uses 2,048 new histories per plan on 16 finalists and five controls. It uses the same [price-based Vault](../strategy/README.md), [whole-upgrade allocator](../strategy/spend.mjs), cumulative spending allowance of 160 times the upgrade-price limit and original placement checks as the main study. Village layouts stay fixed. The simulation excludes temporary events, and prior purchases remain in place. The comparison measures income at matched cumulative budgets.
- The benchmark is `red-split-all-40-spread-16`. The three examples are `district-14-repeat-6-2`, `district-22-repeat-4-3` and `district-22-repeat-1-6`. Relative income is the geometric mean of the ten ratios of stage medians. Matchup probabilities pair independent draws. The comparison finds strong examples within a bounded search. A player can potentially improve on them.
- [blocks.json](blocks.json) lists every reusable district. [layouts.json](layouts.json) lists the corresponding actual placement coordinates. The first number in each candidate ID identifies the search family. Use its recorded width for construction.
- [verify.mjs](verify.mjs) independently rebuilds the blocks, checks every placement, verifies the straight-cut restriction and checks full non-Tower coverage for the three displayed plans.

To check all saved maps and results from this directory, run the following commands. The search needs Node and a C++17 compiler. The verification alone only needs Node.

```sh
CHECK=1 node verify.mjs
CHECK=1 ./build.sh
```
