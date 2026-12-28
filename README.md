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

Open the [wooded ridge](http://127.0.0.1:4175/#ridge) for a wider view of the terraces between the meadow and the spring.

### Inspect at maximum zoom

These links open the game at 3.5u. Press **1** to see the whole board again.

- Check the [leaves](http://127.0.0.1:4175/#leaves), [treeline](http://127.0.0.1:4175/#treeline), [three-cell grass border](http://127.0.0.1:4175/#verge) and [rocky trail](http://127.0.0.1:4175/#trailhead).
- Follow the water from the [spring](http://127.0.0.1:4175/#spring) over the [first drop](http://127.0.0.1:4175/#upper) to the [bank](http://127.0.0.1:4175/#bank), [middle fall](http://127.0.0.1:4175/#curtain), [bend](http://127.0.0.1:4175/#bend) and [plunge pool](http://127.0.0.1:4175/#plunge).
- Inspect the [shoreline](http://127.0.0.1:4175/#coast) and [beach boulders](http://127.0.0.1:4175/#cove) as the tide moves.

## Editing the scene

Change [scenery/settings.js](scenery/settings.js) and refresh the page. Each unit is one cell. The central 44 × 44 cells are level, with three cells of grass verge along each edge. The camera can see out to ±80 cells, and the ground extends another four cells to cover the edges.

- **Forest** — `size` sets crown width, `height` scales the tree and `rotation` offsets its bearing in degrees. `density` changes spacing. [grove.js](scenery/grove.js) places the oldest trees first and checks how much space each crown occupies in the camera view. [bark.js](scenery/bark.js) forms the trunks, forks and flared roots. [understory.js](scenery/understory.js) plants small groups of ferns and flowers around them.
- **Leaves** — [canopy.js](scenery/canopy.js) defines eight tree shapes and three low shrubs. Set `forest.leaves` to `0.6` for broader, fewer leaves or `0` to inspect the underlying forms. [forest.js](scenery/forest.js) blends raised leaves into a texture made from the same leaf outlines as you zoom out. Riverbank shrubs have a separate random sequence so tree spacing can change without moving them.
- **Verge** — `height` and `density` adjust the grass fans on the border. [plants.js](scenery/plants.js) models blades, flowers and ferns. [ground.js](scenery/ground.js) supplies the underlying turf and grass pattern at a distance.
- **Beach** — positive Z leads to the water. Adjust `width`, `rockSize`, `rotation` or `speed`. Edit the `landmarks` tuples in [stone.js](scenery/stone.js) to move individual rocks. The second coordinate is distance from the grass.
- **Waterfall** — `x` and `z` locate the plunge pool. Adjust `rotation`, `width` and `height` to reshape the cascade. Set `speed` to `0` to freeze the current, foam and spray while keeping the sea in motion. In [ravine.js](scenery/ravine.js), `steps` sets the length and drop of the spring and three falls. Each pair in `ledges` places the left and right banks relative to a fall. They share the beach granite in [stone.js](scenery/stone.js). [water.js](scenery/water.js) tracks travel time along the channel so highlights accelerate over each lip and slow in the pools. The WebGL 2 renderer reuses the scene depth to show partially submerged stones.
- **Ridge** — [uplands.js](scenery/uplands.js) extends each waterfall step sideways into the hillside. Edit `bends` to curve the contours or `masses` to move groups of exposed granite along them. [ground.js](scenery/ground.js) flattens a small patch beneath each tree on steep slopes.
- **Trail** — tune the entrance with `z`, and the grade and track with `rise` and `width`. The ground, rocks and rails use the same height function.
- **Light** — `x` and `z` set the horizontal sun direction relative to a vertical component of 1. [materials.js](scenery/materials.js) bakes two height maps at load time, one from overhead and one looking along the sunlight. The WebGL 2 renderer in [render.js](scenery/render.js) caches the shaded scenery at each camera position, then draws moving water and applies a soft finish before the selection highlight.

The settings use deterministic seeds. Start with small changes to scales and placement because the clearings, water, and rocks were composed together. All models, relief textures and materials are generated locally. The reference pictures are not loaded by the game.
