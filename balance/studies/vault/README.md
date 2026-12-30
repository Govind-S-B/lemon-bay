# Can the Vault support an endless game?

**Yes, provided income and upgrade prices keep pace.** A tight cash ceiling erases most of the reward for building well. A generous one preserves overnight income. Neither changes the ranking of layouts at the same levels.

This is a proposed rule for testing. The [live economy](../../baseline/economy.js) still ends at level 40 and caps banked cash at $9,007,199,254,740,991.

## A repeatable rule

Start with five shop levels unlocked. Paying for the next Vault opens five more and raises storage. Model the expansion fee as **16 times the ordinary, undiscounted Tower cost to go from the current limit to the next level**. Storage is **200 times the expansion fee**. Both values use the catalogue, so earning a multiplier never increases the price. No reset, additional currency or perk is required.

A second change is essential for an endless game. Keep current shop prices through level 30. From there, each shop's upgrade price grows in proportion to its own ordinary output, before local bonuses or discounts. This gives a standard Tower a next-level cost of about 62 minutes of its own production. Keep the output doubling every five levels. Test these constants as pacing choices.

| At shop limit | Ordinary Tower income/s | Next Vault | Storage | Next five Tower levels at current income, original curve | Revised curve |
|---:|---:|---:|---:|---:|---:|
| 5 | $57,895 | $25.65M | $5.13B | 6.5 min | 6.5 min |
| 20 | $2.51M | $16.67B | $3.33T | 1.63 h | 1.63 h |
| 30 | $21.12M | $1.25T | $250T | 14.6 h | 5.48 h |
| 40 | $112.64M | $6.67T | $1.33 quadrillion | 8.55 days | 5.40 h |
| 50 | $563.20M | $33.35T | $6.67 quadrillion | 128 days | 5.35 h |
| 100 | $1.15 × 10¹² | $6.83 × 10¹⁶ | $1.37 × 10¹⁹ | ~408,000 years | 5.24 h |
| 1,000 | $1.77 × 10⁶⁷ | $1.05 × 10⁷² | $2.09 × 10⁷⁴ | ~1.37 × 10¹²³ h | 5.15 h |

The last two columns divide the five shop prices by one Tower's starting rate, excluding the Vault fee. The original curve beyond level 40 is hypothetical. Every five levels the cost grows 8.66×, while output approaches 2× growth. Even with the level limit removed, the current money ceiling would block the undiscounted 57→58 Tower upgrade. A larger Vault by itself cannot solve this.

## What the player experiences

**Opening.** The first Vault fee is achievable from $0 in the actual economy. On the four-Tower plot, buy each support type in menu order, upgrade each shop to 5, then hire before buying the next one. With no random drops or events and collections every 10 seconds, saving for the Vault after one staffed Tower takes **16m 30s total**. Buying three Towers before saving reaches the gate in **14m 10s**. The fourth ties at that sampling cadence. The first storage cap is deliberately loose. Here the level lock supplies the decision. The next Vault always fits in the current Vault.

**Overnight.** At level 30 and above, leave an empty balance and an equally leveled, fully staffed field for eight hours. All columns use the same rolled villages. Values below are median cash collected relative to 64 ordinary Towers. The capacity limit applies to everyone.

| Capacity as a multiple of the next fee | 64 Towers with extra shops | 36 Towers sharing all six types | 47 Towers with planned shops |
|---:|---:|---:|---:|
| 32× | 1.03× | 1.03× | 1.03× |
| 96× | 2.71× | 3.08× | 3.08× |
| 200× | 2.71× | 3.31× | 4.36× |

At 32×, the 47-Tower village fills in 1.89 hours and loses the rest of the night. At 200× it fills in 11.78 hours at the median and 9.82 hours at the tenth percentile. An early-game player can still hit capacity sooner. Show how long until the Vault fills.

**After rearranging.** For a village producing 5.4× the ordinary 64-Tower rate, storage of 200× the fee lasts **9.52 hours from empty**. It captures all eight hours if the player leaves with at most 15.9% already in the Vault. Starting 20% full loses 4.8% of the next eight hours of sales. Even an empty Vault loses 20.7% over 12 hours. The smaller 32× and 96× caps retain only 19.0% and 57.1% of eight hours from empty. This check assumes a fixed 5.4× rate after rearrangement, independent of layout.

**Late game.** Spend immediately, pay the next Vault fee, and take each chosen business through all five levels before moving on. The player can inspect every drop. Rank shops by earnings per upgrade dollar, then try every choice from just the first shop down to the full list. This tests a practical family of policies. A different order or adaptive strategy could still improve it.

| Layout | Time per five levels, all shops | Fastest group, median | Towers in that group, median | L30→1000, immediate spending | L30→1000, checks every 8h |
|---|---:|---:|---:|---:|---:|
| 64 Towers alone | 230.4 min | 230.4 min | 64 | 31.0 d | 50.7 d |
| 64 Towers with extra shops | 68.5 min | 34.4 min | 12 | 4.56 d | 19.3 d |
| 36 Towers sharing all six types | 32.8 min | 19.9 min | 14 | 2.67 d | 16.3 d |
| 47 Towers with planned shops | 31.0 min | 18.2 min | 18 | 2.44 d | 15.7 d |

The first three columns describe a repeating high-level cycle once income from idle low-level shops becomes negligible. The final two use the fastest group from that test and simulate **194 successive unlocks**, starting with every shop at level 30 and zero cash. Other shops remain at 30. Shops outside the group still supply their spatial bonuses. Check-ins allow immediate spending on several expansions if savings cover them. No manual input time is charged, so these are pacing estimates. The 47-Tower result at hourly checks is 4.75 days. A bulk upgrade action would matter at this scale.

**The catch is concentration.** In the 47-Tower layout the median fastest group includes 20 businesses, 18 of them Towers. That group retains 86% of the full village’s revenue at equal levels. A single top-ranked Tower takes about 86 minutes per five levels under the same fee. Buying a group beats concentrating everything in one lucky Tower, but many neighbours still provide maximum benefits at very low levels. Raising the fee from 4 to 64 Tower prices shifts the median group size from 14 to 20. It does little to change which types of business matter. A Vault can give depth to the reinvestment decision, while level-sensitive local benefits deserve a separate test if the goal is to reward developing the supporting businesses too.

## Reproduction and scope

Run `node balance/studies/vault/run.mjs` from the project root. [Results](results.json) include 10th, 50th and 90th percentiles, controls, additional fee and check-in tests, and curve probes through level 100,000. The [script](run.mjs) imports the actual catalogue and the main study's [legal layouts](../../layouts.mjs) and [ten-perk rolls](../../rolls.mjs). The main comparison uses `frontier-47`, `frontier-64`, `alt-core36` and `pure-64`.

- 4,096 rolls per field, seed 0xcab005e. The first 256 runs per field also simulate the finite 30→1000 path. A second calculation tracks each visit in unscaled dollars, with all shop levels tracked individually. It confirms the same number of days in 60 checks across the five fields, including the suggested-layout control. The no-drop opening uses actual game actions. Other tests assume the field has already been built and staffed. Land and pre-30 investment costs are outside those tests.
- Rates use the 40% Sponsorship proposal at 1.5× per different nearby type, Legendary draws with repeat decay, and neighbourhood boosts and discounts. No rerolls, Rush Hour, relocation or prestige. Continuous income approximates discrete sales for late play. Tiny currency rounding effects are ignored beyond the anchor.
- For level n, ordinary output relative to level 1 is F(n) = n × 2^floor(n/5) / max(0.5, 1 − 0.05 floor(n/3)). After 30, multiply the ordinary Tower upgrade price at 30 by F(n)/F(30) and the shop’s catalogue upgrade coefficient relative to the Tower. Apply each shop’s discounts after scaling. The Vault price uses the Tower reference without discounts.
- The simulator computes large exponents in log space and rescales cash, income and prices at every expansion. Shipping this would also require replacing the current fixed cap, changing number display and save validation, and testing cash overflow and offline awards. The reported large balances are projections. No live save or economy has changed.
