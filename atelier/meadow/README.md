# Summer Meadow

This isolated WebGL 2 study uses Lemon Bay’s game camera, tree models, lighting and a temporary display village. It leaves the game entry point, scenery and saved village alone. Run `npm start` from the repository root and open the [overview](http://127.0.0.1:4175/atelier/meadow/#map).

## Review

- Open **Summer** to compare seven treatments of the grass. **Coast** shows the existing waterfront. **C** switches between the last two choices at the same position, zoom and time.
- Use **1** for the overview, **2** for the lake, **3** for the meadow, **4** for wildflowers, **5** for golden grass and **6** for the forest edge.
- Drag to pan and pinch or scroll to zoom. Double-click zooms in. Shift and double-click zoom out. The arrow keys and **+** or **−** also work.
- **Space** pauses motion, **H** hides or shows the controls and **Escape** closes the menu or brings the controls back.
- The URL keeps the selected treatment and camera. For a clean still of the landscape alone, open [the lake](http://127.0.0.1:4175/atelier/meadow/?empty&clean&still#lake) or [the hills](http://127.0.0.1:4175/atelier/meadow/?empty&clean&still#field). Tap the scene to restore the toolbar.

## Art controls

Summer combines the fine blades from Zephyr, the seed heads from Wild oats and the taller golden patches from Tussocks. The other studies use broad leaf fans, painted strokes or soft tufted grass. The default lake uses the matte wash in `waters/loch.js`. For comparisons, `?water=alpine` gives the shallows a greener tint and `?water=mirror` uses a projection of the surrounding trees and rocks. The earlier water and low terrain are available at `?first`.

`land.js` holds the shoreline, grass colours and planting masks. The bank, underwater terrain, stones and water mesh sample one distance field. `downs.js` defines the long sloping ridges outside the flat 44 × 44 board. To isolate layers, use `downs=0`, `headlands=0`, `firs=0`, `sway=0`, `wings=0` or `fish=0` in the query.

Run `node --test atelier/meadow/meadow.test.mjs` for the study checks and `npm test` for the main suite.
