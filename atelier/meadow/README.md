# Meadow studies

Glade is the default landscape in [Lemon Bay](http://127.0.0.1:4175/#map). This viewer uses the same scenery with a temporary display village. Your saved village stays untouched. Run `npm start` from the repository root and open [Glade](http://127.0.0.1:4175/atelier/meadow/?style=glade#map).

Glade puts the village in a forest clearing. Oaks and firs cover the upper left, upper right and lower right. The meadow sweeps from the lower-left hill around the bottom point of the village. Wildflowers spill down the shaded slope, with a second patch of golden oats near the stones. In this study the terrain continues through the former lake and the water, bank and fish are omitted.

## Review

- Press **C** in Glade to compare with [Summer](http://127.0.0.1:4175/atelier/meadow/?style=summer#map) at the same camera position and zoom. After choosing another study from the menu, **C** switches between your last two choices. **Coast** shows the existing waterfront.
- Use **1** for the overview, **2** for the [wooded ridge](http://127.0.0.1:4175/atelier/meadow/?style=glade#ridge) in Glade or the lake in Summer, **3** for the meadow, **4** for wildflowers, **5** for golden grass and **6** for the forest edge.
- Drag to pan and pinch or scroll to zoom. Double-click zooms in. Shift and double-click zoom out. The arrow keys and **+** or **−** also work.
- **Space** pauses motion, **H** hides or shows the controls and **Escape** closes the menu or brings the controls back.
- The URL keeps the selected treatment and camera. For a clean still of the landscape alone, open [the lake](http://127.0.0.1:4175/atelier/meadow/?empty&clean&still#lake) or [the hills](http://127.0.0.1:4175/atelier/meadow/?empty&clean&still#field). Tap the scene to restore the toolbar.

## Art controls

Glade and Summer combine the fine blades from Zephyr, the seed heads from Wild oats and the taller golden patches from Tussocks. In Glade, `woods.js` shapes the tree line, groups the firs and cools the greens deeper in the forest. The same woodland boundary controls the hills, turf, tall grass and tree placement.

Summer uses the matte lake in `waters/loch.js`. For comparisons, `?water=alpine` gives the shallows a greener tint and `?water=mirror` uses a projection of the surrounding trees and rocks. The earlier water and low terrain are available at `?first`. Explicit `style=glade` always selects dry land.

`land.js` holds the shoreline, grass colours and planting masks. The bank, underwater terrain, stones and water mesh sample one distance field. `downs.js` defines the long sloping ridges outside the flat 44 × 44 board. To isolate layers, use `downs=0`, `headlands=0`, `firs=0`, `sway=0`, `wings=0` or `fish=0` in the query.

Run `node --test atelier/meadow/meadow.test.mjs` for the study checks and `npm test` for the main suite.
