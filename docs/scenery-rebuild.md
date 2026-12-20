# Forest rebuild gates

The scenery rebuild is intentionally staged. Each stage must pass its visual gate before the next stage changes the main scene.

1. Reference and scale contract
2. Hero tree silhouette
3. Canopy lobe sculpt
4. Trunk, roots, and underside gaps
5. Material hierarchy and painted texture
6. Ground contact and shadow pocket
7. Small authored cluster
8. Forest ring composition
9. Camera, pan, zoom, and aspect stress
10. Main-scene acceptance and performance

## Locked contract

- One world unit equals one tile.
- The buildable area is 44 by 44 units.
- The darker perimeter is 50 by 50 units.
- The scenery plane is 120 by 120 units.
- Camera yaw is 45 degrees.
- Camera pitch is 35.26 degrees.
- Camera roll is zero.
- The lower-left shoreline corridor stays open.
- No foliage asset is approved from a single view. The gate requires front, back, left, right, top, low-angle, and locked-game-camera checks.

## Current implementation status

- Stage 1 passed with the scale, camera, plane, and shoreline contracts locked.
- Stage 2 passed with the v10-based hero tree and five silhouette variants checked in an eight-angle turntable.
- Stage 3 passed with a dedicated scenery layer and a controlled hero ring.
- Stage 4 passed with soft planted contact shadows.
- Stage 5 passed with the lime, soft-green, deep-green, and warm-bark material hierarchy.
- Stage 6 passed with authored groves instead of a random spray.
- Stage 7 passed with a textured outer forest floor and three depth bands.
- Stage 8 passed with understory crowns, overlap, soft shade pockets, bounded jitter, and a protected lower-left corridor.
- Stage 9 passed at default, close, and maximum zoom, plus 16:9 landscape and 9:16 portrait viewports.
- Stage 10 passed local asset loading, browser console checks, and the main-scene integration gate.

The current implementation is deliberately built from the earlier authored v10 tree language. Experimental smooth blob and umbrella assets were rejected during the turntable gate and are not part of the main scene.
