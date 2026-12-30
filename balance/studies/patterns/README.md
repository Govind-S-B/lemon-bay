# Layouts you can build by hand

Run `node balance/studies/patterns/build.mjs` from the project root to regenerate [layouts.json](layouts.json). Each site passes the game's build action with Town Hall moved to the upper-left corner at `[-20,-20]`. The generator checks the five-tile range between plot edges, including diagonals. All patterns are fixed before any rolls. They are examples, with no claim to optimality.

## Start with four towers

Put four touching Towers in a square. Place a pair of businesses along each of three sides, with the gap between the two businesses aligned exactly with the seam between Towers. That keeps even the opposite Towers within five tiles.

Each character below is one tile of the **17 × 15** hub. The lines mark the seams and take up no space. L is Lemonade, N Newspaper, P Pizza, C Coffee, M Supermarket, F Factory and T Tower.

```text
...TTTTT|TTTTT....
...TTTTT|TTTTTPPPP
LLLTTTTT|TTTTTPPPP
LLLTTTTT|TTTTTPPPP
LLLTTTTT|TTTTTPPPP
--------+---------
NNNTTTTT|TTTTTMMMM
NNNTTTTT|TTTTTMMMM
NNNTTTTT|TTTTTMMMM
...TTTTT|TTTTTMMMM
...TTTTT|TTTTT....
...FFFFF|CCCC.....
...FFFFF|CCCC.....
...FFFFF|CCCC.....
...FFFFF|CCCC.....
...FFFFF|.........
```

The original nine-shop courtyard works on **15 × 15** with columns 5, 4, 5 tiles wide and three rows of 5. Align Pizza and Supermarket to the inner edge of their rows. Put Newspaper against Coffee. Each Tower reaches all five types. The four Towers all rolling Sponsorship and at least one food shop rolling Lunch Rush has probability `0.4⁴ × (1 − 0.65 × 0.75) = 1.312%`. That is one particular combination of rolls.

## Scale to 44 × 44

**Mirrored high streets** use 46 Towers. Pack these strips from the left, one character per business. H is Town Hall. Leave any spare space at the right edge.

```text
HTTTTTTTT        5 tiles, Hall at top
NTCLNPMCNLPM     5 tiles, align bottoms
TMFTTTFTT        5 tiles, align tops
LTTTTTTTT        5 tiles, align bottoms
PPPCNLPMPLCN     4 tiles, align tops
```

Reflect the first four strips across the horizontal middle of the board, turning H into a Pizza Shop. That puts 39 Towers within reach of all six types and five more within reach of five.

**Four mirrored districts** repeat one 20 × 20 quarter in four corners and fill the central four-tile cross. The quarter is a grid of five-tile cells. Mirror the corner Tower too, then replace just the upper-left one with Town Hall.

```text
TMTT
CLNT
TTFT
TTTT
```

**Nine blocks** repeat the four-Tower square three times across, then three times down. Share the side pairs between squares. Reverse the Lemonade/Newspaper and Pizza/Supermarket lanes in the middle band. Fit Factories and Coffee Shops along the seams. The two versions fit two or four extra Towers between blocks. Every Tower reaches six distinct types.

## Geometry check

The last column counts only expected Tower production in ordinary Tower units. It uses 40% Sponsorship at 1.5× per distinct nearby type and a single 25% Lunch Rush boost if any nearby Pizza or Coffee rolls it. It excludes Legendary, temporary events and supporting businesses. See the main simulation for total income and outcome distributions.

| Layout ID | Area tested | Towers | Towers reaching six types | Expected Tower units |
|---|---|---:|---:|---:|
| pattern-first | 14 × 9 | 1 | 1 | 5.82 |
| pattern-two | 14 × 9 | 2 | 0 | 2.00 |
| pattern-court | 15 × 15 | 4 | 0 | 16.41 |
| pattern-hub | 17 × 15 | 4 | 4 | 23.27 |
| pattern-nine | 15 × 15 or 17 × 15 | 9 | 0 | 9.00 |
| pattern-blocks | 44 × 44 | 38 | 38 | 224.54 |
| pattern-plus | 44 × 44 | 40 | 40 | 241.80 |
| pattern-mirror | 44 × 44 | 43 | 40 | 243.96 |
| pattern-rows | 44 × 44 | 46 | 39 | 258.67 |

The small rectangles sit inside the field with Town Hall outside each rectangle. A five-tile lattice gives the pure Tower ceiling on each rectangle. Each five-tile square occupies a distinct lattice point, so 14 × 9 fits at most two Towers and both 15 × 15 and 17 × 15 fit at most nine.
