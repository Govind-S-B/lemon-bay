# When is it worth replacing a bad roll?

**When Pizza and Coffee both miss Lunch Rush, replacing Pizza is cheap. Investing in existing towers also beats early retries for Sponsorship in this example.** If Sponsorship is a 40% drop, late-game players have an incentive to demolish ordinary towers before investing in them. Guaranteeing a smaller bonus rewards placement directly.

Run `node balance/studies/reroll/study.mjs` from the project root for the calculations. It checks real placements, prices, demolition, Lucky Lemon staging and the Legendary decay floor with [the live engine](../../baseline/economy.js). It adds proposed rules in memory only. There are no random sample errors in these results.

## Four towers can share the same five neighbours

The [layout](study.mjs) fits a 14×15 rectangle. It places four towers at the corners. Each tower reaches the same five distinct types within five tiles of the plot edge, including diagonals. The control fits nine towers in 15×15. Either can fit in the same 15×15 area. Coordinates are plot centres with the hall at (−20, −20).

| Corner towers | Shared shops |
|---|---|
| (−4.5, −4.5) and (4.5, −4.5) | Newspaper (−0.5, −2.5), Factory (−4.5, 0.5) |
| (−4.5, 5.5) and (4.5, 5.5) | Pizza (4, 0), Supermarket (0, 1), Coffee (0, 5) |

Rates assume enough collection to avoid full tills. The comparison excludes timed bonuses, staffing costs, construction discounts and upgrade discounts. All start at level 1 unless specified. Each policy gets fresh lifetime counters. Independent draws use [the live Legendary tier and purchase rules](../../baseline/perks.js). The comparison enumerates every tier and all relevant shared outcomes. It applies the proposed Lunch Rush to all nearby towers and factories if either supplier owns it. Local Supply continues to boost both Factory and Supermarket. Sponsorship pays the owning tower 1.5× per unique nearby non-tower business type. Fractional payouts use their unrounded values for alternate multipliers.

## What a fresh player gets

Four sponsor rolls are independent. The Pizza and Coffee rolls create **one shared outcome** for all four towers. The probability of at least one supplier is 1 − 0.65 × 0.75 = 51.25%. The odds of all four sponsors plus Lunch are 0.40⁴ × 0.5125 = **1.312%**. A Legendary can also push the village above 4×.

| Corporate Sponsorship | Mean income / s | Mean vs nine towers | Win | Over 2× | Over 3× | Over 4× |
|---|---:|---:|---:|---:|---:|---:|
| 40% drop, 1.50× per type | $93,023 | 1.86× | 86.61% | 35.66% | 10.54% | 1.48% |
| Guaranteed, 1.30× | $94,916 | 1.90× | 99.52% | 51.02% | 0.40% | 0.40% |
| Guaranteed, 1.35× | $114,269 | 2.28× | 99.91% | 99.11% | 0.43% | 0.40% |
| Guaranteed, 1.40× | $136,712 | 2.73× | 99.91% | 99.11% | 51.00% | 0.40% |
| Guaranteed, 1.50× | $192,317 | 3.84× | 99.95% | 99.52% | 99.11% | 51.00% |

The mean column divides each strategy’s mean by the control mean of $50,057/s. Each probability compares independent mixed and control villages with no Lucky Lemon boost. This is a local tile comparison. It does not identify the best full-board layout or optimal use of money.

## Rerolling versus investing

| Policy | Expected tower purchases | Expected total build + upgrades | Mean income / s |
|---|---:|---:|---:|
| Keep nine towers, no other shops | 9 | $11,694,600 | $50,057 |
| Mixed, keep the first four towers | 4 | $2,490,405 | $93,023 |
| Mixed, retry until each tower has Sponsorship | 10 | $6,125,805 | $192,155 |
| Mixed, keep a tower if it has Sponsorship **or** Legendary | 9.99 | $6,117,636 | $192,312 |
| Mixed, keep the first four, raise each to level 3 | 4 | $5,386,005 | $290,025 |

These are options within the same illustrative opening, not optimized spending policies. Rebuilding immediately after a miss forfeits the price with no refund. The next attempt costs the same because standing count falls back. Each attempt counts toward lifetime Legendary decay. A 40% success rate takes 2.5 purchases per sponsor on average. Filling all four slots takes 9 purchases at the median and 17 at the 95th percentile. Convolving the four slots' geometric costs gives a total including support shops of $5.659M at the median, $10.812M at the 95th percentile and a 96.84% chance of fitting within $11.695M.

**Cheap provider fishing.** If neither Pizza nor Coffee rolled Lunch, repeatedly replace the lone Pizza at $260 per try. After a double miss, this costs $260 / 0.35 = $743 on average. Across all new blocks that is only $362 in expected extra spend for guaranteed coverage. This policy may discard a good Pizza. The table above keeps the original Pizza and Coffee.

**A concrete waiting time.** Suppose the fourth tower just missed, bank balance is zero, and only the other three ordinary towers finance retries. All towers start fresh and synchronized. Ignore Lunch, Legendary, discounts and menu time for this example. Each retry costs $890,600. With $660,000 arriving every 40 seconds, the mean wait for a sponsored replacement is 158 seconds. Its extra income catches up with retaining the ordinary fourth tower after 256 seconds from demolition on average. The 95th percentiles are 360 and 600 seconds. With money already available the expected extra bill of $2,226,500 takes about 61 seconds of incremental production to recoup using continuous rates. For comparison, $2,440,702 in ordinary upgrades reaches level 5 and 10.53× production.

**Why the incentive persists.** The 32nd tower costs $24.81M per attempt. Even after a failed initial purchase, $62.01M in expected replacement costs is about 3.2% of the $1.929B upgrade cost to reach level 20. A player who plans to invest heavily in a new tower benefits from screening it first. A player who demolishes an already upgraded tower also loses its upgrades and staff.

## Lucky Lemon and demolition

The script also builds 64 towers in an 8×8 square while keeping one corner open as a purchase location near Lucky Lemon. Each tower moves immediately to its final plot, the last fills that corner and the stand is removed. This is legal and free under current rules. It raises the chance of at least one Legendary tower from **2.01% to 2.99%**. In the small block comparison, granting both sides Lucky Lemon on every purchase changes the ratio of means from 1.858× to 1.859×.

For 64 tower slots at ordinary odds, retaining every purchase costs $2.113B. Taking only sponsors costs $5.283B on average and cuts the probability of retaining any Legendary to 1.04% as some are thrown away. Keeping either sponsor or Legendary restores it to 2.59%. These are acquisition costs, not a recommendation to fish on a tower-only map where Sponsorship has no value.

The script evolves a distribution over filled slots through the first 40 paid purchases, then accounts for the constant tail using geometric waiting times. The timing example truncates a residual probability below 10⁻²⁴. No changes to the game or saves are needed.
