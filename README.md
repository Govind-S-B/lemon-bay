# Lemon Bay

Run `python3 serve.py` or `npm start` and open [the village](http://127.0.0.1:4175/). The server binds to loopback. The game includes its rendering code and fonts and can run without an internet connection. Use HTTP so the browser can load the modules.

The village now opens in **Glade**, a forest clearing with wildflowers and golden oats. [See the whole clearing](http://127.0.0.1:4175/?preview=combos#map) in a temporary village, or [open the original Coast](http://127.0.0.1:4175/?scenery=coast#map) with your usual save.

## Run the village

Start with $0, Town Hall and a vacant lot. Tap the sign or open **Shop** to place a free Lemonade Stand. It earns $1 every three seconds. After 15 seconds the stand reaches its $5 capacity and stops producing. Collect that first $5 to buy a second stand.

- A **coin above the roof** means the shop is full. Tap the building to send the money to Town Hall. The coin is a visual cue only. Production resumes with a fresh cycle, and missed sales stay missed.
- Tap an empty or partly filled shop to manage it. **Ready** shows how much you can collect and the shop’s capacity. **Collect** banks the current amount and keeps progress toward the next sale.
- **Shop** shows price, plot size, sale amount, time between sales and capacity. **$9 / 5s** means $9 every five seconds. Capacity is how much the business holds before you need to collect.
- Upgrade one or five levels at a time within the current Vault limit. Level 2 on a lemonade stand costs $8, earns $2 every three seconds and holds $10. Through level 40 production increases each level, with a bonus at multiples of five. Every third level shortens the cycle until it reaches half its original duration.
- Hire one employee per business from its panel or **Crew**. Hiring banks any waiting cash. Each following sale goes straight to the vault, even while you’re away. **Pause** returns that business to manual collection. **Resume** banks any waiting sales.
- Use the target icon to find the building on the map. Use the four arrows to move it, then **Place**. You can also drag a building directly. A red preview means the spot is blocked. Cancel with **Escape** or the cross. Use **Undo** to reverse a move.
- The trash icon asks for confirmation. **Demolish** permanently removes the business, its upgrades, uncollected cash and employee. If you have no lemonade stands left, you can place one for free.

The first purchase of each design uses the prices below. Additional copies cost more, get numbered names and have their own upgrades, clocks, employees and cash.

| Business | First building | Sale at level 1 | Capacity | Hire |
| --- | ---: | ---: | ---: | ---: |
| Lemonade Stand | Free, then $5 | $1 every 3 s | $5 | $36 |
| Newspaper Stall | $45 | $9 every 5 s | $45 | $135 |
| Pizza Shop | $260 | $64 every 8 s | $320 | $680 |
| Coffee Shop | $1,500 | $480 every 12 s | $1,920 | $3,300 |
| Supermarket | $9,000 | $3,600 every 18 s | $14,400 | $18,000 |
| Factory | $56,000 | $28,000 every 26 s | $112,000 | $98,000 |
| Corporate Tower | $365,000 | $220,000 every 40 s | $660,000 | $620,000 |

**Next 3** on a Shop card shows upcoming builds from left to right. A dash means an ordinary roll. Stacked icons indicate multiple perks. Each village has a stable sequence per design. Only a successful purchase advances it. The free stand appears in sequence without consuming a paid roll.

While you drag, each shop whose income changes shows its own gain or loss per second. Green numbers show gains and red numbers show losses. This includes the shop you move or build. The top left shows projected village income per second. Roof labels show changes in sale time, sale value and upgrade discounts. Full tills pause sales until you collect. Lemonade Row counts nearby stands even when income is paused. The shop lists regular prices. A qualifying plot shows the discounted build price and any change in Legendary odds. Blocked plots clear the numbers. After moving a business, choose **Show more** to review income and perk changes, or **Undo** to restore its position.

## Vault and shop progression

Open **Vault** to see stored cash, remaining space, crew income and the next fee. Expand the upgrade details to compare all seven shop limits. Paying the fee raises storage and unlocks purchases. Shops keep their current levels until you pay for those upgrades.

| Current Vault | Shop limit before discounts | Fee for next Vault | Current storage |
| ---: | --- | ---: | ---: |
| 1 | Level 5 | $25,647,664 | $205,181,312 |
| 2 | Level 10 | $222,152,576 | $1,777,220,608 |
| 3 | Level 15 | $1,924,220,944 | $15,393,767,552 |
| 4 | Level 20 | $16,667,042,336 | $133,336,338,688 |
| 5 | Level 25 | $144,365,075,648 | $1,154,920,605,184 |
| 6 | Level 30 | $1,250,448,318,624 | $10,003,586,548,992 |
| 7 | Level 35 | $10,831,019,833,504 | $86,648,158,668,032 |
| 8 | Level 40 | $273,953,656,755,227 | $2,191,629,254,041,816 |
| 9 | $6,488,064,000,000 per upgrade | $415,236,096,000,000 | $3,321,888,768,000,000 |

From Vault 9 onward the limit applies to **each individual level after discounts**, even when buying five together. At Vault 9 the ordinary maximums in shop order are 64, 60, 56, 52, 48, 44 and 41. Moving away from a discount keeps any levels already purchased. The price limit grows 8× every five Vault levels. Each Vault costs 64 times the current limit and holds eight times its next fee.

After level 40 a big payout jump comes every six levels for Lemonade and Newspaper, every five for Pizza, Coffee and Supermarket, and every four for Factory and Tower. The first jumps land at 46, 45 and 44 respectively. The [progression formulas](game/progression.js) continue without a designed last Vault or shop level.

The Vault accepts as much as fits. Excess automatic sales are missed. A manual collection leaves the remainder at the shop. Spending reopens space. The wallet uses named units starting at **$1.000 Million**. Each new name is 1,000 times the last one. Labels cut off after three decimals so $999,999,999 still reads $999.999 Million. Balances, sales, prices and tills use whole-dollar BigInt arithmetic. A $1 sale still counts at enormous balances if space remains.

## Developer saves, replays and local leaderboard

Recording starts silently with each new village. In the [regular game](http://127.0.0.1:4175/), run `lemonDebug.saves.open()` in the browser developer console. **My villages** lists playthroughs, opens records and replays, and compares local runs on the leaderboard. Tap a Vault level in **Records** to watch from the moment you reached it. Temporary previews never open a saved game.

Each playthrough has its own UUID in this browser profile on this origin. The game keeps the current snapshot, summary, completed Vault records and compressed history together in IndexedDB. Switching villages leaves the old one earning offline. It has no background timer. Loading or inspecting it calculates the elapsed production. Archiving freezes production, visits, boosts and recorded time until resume. Archiving the current village starts a fresh one. A permanent deletion asks for confirmation and removes that UUID's history too.

```js
const s = lemonDebug.saves
const id = s.id
await s.list()
await s.replay(id)
```

| Console command | Result |
| --- | --- |
| `await s.newGame('Harbour')` | Start from $0 with a new UUID and keep the previous file |
| `await s.load(id)` | Select a saved village or resume an archive |
| `await s.archive(id)` | Freeze that village at its current state |
| `await s.delete(id)` | Confirm permanent removal of the selected file |
| `await s.state(id)` | Read a detached copy of the current simulation |
| `await s.stats(id)` | Get lifetime measurements and a `vaults` array with one row per level |
| `await s.history(id, { action: 'demolish' })` | Inspect demolished shops, lost perks, cash and income changes |
| `await s.at(id, 10)` | Get state immediately after the tenth recorded action. Index 0 is the initial village |
| `await s.atTime(id, 60000)` | Get state one minute into the running game clock |
| `await s.replay(id, { vault: 3 })` | Open the time-lapse at Vault 3 |
| `await s.replay(id, { index: 10 })` | Watch from a specific decision found in `history()` |
| `await s.leaderboard('peakRate', { vault: 2 })` | Rank all villages that reached Vault 2 by their best production there |
| `await s.leaderboard('elapsedMs', { vault: 1, ascending: true, completedOnly: true })` | Compare completed Vault 1 times, fastest first |
| `s.legacy()` and `s.deleteLegacy(key)` | List incompatible local-storage files and confirm removal of one exact key |

- `list()` gives a quick summary as of each file's last save. `stats()`, `state()`, `history()` and `replay()` default to the current UUID. The leaderboard includes archives. Omit the Vault filter for whole-run totals.
- `rate` measures current sales per second and `autoRate` measures the portion with automatic collection. `averageBankedRate` measures actual dollars banked per second of running time, including offline time. `earned` counts actual deposits, `spent` includes Vault fees, and `overflow` counts automatic sales missed at capacity. The completed Vault record includes the balance before its fee as `exitBalance`. Peaks include cash, production, crew production, shop count, shop level and employees. `counts` breaks shops down by design.
- `elapsedMs = activeMs + passiveMs`. A visible game is active for up to 60 seconds after opening, returning or using the mouse, touchscreen or keyboard. Idle time beyond that, time away and time watching a replay count as passive. Archived intervals count toward neither. This is an estimate of attention.
- History filters accept `action`, `kind`, `vault`, `from` and `to`. Times are elapsed milliseconds. Action names are `build`, `place`, `invest`, `upgrade-vault`, `hire`, `toggle`, `collect`, `demolish`, `rush` and `rush-win`. A Vault upgrade belongs to the level it ends. A query row includes the affected site's before and after states, expenditure, deposited money, balance and change in production.
- Replay reconstructs the village from timed decisions and actual rolls. It captures the effects of Rush Hour, without recording screen video, camera moves or individual arcade taps. Scrub, step one action at a time, choose 0.25× to 86,400× or turn off **Skip waits** for continuous playback. **Exit replay** or **Escape** returns to the live village. Replaying never rewrites a run.
- The [journal](game/journal.js) stores time differences, action codes, plot coordinates and perk flags in binary pages of 256 actions. `historyBytes` measures the encoded actions alone. The current snapshot stores dollar values as decimal strings. [Vault records](game/records.js) can be read individually without replaying earlier levels.
- Only version 5 files load. The old `lemon-bay-company-v4` file remains untouched unless you confirm deletion. Saves stay local. A different browser, address or port has separate data. Clearing site data removes these files. If persistent storage is unavailable, play lasts for the current session.

## Building perks

Open a business to see its **Perks**. [Try the live example](http://127.0.0.1:4175/?preview=perks) in a temporary village. The Coffee Shop has a permanent 25× multiplier, a 10× Rush Hour countdown, Lunch Rush with the Pizza Shop and Industrial Supply from the Supermarket. Move it away to see what it keeps.

Each paid build rolls independently for Legendary and each eligible neighbourhood perk. A shop can own several perks or none. Moving, upgrading and reloading never reroll them. A shared benefit lasts only while the layout qualifies. Winning a visitor mini-game adds a timed perk to that specific shop.

Nine perks cover the game, including Legendary and Rush Hour. A replacement paid building gets fresh rolls. The number of paid placements still counts toward Legendary odds.

### Legendary

Check the multiplier on the building or in **Vault**. A 100× Lemonade Stand earns $100 every three seconds and holds $500 at level 1. Upgrades, moves, hiring and offline sales keep that multiplier. A neighbourhood perk can also speed up sales. **Demolishing the shop permanently destroys its bonus.**

| Design | Base chance on paid builds 1–10 | Chance of 100× |
| --- | ---: | ---: |
| Lemonade Stand | 5% | 0.05% |
| Newspaper Stall | 4.5% | 0.045% |
| Pizza Shop | 4% | 0.04% |
| Coffee Shop | 3.5% | 0.035% |
| Supermarket | 1.5% | 0.015% |
| Factory | 0.5% | 0.005% |
| Corporate Tower | 0.1% | 0.001% |

Of the shops that turn legendary, **90% earn 10×**, **9% earn 25×** and **1% earn 100×**. That makes a 100× result a 1 in 2,000 chance on an early paid stand and 1 in 100,000 on an early tower. The 100× cap applies to the permanent roll. Temporary event bonuses can still multiply the payout.

The table uses normal odds before nearby bonuses. The free stand’s **Lucky Lemon** perk increases nearby odds by 50%. For example, the next paid stand goes from **5% to 7.5%**. Moving an existing shop into range never gives it another roll.

Each design has its own lifetime count. After 10, 20, 30 and 40 paid builds of that design its chance halves, then stays at one sixteenth of its starting rate. Demolition never resets this count. Free stands start ordinary and use no roll.

### How many legendaries fit in a village?

The 44×44 field holds at most **195 shops plus Town Hall**. The [balance tests](tests/legendary-balance.test.mjs) calculate each layout’s distribution from its individual placements, including Lucky Lemon where it applies. They assume normal luck, a fixed build order and no demolition.

| Layout | Expected legendaries | Chance of 1–3 | Chance of at least one 100× |
| --- | ---: | ---: | ---: |
| 66 mixed shops on suggested plots | 1.91 | 73.5% | 1.90% |
| 66 stands on suggested plots | 1.13 | 65.9% | 1.12% |
| 98 mixed shops after filling gaps | 2.57 | 67.2% | 2.54% |
| 195 tightly packed stands | 1.54 | 72.3% | 1.53% |
| 64 tightly packed towers | 0.02 | 2.0% | 0.02% |

Cycling through the seven designs reaches 66 shops before a design no longer fits. Skipping designs that need too much room adds another 32 shops. A mixed village gets more chances at full odds because buying one design leaves the others’ odds alone. One to three is a target. A village can roll zero or more than three.

### Neighbour perks

For pairs and rows, one shop must own the perk. The other participants share the bonus without acquiring it. Place matching businesses up to **five tiles apart**, measured between the nearest edges of their plots. Diagonal gaps use straight-line distance. For Lemonade Row, one stand needs to reach the other two.

| Perk | Required neighbours | Chance per paid building | Effect |
| --- | --- | --- | --- |
| Lemonade Row | 3 Lemonade Stands | Stand 40% | 50% faster sales |
| Lunch Rush | Pizza + Coffee, or a perk owner near a Factory or Tower | Pizza 35%, Coffee 25% | 25% faster sales for the food pair. Nearby Factories and Towers get the boost from an owner even without a pair |
| Morning Edition | Newspaper Stall + Corporate Tower | Newspaper 40%, Tower 15% | 15% off upgrades |
| Local Supply | Factory + Supermarket | Factory 20%, Supermarket 30% | 20% more per sale |
| Industrial Supply | Supplier near another shop | Factory 30%, Supermarket 20% | 10% off construction and upgrades for neighbouring shops |
| Corporate Sponsorship | Tower near different non-Tower businesses | Guaranteed on every Tower | Tower sales multiply by 1.31 per different type. Each neighbour receives its strongest nearby Tower multiplier once |
| Lucky Lemon | Free stand + new paid build | Guaranteed on the free stand only | 50% higher legendary chance |

The neighbourhood perk chances stay fixed. Lucky Lemon and the repeat purchase penalty only affect Legendary. If a Factory already has Local Supply, a Supermarket placed beside it gets the bonus immediately. Beside an ordinary Factory, the same placement has a 30% chance to unlock it.

All six non-Tower types give a Tower and its neighbours about 5.05× sales. Duplicate types add no extra multiplier. Each neighbourhood perk applies once per business, even with several partners. Different perks can stack. A full shop still helps its neighbours. For example, a level 1 legendary 25× Supermarket earns $90,000 per sale on its own or $108,000 beside a Factory when either owns Local Supply. Its $360,000 capacity stays the same.

Perk icons stay hidden during ordinary play. Inspect a perk in a business panel or use **Show range** during placement to highlight the relevant neighbours. Bonuses, collection coins and Rush Hour alerts stay active.

**Lucky Lemon belongs to one stand.** Moving that stand moves its area of influence. Demolishing it removes the perk without passing it to another stand. If you have no stands left, the next free stand gets the perk.

Use **Show range** during placement to see the boundary. Active neighbours show the bonus they provide. **At risk** marks neighbours that would lose a benefit. The demolition dialog names the affected shops and perks before you confirm. Discounted prices round up to whole dollars per level. Choose **Move instead** to try another plot before giving up a benefit.

Tap a business to see its partners and sale interval, or open **Vault** for a list. Moving or removing a partner keeps work already done toward the next sale. The remaining work runs at the new speed, including while you’re away.

## Rush Hour

After you open your first business, watch the west road. A horse-drawn coach arrives in **3–5 minutes** and parks on the grass outside the building grid. Coaches take turns stopping in the [middle](http://127.0.0.1:4175/?preview=rush#trail), at the [near end](http://127.0.0.1:4175/?preview=rush&bay=near#trail) and at the [far end](http://127.0.0.1:4175/?preview=rush&bay=far#trail) of the [meadow](http://127.0.0.1:4175/?preview=rush&trip=empty#trail). Iris, Sol and Puck step down and walk around town while Reed waits with the horse. The **Visitors arriving** alert lets you **Follow the coach** for a closer look. Visitors leave quietly.

Each visit gives **one shop one chance**. Tap the red alarm clock above the roof or choose **Play Rush Hour** in the shop panel. If the shop is out of view, use the Rush Hour button to find it. The offer lasts 110 seconds.

**Score 2,000 points in 20 seconds.** The first move starts the clock. The line under your streak shows the time left to keep it going. Get four scoring hits in a row for **1.5× points** and eight for **2×**. A wrong move breaks the streak and costs a second. In Market Pairs, a mismatch involving an unseen crate leaves the streak timer running without a penalty. The entire attempt, including time spent reading the instructions, is limited to 75 seconds.

The instant you reach 2,000, that shop gets **at least 10× sales and till capacity for 10 minutes**. Every 200 more points adds 1×, up to 100×. For example, 3,000 earns 15×. The timer starts at 2,000 points. If two rewards overlap at one shop, the higher multiplier applies until it expires. Closing or reloading before you qualify spends your chance. A stray tap outside the board during play is harmless. After the round, choose **Practice** to beat your best score in the same dialog. Practice rounds give no shop bonus.

The [green lightning badge](http://127.0.0.1:4175/?preview=perks#town) and the Rush Hour row in **Perks** count down. Sales already made keep their value. An employee still banks each sale automatically. On manual collection the till can fill up, so keep collecting. When the bonus ends, cash above normal capacity goes to the Vault as space permits. Any remainder stays in the shop. The boost works at every level and stacks with Legendary and neighbourhood perks. Your permanent level stays the same.

| Shop | Play in a temporary village | How to score |
| --- | --- | --- |
| Lemonade Stand | [Citrus Splash](http://127.0.0.1:4175/?preview=rush&shop=press&play=1#press) | Tap two or more of the requested fruit touching along their edges. Bigger groups score more. |
| Newspaper Stall | [Paper Round](http://127.0.0.1:4175/?preview=rush&shop=news&play=1#news) | Deliver to the red flag among six houses. Dodge blue decoys. The flags change faster as you score. Quick deliveries earn extra points. |
| Pizza Shop | [Pizza Parade](http://127.0.0.1:4175/?preview=rush&shop=pizza&play=1#pizza) | Read each ticket left to right. Score on every topping and earn extra for finishing an order. Tickets grow from four to six toppings. |
| Coffee Shop | [Perfect Pour](http://127.0.0.1:4175/?preview=rush&shop=coffee&play=1#coffee) | Hold and release, or tap to start and tap to stop. Aim for the centre of the green band. Each success narrows the band and speeds up the flow. |
| Supermarket | [Market Pairs](http://127.0.0.1:4175/?preview=rush&shop=market&play=1#market) | Match groceries and clear shelves for extra points. A dot marks a crate you’ve seen. Mismatching two known crates costs a second. |
| Factory | [Crate Crane](http://127.0.0.1:4175/?preview=rush&shop=factory&play=1#factory) | Drop each crate onto the top of the stack. Aim for the centre for extra points. The crane changes pace on each swing. |
| Corporate Tower | [Express Lift](http://127.0.0.1:4175/?preview=rush&shop=tower&play=1#tower) | Tap floors 1 to 12, then 12 to 1. Each cleared panel earns a bonus and reshuffles. |

Tap or click a target, or use the arrow keys and **Space** or **Enter**. **1–6** deliver to houses in reading order. **1–4** add pizza toppings from left to right. Hold **Space** or **Enter** to pour coffee and release to stop.

Later visits are **5 minutes apart**. The coach rotates through individual shop locations, including duplicates. If the lineup stays the same, each business gets a turn before any repeats. A move keeps the offer with the original business. Demolition cancels it. Visits missed while away don't pile up.

## Meet the residents

[Moss](http://127.0.0.1:4175/#moss), [June](http://127.0.0.1:4175/#june) and [Kit](http://127.0.0.1:4175/#kit) start out walking around the square and visiting Town Hall. As you build, neighbours take different routes past one, two or three shops in a row. They pause out on the street and leave the counters free. If the Town Hall entrance is blocked, they keep walking between accessible shops.

More neighbours move in as you build. The village starts with three, has seven with eight shops, and stops at nine. These counts exclude employees.

Fern, Wren, Otis, Nell, Jasper and Bay join them as the village grows. Look for Wren’s yellow raincoat, Fern’s flowers and Nell’s straw hat. Tap Otis to see his salute, Jasper to see him adjust his glasses or Bay for a two-handed wave.

Open the [fitting room](http://127.0.0.1:4175/atelier/wardrobe.html) to try all seven uniforms on the nine villagers or browse 80 employee looks. Drag to turn or tilt the model, or focus it and use the arrow keys. **Greet**, **Walk** and **Spin** show the outfit in motion. The preview uses the game’s models and runs independently of your saved village.

Every employee has a permanent workplace and their own pace. The Crew portrait shows their actual outfit. At a lemonade stand the server works the press, carries the filled glass to the side table, wipes the counter, rings the bell and sets out a fresh glass. Villagers follow their own routes regardless of who’s working. Watch for a raised newspaper, a pizza peel, a heart in the coffee, fruit rolling into the grocer’s scoop, a miller on the stairs and a clerk raising the mailbox flag.

Between tasks, employees occasionally walk to Town Hall with a pouch, tip coins into the window and return empty-handed. They wait their turn and skip the trip if there’s no clear path. Sales go straight to your balance while automation is on, even when the employee is walking or the game is closed. Pausing automation stops deposits immediately. Someone on a walk finishes it and returns to their shop.

Tap a person to follow them or choose the target beside a hired worker in **Crew**. Someone with free hands can wave. A worker holding a load can glance your way. Zoom in to see their hands and expressions. Intervening roofs fade as the camera follows. Drag the ground to leave the follow camera or press **H** or **Escape** to return to town.

## Try a preview

These playable villages keep all changes in memory and never open the saved company. Reload to reset them. Choose **Play your village** to return to your save.

- [Rush Hour](http://127.0.0.1:4175/?preview=rush) opens with a clock ready to tap. [Ride in with the visitors](http://127.0.0.1:4175/?preview=rush&trip=arrive&bay=near#coach), [follow Iris on foot](http://127.0.0.1:4175/?preview=rush#iris), [watch them board for home](http://127.0.0.1:4175/?preview=rush&trip=return#coach) or [try manual collection](http://127.0.0.1:4175/?preview=rush&manual#press).
- [100× Corporate Tower](http://127.0.0.1:4175/?preview=legendary&shop=tower#tower) starts with one $22 million sale ready to collect. Tap the tower to bank it, hire a clerk or try an upgrade.
- [Legendary village](http://127.0.0.1:4175/?preview=legendary#press-2) opens on a 100× stand with a 10× coffee shop and 25× newspaper stall nearby. New purchases get **20× luck** by default. Try a paid stand for a guaranteed legendary, [normal odds](http://127.0.0.1:4175/?preview=legendary&luck=1) or [1,000× luck](http://127.0.0.1:4175/?preview=legendary&luck=1000) for a guaranteed first legendary tower. Only this preview reads `luck`. The boost changes the chance of a legendary, leaving the 10×, 25× and 100× split intact.
- [All seven neighbourhood perks](http://127.0.0.1:4175/?preview=combos) shows nine staffed businesses. Open the first stand and inspect Lucky Lemon in **Perks**, then switch to Lemonade Row. Move the Coffee Shop away from the Pizza Shop and use **Undo** to restore Lunch Rush. Compare the same village with [percentage labels](http://127.0.0.1:4175/?preview=combos&labels=numbers).
- [All seven businesses](http://127.0.0.1:4175/?preview=businesses) includes a second lemonade stand to try hiring and upgrading independently.
- [Full shops](http://127.0.0.1:4175/?preview=full#press) starts with every shop ready for collection.
- [Working village](http://127.0.0.1:4175/?preview=crew) has an employee at every business. [Follow Pip](http://127.0.0.1:4175/?preview=crew#crew/press-1) for a close look at the lemonade stand.
- [Walk with Kit](http://127.0.0.1:4175/?preview=crew#kit) to follow a villager past several shops. Zoom out a few steps to see the surrounding streets.
- [Three stands side by side](http://127.0.0.1:4175/?preview=street) shows three lemonade servers at work and their routes to Town Hall.

## Compare building designs

The businesses use the village’s [Sketchbook](http://127.0.0.1:4175/atelier/#FFFFF) models and construction kit. The [timber walls](game/objects/cladding.js) turn under at the base, with deep openings for lit windows, doors and serving counters. The [roof](game/objects/roof.js) folds over the ridge in one piece. The pizza shop uses the bakery’s arched oven and moving peel. The supermarket borrows the farm’s produce baskets, barrow and sliding doors. The water-powered factory uses the mill, including its wheel and elevated landing.

The [roof palette](game/objects/timberline.js) leaves green to the forest. Terracotta and oxide roofs stand out against the leaves. The blue-grey mill and hall roofs echo the shoreline rocks. The stand keeps the only yellow canopy, with light following the folds of its canvas.

The [gallery](http://127.0.0.1:4175/atelier/) preserves the original stand, mill, farm, bakery and hall across six collections, with their own display workers and simulation. It never reads or writes your save. Use **↔ AEBCC** to switch to [the original mix](http://127.0.0.1:4175/atelier/#AEBCC) at the same zoom and angle. Pause first to compare the same moment.

With **Village** selected, press **A–F** to change the whole collection. Focus a building with **1–5** and the letters change only that building. Drag to pan, scroll or pinch to zoom, or press its number again to reset the camera. Press **0** to see the group and **Esc** for the lineup. The address keeps your mix in stand, mill, farm, bakery and hall order.

[Play with an alternate stand and hall](http://127.0.0.1:4175/?mix=AEBCC#town) in your saved village. Only these two designs use the [gallery mix](atelier/sets.js) in the live game.

## Camera

Drag open ground to pan. Scroll over a landmark or pinch to zoom toward it. Tap a grass cell to select it. The hand button locks panning. Tap the crest to frame the village, or use the target in a building panel to visit that building. The camera stays at 45° yaw and 48.6° elevation.

| Key | Camera |
| --- | --- |
| 1 | [Overview](http://127.0.0.1:4175/#map) |
| 2 | [Wooded ridge](http://127.0.0.1:4175/#ridge) |
| 3 | [Uphill path](http://127.0.0.1:4175/#trail) |
| 4 | [Meadow](http://127.0.0.1:4175/#field) |
| 5 | [Canopy](http://127.0.0.1:4175/#forest) |
| 6 or H | [Village](http://127.0.0.1:4175/#town) |
| I | Show or hide the interface |
| – or = | Zoom out or in |

Watch the butterflies among the [wildflowers](http://127.0.0.1:4175/#flowers), zoom in on the [oats](http://127.0.0.1:4175/#gold) or look into the [firs](http://127.0.0.1:4175/#firs). On the Coast, **2** visits the [cascade](http://127.0.0.1:4175/?scenery=coast#falls) and **4** visits the [beach](http://127.0.0.1:4175/?scenery=coast#beach).

### Inspect the landscape

These views start at a vertical half-span of 3.5 cells. Scroll or pinch to zoom as far as 1.28 cells. Press **1** to see the whole board again.

- Check the [leaves](http://127.0.0.1:4175/#leaves), [thicket](http://127.0.0.1:4175/#thicket), [treeline](http://127.0.0.1:4175/#treeline), [three-cell grass border](http://127.0.0.1:4175/#verge) and [rocky trail](http://127.0.0.1:4175/#trailhead).
- Follow the water from the [spring](http://127.0.0.1:4175/?scenery=coast#spring) over the [first drop](http://127.0.0.1:4175/?scenery=coast#upper) to the [bank](http://127.0.0.1:4175/?scenery=coast#bank), [middle fall](http://127.0.0.1:4175/?scenery=coast#curtain), [bend](http://127.0.0.1:4175/?scenery=coast#bend) and [plunge pool](http://127.0.0.1:4175/?scenery=coast#plunge).
- Inspect the [shoreline](http://127.0.0.1:4175/?scenery=coast#coast) and [beach boulders](http://127.0.0.1:4175/?scenery=coast#cove) as the tide moves.

## Editing the game

[game/rush.js](game/rush.js) sets the timetable, single attempt and reward. [scenery/road.js](scenery/road.js) defines the same bends for the ground, wheel tracks and [coach](game/objects/coach.js). [game/visitors.js](game/visitors.js) uses the village's walking routes and reserves time to return. [game/arcade/games.js](game/arcade/games.js) holds each shop's rules. They share one clock, [input handler](game/arcade/input.js), dialog and set of vector illustrations, loaded on demand. The [round tests](tests/arcade.test.mjs), [control tests](tests/arcade-input.test.mjs), [coach tests](tests/coach.test.mjs) and [save tests](tests/rush.test.mjs) cover all seven games, the journey and the exact end of a boost.

The design borrows the small-code constraint from [JS1024](https://js1024.fun/) and [js13kGames](https://js13kgames.com/2016/rules). Each shop's minified rules, including its hint and any private helper, fit in 1,024 bytes. The shared code and graphics count separately. The short instructions and immediate feedback take inspiration from [Jesper Juul on matching games](https://www.popsci.com/why-candy-crush-so-addictive/) and [The Guardian's interviews on casual play](https://www.theguardian.com/technology/2014/may/21/candy-crush-angry-birds-psychology-compulsive-casual-games-mobile-flappy-birds).

[game/perks.js](game/perks.js) defines the perk rules, drop rates, multipliers, durations and validation. Each saved business stores its owned perks. [game/combos.js](game/combos.js) defines the range and matching rules for pairs and clusters. [tests/perks.test.mjs](tests/perks.test.mjs) covers independent drops, sharing, save validation and expiry. The game derives active neighbours from the current plots. [game/combo-ui.js](game/combo-ui.js) uses those same matches for the roof icons, inspection, placement hints and demolition warnings. [tests/combos.test.mjs](tests/combos.test.mjs) checks the preview against confirmed layouts, charges, earnings and reloads.

[game/economy.js](game/economy.js) defines starting plots, footprints, prices, batch sizes, upgrade rules and managers. [game/company.js](game/company.js) saves player actions and replays elapsed time from the saved clock. The models in [game/objects](game/objects) share a construction kit and are animated by [game/town.js](game/town.js). [game/light.js](game/light.js) uses the landscape sun for the moving shadows. [game/portraits.js](game/portraits.js) renders the shop models at startup and caches each employee portrait when you open the panel.

[game/actors/cast.js](game/actors/cast.js) sets proportions, palette and gait for each resident. [surface.js](game/actors/surface.js) builds a skinned mesh from cross sections in thousandths of a cell. [faces.js](game/actors/faces.js) shapes the head and places the eye marks on its curved surface. The `jaw` and `eyeSpan` settings adjust each face. [hair.js](game/actors/hair.js) builds the hair and headwear. [clothes.js](game/actors/clothes.js) fits the tunics and aprons to the shoulders and moving knees. [gear.js](game/actors/gear.js) builds the packs, pouches and their contents. [limbs.js](game/actors/limbs.js) shapes the rolled sleeves, articulated gloves and boots. [movement.js](game/actors/movement.js) coordinates glances, blinks and greetings with the walking cycle, while [carry.js](game/objects/carry.js) positions the hands for each load. [routes.js](game/routes.js) finds clear paths when the layout changes. [residents.js](game/residents.js) handles visitors and passing traffic. [duty.js](game/actors/duty.js) schedules work, greetings and trips to the vault. Each business has a shift module in [game/actors](game/actors). [appearance.js](game/actors/appearance.js) assigns a stable combination of hairstyle, skin tone, hair colour and facial features to each employee. [styling.js](game/actors/styling.js) fits hair and accessories to the face and [uniform.js](game/actors/uniform.js) adds the clothing for the job. [neighbours.js](game/actors/neighbours.js) sets the population curve, outfits and walking styles.

Run `npm test` with Node.js 24 or newer to check placement, production, persistence, animation and the generated meshes. No package installation is needed.

## Rendering and release

The [WebGL 2 renderer](engine.js) draws only the passes used by Lemon Bay. The [vendor module](vendor/three.module.js) retains the Three.js r160 scene graph, math, geometry and picking subset under its [MIT license](vendor/three.LICENSE). The browser generates the models locally. The local WOFF2 fonts ship with the [Bay Display](vendor/fonts/lilitaone-OFL.txt) and [Nunito](vendor/fonts/nunito-OFL.txt) notices.

The [scene pass](scenery/render.js) reuses one multisample buffer across three overlapping bands. During a pan, most of the previous landscape stays in the same texture. On forest drags the renderer prepares short strips ahead of the camera, including a margin for the soft edges. It fills exposed edges and returns to the full scene for zoom changes. When the camera settles, fixed building surfaces can join the background. Windblown grass, flowers and butterflies share a live pass. The renderer bounds each patch over its full range of movement and draws only the plants in each visible band. The mill wheel, goods and residents keep moving independently. A close-up still uses the full models. A dry view with no visible animation waits for input or the next production event. The [town upload code](game/pack.js) packs paint, skin and collision data separately so an uploaded mesh can release its source arrays. After a lost graphics context the game rebuilds the world on the same canvas, keeping the company and camera in memory.

The [grain kernel](kernels/grain.wat) runs once for the landscape. Its bytecode is embedded in [raster.js](scenery/raster.js), which uses a [JavaScript fallback](scenery/fallback.js) if WebAssembly is unavailable. After editing the kernel run `node kernels/rebuild.mjs` with WABT 1.0.39 on the path or set `WAT2WASM` to the compiler. Add `--check` to verify the embedded bytes.

The [visibility pass](scenery/core.js) tests a 16 × 16 occupancy map before scanning large groups of instances. Each map takes 32 bytes and lets the renderer skip empty areas.

For a compressed web bundle see [the optional release compiler](ship/README.md). The default village and gallery share modules. Only the gallery and alternate mixes fetch the additional workshop designs. Keep the compiler dependencies and generated bundles out of Git.

## Editing the scenery

The [Glade entry point](scenery/glade.js) shares its planting plan, hills and lighting with the [meadow studies](atelier/meadow/README.md). Change [woods.js](atelier/meadow/woods.js) to move the edge of the forest and [land.js](atelier/meadow/land.js) to adjust the grass and oats. The [study viewer](http://127.0.0.1:4175/atelier/meadow/) uses a temporary village for comparisons.

### Coast and shared settings

Change [scenery/settings.js](scenery/settings.js) and refresh the page. Each unit is one cell. The central 44 × 44 cells are level, with three cells of grass verge along each edge. The camera can see out to ±80 cells, and the ground extends another four cells to cover the edges.

- **Forest density** — `forest.density` sets the baseline spacing. Leave it at `1` and adjust `forest.maxDensity` from `1` (original planting) to `2` (default). Raising the ceiling adds young trees in patches without moving earlier trees. [grove.js](scenery/grove.js) allows up to one extra tree per existing tree where the roots and crowns have room.
- **Trees** — `size` sets crown width, `height` scales the tree and `rotation` offsets its bearing in degrees. [bark.js](scenery/bark.js) defines six trunk profiles with bounds for lean, thickness, fork height and root spread. Change `forest.trunkSeed` to vary the wood and shoots while retaining the same crowns and tree positions. [understory.js](scenery/understory.js) plants small groups of ferns and flowers around them.
- **Leaves** — [canopy.js](scenery/canopy.js) defines eight tree shapes and three low shrubs. Set `forest.leaves` to `0.6` for broader, fewer leaves or `0` to inspect the underlying forms. [forest.js](scenery/forest.js) blends raised leaves into a texture made from the same leaf outlines as you zoom out. Riverbank shrubs have a separate random sequence so tree spacing can change without moving them.
- **Verge** — `height` and `density` adjust the grass fans on the border. [plants.js](scenery/plants.js) models blades, flowers and ferns. [ground.js](scenery/ground.js) supplies the underlying turf and grass pattern at a distance.
- **Beach** — positive Z leads to the water. Adjust `width`, `rockSize`, `rotation` or `speed`. Edit the `landmarks` tuples in [stone.js](scenery/stone.js) to move individual rocks. The second coordinate is distance from the grass.
- **Waterfall** — `x` and `z` locate the plunge pool. Adjust `rotation`, `width` and `height` to reshape the cascade. Set `speed` to `0` to freeze the current, foam and spray while keeping the sea in motion. In [ravine.js](scenery/ravine.js), `steps` sets the length and drop of the spring and three falls. Each pair in `ledges` places the left and right banks relative to a fall. They share the beach granite in [stone.js](scenery/stone.js). [water.js](scenery/water.js) tracks travel time along the channel so highlights accelerate over each lip and slow in the pools. The WebGL 2 renderer reuses the scene depth to show partially submerged stones.
- **Ridge** — [uplands.js](scenery/uplands.js) extends each waterfall step sideways into the hillside. Edit `bends` to curve the contours or `masses` to move groups of exposed granite along them. [ground.js](scenery/ground.js) flattens a small patch beneath each tree on steep slopes.
- **Trail** — tune the entrance with `z`, and the grade and track with `rise` and `width`. The ground, rocks and rails use the same height function.
- **Light** — `x` and `z` set the horizontal sun direction relative to a vertical component of 1. [materials.js](scenery/materials.js) bakes two height maps at load time, one from overhead and one looking along the sunlight. The WebGL 2 renderer in [render.js](scenery/render.js) caches the shaded scenery at each camera position, then draws moving water, buildings and selection highlights before applying the soft finish.

The settings use deterministic seeds. Start with small changes to scales and placement because the clearings, water, and rocks were composed together. All models, relief textures and materials are generated locally. The reference pictures are not loaded by the game.

## Performance console

Run each command separately in DevTools.

- `await lemonDebug.start()` prints one confirmation. Opening the village with `?debug` also starts monitoring.
- `lemonDebug.snapshot()` returns the last second of game frames and the current JS heap without resetting the session.
- `lemonDebug.stop()` returns averages across visible time and the initial, final and sampled peak JS heap. Hidden time is excluded from frame rates. A sleeping village can show zero FPS.

Ready time runs from navigation to the game UI becoming ready. CPU callback time includes driver waits. Its percentage measures the share of visible time spent in the game callback. GPU time comes from sampled WebGL frames. Neither measures device-wide utilization. Heap readings exclude graphics memory and other browser allocations. Unsupported readings show as unavailable, and a pending measurement can show as null.
