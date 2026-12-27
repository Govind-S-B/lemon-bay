# Coastal Grove

Start the local server with `python3 serve.py` and open [the scene](http://127.0.0.1:4175/). The included copy of Three.js r160 runs offline. The server binds to loopback. Use an HTTP URL so the browser can load the modules.

Drag to pan. Scroll over a landmark to zoom toward it. Click a grass cell to select it. The camera stays at 45° yaw and 48.6° elevation.

| Key | Camera |
| --- | --- |
| 1 | [Overview](http://127.0.0.1:4175/#map) |
| 2 | [Cascade](http://127.0.0.1:4175/#falls) |
| 3 | [Uphill path](http://127.0.0.1:4175/#trail) |
| 4 | [Shore](http://127.0.0.1:4175/#beach) |
| 5 | [Canopy](http://127.0.0.1:4175/#forest) |

### Inspect at maximum zoom

These links open the game at 3.5u. Press **1** to see the whole board again.

- Check the [leaves](http://127.0.0.1:4175/#leaves), [treeline](http://127.0.0.1:4175/#treeline), [three-cell grass border](http://127.0.0.1:4175/#verge) and [rocky trail](http://127.0.0.1:4175/#trailhead).
- Follow the water from the [spring](http://127.0.0.1:4175/#spring) over the [first drop](http://127.0.0.1:4175/#upper) to the [bank](http://127.0.0.1:4175/#bank), [middle fall](http://127.0.0.1:4175/#curtain), [bend](http://127.0.0.1:4175/#bend) and [plunge pool](http://127.0.0.1:4175/#plunge).
- Inspect the [shoreline](http://127.0.0.1:4175/#coast) and [beach boulders](http://127.0.0.1:4175/#cove) as the tide moves.

## Editing the scene

Change [scenery/settings.js](scenery/settings.js) and refresh the page. Each unit is one cell. The central 44 × 44 cells are level, with three cells of grass verge along each edge. The camera can see out to ±80 cells, and the ground extends another four cells to cover the edges.

- **Forest** — `size` scales crown width, `height` scales the tree, `density` adjusts spacing and `rotation` offsets the bearing of each tree in degrees. [forest.js](scenery/forest.js) builds nine branch arrangements, shades the folds and overlapping leaves, and switches between three levels of leaf detail as the camera moves.
- **Verge** — `height` and `density` adjust the grass fans on the border. [plants.js](scenery/plants.js) models blades, flowers and ferns. [ground.js](scenery/ground.js) supplies the underlying turf and grass pattern at a distance.
- **Beach** — positive Z leads to the water. Adjust `width`, `rockSize`, `rotation` or `speed`. Edit the `landmarks` tuples in [stone.js](scenery/stone.js) to move individual rocks. The second coordinate is distance from the grass.
- **Waterfall** — `x` and `z` locate the pool. Use `rotation`, `width`, `height` and `speed` to change the orientation, scale and flow. [ravine.js](scenery/ravine.js) defines the spring, channel, ledges and plantings. [stone.js](scenery/stone.js) rounds the individual rock edges and locates the surfaces for roots and vines. [water.js](scenery/water.js) moves highlights along the channel, accelerating them over each drop, and shares the water colours and ripple functions with the sea.
- **Trail** — tune the entrance with `z`, and the grade and track with `rise` and `width`. The ground, rocks and rails use the same height function.
- **Light** — `x` and `z` set the horizontal sun direction relative to a vertical component of 1. [materials.js](scenery/materials.js) bakes two height maps at load time, one from overhead and one looking along the sunlight. The WebGL 2 renderer in [render.js](scenery/render.js) caches the shaded scenery at each camera position, then draws moving water and applies a soft finish before the selection highlight.

The settings use deterministic seeds. Start with small changes to scales and placement because the clearings, water, and rocks were composed together. All models, relief textures and materials are generated locally. The reference pictures are not loaded by the game.
