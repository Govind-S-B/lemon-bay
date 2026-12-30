# Lemon Bay · What beats 64 Towers?

[Open the interactive lab](index.html) · [Simulation methods and replay](METHODS.md) · [Game comparisons](studies/games.md) · [Papers](studies/papers.md)

> These studies use the [frozen v4 economy](baseline/economy.js). “Current” and “live” refer to that historical control. The playable game runs separately and never loads v4 saves through these studies.

**I’d prototype a Vault that raises cash storage and unlocks shop upgrades by price.** Give every Tower a 1.31× bonus per distinct nearby business type and let each non-Tower take its strongest nearby offer once. Keep the ten-perk ceiling. The field and existing saves are unchanged.

## Three ways to win as the same town grows

[Move one Factory](index.html#starter) · [Try 60 Vault levels](index.html#vault) · [See all perk odds](index.html#notes) · [Compare the original four ideas](studies/original/README.md)

In 512 paired starts, nine fixed villages bought everything from zero. With the size-based milestones below, the 47-Tower village reached the first unlock fastest. By the fifth unlock, the 23-Tower streets led. At the sixtieth, a village with just 19 Towers reached the goal in **208 hours versus 499 for 64 Towers with support**.

| Fixed plan | Median income at 1h | Unlock 41 | Unlock 45 | Unlock 100 |
|---|---:|---:|---:|---:|
| 47 Towers and 42 neighbours | **$3.30B/s** | **10.4h** | 29.3h | 270.0h |
| 23 Towers and 42 Lemonade Stands plus other shops | $1.15B/s | 12.0h | **26.9h** | 210.9h |
| 19 Towers and 56 Lemonade Stands plus other shops | $0.49B/s | 12.9h | 27.9h | **207.6h** |
| 64 Towers and 22 neighbours | $1.53B/s | 18.5h | 49.4h | 498.6h |

Each player kept their plots, staff, drops, cash and upgrades. These particular runs fully upgraded all businesses to 40 before the first Vault payment. The numbers 41–100 name the highest ordinary Tower level allowed. Timing assumes frequent active play, then continuous income and immediate reinvestment with a three-fee planning horizon. Starting to save sooner changed the handoff points but preserved the same three leading layouts. Shorter planning favoured 23 Towers through the end. [Results, timing assumptions and alternative policies](studies/cycles/README.md)

### The moment worth teaching

Build a [14×14 neighbourhood](studies/districts/district-14-repeat-6-2.svg) with 2 Towers, 1 Factory, 1 Supermarket, 1 Pizza, 1 Coffee, 3 Newspapers and 5 Lemonade Stands. Move the existing Factory from outside the neighbourhood into its empty corner. Both Towers now see all six types, and the Factory shares their full bonus. Every roll stays fixed. Median village income jumps **40.1%**.

The completed neighbourhood earns **3.47× four bare Towers** at level 1, compared with 0.57× in the current game. Both fit in the same land. The mixed layout costs $2.29M including staff before discounts, versus $4.90M for four bare Towers. If each can spend $4.90M including upgrades, the mixed plan earns 6.96× the best ordinary Tower-only purchase. [100,000 level-one pairs and 8,192 budget trials](studies/districts/starter.json)

Repeat the small block nine times, leaving one Market out for Town Hall. Or place four larger quadrants for the leading 19-Tower plan. The [build guide](studies/districts/README.md) includes all three maps.

### What keeps changing

After 40, try income milestones every **6 levels for small shops, 5 for medium, 4 for large**. The Vault raises the maximum price of a single shop upgrade. Because the prices differ, a Lemonade Stand reaches 64 when its neighbouring Tower can first reach 41.

- With the same spending allowance, the leading mixed villages earned **1.87–4.38×** the strongest of 19 max-Tower plans over 60 stages. The experiment covered 40 fixed layouts plus 12 additional Tower controls, each with 1,024 histories. The comparison captured 14 different leaders. A new 2,048-history run on the 40 layouts produced 15, versus 7 with identical five-level jumps. Close finishes change on new rolls.
- A permanent [23-Tower mixed quadrant](studies/districts/layouts.json) retained about 95% of the leaders’ income across 60 stages. Coffee received the biggest share of new spending at 43, Towers at 44, Newspapers at 45 and Lemonade at 47. Different strategies can win without forcing a teardown.
- Let the Vault hold at least eight of its next upgrade fees as a starting test. With eight-hour visits after 40, this preserved a 51% time saving for the 19-Tower plan versus 64 + 22. A Vault holding only one fee cut that saving to 3%.
- Preserve permanent perk rolls on rebuilding. Buying and demolishing cheap businesses 400 times otherwise saved [roughly six hours](studies/fishing/README.md) through unlock 50. Consider a bulk upgrade command so the [added taps](studies/opening/README.md) do not erase the mixed village’s advantage.
- The 6/5/4 schedule realigns after 60 levels at about 68.7 billion times the underlying scale. The numbers can keep growing. Distinct strategic situations eventually repeat. A single level-1,000 ordinary Tower would earn about $2.79 × 10¹⁸¹/s. The live game stops at 40 and [needs a new cash and save format](studies/infinite.md) to support that.

### Do the original four effects suffice?

I tested the original recipients and strengths separately. Pizza gives 15% speed to nearby Factories and Towers, Coffee extends a Tower’s Rush Hour by 20%, Factory cuts construction costs by 10%, and Towers pay smaller businesses. A 40% Sponsorship drop and a 10× flat payout are test assumptions. Across 203 legal plans, 64 Towers still led at equal levels when the recipients were limited to 3×3 and 4×4 shops. Paying Factories too gave a 23-Tower, 41-Factory village 1.58× the strongest 64-Tower plan in expected income. At equal spend the winner could shift to supermarket or factory spam.

Even with the small-shop restriction, the price-based Vault alone gave a fixed mixed street a median 1.61–2.75× advantage at 41–45 in that study. [Original four effects, eight variants and full drop assumptions](studies/original/README.md)

The remaining sections document how the rules evolved. The current eight perks, the ten-perk proposal with random Sponsorship and the recommended guaranteed rule are separate tests. Every field passed the current 44×44 placement rules. No result establishes a global optimum or measures player enjoyment.

## What happened with random Sponsorship?

[100,000 draws on each of 44 layouts](results/fields.json) · [Holdout with moves](studies/adaptive/README.md) · [From $0](studies/progression/README.md)

The current game has no Sponsorship. The original proposal gives each paid Tower an independent 40% chance, then compounds 1.50× per distinct type in range. Both use the game's current Legendary odds, repeat penalties, tier weights and Lucky Lemon placement. The proposed Lunch Rush also speeds up nearby Towers and Factories.

| Comparison | Mixed plan | Tower plan | Median ratio | Mixed wins |
|---|---|---|---:|---:|
| Current game, equal levels | 47 Towers + 42 shops | 64 alone | 0.76× | 0.25% |
| Proposed, equal levels | Same 47 + 42 | 64 alone | 4.34× | 100,000 of 100,000 |
| Proposed, equal levels | Same 47 + 42 | 64 + 22 shops | 1.60× | 98.73% |
| Proposed, after strategic swaps | 59 Towers + 25 shops | 64 + 22 shops | 1.35× | 96.05% |
| Proposed, one hour from $0 | Heading for 59 + 25 | Heading for 64 + 18 | 1.92× | 99.76% |

Each ratio is the median of the run-by-run ratios. The fixed and rearranged field comparisons use independent rival draws and exclude temporary events. The time study pairs draws by purchase sequence, collects every ten seconds, permits up to three paid actions per check and charges no time for moves. Its strongest 64-Tower rival differs from the fixed-field rival. The 59-Tower and 57-Tower plans were nearly tied after an hour. No result here measures actual player behaviour.

**Why mixed layouts win.** A Factory and a Tower both occupy 5×5 tiles. Each covers exactly one of 64 grid points spaced five tiles apart. Once 64 Towers fill the field, no Factory fits. A mixed layout can give a Tower a sixth business type, multiplying its entire sponsored income again. On the [47-Tower plan](studies/frontier/layouts.json), 46 Towers see all six types. A [repeatable 46-Tower pattern](studies/patterns/README.md) still averages 4.07× bare Towers.

The advantage survives a generous challenge. For the original 40% rule, [enumerating the Lunch rolls and sponsor counts](studies/adaptive/README.md) gives a feasible 59-Tower strategy at least **18.36% more expected income than an upper bound for any 64-Tower plan**. That result assumes a precommitted count, no demolition, normal drops, level 1, full staffing and no events. It does not guarantee a win on an individual roll or apply to the revised perk.

### The discovery in one move

Open **Layouts → Try the Newspaper move**. A Newspaper Stall moves from (−14.5, −1.5) to (−6.5, 1.5). Now four Towers see their sixth type. Their existing drops stay intact. Across 100,000 matched examples, the median neighbourhood gain was **43.4%**. When none of the four owned Sponsorship, there was no income gain.

The earlier illustration of four Towers with *five* types getting roughly 4.25× nine ordinary Towers assumed every Tower rolled Sponsorship and one food shop rolled Lunch Rush. That combination happens only **1.312%** of the time. With actual drop probabilities, the [exact ratio of mean incomes is 1.86× and the win rate is 86.61%](studies/reroll/README.md). One early Tower with six neighbours has a different risk. It averages 3.09× two bare Towers, yet wins only 41% of the time.

## Why change the original perk?

1. **It rewards chores.** A 59-Tower field gained 71% at the median by sorting drops, typically requiring 42 individual moves. Repeated demolition is stronger still. At $10B, the original 47-Tower plan rose from $306M/s to $493M/s after a median of 70 extra Tower purchases, all paid for. [Rebuild test](results/rebuild.json)
2. **The village looks diverse while Towers earn almost everything.** In the original fixed 47-Tower field, Towers supply 99.43% of expected income. On the same 24-Tower, 28-Factory industrial layout at $1B, letting shops share the strongest offer moves non-Tower earnings from 1.68% to 61.33% at the median. That held on [6,144 fresh rolls](studies/share/README.md) using the original 40% chance. With guaranteed 1.31× sharing the industrial layouts still fare well, with a smaller non-Tower share.
3. **Guaranteed coverage preserves the layout puzzle.** At six types, the old random bonus averages 5.156×, including failed drops. A guaranteed 1.31× per type gives 5.054×. In the [Tower-only comparison](studies/adaptive/README.md), guaranteeing this smaller bonus shifted the leading rearranged plan to 49 Towers and reduced median moves to three. Legendary and other drops remain random. Rebuilding to force Lunch Rush remains possible.

A simple alternative is 1.30× per type. It produced the same sequence of leading plans in the [ten-stage test](results/league-130.json). The extra point of precision in 1.31× is a tuning choice.

## Earlier test with uniform five-level milestones

**Each Vault upgrade raises storage and the maximum price of an individual shop upgrade.** Prices rise at different times for each business. Cheaper shops reach their big fifth-level jumps earlier. Display which upgrades open next. A manual or automatic income cap by itself can flatten every winning strategy overnight.

This [first comparison](results/league-131.json) used guaranteed sharing and a jump every five levels for every shop. Each of 24 plans kept the same buildings, rolls and past upgrades through ten stages across 2,048 histories. Each got the same cumulative shop budget of 160 times the current purchase limit. The column headed “Tower limit” names the highest unlocked ordinary Tower level. Other businesses can be higher. The budget is a comparison device, not cash granted in the game.

| Tower limit | Highest median plan | Towers | Median income/s | Best 64 + support | Median head-to-head |
|---:|---|---:|---:|---:|---:|
| 41 | Newspaper district | 24 | $73.5B | $29.9B | 2.43× |
| 42 | News and lemonade | 12 | $124.1B | $36.4B | 3.35× |
| 43 | Lemonade district | 12 | $182.0B | $41.4B | 4.37× |
| 44 | Lemonade district | 12 | $231.0B | $48.4B | 4.77× |
| 45 | Mixed streets | 23 | $349.2B | $180.8B | 1.93× |

**One village can ride the whole cycle.** The strongest all-rounder in those 24 plans used **23 Towers, 9 Factories, 7 Supermarkets, 21 Coffee Shops, 8 Pizza Shops, 22 Newspaper Stalls and 34 Lemonade Stands**. The leading source of income shifted from Newspaper (34% at 41) to Lemonade (51% at 42) to Towers (35% at 45). At 42, 93% of new shop spending went into Lemonade. At 45, 80% went into Towers. This happens with permanent placement and no forced rotation. See [the precise plots](studies/challengers/mixes.json) under `red-split-all-40-spread-16`, or choose **Layouts → 23 Towers · Balanced streets**.

The next five stages repeat those leading plans at roughly eight times the income. The strongest designs in this batch shared a strip pattern. A [later search](studies/districts/README.md) found competitive quadrants and neighbourhoods. The results also depend on spending pace. [Doubling down on cheap shops](studies/strategy/README.md) can create a new spam strategy at very high budgets.

### Parameters of the uniform test

- **Prices.** Keep the existing shop curves through 40. The first additional upgrade costs 16 hours of that shop's ordinary level-40 earnings. Then price increases by the fifth root of eight each level. Apply local discounts before checking the price limit. A previously purchased level stays unlocked after a move.
- **Income.** After 40, each five-level milestone multiplies income by eight. Between milestones, add 2.5% of the starting income of that five-level block per level. This yields about $2.79 × 10¹⁸¹/s from an ordinary Tower at level 1,000. That is a projection. The game needs [large-number arithmetic, formatting and migrated saves](studies/infinite.md) before implementing it.
- **Capacity.** In the first post-40 tier the individual upgrade limit is $6.488T. Test storage at 512 times this limit. From empty, fewer than 5.5% of runs at any tested plan and stage capped before eight hours. A partially filled Vault and temporary boosts reduce headroom. Show time until full.
- **Pace.** Start tests with the next Vault priced at 64 times the current single-upgrade limit. In a [separate clock simulation](results/timetable.json), 23 Towers with 42 stands and 14 Newspaper Stalls took 46.6 hours of immediate reinvestment to raise the limit from 40 to 50. A 64 + 22 plan took 85.7 hours. With eight-hour check-ins these became 64 and 96 hours. These start from staffed level-40 fields with no cash, use a specific payback policy and exclude all earlier sunk costs. Different investment horizons changed the result. This is a tuning candidate, not a player forecast.

## What to prototype first

1. Keep ten perks. Make Sponsorship guaranteed, share the strongest offer once, and surface the village-wide income change while moving shops. Display the missing types on each Tower. The [one-move example](index.html) is a useful tutorial.
2. Keep Legendary independent. Preserve its purchase taper and the standard five-tile range. Consider leaving the tenth slot open if Overtime proves hard to notice. At 50% visit wins, [20 Coffee Shops beside 64 Towers](studies/events/README.md) only added 0.21 percentage points through Overtime.
3. Test Vault pricing and storage independently. The [common five-level gate](studies/vault/README.md) extends the economy but preserves equal-level rankings. Price unlocks produced the changing winners above.
4. Watch whether players discover the sixth type and whether they keep a village through the next cycle. Measure rebuilding, time spent moving, clipped offline income and how often players pick different upgrade targets. A simulation can establish incentives, not surprise or enjoyment.

The source research influenced the tests. [Factorio's beacon redesign](https://factorio.com/blog/post/fff-409) shows why a stronger placement bonus can still converge on two repeated layouts. [Demaine et al. on Cookie Clicker](https://erikdemaine.org/papers/CookieClicker_GC/paper.pdf) motivated separating cash, production rate and elapsed time. More comparisons are in [five games](studies/games.md), [idle economies](studies/idle.md) and [five papers](studies/papers.md).
