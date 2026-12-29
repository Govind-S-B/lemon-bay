# Lemon Bay

Run `python3 serve.py` or `npm start` and open [the village](http://127.0.0.1:4175/#town). The server binds to loopback. The game includes its rendering code and fonts. It can run offline. Use HTTP so the browser can load the modules.

## Meet the residents

Tap a villager in town to follow them. They pause to greet you, then return to their route. Zoom in to watch their hands and expressions. An intervening roof fades while you follow. Drag the ground to leave the follow camera, or press **H** or **Escape** to return to town. You can also use the target beside a hired worker in **Crew**.

[Flint](http://127.0.0.1:4175/#flint) runs the mill from the start. [Moss](http://127.0.0.1:4175/#moss), [June](http://127.0.0.1:4175/#june) and [Kit](http://127.0.0.1:4175/#kit) make their own stops near the shops. The other workers appear once hired. A link to someone who is off the map opens the village.

## Run the village

You start with 1,250 coins, four buildings and one vacant lot. Tap the sign or open **Shop** to preview the bakery. Confirming its placement costs 640 coins. Each building is unique.

| Building | Starting production | What to watch |
| --- | --- | --- |
| [Lemonade Stand](http://127.0.0.1:4175/#stand) | 12 coins every 5 seconds | [Pip](http://127.0.0.1:4175/#pip) balances the drink on a tray while the press squeezes fresh lemons. |
| [Flour Mill](http://127.0.0.1:4175/#mill) | 40 coins every 8 seconds | The millstone turns, a flour sack fills and Flint hoists it onto his shoulder. |
| [Berry Farm](http://127.0.0.1:4175/#farm) | 82 coins every 11 seconds | [Viola](http://127.0.0.1:4175/#viola) carries baskets of ripe strawberries. |
| [Village Bakery](http://127.0.0.1:4175/#bakery) | 168 coins every 15 seconds | A loaf rises in the oven and [Poppy](http://127.0.0.1:4175/#poppy) takes the bread to town. |
| [Town Hall](http://127.0.0.1:4175/#hall) | Holds 4,000 coins | The doorway opens for visitors. Deposits ring the bell and raise the coin stacks. |

- **Collect and invest.** Tap a building or its earnings notification to open the panel. Collect sales, rename it with the pencil or upgrade one or five levels at a time. Every fifth level doubles the production multiplier.
- **Hire and pause.** Open **Crew** to automate deposits. Workers walk to Town Hall and back. Long trips can represent several batches. Greeting someone leaves the production clock running.
- **Make room.** Tap the balance to open Town Hall. Collect outstanding earnings or expand storage. When the treasury fills, further earnings wait at each business.
- **Move and store.** Drag a building onto an empty patch and release. Use **Undo** to put it back. For a preview, choose **Move**, then drag or tap a plot. Green means it fits. Red marks a collision or the edge of the board. Confirm with **Place** or cancel with the cross or Escape. **Pack** pauses a business and returns it to the shop. Placing it again is free and keeps its name, manager, upgrades, earnings and cycle progress. Town Hall stays on the board.

Progress saves locally in this browser at this address. Placed businesses keep producing while you are away. If browser storage is unavailable, the village works for the current session only.

## Compare building designs

[Sketchbook](http://127.0.0.1:4175/atelier/#FFFFF) is the new default village. New villages and the gallery arrange the four trades in a diamond around Town Hall. Their walls follow the two diagonals of the field wherever you place them. Saved villages keep their existing plots. The four buildings borrow the villagers’ broad planes and rounded corners. [Timber walls](game/objects/cladding.js) turn under at the base, with deep openings for the lit windows, bell and serving counter. The [roof](game/objects/roof.js) folds over the ridge in one piece. The bakery’s boards follow the curve of the firebrick oven. Watch the peel carry a loaf through the arch.

At the farm, the field basket fills as berries ripen. Each uncollected batch adds a punnet to the cart, up to four. When Viola comes to collect, the shed doors slide open and she lifts her basket from the cart.

The [roof palette](game/objects/timberline.js) leaves green to the forest. Terracotta red on the bakery and oxide red on the farm stand out against the leaves. The blue-grey mill and hall roofs echo the shoreline rocks. The stand keeps the only yellow canopy, with light following the folds of its canvas.

Use **↔ AEBCC** to switch to [the original mix](http://127.0.0.1:4175/atelier/#AEBCC) at the same zoom and angle. Pause first to compare the same moment. AEBCC combines the Courtyard stand with its citrus tree, the Terraces mill, the Clay farm and the Harbor bakery and hall. The [six collections](http://127.0.0.1:4175/atelier/) show those five in green. The gallery places a separate village beside the forest with all four workers hired. It never reads or writes your save.

With **Village** selected, press **A–F** to change the whole collection. Focus a building with **1–5** and the letters change only that building. Drag to pan, scroll or pinch to zoom, or press its number again to reset the camera. Press **0** to see the group and **Esc** for the lineup. The address keeps your mix in stand, mill, farm, bakery and hall order.

Play [Sketchbook](http://127.0.0.1:4175/#town) or [AEBCC](http://127.0.0.1:4175/?mix=AEBCC#town) with your own layout. Both game links share your progress. Replace `AEBCC` in the second link with any five-letter [gallery mix](atelier/sets.js) to play it. Only the appearance and animations change.

## Camera

Drag open ground to pan. Scroll over a landmark or pinch to zoom toward it. Tap a grass cell to select it. The hand button locks panning. Tap the crest to frame the village, or use the target in a building panel to visit that building. The camera stays at 45° yaw and 48.6° elevation.

| Key | Camera |
| --- | --- |
| 1 | [Overview](http://127.0.0.1:4175/#map) |
| 2 | [Cascade](http://127.0.0.1:4175/#falls) |
| 3 | [Uphill path](http://127.0.0.1:4175/#trail) |
| 4 | [Shore](http://127.0.0.1:4175/#beach) |
| 5 | [Canopy](http://127.0.0.1:4175/#forest) |
| 6 or H | [Village](http://127.0.0.1:4175/#town) |
| I | Show or hide the interface |
| – or = | Zoom out or in |

Open the [wooded ridge](http://127.0.0.1:4175/#ridge) for a wider view of the terraces between the meadow and the spring. The [eastern grove](http://127.0.0.1:4175/#grove) shows how the open forest edge gives way to thicker stands.

### Inspect the landscape

These views start at a vertical half-span of 3.5 cells. Scroll or pinch to zoom as far as 1.28 cells. Press **1** to see the whole board again.

- Check the [leaves](http://127.0.0.1:4175/#leaves), [thicket](http://127.0.0.1:4175/#thicket), [treeline](http://127.0.0.1:4175/#treeline), [three-cell grass border](http://127.0.0.1:4175/#verge) and [rocky trail](http://127.0.0.1:4175/#trailhead).
- Follow the water from the [spring](http://127.0.0.1:4175/#spring) over the [first drop](http://127.0.0.1:4175/#upper) to the [bank](http://127.0.0.1:4175/#bank), [middle fall](http://127.0.0.1:4175/#curtain), [bend](http://127.0.0.1:4175/#bend) and [plunge pool](http://127.0.0.1:4175/#plunge).
- Inspect the [shoreline](http://127.0.0.1:4175/#coast) and [beach boulders](http://127.0.0.1:4175/#cove) as the tide moves.

## Editing the game

[game/economy.js](game/economy.js) defines starting plots, footprints, prices, batch sizes, upgrade rules and managers. [game/company.js](game/company.js) saves player actions and replays elapsed time from the saved clock. The models in [game/objects](game/objects) share a construction kit and are animated by [game/town.js](game/town.js). [game/light.js](game/light.js) uses the landscape sun for the moving shadows. [game/portraits.js](game/portraits.js) renders the models for the shop and management panels at startup.

[game/actors/cast.js](game/actors/cast.js) sets proportions, palette and gait for each resident. [surface.js](game/actors/surface.js) builds a skinned mesh from cross sections in thousandths of a cell. [faces.js](game/actors/faces.js) shapes the head and places the eye marks on its curved surface. The `jaw` and `eyeSpan` settings adjust each face. [hair.js](game/actors/hair.js) builds the hair and headwear. [clothes.js](game/actors/clothes.js) fits the tunics and aprons to the shoulders and moving knees. [gear.js](game/actors/gear.js) builds the packs, pouches and their contents. [limbs.js](game/actors/limbs.js) shapes the rolled sleeves, articulated gloves and boots. [movement.js](game/actors/movement.js) coordinates glances, blinks and greetings with the walking cycle, while [carry.js](game/objects/carry.js) positions the hands for each load. [routes.js](game/routes.js) finds clear paths when the layout changes. [residents.js](game/residents.js) handles deliveries, greetings and passing traffic.

Run `npm test` with Node.js 24 or newer to check placement, production, persistence, animation and the generated meshes. No package installation is needed.

## Rendering and release

The [WebGL 2 renderer](engine.js) draws only the passes used by Lemon Bay. The [vendor module](vendor/three.module.js) retains the Three.js r160 scene graph, math, geometry and picking subset under its [MIT license](vendor/three.LICENSE). The browser generates the models locally. The local WOFF2 fonts ship with the [Bay Display](vendor/fonts/lilitaone-OFL.txt) and [Nunito](vendor/fonts/nunito-OFL.txt) notices.

The [scene pass](scenery/render.js) reuses one multisample buffer across three overlapping bands. During a pan, most of the previous landscape stays in the same texture. On forest drags the renderer prepares short strips ahead of the camera, including a margin for the soft edges. It fills exposed edges and returns to the full scene for zoom changes. When the camera settles, fixed building surfaces can join the background. The mill wheel, production goods, water and residents keep animating in separate passes. A close-up still uses the full models. A dry view with no visible animation waits for input or the next production event. The [town upload code](game/pack.js) packs paint, skin and collision data separately so an uploaded mesh can release its source arrays. After a lost graphics context the game rebuilds the world on the same canvas, keeping the company and camera in memory.

The [grain kernel](kernels/grain.wat) runs once for the landscape. Its bytecode is embedded in [raster.js](scenery/raster.js), which uses a [JavaScript fallback](scenery/fallback.js) if WebAssembly is unavailable. After editing the kernel run `node kernels/rebuild.mjs` with WABT 1.0.39 on the path or set `WAT2WASM` to the compiler. Add `--check` to verify the embedded bytes.

The [visibility pass](scenery/core.js) tests a 16 × 16 occupancy map before scanning large groups of instances. Each map takes 32 bytes and lets the renderer skip empty areas.

For a compressed web bundle see [the optional release compiler](ship/README.md). The default village and gallery share modules. Only the gallery and alternate mixes fetch the additional workshop designs. Keep the compiler dependencies and generated bundles out of Git.

## Editing the scenery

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
