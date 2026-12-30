# What happens when players move Towers after seeing their drops?

A player can make a few excellent locations, then move the lucky Towers onto them. With the proposed 40% drop rate and 1.50× per type, the leading fixed plan used **47 Towers**. The leading plan after moves used **59 Towers and 25 other businesses**. Its income rose **71% at the median** over the same exact rolls left in their original positions. Moving sponsors lets players keep almost all the Towers.

## The same freedom for both strategies

All shops are level 1 and continuously staffed. Figures are dollars per second before coach events. Each side uses its own strongest plan from the screening run. In all three rows, the strongest 64-Tower opponent used 22 other shops in the remaining space. “Ratio” divides the two mean rates. Win frequency uses separate random draws for the two villages.

| Sponsorship | Mixed field | Mean mixed | Mean 64 + shops | Ratio | Mixed wins | Median moves in mixed field |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 40% at 1.50× | 59 Towers + 25 others | $1,918,872 | $1,419,793 | 1.35× | 96.05% | 42 |
| 65% at 1.38× | 54 Towers + 31 others | $1,637,691 | $1,231,238 | 1.33× | 99.21% | 36 |
| All at 1.31× | 49 Towers + 42 others | $1,555,163 | $1,065,830 | 1.46× | 99.79% | 3 |

The middle 80% of independent mixed-to-64 ratios ran from 1.09× to 1.65×, 1.17× to 1.51× and 1.34× to 1.60× respectively. Against **64 Towers alone**, the mean-rate ratios were 5.44×, 4.64× and 4.40×. That weaker baseline hides how effectively players can use narrow gaps.

Guaranteed Sponsorship at 1.31× is the cleanest of these options if the goal is to reward planning a diverse town. Under that rule, even after rearranging, the old 59-Tower layout earned $1.159M/s against $1.555M/s at 49 Towers. The mixed fields at 46, 47, 49 and 50 Towers all finished within 1% of each other. The 65% rule still rewards sorting, and has the lowest expected multiplier at six types. The three averages from that perk alone are 5.156×, 4.839× and 5.054× respectively.

## Does the result depend on finding the best 64-Tower layout?

For 40% and 65%, a [calculation without simulation](bounds.mjs) establishes that at least one mixed plan beats **every strategy committed to keeping 64 Towers** in expected steady income. This assumes no demolition or rerolls, the normal drop rules, matched level 1, and no temporary events. Individual draws can still lose.

| Sponsorship | Attainable mixed lower bound | Optimistic 64-Tower upper bound | Minimum expected edge |
| --- | ---: | ---: | ---: |
| 40% at 1.50× | $1,910,400/s | $1,614,058/s | 18.36% |
| 65% at 1.38× | $1,628,267/s | $1,598,879/s | 1.84% |

**Why the upper bound holds.** Mark grid cells with both indices in 4, 9, …, 39 on the 44×44 board. Each Tower or Factory covers exactly one mark. All 64 marks are already occupied by Towers, so a Factory cannot fit. Give every Tower the benefit of all five remaining building types, guaranteed Lunch and maximum Lucky Lemon coverage, even where these could never fit together. With repeat decay and the full Legendary tier distribution, 64 Towers then total 64.34171875 expected ordinary Tower equivalents before Lunch and Sponsorship. Multiply by $5,500, by 1.25 and by the expected five-type Sponsorship factor. The remaining 320 tiles can contribute at most another $5,012.50/s in expectation, using the best possible support revenue per tile, a first-purchase Supermarket with maximum luck. This overstates the attainable 64-Tower performance.

**Why the floor is achievable.** Use the 59- or 54-Tower candidate. Enumerate every possible set of Lunch owners among its eight or eleven Pizza and Coffee shops, giving 256 or 2,048 cases. For each case, choose at most one same-kind exchange based on the expected production after sorting sponsors. The count of sponsors among the known Towers is binomial. A slot ranked ninth by the extra income of having a sponsor receives one whenever at least nine drop. Sum these probabilities across slots, using the original drop chance on the reserved last plot. Ignore all Legendary earnings above base and all income bonuses to supporting businesses. An even simpler 59-Tower strategy, sorting sponsors by expected coverage before seeing Lunch rolls, guarantees an expected $1,853,101/s.

At guaranteed 1.31× the analogous generous ceiling is $1,711,574/s, too loose to establish dominance. The observed 1.46× comparison for that policy applies to the layouts tested.

## What a move is worth at 40%

These are alternative outcomes on the same draws. “One swap” is the best single exchange of two known Towers. “Sorted” gives the best assignment among known Towers with support fixed. The last column permits one additional exchange of two Pizza Shops or two Coffee Shops, then reassigns Towers.

| Plan | Fixed | One swap | Sorted | With support move |
| --- | ---: | ---: | ---: | ---: |
| [47 Towers](../frontier/layouts.json) | $1,540,369 | $1,561,445 | $1,639,779 | $1,648,867 |
| [59 Towers](layouts.json) | $1,122,883 | $1,194,285 | $1,876,131 | $1,918,872 |
| [64 Towers + shops](../frontier/layouts.json) | $960,610 | $1,006,277 | $1,387,151 | $1,419,793 |
| [46 Towers in mirrored rows](../patterns/layouts.json) | $1,436,290 | $1,485,524 | $1,607,572 | $1,618,742 |

The 59-Tower plan has 25 Tower plots reaching all six types. It has five Lemonade Stands, five Newspaper Stalls, four each of Pizza, Coffee and Supermarket, and three Factories. The count of ideal spots is just above the expected 23.2 sponsors among the first 58 Towers. The player needs little support outside that cluster.

### A legal exchange

Leave the last 5×5 Tower plot open. Any two Towers can trade positions in three ordinary moves, using the empty plot between moves. In the first [held-out example](moves.json), Tower 26 moves to (19.5, 19.5), Tower 83 moves to (−8.5, 0.5), then Tower 26 moves to (4.5, −19.5). The last Tower is purchased only after every exchange. Its drop is unknown to the planner. A 4×4 shop can also use the 5×5 space after snapping to the grid.

The entire example used 45 moves and took the exact same set of purchases from $1,074,330/s to $1,977,105/s. No demolition, direct position swaps, moving Lucky Lemon around to boost rolls or repeated purchases were needed. The median 42 moves for this plan count individual placements, excluding initial construction and moving Town Hall. A more efficient sequence may use fewer moves.

## How to reproduce

From the repository root, run the quick geometry and income replay or the full study.

```sh
node balance/studies/adaptive/bounds.mjs
node balance/studies/adaptive/replay.mjs
node balance/studies/adaptive/study.mjs 20000
```

The replay uses the live build, place, hire and production functions for all six saved examples. It applies the proposed Sponsorship and expanded Lunch rules separately. The study imports live placement quotes, Legendary rolls, neighbourhood rolls and production, validates every candidate geometry against the game, compares the assignment solver with exhaustive six-Tower permutations, and replays sampled move sequences through the game.

[Results](results.json) include 52 plans per policy, screened on 2,000 seeds per plan. The finalists used 20,000 fresh seeds each. The same random sequence within each shop type links paired comparisons. A second run of the 64-Tower competitor uses independent seeds for the reported win frequencies. At 96.05% wins, the approximate Monte Carlo standard error is 0.14 percentage points. These comparisons estimate outcomes under the chosen rules and are separate from equal-budget and time-to-build tests.

- Build support first, preserving each kind’s original purchase order. Use the live odds including Lucky Lemon in position and repeat decay. Each lunch owner can boost several nearby Towers and Factories, once per recipient. The 35% Pizza and 25% Coffee rolls are per shop. Standard pairs and Lemonade Row still contribute. Construction and upgrade discounts do not affect level-one staffed output.
- Sort sponsors by the extra income each slot provides. With a Legendary Tower, enumerate the number of sponsors in fast locations. Within each speed group the best diversity slots go to sponsors, then larger Legendary bonuses go to larger production multipliers. This assignment is exact for the first N−1 Towers with the last plot reserved.
- Consider one same-kind Lunch exchange chosen by the biggest immediate Tower gain. Re-optimize the known Towers and keep the trade if projected total income rises, using expected value for the last Tower. This extra trade is a heuristic. No claim of global optimality over layouts or multi-step moves is implied.
- Candidate geometry comes from the fixed-layout, maxxing, pattern and adaptive searches. The [adaptive search](search.cpp) reuses the fixed-layout geometry generator, approximating the number of Lunch-covered plots by its mean and ranking plots by their marginal gain with random sponsor counts. Final scoring uses actual per-owner draws. To regenerate layout candidates with C++17, run `sh balance/studies/adaptive/search.sh` and `sh balance/studies/adaptive/search.sh --alternate`. Prefix either with `CHECK=1` to compare generated coordinates to the stored files without replacing them. Search trajectories can depend on compiler and platform. The [original](layouts.json) and [alternative](policy-layouts.json) coordinates are included for direct replay.
