# How much support can a 64-Tower field fit?

A 44×44 field has 1,936 cells. The hall uses 16. Sixty-four Towers use 1,600. This leaves **320 tiles** for shops, including space inside the field if the rows and columns are staggered.

The 64 cap is exact. Number the tiles on each axis from 0 to 43 and mark the 8×8 intersections of 4, 9, 14, 19, 24, 29, 34 and 39. Every legal 5×5 plot contains one of these 64 marks. Towers and Factories compete for those marks. A layout with 64 Towers can support at most five other kinds. Replacing a Tower with a Factory can unlock the sixth kind for several surrounding Towers.

## Feasible layouts

These scores compare expected Tower and Factory output to the $352,000/sec from 64 ordinary level-one Towers. They exclude small-shop earnings, Legendary and events. Other layouts may score higher.

| Towers | Factories | Smaller shops | Towers reaching every available kind | Relative output |
|---:|---:|---:|---:|---:|
| 64 | 0 | 21 | 21 of 64 (five kinds) | 2.613× |
| 63 | 1 | 21 | 11 of 63 (six kinds) | 2.915× |
| 62 | 2 | 20 | 15 of 62 (six kinds) | 3.055× |
| 61 | 3 | 22 | 20 of 61 (six kinds) | 3.222× |
| 60 | 4 | 20 | 20 of 60 (six kinds) | 3.245× |

## Search

Run `./search.sh` from this directory with a C++20 compiler and Node. It regenerates `layouts.json` in roughly two minutes on the test Mac. `export.mjs` checks the objective independently, moves the hall to [−20, −20] and replays every placement through the game's build action. No game state is saved.

* Use all 64 large plots, ranging from 64 Towers down to 60 Towers plus four Factories. Each row and column gets a movable four-tile gap. Check for overlaps after shifting. This searches a family of legal packings, not all possible fields.
* For each shape, enumerate the legal 3×3 and 4×4 shop positions. Simulated annealing tries overlapping replacements, swaps and different Factory assignments. Keep an elite set of gap arrangements in each of 375 seeded restarts for each Tower count.
* Rank each Tower by the expected multiplier `(0.6 + 0.4 × 1.5^d) × (1 + 0.25 × (1 − 0.65^p × 0.75^c))`. Here d counts distinct nearby non-Tower kinds, p counts Pizza Shops and c counts Coffee Shops. Count neighbours within Euclidean edge distance five. A single Lunch Rush owner can boost many Towers, so their outputs are correlated. Adding their expectations is still valid.
* Include Factory production with expected Lunch Rush and Local Supply. Ignore small-shop output, Legendary, events, costs and upgrades in this search objective. Use the main simulator to measure each exported field under those rules. No placement depends on observed rolls.
* Place a free stand covering a high-value neighbourhood first. Place Supermarkets and Factories before Towers to make construction discounts available. Place the best Tower slots first, while Legendary drop rates are highest.

## A loose ceiling

For a fixed 64-Tower field before rolls, guaranteed Lunch Rush and five nearby types everywhere would give at most 1.25 × (0.6 + 0.4 × 1.5⁵) = **4.546875×** expected Tower income before Legendary.

Including Legendary at level one with full Lucky Lemon coverage, 64 Tower purchases have expected Legendary count 1.5 × 0.02025. The conditional mean Legendary multiplier is 12.25. Small shops can earn at most $250.625/16 tiles per second in expectation, the Supermarket bound. This allows a first-purchase Legendary chance for every Supermarket, and no Factory can fit to boost it. The other four kinds yield less per tile even at their best odds with speed bonuses.

That gives an upper bound of **4.586×** ordinary 64-Tower income, using `((64 + 1.5 × 0.02025 × 11.25) × 4.546875 × 5500 + 320 × 250.625/16) / 352000`. This ceiling excludes temporary events, demolition, rerolls and moving buildings after seeing drops. Treat the searched fields as feasible examples, not proven optima.
