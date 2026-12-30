# Does Overtime earn one of the ten slots?

**I would leave Overtime out of the first balance pass.** Its proposed effect is visible on one winning Tower. Across a large village it changes income much less than the other production perks. A starter village can feel it more strongly, provided the player already has a Tower, a nearby Coffee Shop that rolled Overtime and a winning visit to that Tower.

## Coach timing in this study

The coach in the original simulation arrives after 3–5 minutes and then about every 22 minutes, with gaps of 18–26 minutes. It rotates over individual businesses in insertion order from a seeded starting slot. Town Hall gets no visit. A static 64-shop village sees each particular Tower about once every **23 hours 28 minutes**. With 84 businesses that becomes **30 hours 48 minutes**. A missed visit still uses that turn.

For an unchanged, fully staffed village averaged over sale phases, let `w` be the fraction of all visits won, including skipped visits as losses. Let `N` count shops and let `h` be the share of village dollars earned by Towers with an Overtime provider. The long-run income multiplier is

```
1 + w × 9 × (10 + 2h) / (22 × N)
```

The 9 is the extra payout from 10× sales. The 10 and 2 are minutes. This assumes the same win probability for each shop, independent of arrival time, stable production and no cash cap. For different win rates, weight each shop's own revenue by its win probability. One Tower with `k` Coffee Shops within five tiles has a `1 − 0.7^k` chance of coverage. For a fixed layout with independent drops, expected **extra dollars** follow by weighting each Tower's expected income by its coverage probability.

At 77 or more shops, even giving every dollar the full 12-minute bonus cannot match the **percentage** boost from standard Rush Hour on 64 Towers. That says nothing about which village earns more in total. Production synergies can easily outweigh the small difference.

## Isolating the event

These are legal level-1 layouts with automatic collection. To separate the clock effect, all permanent income bonuses are off. Only the proposed 30% Overtime drop per Coffee Shop is randomized. Totals in the middle columns are percentage increases over each field's own no-event income, assuming a win on half of all visits.

| Village | Rush Hour alone | Additional Overtime | No Overtime dollars in hour one | No Tower wins in hour one |
| --- | ---: | ---: | ---: | ---: |
| 9 Towers | 22.73% | 0 | 100% | 12.2% |
| 4 Towers and 5 supports, one central Coffee | 22.73% | 1.29 pp | 85.5% | 52.7% |
| 64 Towers | 3.20% | 0 | 100% | 12.2% |
| 64 Towers plus 20 Coffee Shops built first | 2.44% | 0.21 pp | 67.2% | 32.4% |
| Same field with Coffee Shops interleaved during construction | 2.44% | 0.21 pp | 63.8% | 21.2% |

At a 100% win rate the middle columns double. At zero participation they vanish. Even with perfect Tower coverage and every visit won, Overtime alone adds less than **0.98 percentage points** at 84 shops. The 20-Coffee layout covers 43.16% of revenue in expectation.

Three visits occur in hour one of these fresh clocks. Building all Coffee Shops at once groups their turns together. In the 84-shop example, the chance of missing every Tower win for an hour falls by approximately 11 percentage points just from interleaving the same businesses. The long-run mean stays the same.

## Employees and timing

A single ordinary Tower, level 1, starts with an empty till at the win. [The economy engine](../../baseline/economy.js) counts the 18 minutes that follow. The final till is included. The extra two minutes allow three additional boosted sales at $1.98 million of incremental value each, if there is room.

| Collection | 10 minutes of Rush | 12 minutes of Rush | Extra |
| --- | ---: | ---: | ---: |
| Staffed or collect every 2 min | $35.64m | $41.58m | $5.94m |
| Every 5 min | $14.52m | $20.46m | $5.94m |
| Every 6 min | $13.86m | $13.86m | $0 |
| Never during these 18 min | $6.60m | $6.60m | $0 |

The manual outcomes depend on the collection phase. With six-minute gaps, the boosted till is already full through the two extra minutes. Extra duration has no value in that window.

## Reproduce

The [saved results](results.json) used a 22-minute schedule. The [frozen v4 code](../../baseline/rush.js) already uses five minutes between arrivals. With that later schedule, `node balance/studies/events/events.mjs` stops at the first-hour check because it sees 12 visits instead of three. This timing study is separate from `node balance/verify.mjs`. Each field uses 12,000 seeded fresh starts. All shops are placed immediately with an artificial build budget. The script uses the real placement checks, scheduler, visit targets, offer windows, production periods and completed sales. It checks the first hour and day of an all-wins trajectory for each field against the engine. Play starts as soon as each offer opens and takes 30 seconds. The 50% win condition is a sensitivity test, not player data.

The two-minute extension is hypothetical. The script changes only the winning shop's in-memory deadline in the engine cross-checks. An implementation would also need to keep the awarded duration across reloads because [restoreBoost](../../baseline/rush.js) infers the win time from a fixed ten-minute duration.
