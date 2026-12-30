# Methods and reproduction

[Findings](README.md) · [Interactive comparison](index.html) · [Saved outputs](results/)

All calculations run separately from the playable game. The lab opens directly from the file system with its adjacent `lab/` directory. Maps and calculations use the [frozen v4 economy](baseline/economy.js) with Number balances, eight perks including Shared Space, and a level-40 cap. Only the studies import these modules. They add no support for legacy saves to the playable game.

## Assumptions

The [original four effects](studies/original/README.md) use Pizza alone for the added 15% speed and Factory alone for construction savings. The table below instead describes the second proposal. The recommended variant changes the last row to a guaranteed 1.31× per distinct type and shares the highest nearby offer once. The [60-stage Vault](studies/cycles/README.md) is an economy rule outside those ten slots. None of the new perk odds are existing drops.

[The game](./baseline/economy.js) supplies building sizes, placement checks, base and repeat prices, hiring costs, level curves and upgrade discounts. The rules for [perk rolls](./baseline/perks.js) and [five-tile range](./baseline/combos.js) supply the controls. The [separate event study](studies/events/README.md) used an earlier coach schedule. The free stand is outside the paid-purchase count. In a late-game plan with no stand, the initial stand can be demolished. The clock study explicitly charges the opening.

| Perk in ten-perk proposal | Per paid placement | Rule |
|---|---|---|
| Legendary | Stand 5%, News 4.5%, Pizza 4%, Coffee 3.5%, Market 1.5%, Factory 0.5%, Tower 0.1% | Halve after each 10 paid purchases of the same type up to four times. Of successes, 90% pay 10×, 9% pay 25× and 1% pay 100×. |
| Rush Hour | Separate event | 10× for ten minutes on the selected shop after a win. |
| Lucky Lemon | Free stand only | Multiply nearby new shops' Legendary probabilities by 1.5. |
| Lemonade Row | Stand 40% | Three stands, one reaching the other two. Sell 50% faster. |
| Lunch Rush | Pizza 35%, Coffee 25% | Retain the original pair. A Pizza or Coffee owner also raises speed of nearby Towers and Factories by 25% independently of pairing. |
| Morning Edition | News 40%, Tower 15% | 15% off upgrades for a qualifying pair. |
| Local Supply | Market 30%, Factory 20% | 20% higher sales for a qualifying pair. |
| Industrial Supply | Market 20%, Factory 30% | Replaces Shared Space. Save 10% on nearby **other** businesses' construction after the supplier exists, and on upgrades while nearby. Adds to the Morning Edition discount. |
| Overtime | Coffee 30% | Extend nearby Towers' Rush Hour to 12 minutes. Tested in the separate event study. |
| Corporate Sponsorship | Tower 40% initially | Multiply the owner's income by 1.50 for each unique non-Tower shop type in range. Alternative policies vary the chance, strength and beneficiaries. |

Each qualifying pair needs one owner. Neighbours do not inherit the perk. Every shop draws each eligible perk once. One provider can help many recipients, so nearby benefits are correlated. Distances are Euclidean gaps between nearest plot edges, with touching plots allowed. Duplicate effects never stack. Shared Sponsorship lends a non-Tower the single strongest offer within five tiles. It does not propagate between Towers. Static calculations keep fractional income. The timed opening rounds sale dollars and keeps the original storage for the extra sale bonus.

## Experiments

- **First neighbourhood.** [starter.mjs](studies/districts/starter.mjs) checks the two-Tower block against four bare Towers at level 1 and verifies the Factory move in both directions in the game. Placement odds stay fixed. A separate test spends the full cost of four Towers on each side, including hiring. The mixed field uses the same whole-bundle heuristic as the other controls. The pure rival can buy fewer Towers and upgrade them. Its exact optimum at that budget has one Tower at 2 and one at 5. The pure comparison excludes rare Legendary outcomes.
- **Extended challenge.** [Sixteen more district designs](studies/districts/README.md) joined the original 24 finalists. On the uniform five-level schedule, [4,096 histories at 1.30×](results/expanded-130.json) produced the same ten leaders as [4,096 at 1.31×](results/expanded-131.json). The 19-Tower quadrant plan led six stages and retained 97.1% of the best median in geometric mean at 1.31×. The [size-based schedule](studies/cycles/README.md) uses 60 stages and separately seeded rolls.
- **Continuous villages.** The [opening experiment](studies/opening/README.md) starts at zero with the modified drop rules. [journey.mjs](studies/cycles/journey.mjs) passes the bank and shops from this opening into [clock.mjs](clock.mjs) either after reaching level 40 everywhere or on saving the first fee. In the latter case remaining upgrades through 40 retain their current prices. The [rebuilding stress test](studies/fishing/README.md) examines an exception to the usual fixed-purchase policy.

- **Fixed fields.** [layouts.mjs](layouts.mjs) validates plots through v4 actions and obtains individual placement odds. In the full-field studies the purchase groups are stands, markets, factories, newspaper, pizza, coffee, towers, preserving relative order within a group. The suggestion control follows menu order with the game's default Town Hall. Most other plans move Town Hall to the corner. The extra late-game cross layouts move it to the centre. No dragging Lucky Lemon around. No repeated purchases unless stated.
- **Sampling.** [rolls.mjs](rolls.mjs) reserves three deterministic uniforms per shop, including placeholders for unavailable perks. This preserves other drops when a policy changes. Each fixed layout gets a separate seeded stream. The same stream and identical odds pair the before/after move test. The browser uses 5,000 pairs to respond to sliders. Results of the larger saved experiments can differ slightly.
- **Analytical check.** A Tower's expected revenue at level 1 is 5,500 times three factors. They are `1 + 11.25 × Legendary probability`, `1 + q × (b^D − 1)` for D distinct kinds and Sponsorship rate q at base b, and `1 + 0.25 × (1 − 0.65^P × 0.75^C)` for P Pizza and C Coffee neighbours. The simulator checks aggregate sampled means against analytical expectations. For fixed layouts with 100,000 pairs, the largest possible normal-approximation 95% sampling margin on a win probability is about 0.31 percentage points. This excludes uncertainty about the rules or the set of layouts considered. A perfect sample does not prove a guaranteed win.
- **Adaptation.** [Movement study](studies/adaptive/README.md) uses the last vacant Tower plot as a buffer. A Tower swap can be done in three placements. Search and final scoring use separate seeds. [Rebuilding](rebuild.mjs) tries each Tower until it rolls Sponsorship or Legendary, keeping the original slot, paying every attempt and reserving the gross cost of the eventual staffed field. Repeat odds continue to fall. The $10B reserve limit never bound in these draws. [Rebuilding and staging](studies/reroll/README.md) also examines the smaller block.
- **Spending.** [budget.mjs](budget.mjs) uses a site's upper concave envelope of income by investment to make bundles. It buys the highest incremental income per dollar that fits, keeping earlier bundles as prerequisites. A fractional last bundle bounds improvement. Only whole purchases count as achieved. [Pure controls](studies/idle.md) use an exact integer search across Tower counts and levels. A field with all 64 kept at level 1 is a very weak use of its $2.153B budget. The spending screen compares to the best ordinary Tower plan at each budget.
- **Playing from zero.** [Timed policies](studies/progression/README.md) include sales, collection, employees, discounts, upgrades, moves and opening costs. Each uses the same base opening. A controller has a target layout but cannot see future drops. [Rush Hour](studies/events/README.md) is analyzed separately to avoid assuming all players win every event.
- **Vault.** [Five-level bands](studies/vault/README.md) and [price-based unlocks](studies/strategy/README.md) are different alternatives. [variants.mjs](variants.mjs) crosses four perk policies with three five-level fees and [continuity.mjs](continuity.mjs) tests four policies under growing single-purchase ceilings. [Street patterns](studies/challengers/README.md) test the earlier leaders against additional layouts. [league.mjs](league.mjs) applies guaranteed sharing to 24 finalists at both 1.30× and 1.31× on the same new streams. Cumulative spending is capped at 160 times the single-purchase limit, including buildings and staff, excluding Vault fees. Prior purchases cannot be reassigned. The all-round score is the geometric mean of that plan's median divided by the highest median at each of ten stages. The lowest such ratio measures the worst stage.
- **Time versus spending.** [timetable.mjs](timetable.mjs) starts 12 fixed fields fully staffed at 40 with zero cash. It charges ten Vault fees of 16, 64 or 160 times the current price limit. The initial limit is the level-41 price divided by the fifth root of eight. At each step, buy legally unlocked bundles in marginal-return order if buying the bundle before saving the fee beats saving the fee directly from zero. A longer-horizon test substitutes three fees for one in that decision. The fee is charged once either way. Each achieved upgrade remains in place. All revenue is continuous, sale boundaries ignored. Check-ins are immediate or every eight hours, permitting several purchases at once. Normalize cash, prices and income by the current limit after each unlock. This is a comparison of specific policies, not an optimal route, and begins after unequal earlier investments. Reaching a level-50 Vault does not imply that every shop has reached 50.

## Running the study

Use Node 25 or another version with ESM and `import.meta.main`. From the game repository root, run the following. No game build, network access, saved village or npm install is needed.

```sh
# Fast verification against the saved experiments and frozen v4 engine
node balance/verify.mjs

# Main studies, overwriting only their own saved outputs
node balance/run.mjs 100000
node balance/budget.mjs 2048
node balance/budget.mjs 2048 --live
node balance/studies/share/test.mjs 2048
node balance/studies/share/test.mjs 6144 --holdout
node balance/prototype.mjs 2048 1.31
node balance/prototype.mjs 2048 1.30
node balance/rebuild.mjs 2048
node balance/variants.mjs 4096
node balance/continuity.mjs 1024
node balance/league.mjs 2048 1.31
node balance/league.mjs 2048 1.30
node balance/league.mjs 4096 1.31 --districts
node balance/league.mjs 4096 1.30 --districts
node balance/timetable.mjs 512
node balance/studies/districts/starter.mjs
# To regenerate the new long runs, also follow the cycle study commands before bundling
node balance/lab/build.mjs
node balance/verify.mjs
```

The included candidate coordinates make search optional. For the slower geometry searches see [fixed layouts](studies/frontier/README.md), [maximum packing](studies/maxxing/README.md), [adaptive moves](studies/adaptive/README.md) and [human-buildable patterns](studies/patterns/README.md). Each supplementary study has its own reproduction commands. Other controls include [level-sensitive bonuses](studies/alternatives/README.md) and [cash overflow](studies/infinite.md).

The [full cycle reproduction steps](studies/cycles/README.md#method-and-reproduction) cover all 60-stage runs, including the 12 extra 64-Tower opponents and the separate elapsed time studies. The browser reads saved Vault comparisons and resimulates only the level-1 matchup when its controls change. [lab/check.mjs](lab/check.mjs) matches the browser calculations to the independent four-effect model and the stored time study.
