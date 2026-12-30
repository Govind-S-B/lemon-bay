# What five placement games suggest for Lemon Bay

**Test whether a player can turn an ordinary shop into the best move on the board.** The examples below document mechanics. The suggested tests are our design hypotheses. None of the sources establishes a right multiplier or drop rate for Lemon Bay.

| Game | Published mechanic | What to test here |
| --- | --- | --- |
| Cascadia | Fox card A scores each fox by the distinct animal types beside it. Another fox can count. [AEG rulebook, p. 11](https://www.alderac.com/wp-content/uploads/2025/02/Cascadia-Rulebook.pdf#page=11) | Count each non-Tower business type once per sponsored Tower. Excluding Towers keeps a pure Tower field at 1×. Show which type is missing. |
| Factorio | The designers identified two common beacon layouts, strengthened the first beacon and made combined transmission scale with the square root of the count. [Wube design notes](https://factorio.com/blog/post/fff-409) | Compare the best mixed plan with a repeatable block and a maximum-Tower field that uses spare strips. If one block dominates, test a gentler curve before adding perks. |
| ISLANDERS | The designers changed scoring range geometry and reversed an increase in late-game platforms after reports that some islands were too easy. [GrizzlyGames, May 7 and 9 updates](https://store.steampowered.com/news/posts/?appgroupname=ISLANDERS&appids=1046030&enddate=1563444054&feed=steam_community_announcements) | Compare four, five and six tiles of reach on the same map. Check whether a single cheap shop serves most of a district without displacing a Tower. |
| Civilization VI | A placement view shows expected yields on candidate tiles and marks unavailable spots. [Firaxis manual, pp. 98–99](https://steamcdn-a.akamaihd.net/steam/apps/289070/manuals/CIV_VI_25TH_ONLINE_MANUAL_ENG.pdf?t=1590082071#page=98) | While dragging a shop, preview the net change in village income per second, including Towers losing a type. Keep any unrolled perks separate. |
| Dorfromantik | Ordinary tile matches score points. Local objectives such as connecting enough fields to a windmill replenish the tile supply. [Toukana’s game description](https://store.steampowered.com/app/1455840/Dorfromantik/) | Use a visible six-type checklist on sponsored Towers. Let players spot the opportunity to complete a set without adding a quest system. |

## Why the last shop matters

At 1.5× per type, the first new type adds **$2,750/s** to a sponsored level-1 Tower. The sixth adds **$20,883/s** before other effects. An ordinary Lemonade Stand can supply that sixth type. Each Tower it reaches with that type missing earns its own increase.

This also rewards **concentration**. Consider two level-1 Towers, six distinct supporting shops, no other effects and a 40% independent Sponsorship chance. Before the drops are known, a Tower with `k` types earns an expected `1 + 0.4 × (1.5^k − 1)` times its base rate.

| Distribution of the six types | Expected combined Tower income | Chance either Tower gains from Sponsorship |
| --- | ---: | ---: |
| Three types at each Tower | $21,450/s | 64% |
| Six types at one Tower, zero at the other | $33,859/s | 40% |

The concentrated arrangement averages **58% more Tower income**, but a single missed drop leaves it with no bonus. This is an isolated comparison with six total Tower–type links. On the actual map, the most valuable placements can reach both Towers. Free moves also let players concentrate shops around a known winner. Compare layouts before rolls and after rearrangement separately.
