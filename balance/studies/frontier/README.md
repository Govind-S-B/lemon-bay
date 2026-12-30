# Fixed layouts chosen before perk rolls

Each row of [layouts.json](layouts.json) gives a complete purchase order, starting with the free stand. Move Town Hall to `[-20,-20]` first. Shops never move after construction. These are strong examples from a search, without a guarantee of global optimality.

Run `node export.mjs --check` here to replay all purchases in the current game engine and print the coverage distributions. To rebuild the layouts, run `./run.sh` with Node and a C++17 compiler. The search runs on one CPU thread and uses fixed seeds. The saved run attempted 551.56 million iterations, including repeated states and rejected moves. It produced 14 layouts for the main study. Different compilers or math libraries may change close annealing decisions.

## What the search optimizes

The search estimates earnings in units of a level-one tower. For a tower within five tiles of *d* distinct other business types, *p* pizza shops and *c* coffee shops, the estimated contribution is

```text
(0.6 + 0.4 × 1.5^d) × (1 + 0.25 × (1 − 0.65^p × 0.75^c)).
```

Independent ownership of Sponsorship and Lunch Rush makes the two expected factors multiply. Lunch Rush applies once even with multiple providers. The distance is the shortest straight line between the edges of the two footprints. Each non-tower contributes its ordinary production. The search leaves Legendary, secondary shop bonuses, upgrade and construction costs, and events to the main simulator. Use that simulation for the actual earnings comparison.

[search.cpp](search.cpp) starts with nine horizontal bands and uses simulated annealing to swap, shift and repack sections. A second pass varies the tower count. [refine.cpp](refine.cpp) removes the bands and tries two-dimensional moves including pushing groups, reversing blocks, and changing support shops. The densest 64-tower case receives extra starts because the supporting shops must fit into very narrow gaps.

## Why 64 towers exclude factories

Number the map cells from 0 to 43 on both axes. Mark every intersection of the eight coordinates 4, 9, 14, 19, 24, 29, 34 and 39. Every legal 5×5 square covers exactly one of those 64 marked cells. The corner hall covers none. A 64-tower layout therefore cannot contain a factory, which also requires a 5×5 footprint. Smaller shops can still fit. This is why an all-tower control and a 64-tower control with supporting businesses answer different questions.

## Reading the coverage distribution

For example, the 47-tower plan has seven Lemonade Stands, nine Newspaper Stalls, eight Pizza Shops, seven Coffee Shops, six Supermarkets and five Factories. Forty-six towers can see all six other kinds and the last can see five. Each tower still has to roll Sponsorship independently. The 46-tower plan reaches every kind from every tower, and the 64-tower plan fits 22 supporting businesses.
