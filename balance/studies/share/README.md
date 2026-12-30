# What if Sponsorship also helped the businesses nearby?

**One change creates a viable industrial strategy in the middle of the game.** Keep the 40% Tower drop and the 1.5× multiplier per distinct nearby business type. A sponsored Tower also gives its multiplier to every nearby non-Tower. Each shop takes its best offer once. Towers keep only their own bonus. The perk count stays at ten.

Take the same [24 Towers, 28 Factories and 37 other businesses](layouts.json) and spend $1B, including buildings, employees and upgrades. The field is `convert-47-factory-24`. Every shop and roll stays the same between rules. The player can reallocate upgrade dollars. The table gives medians except for the final probability.

| Measure | Tower alone gets the bonus | Neighbours also get the bonus |
|---|---:|---:|
| Income per second | $65.58M | $89.48M |
| Income earned by non-Towers | 1.68% | 61.42% |
| Upgrade spending on non-Towers | 4.99% | 71.68% |
| Trials in which non-Towers earned the majority | 0.10% | 92.33% |

Factories alone earned a median **54.12%** of total income with sharing. The median gain on paired rolls was 35.4%. Even comparing the achievable shared result against a mathematical upper bound on the original allocation, the median gain was at least 31.2%. These comparisons hold the layout fixed.

## Who wins as the budget grows?

These are leading measured examples under sharing. Close neighbours in the ranking can trade places. Every budget is an independent purchase plan, including staffing. Each row starts from an empty field. Transition costs between layouts are excluded.

| Budget | Towers | Factories | Median income/s | Non-Tower share | Layout |
|---|---:|---:|---:|---:|---|
| $25M | 4 | 6 | $4.60M | 67.8% | `f8-4` |
| $100M | 8 | 11 | $15.13M | 52.2% | `f16-8` |
| $1B | 24 | 28 | $89.48M | 61.4% | `convert-47-factory-24` |
| $3B | 35 | 16 | $185.10M | 24.3% | `convert-46-factory-35` |
| $100B | 46 | 5 | $1.077B | 13.5% | `frontier-46` |
| $1 quadrillion | 46 | 5 | $33.24B | 6.3% | `frontier-46` |

At $3B, the 24-Tower industrial village earned $184.7M/s, within 0.3% of the 35-Tower example. An especially easy pattern to replicate uses two Towers and two Factories in each four-plot courtyard, plus six nearby business types. Nine such courtyards (`f36-18`) earned $85.79M/s at $1B, about 96% of the leader. At $100B the 24-Tower design still earned 94% of the leader. At level 40 its share dropped to 74%. **Sharing changes which shops are worth investing in, but Tower-heavy designs still lead when every shop is maxed.**

A [fresh run with 6,144 rolls per layout](holdout.json) on eleven shortlisted designs confirmed the industrial result. At $1B, the 24-Tower field with 27 Factories edged the one with 28 Factories, $89.38M/s versus $88.87M/s. Their approximate median intervals overlap. On the original 28-Factory field, non-Towers again earned 61.3% with sharing and 1.68% without. These runs support the industrial pattern more strongly than any precise tile arrangement.

## What a player can discover

One sponsored Tower can power several ordinary Factories. Put it where its bonus reaches new recipients. In the nine-courtyard layout with one Tower and three Factories per courtyard (`f36-9`), a single best swap of a sponsored and an ordinary Tower increased median paired level-1 income by 10.0% before the final purchase. At $1B after the last purchase and reallocation, the median benefit was 3.83%. This uses only known drops, exchanging Towers via the final vacant plot in three moves. [Move trials and coordinates](moves.json)

## Evidence and limits

* The [main study](results.json) uses 2,048 independent rolls per layout and exactly matching rolls across rules. It includes 80 legal candidates, including 32 [additional layouts](layouts.json). For each budget, only fields whose gross staffed cost fits without any random discount are eligible. Prices paid include actual proposed discounts. The current purchase-order odds, Lucky Lemon, Legendary tiers, five-tile range and production curves come from the parent study. Workers collect continuously. No Rush Hour, rebuying, progression gates or movement enters the main table.
* [The allocator](../../budget.mjs) chooses whole upgrade bundles by marginal return, with an upper bound from allowing fractional upgrades. Values labeled `upper` are medians of those bounds. At $1B, the industrial example's $89.48M/s is within 0.5% of its bound. Columns report separate medians. Percentile-based 95% intervals around sampled medians are approximate and unadjusted for searching multiple layouts. No claim of global optimality.
* [The move study](moves.mjs) uses 2,048 fresh draws per field. It chooses the best positive level-1 swap between an ordinary and a sponsored Tower before revealing the final roll, or leaves the field unchanged. Later investment plans can favor a different placement.
* To reproduce from the project root, run `node balance/studies/share/test.mjs 2048`, `node balance/studies/share/test.mjs 6144 --holdout` and `node balance/studies/share/moves.mjs`. Run `node balance/studies/share/check.mjs` to check that overlapping offers only apply once. The [rule](bonus.mjs) only changes analytical income. No game or save changes are required.
