# Testing the four original effects

**The original idea rewards mixed villages while money is tight. At equal levels, giving the bonus only to small shops still favours packing 64 Towers.** Letting Factories receive the same bonus changes that result. This experiment tests the four original ideas separately from the [later ten-perk design](../../METHODS.md). No Tower receives money from Sponsorship here.

## What changes

Keep Legendary, Rush Hour, Lucky Lemon, Lemonade Row, Morning Edition and Local Supply. Fold Employee Catering into Lunch Rush and replace Shared Space with Industrial Supply. Add Overtime and Corporate Sponsorship for ten perks total. The new probabilities and the definition of small are assumptions.

| Effect | Assumed owner | Benefit within five tiles |
|---|---|---|
| Employee Catering | Pizza with Lunch Rush, 35% | +15% speed to Factories and Towers even without Coffee. Retain +25% for the Pizza–Coffee pair with either owner. Coffee keeps its 25% pair chance. |
| Overtime | Coffee, 30% | Extend a winning nearby Tower's Rush Hour from 10 to 12 minutes. See the [event experiment](../events/README.md). |
| Industrial Supply | Factory, 30% | 10% off a later neighbouring construction only. Full-price employees and no Industrial upgrade discount. |
| Corporate Sponsorship | Tower, 40% | Give eligible neighbours the strongest nearby offer once. Test flat 1.5×, 5× and 10× and a sensitivity of 1.5× compounded per distinct nearby non-Tower type. |

Small means 3×3 or 4×4 shops. A second interpretation includes Factories, giving every non-Tower eligibility. In the variety sensitivity, Factories count toward diversity in either case. The other drop rates, placement order, price curves, Legendary taper and five-tile plot-edge test follow the [main study](../../METHODS.md). Results below exclude temporary events.

## Equal land and level

[Exact expected income](fields.json) across 203 legal field plans. Each row compares the leading field with fewer than 64 Towers to the strongest field with all 64 plus shops in the gaps. The final column is the frequency of winning head-to-head in 8,192 independent pairs. These are examples found in a candidate set, with no claim of a global optimum.

| Eligible shops | Payout | Fewer-Tower plan | Expected income/s at level 1 | Best 64 + shops | Ratio of means | Win rate |
|---|---:|---|---:|---:|---:|---:|
| Small | 1.5× | 63 Towers, 1 Factory | $378,594 | $383,499 | 0.99× | 26.6% |
| Small | 5× | 63 Towers, 1 Factory | $380,735 | $385,641 | 0.99× | 31.8% |
| Small | 10× | 63 Towers, 1 Factory | $395,189 | $399,456 | 0.99× | 37.4% |
| Small | Variety | 63 Towers, 1 Factory | $378,672 | $383,499 | 0.99× | 27.4% |
| Including Factories | 1.5× | 63 Towers, 1 Factory | $379,232 | $383,499 | 0.99× | 30.3% |
| Including Factories | 5× | 44 Towers, 20 Factories | $398,388 | $385,641 | 1.03× | 73.8% |
| Including Factories | 10× | 23 Towers, 41 Factories | $630,144 | $399,456 | 1.58× | 99.5% |
| Including Factories | Variety | 24 Towers, 28 Factories | $523,883 | $383,499 | 1.37× | 98.0% |

The 10× industrial field also has 5 Pizza Shops and 15 Supermarkets on two crossing streets. It costs a median $210.69M staffed at level 1 and $321.84T at level 40. The 64-Tower rival keeps both streets and costs $2.154B and $699.09T respectively. Level-40 income is 20,480 times level-1 income for each business, preserving the relative result. The full data include levels 1, 5, 10, 20, 30 and 40.

A flat multiplier mostly rewards the business with the largest base payout. A Factory already earns $1,077/s at level 1 versus $200/s for the best smaller shop. Across this set of layouts, [the first flat payout to beat all 64-Tower layouts](thresholds.json) is approximately **22.85×** for smaller shops or **4.40×** with Factories. Doubling the 64-Tower result requires roughly **165×** or **14.1×**. The exact thresholds depend on the candidates. For each, expected revenue is a straight line in the flat multiplier. We intersected the inequalities against every tested 64-Tower rival.

## Equal budget

[Spending results](spend.json) from 512 rolls per plan, 40 shortlisted layouts, and whole upgrade bundles selected after drops. Purchase, hire and upgrade costs are included. Each plan must fit before random discounts. The [exact ordinary Tower optimum](../pure.mjs) at $1B buys 30 Towers for $7.58M/s, representative of the median because a pure field almost never rolls Legendary.

| $1B, 10× payout | Strong plan | Median spent | Median income/s | Versus pure optimum |
|---|---|---:|---:|---:|
| Small | 24 Towers and 76 Supermarkets | $999.16M | $25.88M | 3.41× |
| Including Factories | 16 Towers, 48 Factories, 5 Pizza and 15 Supermarkets | $999.97M | $57.74M | 7.62× |

At $1B, Towers contribute a median 6% and 0.3% of those two outputs. This flips the incentive very far. The flat bonus can replace one repeated building pattern with another. The variety version gives all six types a reason to exist.

## Once the Vault unlocks prices

**The Vault can make the original small-shop idea work.** The same mixed village uses 23 Towers, 9 Factories, 7 Supermarkets, 21 Coffee Shops, 8 Pizza Shops, 22 Newspaper Stalls and 34 Lemonade Stands. Keep this layout, its rolls and its earlier upgrades through five stages. Compare with the strongest 64-Tower plan by median income at each stage.

| Small-shop payout | Tower limit 41 | 42 | 43 | 44 | 45 |
|---|---:|---:|---:|---:|---:|
| Flat 1.5× | 1.14× | 1.40× | 1.71× | 2.32× | 1.52× |
| Flat 5× | 1.47× | 1.64× | 1.90× | 2.65× | 1.86× |
| Flat 10× | 1.61× | 1.70× | 1.97× | 2.75× | 2.04× |
| 1.5× per distinct type | 3.99× | 5.27× | 5.84× | 6.19× | 4.06× |

Each entry is the median head-to-head ratio over 512 histories. The [45-plan check](vault.json) includes 12 additional 64-Tower street designs. It uses the [price-based Vault](../../METHODS.md) and cumulative budget of 160 times the current price limit. Cheap businesses cross their own milestones sooner. As a result, amplifying their earnings matters much more than it did at equal levels. The winner in the first stage favours Newspaper, then mixed streets lead. With the 10× flat bonus the fixed 23-Tower plan won 90.4–98.4% of trials against the leading 64-Tower rival across the five stages. See [the 23-Tower coordinates](../challengers/mixes.json) under `red-split-all-40-spread-16`.

These are spending tests. They do not predict time to reach an unlock or model a full Vault overnight. The flat bonus may encourage concentrating around known winners or demolishing underperformers, neither of which is allowed in this test.

## Reproduce

Run from the project root. The single layout generator is [rules.mjs](rules.mjs). The extra post-40 lanes are in [lanes.mjs](lanes.mjs). The expected multiplier for a recipient takes nearby Towers ordered by decreasing bonus. Offer number j, starting with j = 0, wins with probability 0.4 × 0.6^j. The no-offer case pays ordinary income. Actual rolls in the spending study keep shared offers correlated. The check regenerates six live-game controls independently of the simulated neighbours and checks saved means, cost ceilings and monotonicity.

```sh
node balance/studies/original/fields.mjs
node balance/studies/original/thresholds.mjs
node balance/studies/original/spend.mjs 512 8192
node balance/studies/original/vault.mjs 512
node balance/studies/original/check.mjs
```
