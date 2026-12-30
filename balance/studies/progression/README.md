# Does a mixed layout pull ahead from $0?

**After an hour, the 59-Tower plan earns 1.92× as much as the strongest 64-Tower plan tested here.** Both let the player move newly sponsored Towers to better plots. Across 2,048 paired starts, the 59-Tower field wins 99.76% of the time. The middle 80% of income ratios span 1.72× to 2.13×. The two best plans are close. The 59-Tower field earns 1.009× the 57-Tower plan and wins 54.2% of their paired starts.

The strongest 64-Tower plan tested at one hour keeps **18 supporting shops**. A different legal plan fits 22. [No Factory fits alongside 64 Towers](../maxxing/README.md). The 59-Tower plan includes 25 other businesses, three of them Factories. The pure Tower field gives up every nearby perk. Reinvestment magnifies the income gap against this weaker benchmark to 52.72× at one hour.

## Same elapsed time, same purchase policy

Each row shows median production per second. Counts describe the destination. At 30 minutes the grouped 59-Tower plan has typically built 35 Towers and the grouped 64-Tower plan has 36. Both usually finish building by one hour. The four-Tower opening, staffing, perk draws, swaps and spending rules are described below.

| Destination | Towers + other shops | 30 minutes | 1 hour | 6 hours | Median time to $1B/s |
|---|---:|---:|---:|---:|---:|
| [Pure Towers](../../layouts.mjs) | 64 + 0 | $33M | $181M | $1.52B | 3h47m10s |
| [Mixed lanes](../frontier/layouts.json) | 64 + 22 | $585M | $4.98B | $25.54B | 32m40s |
| [Grouped support](../adaptive/layouts.json) | 64 + 18 | $874M | $5.02B | $25.76B | 31m40s |
| [Grouped support](../adaptive/layouts.json) | 59 + 25 | $1.38B | $9.66B | $37.93B | 26m50s |
| [Grouped support](../adaptive/layouts.json) | 57 + 27 | $1.38B | $9.51B | $37.31B | 27m50s |
| [Broad coverage](../frontier/layouts.json) | 47 + 42 | $499M | $7.51B | $31.37B | 34m50s |
| [Repeated blocks](../patterns/layouts.json) | 38 + 39 | $522M | $6.52B | $25.19B | 31m20s |

The 59-Tower plan earns **1.57× at 30 minutes, 1.92× at one hour and 1.49× at six hours** against the grouped 64-Tower plan. Under the current rules, those ratios are 1.00×, 0.96× and 0.94×. The same 59-Tower layout reaches $1 billion per second at a median **3h44m** under the current rules.

The 47-Tower layout puts six types within reach of 46 Towers. On the matching 64-Tower field, the player can improve coverage by moving each new Sponsor to a more diverse slot. At one hour, the 47-Tower advantage falls from **2.54× with fixed placements to 1.51× when both plans permit swaps**. At 30 minutes, during the expansion phase, the 47-Tower layout has just 0.83× the income of the corresponding 64-Tower field with swaps. These comparisons use `frontier-47` and `frontier-64`, while the grouped layouts use `adaptive-59`, `adaptive-57` and `adaptive-max-64`.

## What changes the result?

[The sensitivity runs](field-sensitivity.json) use the first 256 paired starts. Rows vary only the Sponsorship odds and the multiplier per nearby type. Both grouped layouts allow swaps.

| Sponsor chance | Factor per type | 59 vs 64 at 1 hour | Time to $1B/s with 59 |
|---:|---:|---:|---:|
| 0% | — | 0.98× | 182m |
| 40% | 1.3× | 1.63× | 43m40s |
| 40% | 1.4× | 1.69× | 32m50s |
| 25% | 1.5× | 1.80× | 31m10s |
| 40% | 1.5× | 1.91× | 27m |
| 60% | 1.5× | 1.99× | 27m |

With one paid action per 10 seconds instead of three, the proposed 40% / 1.5× plan takes a median **60 minutes** to reach $1B/s. With unlimited actions it takes **17m20s**. The one-hour income advantage persists at 1.94× and 2.06× respectively. This is a stronger reason to playtest the timing than to tune the drop rate to a precise value.

## How the comparison works

All plans open a free Lemonade Stand and buy a Newspaper Stall, Pizza Shop, Coffee Shop, Supermarket and Factory in that order. These six shops touch three edges of a 2×2 square of Towers. Each of the first four Towers sees all six types. Across 2,048 paired starts the first Tower arrives at a median 8m20s under the proposed rules, and the first Sponsor at 9m50s. Four Towers have an exact **87.04%** chance to include at least one Sponsor.

[The field comparison](fields.json) moves the starter businesses into each named layout after staffing the fourth Tower. The 64-Tower fields remove the original Factory to free its 5×5 plot. The pure field removes all six starter businesses. There is no refund. The starting capital for every run is $0. The simulator retains clocks, levels, employees, purchase counts and drops for each business that survives. Temporary parking and all final positions are validated through the game's move and build actions.

- The [placement order](ordered-fields.mjs) uses only geometry. The player groups Towers in fours, prioritizing variety and fewer extra shops, and builds nearby shops first.
- The player checks every 10 seconds, collects manual tills and makes up to three purchases, upgrades or hires. A five-level upgrade takes one action if affordable. Collections and moves cost no action time, favoring players who rearrange layouts.
- The six original shops and every Tower reach level 5 before hiring. Extra support shops stay at level 1 and get an employee. Between Towers the player compares the shortest known five-level upgrade payback with the expected payback of a new staffed level-5 Tower. The forecast uses visible drops, expected future rolls and one quarter of the next support bill per Tower. The cash simulation charges each purchase in full with actual discounts.
- Newly staffed Sponsors can swap with an ordinary Tower that sees more types. The last vacant Tower slot serves as a temporary plot. The final Tower and all fixed variants skip swaps. More extensive reshuffling or rebuilding could change the comparison.
- Seeds pair independent random streams by business type and purchase number. The [game](../../baseline/economy.js) supplies placement quotes including Lucky Lemon, drop rolls, output, upgrade costs and staffing prices. At baseline each Tower rolls a 40% chance for 1.5× per distinct nearby non-Tower type. Expanded Lunch Rush grants 25% speed to nearby Factories and Towers when a Pizza Shop or Coffee Shop owns Lunch Rush. Industrial Supply replaces Shared Space, with a 30% Factory or 20% Supermarket roll. It discounts other nearby construction and upgrades by 10%, adding to Morning Edition on upgrades. Sponsorship boosts rounded sale value, leaving manual storage unchanged. No Rush Hour wins, Overtime extensions or other temporary boosts are included.
- Sales arrive on discrete clocks with quarter-millisecond progress retention on level changes. A manually filled till pauses until collection. Under the current rules the simulator replays seed 1 through the unmodified game and checks cash and income. No studied placement has three qualifying Lemonade Stands in range.
- Ratios divide income per second in each paired seed before taking percentiles. Win percentages compare the same random draws. Two players rolling independently can see wider differences. JSON triples are 10th, 50th and 90th percentiles. Any null time means the corresponding goal was never reached by six hours. Current income is a production rate, which can jump before a sale lands. The output also records remaining bank cash. These clocks model active play. They are not measured player times.

## A simpler placement test

[The block comparison](progression.json) retains the initial arrangement and adds one to five more identical blocks, filling leftover room with Towers on a 5×5 grid. Its one-block comparison keeps all six original businesses and stops at 58 Towers. It tests whether players can benefit before learning intricate layouts.

| Six-type blocks | Final Towers | Median income/s at 1 hour | Median income/s at 6 hours |
|---:|---:|---:|---:|
| 1 | 58 | $2.30B | $11.51B |
| 2 | 51 | $4.96B | $19.50B |
| 3 | 44 | $6.71B | $24.02B |
| 4 | 40 | $7.36B | $25.66B |
| 5 | 32 | $6.14B | $21.23B |
| 6 | 24 | $4.80B | $16.54B |

The four-block plan earns **0.78×** the one-block plan at 20 minutes, **1.93×** at 25 minutes and **3.11×** at one hour. The one-hour advantage spans 2.24–4.24× across the central 80% of paired runs. Under the current rules the same four-block plan gets only **0.78×** at one hour.

On that four-block path the median $1 billion per second milestone moves from **5h48m50s to 25m40s**. [The sensitivity check](sensitivity.json) varies the number of actions per visit. On the first 512 seeds the proposed milestone moves from 17m40s with unlimited actions to 55m50s with just one action every ten seconds.

## Reproduce

Run these commands in this directory with Node. The game files remain unchanged.

```sh
node study.mjs > progression.json
node study.mjs 2048 10 40 1.5 3 fields > fields.json
node show.mjs progression.json fields.json
node sensitivity.mjs 512 > sensitivity.json
node sensitivity.mjs 256 fields > field-sensitivity.json
```

The optional study arguments select paired seeds, seconds per check, Sponsorship percent, factor per type, paid actions per check (zero allows unlimited actions), and the field comparison.
