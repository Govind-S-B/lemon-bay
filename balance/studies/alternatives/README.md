# Should Corporate Sponsorship depend on shop levels?

**Start with the simple 1.5× per distinct nearby type.** It rewards a layout change immediately. If the playtest goal also requires investing in support shops, give each type its bonus only on the levels the two businesses share. Keep that alternative inside Sponsorship so the count stays at ten.

## A repeatable test

Place four 5×5 Towers in a square. Place pairs of shops on three sides, with each pair meeting on the centre line of the Tower square. The farthest eligible pair of plots is exactly five tiles apart. A fourth side is free.

Each character represents one tile of this 17×15 block. The letters A–D mark the Towers. L is lemonade, N newspaper, P pizza, K coffee, S supermarket and F factory.

```text
...AAAAABBBBB....
...AAAAABBBBBPPPP
LLLAAAAABBBBBPPPP
LLLAAAAABBBBBPPPP
LLLAAAAABBBBBPPPP
NNNCCCCCDDDDDKKKK
NNNCCCCCDDDDDKKKK
NNNCCCCCDDDDDKKKK
...CCCCCDDDDDKKKK
...CCCCCDDDDD....
....SSSSFFFFF....
....SSSSFFFFF....
....SSSSFFFFF....
....SSSSFFFFF....
........FFFFF....
```

The [two build lists](layouts.json) include that block and a full field sharing shops between nine such blocks. [Placement checks](blocks.mjs) use the game’s build action and verify that all 36 Towers on the full field reach six types. The full field holds six of each supporting kind except for nine Supermarkets. The Town Hall sits at (−20, −20).

If Sponsorship alone rolls independently at 40% and levels match, the four-Tower block beats nine ordinary Towers in the same rectangle whenever at least one Tower has it. That happens **87.04%** of the time. The block earns **2.32×** the baseline on average, with a **2.78×** median. The 36-Tower field earns **2.92×** a field of 64 ordinary Towers on average. This calculation isolates Sponsorship and excludes all other perks.

## What if players leave the shops at level 1?

The [full expected rate calculation](levels.mjs) includes Legendary, Lunch Rush and the other permanent income effects, with the 40% proposed Sponsorship roll. It compares 36 level-20 Towers plus 39 supporting shops to 64 pure level-20 Towers. All shops are staffed. These are ratios of expected rates at fixed levels, before events or reinvestment.

| Level of all 39 supporting shops | Simple 1.5× rule | Bonus on shared levels |
|---:|---:|---:|
| 1 | 3.28× | 0.64× |
| 10 | 3.28× | 0.91× |
| 14 | 3.29× | 1.05× |
| 15 | 3.29× | 1.57× |
| 19 | 3.30× | 1.91× |
| 20 | 3.31× | 3.31× |

With the simple rule, players obtain about 99% of the matched-level income immediately. With the shared-level alternative, the normal five-level milestones make support upgrades especially attractive. Taking those 39 supporting shops from level 1 to 20 costs $2.264 billion, just **3.26%** of the corresponding upgrade bill for the 36 Towers before discounts. This extra interaction mainly changes what the player upgrades. It adds little total investment.

## Which level rules can backfire?

The [upgrade check](study.mjs) tests each of the 39 possible Tower upgrades, starting with all six shop types at the Tower’s original level and leaving the shops in place.

| Candidate | Effect of upgrading the Tower alone |
|---|---|
| Require equal or higher shop levels | All 39 upgrades lose income. A level 20 Tower going to 21 loses 90.1%. |
| Scale each +50% by the shop-to-Tower level ratio, up to 1 | 27 upgrades lose income. Even the first upgrade loses 33.0%. |
| Pay a share of each type’s own base sales | The Factory supplies 81.2% of that bonus at equal levels. Matching the original peak requires paying 43.06 times the neighbours’ base output. |
| Add one Tower’s earnings through the shared level per distinct type | No decreases, but six types top out at 7×. |
| Compound +50% on each shared level | No decreases. Six matched types still reach 11.39×. |

For the last rule, take the best nearby level of each distinct kind. Multiply each increment of Tower production by 1.5 once for each kind that has reached that level. A level-20 Tower with all six shops at level 15 earns 11.39 times its level-15 production plus its full ordinary gain from levels 16 through 20. That makes the next Tower upgrade strictly beneficial even if every supporting shop lags behind.

## Reproduce from the project root

```sh
node balance/studies/alternatives/blocks.mjs
node balance/studies/alternatives/study.mjs
node balance/studies/alternatives/levels.mjs
```
