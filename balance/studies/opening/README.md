# From the free stand to the first Vault fee

**The 47-Tower village reaches the first Vault fastest among nine tested plans.** Under the proposed guaranteed, shared 1.31× Sponsorship, its median savings time is **8.60 hours**. The 23-Tower plan with 34 stands takes **11.65 hours**, and the stronger 64-Tower rival takes **13.36 hours**. All start at $0 with an empty field and Town Hall.

The 23-Tower plan has a real opening cost. It earns **0.77×** the 64-Tower rival at one hour, **1.14×** at 90 minutes and **1.30×** at six hours. Its cheaper shops finish upgrading sooner. When both fields have every shop at level 40, the 23-Tower plan earns just **0.80×** the 64-Tower field. The 47-Tower plan earns **1.47×** the 64-Tower field at that same point. At level 40, non-Towers earn a median 9.2% of the 34-stand village’s income and just 0.3% of the 64 + 22 village’s. The late-game shift toward cheaper shops depends on the new upgrade rules after 40.

## Active play

The [2,048 paired starts](results.json) use [legal plots in purchase order](orders.json). The first Tower arrives at a median **8m20s–8m50s** across these fields. All are fully staffed by a median **23m20s–31m30s**. Here $1B/s is the time to reach a production rate, and all other times are hours from the free stand. Each cell is a separate median.

| Village | Towers + other shops | $1B/s | Income at 1h | Save for fee | All level 40 | All 40 and fee |
|---|---:|---:|---:|---:|---:|---:|
| [Six-type districts](../frontier/layouts.json) | 47 + 42 | 40m30s | $3.31B/s | 8.60 | 7.99 | 10.37 |
| [Balanced streets, 34 stands](../challengers/mixes.json) | 23 + 101 | 57m30s | $1.16B/s | 11.65 | 7.50 | 11.94 |
| [Mixed streets, 42 stands](../challengers/mixes.json) | 23 + 101 | 57m40s | $1.15B/s | 11.70 | 7.59 | 12.02 |
| [Repeated district, 40 stands](../districts/layouts.json) | 23 + 112 | 61m50s | $650M/s | 11.85 | 7.49 | 12.06 |
| [Repeated district, 56 stands](../districts/layouts.json) | 19 + 116 | 67m20s | $493M/s | 12.80 | 7.54 | 12.93 |
| [Support lanes](../frontier/layouts.json) | 64 + 22 | 48m10s | $1.53B/s | 13.36 | 14.92 | 18.46 |
| [Clustered lanes](../adaptive/layouts.json) | 64 + 18 | 49m20s | $1.39B/s | 14.46 | 16.59 | 20.62 |
| [News and lemonade, 39 stands](../challengers/mixes.json) | 12 + 120 | 74m50s | $464M/s | 16.26 | 7.78 | 16.33 |
| [Lemonade district, 71 stands](../challengers/layouts.json) | 12 + 120 | 77m10s | $421M/s | 16.86 | 8.36 | 17.02 |

**Save for fee** means bank the first [Vault price](../strategy/rules.mjs), $273,953,656,755,227, after staffing the field. Keep buying upgrades only while their income can repay the purchase during the savings period. For a bundle costing C and adding G per second to current production R, stop when `max(cash, C) + R × C / G ≥ fee` for the best return per dollar. This is one forecast rule. Actual payment availability uses discrete sales and check times. The 34-stand plan has a median 111 of 124 businesses at 40 when it stops spending. The 64 + 22 plan has only 25 of 86.

**All 40 and fee** follows a separate path. It upgrades every business to 40 and then waits until the bank covers the first fee. No post-40 upgrades are available in either path. Use the **All level 40** state and its unspent cash to start a continuation that already includes this fee. Adding both fees would count it twice.

The 34-stand village reaches the fee before the 64 + 22 village in 99.6% of paired starts. Its middle 80% of times span **11.17–12.14 hours**, compared with **12.49–14.49 hours** for 64 + 22. The two 23-Tower street variants are close. A three-minute difference in their median fee times is a weak basis for choosing between them.

## Can a different start change the winner?

**Early income depends on how the player spends each upgrade action.** In [256 matched starts per policy](sensitivity.json), buying the biggest affordable increase in income per second cuts the 34-stand plan’s median time to $1B/s from 57m30s to 29m30s. The same purchase rule applies to both rivals. The 34-stand plan goes from 0.76× to 1.14× its 64-Tower rival at one hour. A player with few actions can lose time buying many cheap, efficient upgrades with almost no impact on the whole village.

| Change for both rivals | 34-stand income at 1h | Ratio to 64 + 22 | 34-stand fee time |
|---|---:|---:|---:|
| Baseline on these 256 starts | $1.16B/s | 0.76× | 11.64h |
| Buy every nearby shop before the next four Towers | $1.16B/s | 0.76× | 11.65h |
| Start all plans in the same compact block and then relocate | $1.16B/s | 0.74× | 11.64h |
| Reinvest repeatedly after upgrades with payback under two minutes | $1.24B/s | 0.77× | 11.53h |
| Buy the largest affordable increase in income per action | $2.26B/s | 1.14× | 11.30h |
| Unlimited actions per check | $3.49B/s | 1.65× | 11.07h |
| Reduce Sponsorship to 1.30× per type | $1.10B/s | 0.75× | 12.15h |

The common opening uses four Towers and all six types. Moving to the 64-Tower field requires demolishing the starter Factory with no refund. The alternate investment rule falls back to the best return per dollar if nothing is affordable. The saving forecast still uses return per dollar. Startup order has a much smaller impact on fee timing than action limits or the choice of which upgrade to buy.

## How much does activity matter?

[512 additional comparisons](visits.json) use the same first hour as above. After that, each visit permits up to 60 purchases or unlimited purchases. Each cell is the median hour when **all shops have reached 40 and the fee is in the bank**. Eight-hour visits occur at hours 9, 17, 25 and so on.

| Village | 60 purchases hourly | 60 purchases every 8h | Unlimited every 8h |
|---|---:|---:|---:|
| 47 Towers + 42 shops | 12 | 33 | 25 |
| 23 Towers + 101 shops, either street plan | 15 | 49 | 25 |
| 23 Towers + 112 shops | 16 | 57 | 25 |
| 19 Towers + 116 shops | 17 | 65 | 25 |
| 64 Towers + 22 shops | 20 | 41 | 33 |
| 12 Towers + 120 shops, 71 stands | 21 | 65 | 33 |

**The action budget can reverse the ranking.** The 124-shop field needs 1,270 construction, hire and upgrade actions through 40, including the free stand. The 64 + 22 village needs 887. With only 60 actions every eight hours the 64-Tower plan finishes eight hours earlier. With unlimited purchases the 124-shop plan finishes eight hours earlier. A bulk upgrade control deserves a playtest before lowering the price of the Vault.

## What the player does

- The player builds directly on the target plots. Start one of each available non-Tower type, then four Towers clustered for coverage. These opening shops reach level 5 before hiring. The 64-Tower fields omit the Factory since it cannot fit. Later Towers get one neighbour of each available type first. Extra shops follow in descending base sale value. All later buildings hire at level 1. Placement is fixed before the rolls.
- Check every ten seconds, collect all manual tills and spend up to three actions. In expansion the player can buy one affordable upgrade bundle per new hire. Once all employees are hired, buy the next best bundle by added income per dollar, waiting if necessary. The standard five-level button advances level 1 to 6 and clamps to 40 at the end. This route favors inexpensive, efficient upgrades. There is no global optimization or knowledge of future rolls.
- The [game](../../baseline/economy.js) provides prices, repeat escalation, upgrade costs, output, sale clocks and staffing. Legendary uses lifetime purchase counts, tiers, Lucky Lemon and the free first stand. The proposed ten-perk test retains neighbourhood drops. Each Tower gets 1.31× per different nearby business type. A non-Tower receives the [best nearby offer once](../share/bonus.mjs). Sales round to whole dollars. Sponsorship leaves manual capacity unchanged. There are no temporary boosts or rerolls.
- Expanded Lunch Rush gives Factories and Towers 25% faster sales when a nearby Pizza Shop or Coffee Shop owns it. Industrial Supply replaces Shared Space. Its 30% Factory and 20% Supermarket drops reduce other nearby construction and upgrade bills by 10%, adding to Morning Edition on upgrades. Each sale clock retains fractional progress across changes. Employees bank each sale automatically. The live cash ceiling applies.
- Paired seeds match random draws by type and purchase number. Outcomes still vary with proximity to Lucky Lemon. Ratios compare each matched pair before taking medians. JSON triples give 10th, 50th and 90th percentiles. Times use seconds. Orders list business identifiers and plot centres. These are simulation clocks, with no measured player input or progression data.

## Replay

Run in this directory. Omit `CHECK=1` to regenerate the data.

```sh
CHECK=1 node run.mjs 2048 256
CHECK=1 node visits.mjs 512
```

[plans.mjs](plans.mjs) verifies every position with the actual build action. [clock.mjs](clock.mjs) replays seed 1 of each policy through an isolated game state. It adds the hypothetical perk effects to that in-memory state, reconstructing each offer with the independent sharing function. It checks drops, balances, levels, production rates, clock progress and the first fee boundary. The optional `onForty` callback exposes each exact all-40 state before further saving. No live game or save changes are made.
