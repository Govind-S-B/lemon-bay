# What if the Vault unlocks more expensive upgrades?

**A shop can become the best place to invest again without changing its perks.** All seven businesses have the same level multiplier today. Raising a shared level ceiling keeps their ranking unchanged once everyone reaches it. Try a Vault that unlocks upgrades up to a dollar limit instead. Cheap shops then reach their big fifth-level jumps earlier.

This is an alternative to the [shared five-level unlock](../vault/README.md), with the same proposed ten perks. All values from level 41 onward are hypothetical.

## One village through five Vault levels

Keep the same 24 Towers, 73 Lemonade Stands, four each of Newspaper, Pizza and Coffee, nine Supermarkets and six Factories. The [layout](blends.json) named `blend-2` puts the Towers in six groups of four and fills remaining space with Lemonade. Every shop stays put. No selling, rerolling or resetting. Each row has a bigger cumulative construction, staffing and upgrade budget. The five phases are labeled by the highest ordinary Tower level just unlocked.

| Tower level | Median income/s | Lemonade income share | Tower income share | New upgrade spend on Lemonade | New upgrade spend on Towers |
|---:|---:|---:|---:|---:|---:|
| 41 | $22.4B | 16% | 71% | 42% | 35% |
| 42 | $34.8B | 45% | 46% | 96% | 1% |
| 43 | $47.2B | 56% | 34% | 88% | <1% |
| 44 | $53.2B | 52% | 32% | 42% | 31% |
| 45 | $166.2B | 17% | 75% | 17% | 70% |

Shares are means over 2,000 fixed drop histories. Lemonade reaches 65 just as the ordinary Tower reaches 42. At phase 44, Coffee wins the first upgrade purchase 63% of the time. At 45, the Tower wins 99%. Buying the best opportunity first and spending the largest amount over the whole phase are different decisions.

## How much do players lose by keeping the same village?

The benchmark gives a hypothetical player a fresh choice of layout and upgrade allocation every phase at the same cumulative budget. Each number below is median income in billions per second. The final column is the geometric mean of the five ratios to the benchmark, giving every phase equal weight.

| Fixed layout | 41 | 42 | 43 | 44 | 45 | Share retained |
|---|---:|---:|---:|---:|---:|---:|
| Fresh benchmark, upper bound | 37.0 | 42.5 | 48.8 | 59.7 | 273.7 | 100% |
| 46 Towers + 44 shops | 37.0 | 41.2 | 44.5 | 47.9 | 262.9 | 92.6% |
| 47 Towers + 42 shops | 36.9 | 40.8 | 44.2 | 47.7 | 265.6 | 92.4% |
| 36 Towers + 35 Lemonades + other shops | 29.6 | 40.6 | 47.4 | 50.5 | 214.9 | 86.8% |
| 24 Towers + 73 Lemonades + other shops | 22.4 | 34.8 | 47.2 | 53.2 | 166.2 | 76.4% |
| 12 Towers + 131 Lemonades + other shops | 15.8 | 28.7 | 41.1 | 58.8 | 119.0 | 63.6% |
| 64 Towers + 21 shops | 21.6 | 23.4 | 24.9 | 27.3 | 142.7 | 52.2% |
| 64 Towers only | 7.4 | 7.5 | 7.7 | 7.9 | 46.0 | 16.5% |

**45–47 Towers with carefully placed neighbours are still strong across the cycle.** At 43 the 36- and 24-Tower blends lead, with overlapping median intervals. At 44 the 12-Tower blend earns 23% more than the 46-Tower layout. At 45 the 47-Tower layout takes the lead. The second five phases repeat the same broad winners with about eight times the income. The 46-Tower layout still gets 71–93% of income from Towers. The rule produces changes in what to buy next, but cannot promise endless strategic novelty.

**The spending pace matters.** At half the study budget, fresh 45–47 Tower layouts lead or nearly tie in every phase. With 50% more, 195 Lemonades lead phase 44. With enough to max every shop, pure Lemonade leads three phases. It takes around 495 times the phase limit to max that field. Rewarding cheap businesses too much can just change which single shop players spam.

## The rule tested

- Preserve current upgrade prices and income through level 40. Starting with 41, price the first extra level at 16 hours of that shop's ordinary level-40 production. Multiply each successive price by the fifth root of eight. Local discounts apply.
- Every five additional shop levels multiply income by eight. Intermediate levels add 2.5% of the current block's starting income. Matching growth keeps long-run prices and output in step. These are test parameters.
- At phase 41, the Vault permits upgrades up to the ordinary Tower's level-41 price of $6.488T. Raise that price limit by the same factor as upgrade prices at each Vault level. A discount can unlock a level early. Each shop advances on its own schedule. An ordinary lemonade stand can reach level 64 when an ordinary Tower can reach 41.
- **Keep storage generous.** If storage equals this upgrade limit, peak villages fill an empty Vault in roughly two to six minutes. At 256 times the limit the fastest benchmark phase has about 8.9 hours of room. Real players can earn more than the median.

## Reproduce and interpret

Run `node stages.mjs && node career.mjs && node verify.mjs` here. [Placements](../../layouts.mjs) use the game's collision, range, and purchase rules. [Rolls](../../rolls.mjs) use the proposed ten-perk model. Shops are staffed, temporary events excluded. The study compares earning rates at matched cumulative spending allowances after any Vault fee. It does not simulate elapsed play time or establish the optimal Vault price.

- [Snapshots](stages.json) cover 28 layouts and 10,000 drop histories each at full upgrade eligibility. The first 2,000 also get fixed budgets of 80, 160 and 240 times the current price limit. The [allocator](spend.mjs) groups consecutive upgrades by return. Buying whole bundles gives a feasible rate. Allowing a fractional final bundle on the upper concave envelope bounds achievable income from above.
- [Persistent villages](career.json) carry the same 2,000 rolls and all past investments through ten phases. Each starts with 160 times the initial limit, covering construction, staff and upgrades. Later phases add only 160 times the increase in the limit. The policy buys available bundles by extra income per dollar, skipping unaffordable ones. It never changes a layout. The benchmark is the largest upper median across candidate layouts at each step. Close rankings are sensitive to roll noise. Reported marginal median intervals use the 47.75th and 52.25th sample percentiles.
- [Verification](verify.mjs) compares 256 allocation bounds and 32 incremental allocations with exhaustive choices on a three-shop control. The search covers a finite set of legal plans and a practical investment policy.
