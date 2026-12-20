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
