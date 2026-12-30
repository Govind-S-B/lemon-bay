# How to keep a great layout valuable overnight

**Test a Vault that raises cash capacity and unlocks the next five shop levels.** Keep the village and all rolled perks. A Vault upgrade belongs to the economy, so the ten perk slots stay intact. Treat these suggestions as design hypotheses.

## The cap can erase the discovery

I replayed eight hours from an empty balance with 64 ordinary staffed level-40 Towers in the [current economy](../baseline/economy.js#L174). They deposited exactly $207.618048 trillion. Compare a hypothetical village producing four times that rate with identical collection timing. These caps are illustrative, not proposed prices.

| Empty Vault capacity | Towers banked | 4× village banked | Realized advantage |
| --- | ---: | ---: | ---: |
| $100 trillion | $100T | $100T | 1.00× |
| $250 trillion | $207.62T | $250T | 1.20× |
| $1 quadrillion | $207.62T | $830.47T | 4.00× |

At $250T, the faster layout fills in about 2h25m, while the Towers need 9h38m. A player returning every eight hours sees very little of the improvement. **Measure time to afford the next Vault and actual cash banked after 1, 8 and 24 hours.** Use available room after purchases. Manual tills and expiring boosts need separate treatment.

A simple option to test is an opt-in **Upgrade Vault when full** switch. Charge the posted price from the current balance, raise the limit and continue simulating the remaining time. Require every next Vault price to fit inside its preceding cap. Applying all income first and then clamping loses the order of events. Compare this option against plain caps before adding another system.

## What a higher ceiling changes

* All shops currently share the same [level multiplier](../baseline/economy.js#L52) and [cycle reduction](../baseline/economy.js#L104). At equal levels, a universal boost preserves the ranking. Look for changing winners under equal elapsed time or equal investment as players choose between upgrades and expansion. A bigger number alone cannot change the winner.
* After level 30, another five levels multiply the [next upgrade price](../baseline/economy.js#L142) by about 8.66 and production by only 2 × (level + 5) / level. Time to save for that next upgrade on an evenly leveled field eventually grows about 4.33× per five levels. Match late price and production growth if the aim is repeatable play.

## Useful precedents

[AdVenture Capitalist uses managers for offline earnings](https://screenzilla.helpshift.com/hc/en/5-adventure-capitalist/faq/42-i-m-not-earning-any-offline-progress/), [bases Angels on lifetime earnings](https://screenzilla.helpshift.com/hc/en/5-adventure-capitalist/faq/3-how-do-i-get-angels/) and [tracks resets separately from lifetime earnings](https://screenzilla.helpshift.com/hc/en/5-adventure-capitalist/faq/87-statistics-faq/). Its [planet reset has completion conditions](https://screenzilla.helpshift.com/hc/en/5-adventure-capitalist/faq/582-how-do-i-reset-a-planet/). That supports repeatable goals, with no guarantee of infinitely many distinct upgrades. [Antimatter Dimensions](https://store.steampowered.com/app/1399720/Antimatter_Dimensions/) makes reaching Infinity an unlock. [Boom Beach](https://support.supercell.com/boom-beach/en/articles/resources-the-trader-2.html) ties storage capacity to headquarters level. None of those designs establishes the right pace for Lemon Bay.

## Guardrails for absurd numbers

The [current cap](../baseline/economy.js#L24) is JavaScript’s [largest safe integer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER), $9,007,199,254,740,991. The same 64-Tower test fills it in 14.46 days. A 15-day offline replay reached that exact limit. Extending only the level cap would make an undiscounted Tower upgrade from 57 to 58 cost roughly $9.037 quadrillion, above the limit. [Restoring](../baseline/economy.js#L415) a synthetic version-4 balance of $10 quadrillion produced $0.

Use one large-number format throughout prices, balances, tills, comparisons, offline math and [display](../../game/format.js#L1). A [decimal library with explicit precision](https://mikemcl.github.io/decimal.js/#precision) and scientific notation is one option. Keep counters and timestamps separate. Store monetary fields as validated decimal strings in a new save version, migrate the [existing save](../../game/company.js#L3) without overwriting it, and verify reloads before switching over. Test amounts around the current ceiling and well beyond 10³⁰⁸, five-level bulk prices, small deposits into a massive balance, expiration boundaries, and offline versus active replay. Finite-precision arithmetic can lose tiny additions, so agree on acceptable rounding first.
