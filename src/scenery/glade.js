import * as T from '../../vendor/three.module.js';
import { instanceSheet, staticBuffers } from '../rendering/meshes.js';
import { settings } from './settings.js';
import { palette } from './materials.js';
import { plantMaterial, meadow as verge, sod } from './plants.js';
import { masonry, trail } from './stone.js';
import { meadowMotion } from './meadow/motion.js';
import { planting } from './meadow/planting.js';
import { landscape } from './meadow/land.js';
import { terrain, undergrowth } from './meadow/terrain.js';
import { firShapes } from './meadow/firs.js';
import { groves } from './meadow/groves.js';
import { fringe } from './meadow/fringe.js';
import { flowers } from './meadow/flowers.js';
import { butterflies } from './meadow/butterflies.js';
import { blades, surface } from './meadow/grass.js';
import { panicles } from './meadow/oats.js';
import { tussocks } from './meadow/tussocks.js';

export async function buildGlade(scene, renderer, terrainJob, prepare) {
  const model = new T.Group(),
    late = new T.Group(),
    air = new T.Group();
  model.name = 'Lemon Bay • Glade';
  late.name = 'Meadow • ground cover';
  air.name = 'Meadow • breeze';
  scene.add(model);
  const pal = palette(settings.light);
  pal.blades = { value: undergrowth(renderer) };
  const shapes = firShapes();
  // Only rebuild the elevation grid when the worker cannot supply it.
  const land = landscape(await terrainJob?.grid?.());
  const rock = masonry(model, pal, land);
  pal.plants = plantMaterial(pal);
  const grass = sod(late, pal);
  trail(model, pal, land, rock, settings.trail);
  const { stems, oaks, evergreen } = await groves(
    model, pal, land, rock, grass, shapes, renderer, terrainJob,
  );
  const stones = rock.finish();
  const shadePlants = fringe(model, pal, land, stems, grass);
  const trim = verge(late, pal, land, grass, settings.verge);
  const { pollen, update: garden } = flowers(air, pal, land);
  terrainJob?.shade(land);
  const insects = butterflies(air, pal, land, pollen);
  const growth = grass.build();
  const light = { ...pal.uniforms, blades: pal.blades };
  if (terrainJob && prepare) {
    renderer.warm?.(model, late, air);
    prepare(light, land.road);
  }
  // Paint the solid grain before the grass and its translucent edges.
  const tiles = await terrainJob?.ready;
  const field = { air, pal, plants: tiles?.plants || planting(land) };
  const seed = panicles(field);
  const silk = blades(field);
  const crowns = tussocks(field);
  silk.paint(tiles?.grass);
  crowns.paint(tiles?.awns);
  const pasture = terrain(model, pal, land, surface, tiles);
  model.add(late, air);
  {
    const share = staticBuffers();
    model.traverse(({ geometry }) => geometry && share(geometry));
  }
  // Compile the terrain and meadow passes before the projection bake.
  renderer.warm?.(scene);
  late.visible = air.visible = false;
  const motion = meadowMotion(air, insects);
  pal.uniforms.records.value = instanceSheet(model, renderer.stream);
  pal.bake(renderer, scene);
  late.visible = air.visible = true;
  scene.add(air);
  let lastZoom;
  return {
    light,
    road: land.road,
    air,
    motion,
    cull(f) {
      oaks.cull(f);
      evergreen.cull(f);
      shadePlants.cull(f);
      stones(f);
      trim(f);
      grass.cull(f);
      pasture(f);
    },
    update(time, zoom) {
      pal.uniforms.time.value = time;
      // Wind uses the shader clock. Only zoom changes the draw ranges.
      if (zoom !== lastZoom) {
        lastZoom = zoom;
        oaks.update(zoom);
        evergreen.update(zoom);
        shadePlants.update(zoom);
        growth(zoom);
        garden(zoom);
        seed.update(zoom);
        silk.update(zoom);
        crowns.update(zoom);
      }
      insects.update(time);
    },
  };
}
