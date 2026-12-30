# A Vault that changes what is worth buying

[Explore 60 upgrades](../../index.html#vault) · [Layouts and build diagrams](../districts/README.md) · [Early game](../opening/README.md)

**Try milestones every six levels for 3×3 shops, every five for 4×4 shops and every four for 5×5 shops.** Keep ordinary placement, prices, purchase odds and upgrades through 40. A larger Vault raises both cash capacity and the highest price allowed for a single shop upgrade. A shop keeps its achieved levels permanently. An upgrade discount can open the next level earlier. There is no prestige reset or extra perk.

All tests on this page use guaranteed Sponsorship. A Tower earns 1.31× per distinct non-Tower type within a five-tile gap. Other businesses share their best nearby offer once. Temporary events and repeated demolition are excluded. The [full ten-perk specification](../../METHODS.md) identifies the changes from the current eight.

## The race from a free Lemonade Stand

These are **elapsed hours from zero cash**, one median per column across 512 paired starts. The field keeps its actual rolls, employees, bank balance, purchases and location throughout. All businesses reach 40 first. The headings 41 through 100 refer to the highest ordinary Tower upgrade allowed by the Vault. The player still has to buy the individual upgrades.

| Fixed village | Income after 1h | Unlock 41 | 45 | 50 | 60 | 100 |
|---|---:|---:|---:|---:|---:|---:|
| 47 Towers, six-type districts | $3.30B/s | **10.4h** | 29.3h | 50.3h | 93.3h | 270.0h |
| 23 Towers, 42 Lemonade Stands | $1.15B/s | 12.0h | **26.9h** | **43.2h** | 77.7h | 210.9h |
| 19 Towers, 56 Lemonade Stands | $0.49B/s | 12.9h | 27.9h | 43.9h | **77.6h** | **207.6h** |
| 23 Towers, 40 Lemonade Stands | $0.66B/s | 12.1h | 27.5h | 43.6h | 77.8h | 210.6h |
| 12 Towers, 71 Lemonade Stands | $0.42B/s | 17.0h | 33.0h | 50.2h | 86.5h | 223.6h |
| 64 Towers, 22 supporting shops | $1.53B/s | 18.5h | 49.4h | 87.4h | 169.7h | 498.6h |
| 64 Towers, 18 supporting shops | $1.39B/s | 20.7h | 54.9h | 98.9h | 191.8h | 566.1h |

The 47-Tower field leads to 44. The 23-Tower streets take over at 45. After several near ties starting at 57, the 19-Tower quadrants lead from 63 to 100. Their central 80% of times to 100 range from 178.3 to 233.6 hours. They reached 100 before the 64 + 22 control in all 512 pairs. The 23-Tower and 19-Tower villages are so close that either makes a sensible long-run plan. No one has to demolish a village at each handoff. [Complete results for nine routes](journey-654.json)

**Saving early.** Let each village stop spending on its shops as soon as its next five-level purchase will delay the first fee. Carry the unfinished shops forward and let them catch up under the same return-based spending policy. The first three leaders are the same. The two changes occur at 44 and 57. The 47-Tower field reaches its first fee in 8.63 hours. The 19-Tower field reaches 100 in 207.74 hours versus 501.05 for 64 + 22. [Early saving results](saving-654.json)

**Different investment horizons.** The main policy considers an investment worthwhile if its cost is less than three current Vault fees times the fractional gain in the new total rate. It pays each fee just once. With a horizon of one fee, the 23-Tower streets keep their lead after 45. The time to 100 becomes 305.5 hours for the streets and 606.7 hours for 64 + 22. The policy changes which mixed village leads. Simulated hours are sensitive to it.

### The Vault should preserve the advantage overnight

| After all shops reach 40 | 19-Tower quadrants to 100 | 64 + 22 to 100 | Time saved by the quadrants |
|---|---:|---:|---:|
| Immediate reinvestment | 207.6h | 498.6h | 58% |
| Return every 8h, store eight Vault fees | 296.0h | 599.3h | 51% |
| Return every 8h, store one Vault fee | 1,039.8h | 1,071.6h | 3% |

Elapsed times include the opening. A full bank that holds one fee forces the player to wait for another visit to invest. **Give the player room to spend after the upgrade.** Show time until full, the fee and the next available milestones together. Test eight fees as a starting point. If players delay Vault purchases and maximize shop levels, allow more room. At the larger matched budgets below, the fastest stages need at least 10.4 fees to hold eight hours for 90% of empty banks. Twelve fees is a reasonable follow-up trial. Do not promise eight hours from a partially full bank.

There is also a tap cost. With 60 paid actions every eight hours after the first active hour, buying all levels through 40 and saving the fee took 65h with the 19-Tower quadrants and 41h with 64 + 22. Removing the action limit gave 25h and 33h. A bulk upgrade command can preserve the decision about what to invest in. [Interaction study](../opening/README.md)

## Who earns more at the same shop budget?

This is a separate experiment. Every layout has the same cumulative allowance for construction, hiring and upgrades. Each can spend up to 160 times the current single-upgrade limit. Each player keeps the same business rolls and previous upgrades. No elapsed-time advantage or Vault fee enters this comparison.

| Highest ordinary Tower | Leader among 40 layouts | Towers | Median income/s | Best of 19 max-Tower plans | Median paired ratio |
|---:|---|---:|---:|---:|---:|
| 41 | Lemonade district | 12 | $93.9B | $31.3B | 2.95× |
| 42 | Lemonade courtyards | 9 | $124.5B | $32.1B | 3.89× |
| 43 | Lemonade district | 12 | $162.1B | $36.7B | 4.38× |
| 44 | Lemonade quadrants | 19 | $233.7B | $119.6B | 1.95× |
| 45 | Newspaper quadrants | 23 | $377.9B | $165.0B | 2.25× |
| 46 | News and pizza | 22 | $510.5B | $169.5B | 2.96× |
| 47 | News neighbourhoods | 18 | $876.3B | $251.0B | 3.61× |

Across 60 stages, the leading mixed plan earned **1.87–4.38×** the strongest tested 64-Tower plan, winning at least 99.5% of the 1,024 independent pairings per stage. The first seven max-Tower controls are part of the 40. Twelve more squeeze small shops into cross streets. One improved on the first seven at five stages, including 47 by 12%. Ratios are medians of the individual matchups, so dividing the two displayed medians gives a slightly different number. [Layouts and earnings](final-654-160.json) · [Additional controls](challenge-654.json)

### One village, different decisions

Keep the same 23 Towers, 44 Lemonade Stands, 28 Newspaper Stalls, 8 Pizza Shops, 20 Coffee Shops, 8 Supermarkets and 4 Factories. In [this layout](../districts/layouts.json) named `district-22-repeat-6-6`, Coffee received 37% of new spending at 43. Towers received 73% at 44. Newspapers got 71% at 45. At 47, Lemonade got 98%. These are averages of individual spending fractions. The layout kept 95.3% of the leader’s median income on a geometric-mean basis across 60 stages, and at least 83.1% in its weakest stage. A fresh batch instead gave the 19-Tower quadrants a narrow overall lead. The useful conclusion is that the player can stay competitive by changing investments.

## What the milestone rule actually buys

| Same 40 plans, 60 successive unlocks | All shops every five | Small, medium, large every 6, 5, 4 |
|---|---:|---:|
| Distinct layouts leading at least once, 1,024 histories each | 6 | 14 |
| Same measure on 2,048 new histories each | 7 | 15 |
| Stages with a lead of at least 5% over another composition group, first batch | 0 | 10 |
| Same measure on the new batch | 0 | 12 |
| Best fixed plan’s average retention on new batch | 97.7% | 95.4% |
| Best fixed plan’s worst stage on new batch | 87.0% | 77.9% |

The 5% check compares to the best alternative group. The groups use simple thresholds on Tower, Newspaper, Factory and Lemonade counts in [test.mjs](test.mjs). This is a sensitivity check. Small differences in estimated medians can change the exact number of leaders. At half the budget, both plans have zero stages with a 5% cross-group gap and an all-rounder within 2% overall. At 1.5 times the budget, the staggered schedule has 25 such stages, but its best long-run village falls to 74.5% in the weakest stage. Pressure to rebuild and pressure on storage both rise. [Uniform repeat](robust-555-160.json) · [Staggered repeat](robust-654-160.json) · [Low allowance](robust-654-80.json) · [High allowance](robust-654-240.json)

A simpler five-level schedule is still competitive. On the nine full routes the fastest player reached 100 in 200.7 hours with uniform jumps and 207.6 hours with the staggered design. The benefit of staggering is how often priorities change. Putting the shortest gap on small shops instead made Lemonade the largest earner in every one of 60 stages on the best all-rounder in a [24-plan test](check-456-160.json).

## Numbers large enough to keep growing

Keep the level-40 starting rates and all prices through 40. Call the fifth root of eight `step` (about 1.516). The first post-40 upgrade is priced at 16 hours of that shop’s ordinary level-40 output. Multiply subsequent prices by `step` and apply local discounts. Each Vault upgrade multiplies the maximum price of a shop upgrade by the same `step`. The first post-40 ceiling is $6.488T. The previous ceiling, used for the first fee, is that amount divided by `step`. Each Vault costs 64 times the current ceiling. The storage experiment holds either one or eight fees.

For a milestone spacing of d, raise the income at each milestone by `step^d` relative to the previous milestone. Give each in-between level another 2.5% of the previous milestone’s income. Thus 3×3 shops get the biggest, least frequent jumps. Towers and Factories get smaller, more frequent jumps. Price and income growth stay aligned in the long run. Display actual milestone payouts to players.

All three schedules realign after 60 levels, when the underlying income and price scales multiply by **68,719,476,736**. The rule supports unbounded mathematical growth and a finite recurring rhythm. It does not generate endless new strategies. At level 1,000 a single unboosted Tower earns about $2.79 × 10¹⁸¹/s. The lab uses logarithms for very large previews. The playable economy needs [new arithmetic and save handling](../infinite.md) to bank them.

## Method and reproduction

All simulations use the current game's rules through 40 except the stated perk changes. The [opening](../opening/clock.mjs) collects every ten seconds with three paid actions per check and exact sale clocks. After the switch, [the timer](../../clock.mjs) uses continuous rates, normalizes all cash and costs by the current ceiling, and assumes an affordable bundle of sequential upgrades can be bought immediately. It carries the actual bank into this phase. Partial sale-cycle progress is approximated by a continuous flow. The first fee matches the discrete opening within 31 seconds on every all-40 test. The separate early-saving path carries the actual first-fee balance and all unfinished shop levels. No new perks are drawn. The model skips events, movement after initial placement, unlimited demolition and player fatigue. These are comparisons of defined strategies, not forecasts of player behaviour.

Run in this directory. All scripts use the shared layout and rule files. The first two loops reproduce screening on the initial 24 plans. The final loop includes all 16 additional districts and independent time studies. The smaller calendar study starts at level 40 without a bank balance. The journey study starts from zero. Each script writes its own saved output.

```sh
for gaps in 555 456 465 546 564 645 654; do node test.mjs "$gaps" 64; done
for gaps in 555 456 546 654; do node test.mjs "$gaps" 1024 160 60 check; done
for gaps in 555 654; do
  node test.mjs "$gaps" 1024 160 60 final
  node test.mjs "$gaps" 2048 160 60 robust
  node test.mjs "$gaps" 512 80 60 robust
  node test.mjs "$gaps" 512 240 60 robust
  node challenge.mjs "$gaps"
  node calendar.mjs "$gaps" 256
  node calendar.mjs "$gaps" 256 --districts
  node journey.mjs "$gaps" 512
  node journey.mjs "$gaps" 512 --save
done
```
