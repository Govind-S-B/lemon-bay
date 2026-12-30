# A cheap-shop challenge to the late-game leaders

**One 23-Tower village overtook the 36-Tower plan when nearby shops could share Sponsorship.** With Towers keeping their own boosts, 45–47 Towers remained strong overall. With sharing, the leading village could afford to give up another 23 Towers. It put 124 businesses on the map, with all six kinds in reach of every Tower. The total footprint is 1,880 of the 1,920 available tiles.

The comparison uses the [price-based Vault](../strategy/README.md). Each row below represents the **same fixed village** through five consecutive stages. Players buy upgrades with a growing cumulative budget of 160 times the maximum individual upgrade price. All buildings, rolls and earlier purchases carry over. Columns indicate the highest ordinary Tower level the Vault allows. Income is the median in billions of dollars per second. The next five stages repeat a similar sequence at roughly 8× the income.

| Who gets the bonus | Fixed plan | 41 | 42 | 43 | 44 | 45 |
|---|---|---:|---:|---:|---:|---:|
| Tower only, 40% drop at 1.50× | 46 Towers, broad support | 37 | 41 | 45 | 48 | 264 |
| Shared, 40% drop at 1.50× | 36 Towers, 35 Lemonade | 79 | 201 | 248 | 274 | 489 |
| Shared, 40% drop at 1.50× | 23 Towers, 42 Lemonade | 103 | 231 | 335 | 394 | 579 |
| Shared, guaranteed at 1.31× | 36 Towers, 35 Lemonade | 50 | 104 | 133 | 146 | 287 |
| Shared, guaranteed at 1.31× | 23 Towers, 34 Lemonade | 65 | 120 | 169 | 202 | 341 |

The 23-Tower plans beat their 36-Tower counterparts by **28% and 26%** respectively, comparing geometric means of the ten stage medians. Both shared rules lend the strongest nearby sponsored Tower's multiplier to a non-Tower once. The guaranteed rule boosts all Towers by a smaller amount. Random Legendary and other drops remain active.

## What a player can discover

The field uses 11 horizontal strips of heights **4, 5, 3, 3, 5, 4, 3, 5, 3, 4, 5**. Put Town Hall in the top left, fill the three-tile strips with Lemonade and Newspaper, and alternate Towers and Factories in the five-tile strips. Food and Supermarkets sit in four-tile strips and the spare four tiles of each wide strip. [Exact layouts](mixes.json) preserve the spacing.

- At 40%, the 23-Tower plan `red-split-all-40-spread-8` has 42 Lemonade, 14 Newspaper, eight Pizza, 21 Coffee, seven Supermarkets and nine Factories. The first stage's largest mean income share comes from Newspaper at 29%. Next, Lemonade provides 63% of village income. By level 44, Coffee supplies 29%. At 45, Tower income recovers from 4% to 22%.
- The guaranteed variant `red-split-all-40-spread-16` replaces another eight Lemonade Stands with Newspaper Stalls. Newspaper accounts for 34% at 41, Lemonade for 51% at 42, and Towers for 35% at 45. A new leading business emerges without moving a shop.
- Distinct winners can hide a common pattern. All of the best shared challengers in the five stages use the same strip heights. Their mix varies from 12 to 24 Towers. The best 23-Tower designs are close enough that the exact stand counts are tuning examples. These trials support changing investment decisions more strongly than they support open-ended spatial diversity.

### Build the 42-Lemonade plan

Read each line from left to right. Each letter represents **one building**. The first number is the strip's starting row, counted from the top at zero. The second is its height in tiles. Each three-tile strip starts with a one-tile gap. Every other strip starts flush left. Place each shop touching the previous one. Align four-tile shops in five-tile strips to the top for `^` and to the bottom for `v`.

```text
 0  4   V P C M C C C M P C C
 4  5   F T T F C^ T T T F
 9  3   N L L L L L N L L L L L N L
12  3   L L L N L L N L L N N L L L
15  5   T F T T C^ T F T T
20  4   M C P C M C C P C P M
24  3   L L L L L L L N L L L N L L
27  5   T T F T Cv T T F T
32  3   L L N N L L L N L L N L L N
35  4   P C M C C C C C M C P
39  5   T F T T Pv T F T T
```

V is Town Hall. L, N, P, C, M, F and T are Lemonade, Newspaper, Pizza, Coffee, Supermarket, Factory and Tower respectively. To reproduce the simulation's purchase order, build L, M, F, N, P, C and then T, taking sites in reading order within each type.

## Which plan leads at each stage?

These are comparisons of permanent rivals. Each player keeps their own field throughout.

| Perk policy | 41 | 42 | 43 | 44 | 45 |
|---|---:|---:|---:|---:|---:|
| Tower only, 40% at 1.50× | 46 | 45 | 23 | 12 | 46 |
| Tower only, guaranteed at 1.31× | 46 | 46 | 23 | 12 | 46 |
| Shared, 40% at 1.50× | 22–24 | 23 | 23 | 23 | 23 |
| Shared, guaranteed at 1.31× | 22 | 12 | 12 | 12 | 23 |

Entries are Tower counts from the [Tower-only checks](private.json) and [combined shared finalists](split.json). With the 40% shared roll at phase 41, two Newspaper-heavy finalists earned $141.1B/s and $140.9B/s. This gap is too small to suggest exactly 22 or 24 Towers. Courtyards with one to four Towers were useful starting points, but tight strips beat the simpler districts. The shared finalists were evaluated again on separate draws after screening.

## Storage must be tested again

The stronger villages fill a 256× storage allowance too quickly. The 42-Lemonade village fills from empty in **3.02 hours** at stage 42. The 34-Lemonade guaranteed village fills in **5.83 hours** there. Across the shared field tests, eight hours of production at the 90th percentile requires up to 902× the individual upgrade limit for the 40% variant, or 465× for the guaranteed one. Test 1,024× and 512× respectively for an overnight return. These cover the measured range from empty. Starting with cash already in the Vault reduces headroom.

## Reproduce

Run these checks in this folder after generating [the earlier reference results](../../results/continuity.json). Omit `CHECK=1` to regenerate each result file.

```sh
CHECK=1 node test.mjs
CHECK=1 node mix.mjs
CHECK=1 node private.mjs
```

[build.mjs](build.mjs) generates 82 candidate layouts. It tests single-Tower grids, one to four Towers per courtyard with four kinds of infill, and six arrangements of strips. For the strips a seeded search trades shops of matching footprint, using weighted average Sponsorship coverage to propose plans. The weights express different candidate objectives, not a forecast of earnings. The actual evaluation uses [the same ten-stage evaluator](model.mjs) and [whole-upgrade allocator](../strategy/spend.mjs) as the main study. All layouts must pass the live placement and pricing functions. Levels above 40 are hypothetical.

1. Screen 82 plans on 64 seeds each for five stages per shared policy. Evaluate the [13 finalists](layouts.json) and five controls on 2,048 new seeds per field and ten stages. [First results](results.json)
2. Screen 48 further Lemonade-to-Newspaper substitutions on 80 seeds each. Evaluate [five new finalists](mixes.json) and four reference designs on another 2,048 seeds per field. [Finalists](split.json)
3. Follow 21 candidates and earlier leaders for both Tower-only policies on another 2,048 seeds per field. [Controls](private.json)

The reported rankings use estimated medians and one reinvestment heuristic. The search is not exhaustive. No temporary events, demolition, rerolls, relocation or elapsed-time play are simulated. The geometric mean in each data file divides stage medians by that policy's original [comparison set](../../results/continuity.json) before averaging in log space. It can exceed 1 when a new design improves on earlier results.
