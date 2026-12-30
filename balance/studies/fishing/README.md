# Would players benefit from demolishing cheap shops for Legendary rolls?

**Yes. With every shop already at level 40, rebuilding 400 times saved a median 5 hours 41 minutes on the way to 50.** The player spent about 35 minutes doing it. This incentive survives guaranteed Sponsorship, full replacement costs and a much slower interaction assumption.

Try a single rule. **When a business reopens, it keeps its permanent perks.** A new simultaneous copy beyond the previous peak gets a fresh roll. This keeps first-time drops and every no-demolition run intact. Level, cash, employee and temporary Rush Hour still disappear on demolition. Track paid copies by type and use any vacant record before issuing another. The free starter keeps its existing special rule.

## What 400 purchases buy

I paired 1,024 fresh histories on the [23-Tower mixed village](../challengers/mixes.json) under guaranteed, shared 1.31× Sponsorship. In each pair the first rolls match. One village keeps every original shop. The other spends an equal number of extra purchases on Lemonade, Newspaper, Pizza and Coffee, starting with ordinary plots near Lucky Lemon. It keeps every Legendary and replaces a different ordinary shop after a hit. It never moves Lucky Lemon. Every miss is paid for. The [current lifetime taper](../../baseline/perks.js) counts those misses even when the shop is gone.

| Additional purchases | Median effort | Chance of a new Legendary | Median replacement bill | Median income gain | Median net time saved |
|---:|---:|---:|---:|---:|---:|
| 20 | 3m | 31% | $54.45B | 0.1% | −2m |
| 100 | 10m | 68% | $57.40B | 5.3% | 2h 26m |
| 400 | 35m 20s | 88% | $62.82B | 12.9% | 5h 41m |
| 2,000 | 2h 50m 20s | 100% observed | $111.94B | 50.8% | 16h 56m |

A further 1,024 pairs on each of the [repeatable districts](../districts/README.md) confirmed the incentive. At 400 retries, the 19-Tower quadrants gained 13.6% and saved 6.11 hours. The 14×14 blocks gained 14.5% and saved 6.21 hours.

There are two separate comparisons. For income, each village keeps previous investments and upgrades within the [same cumulative spending limit](../../league.mjs) of 160 times the individual price ceiling. Each run's income ratio is the geometric mean across Tower limits 41–45. For elapsed time, both start with the same staffed level-40 field and no bank balance. The [Vault clock](../../timetable.mjs) uses a fee of 64 times the current ceiling, storage of 512 times and immediate reinvestment through limit 50. The no-rebuild median is 46.69 hours. Net hours saved are paired differences, so subtracting two group medians can give another value.

At 400 retries a typical village touches only six plots. The first demolished copy loses its staff and levels. Each subsequent failed replacement is still unstaffed at level 1. The player pays to fully staff and upgrade only the final keeper on each plot. The median bill for **just construction** was $4.53M. Returning shops to level 40 accounts for almost all of the remaining cost. The median lost investment was $62.82B, already sunk and charged when first bought. The replacement bill separately pays to restore the shops, with applicable discounts.

The clock waits until there is enough cash for every possible replacement and restoration even before discounts. It carries the leftover balance into normal play and credits zero production while the player rebuilds. Effort assumes five seconds per demolition and purchase plus 20 seconds to staff and restore each touched plot. These are sensitivity assumptions, not player observations. **At ten seconds per retry, 400 replacements still saved 5.12 hours** at the median. The model excludes event wins.

## Would a smaller policy change suffice?

| Replacement rule | Median income gain at 400 | At 2,000 | Net hours saved at 400 | At 2,000 |
|---|---:|---:|---:|---:|
| Existing minimum drop probability | 12.9% | 50.8% | 5.68 | 16.94 |
| Keep halving after 40 lifetime purchases | 6.0% | 6.1% | 2.37 | 0.18 |
| Reopen with the same permanent perks | 0% | — | −0.58 | — |

Continuing the taper removes unlimited Legendary supply. It still rewards exhausting the early rolls, makes ordinary late expansion less exciting and leaves other perk retries untouched. Retaining permanent perks on reopening removes the gain from replacing the same ordinary slots. The simulated 400 attempts then lose about 35 minutes. Players can still expand temporarily to search for better copies. Even granting each business type its own entire map in turn, plus Lucky Lemon on every purchase, only 877 paid records can ever roll. Beyond the 123 paid copies on this layout, that gives an **upper bound of 3.52 extra Legendary drops in expectation** under the current probabilities. The bound allows every type its own maximum and ignores conflicts with the starter.

## Screening earlier and pushing to extremes

A second player screens shops before hiring or upgrading, reserving one Tower plot near the free stand to buy and inspect replacements. Kept shops move to their legal final plots. On the 23-Tower plan, 400 tries cost a median $4.51M extra and yielded 14.3% more income across 41–45. Two thousand tries yielded 59.0% more. This comparison holds spending fixed and excludes time to save for the initial purchase. It is a separate experiment from the full clock above.

The late-game floor for a paid Lemonade near Lucky Lemon is 0.46875%. A replacement at 33 paid stands costs $361 before discounts. Once the taper has reached its floor, any Legendary takes 213 tries on average, about $77,013 and 18 minutes. A 100× result takes about 21,333 attempts, $7.70M and 29.6 hours. A 100× result is only 1% of Legendary drops. Most of the practical benefit comes from ordinary 10× outcomes.

For the extreme case, I verified a legal order using a Tower plot as the purchase location for every paid shop near Lucky Lemon. The last Tower keeps that spot. With rising prices charged only when the previous copy stays standing, filling all 123 paid positions with any Legendary averages **288,479 attempts and $1.28T** before discounts. Insisting on 100× requires **29.03 million attempts and $127.56T** on average, around 4.6 years at five seconds per attempt. These are analytical costs before upgrades and staff. The free stand never rolls. The finite effort cases above are the design concern.

## Reproduce

Run from the project root with Node. The studies write only their local result files. Set `CHECK=1` to compare output without writing.

```sh
node balance/studies/fishing/test.mjs 1024
node balance/studies/fishing/limits.mjs
```

[Paired runs](test.mjs) · [Results](results.json) · [Analytical bounds](limits.mjs) · [Bounds data](limits.json)

The scripts validate placements and replay representative 100-attempt histories through the game’s build, move, hire, upgrade and demolition actions. The proposed discounts and sharing are calculated outside the live game. The analytical model tracks purchase counts through the first 40 draws, then uses the exact geometric waiting time at the floor. The results describe these policies and layouts, not an optimal strategy or a prediction of how often people would choose it.
