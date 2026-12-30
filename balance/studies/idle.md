# What counts as beating Towers?

At the cost of 64 staffed level 1 Towers, a player can earn **34.96× as much just by upgrading fewer Towers**. The 64 earn $352,000/s. A player who puts 45 at level 10 and two at level 12 earns $12,307,059/s with $73,342 left over. Use the stronger alternative when comparing income at equal spend.

## Best ordinary Tower village for each budget

| Cash available | Towers | Count by level | Income/s |
| ---: | ---: | --- | ---: |
| $100 million | 12 | 11 at L6, 1 at L10 | $1,065,490 |
| $1 billion | 30 | 1 at L6, 29 at L10 | $7,579,216 |
| $2,152,825,600 | 47 | 45 at L10, 2 at L12 | $12,307,059 |
| $3 billion | 46 | 41 at L10, 5 at L15 | $15,011,765 |
| $10 billion | 47 | 6 at L10, 1 at L12, 40 at L15 | $37,082,941 |
| $100 billion | 64 | 15 at L15, 49 at L20 | $136,400,000 |
| $1 trillion | 64 | 3 at L20, 2 at L21, 59 at L25 | $445,895,678 |
| $1 quadrillion | 64 | 64 at L40 | $7,208,960,000 |

Each row starts from an empty field with Town Hall in the corner. The budget covers base construction, repeat-price increases, staffing and upgrades. Rows describe independent choices, so the $3 billion row can favor **fewer** Towers than the row above. Rates exclude Rush Hour. The table also gives the median attainable pure-Tower optimum under normal rolls and no rebuilding. There is a 97.99% chance of zero Legendary drops in the first 64 Towers.

[Run the optimizer](pure.mjs) with `node balance/studies/pure.mjs --check` to reproduce the [results](pure.json). It reads [the game economy](../baseline/economy.js), places and staffs an 8×8 grid, and searches every count and level combination that can still beat the best found. To prune safely, it allows fractional counts along the upper convex envelope of upgrade costs and production. Whole-dollar costs and a common integer denominator for income keep comparisons exact. Cross-checks against exhaustive enumeration at 97 small budgets agreed. All eight winning portfolios also replayed with the game's build, hire and invest actions.

## How to read the other comparisons

- **Equal land and levels** isolate the placement bonus. At a fixed roster, compare a thoughtful arrangement with a shuffle of the same shops and drops. A sixth distinct nearby type raises a sponsored Tower’s output by 50% under the proposal even if that shop earns almost nothing. [Anthony Pecorella’s analysis of idle games](https://www.kongregate.com/en/pages/the-math-of-idle-games-part-i) explains how a good return on a tiny purchase can still feel inconsequential.
- **Equal budget** tests purchasing power. Tower construction prices grow quadratically with the standing count. Upgrade prices grow by 1.54× per level before rounding. Check bundles through the next milestone. For an ordinary Tower, upgrading 28→29 takes 28.6 hours to repay from added production, while 29→30 takes 71.4 minutes.
- **Equal time** asks who gets ahead first. Give both strategies the same starting cash and income, model sale clocks, and track both banked cash and income per second. The first level 1 Tower sale arrives after 40 seconds. [Demaine et al., *Cookie Clicker*, §1.1](https://erikdemaine.org/papers/CookieClicker_GC/paper.pdf#page=3) distinguish cash targets, production targets and fixed deadlines. Their simplified model has no local bonuses or random rolls. Neither source establishes a preferred drop rate or proves what players will enjoy here.
