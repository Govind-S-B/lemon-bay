import * as T from 'three';
import { instanceSheet } from './core.js';
import { settings } from './settings.js';
import { palette } from './materials.js';
import { plantMaterial, meadow as verge, sod } from './plants.js';
import { masonry, trail } from './stone.js';
import { meadowMotion } from './meadow/motion.js';
import { landscape } from './meadow/land.js';
import { terrain, undergrowth } from './meadow/terrain.js';
import { groves } from './meadow/groves.js';
import { fringe } from './meadow/fringe.js';
import { flowers } from './meadow/flowers.js';
import { butterflies } from './meadow/butterflies.js';
import { blades, surface } from './meadow/grass.js';
import { panicles } from './meadow/oats.js';
import { tussocks } from './meadow/tussocks.js';

export function buildGlade(scene, renderer) {
  const model = new T.Group(),
    late = new T.Group(),
    air = new T.Group();
  model.name = 'Lemon Bay • Glade';
  late.name = 'Meadow • ground cover';
  air.name = 'Meadow • breeze';
  scene.add(model);
  const pal = palette(settings.light);
  const land = landscape();
  const granite = masonry(model, pal);
  const rock = {
    put(r, x, y, z, w, h, d, ...rest) {
      land.exclude(x, z, Math.max(w, d) * 0.81);
      return granite.put(r, x, y, z, w, h, d, ...rest);
    },
  };
  pal.blades = { value: undergrowth(renderer) };
  pal.plants = plantMaterial(pal);
  const grass = sod(late, pal);
  trail(model, pal, land, rock, settings.trail);
  const wood = groves(model, pal, land, rock, grass, renderer);
  const stones = granite.finish();
  const shadePlants = fringe(model, pal, land, wood.stems, grass);
  const trim = verge(late, pal, land, grass, settings.verge);
  const garden = flowers(air, pal, land);
  const insects = butterflies(air, pal, land, garden.pollen);
  // Paint the solid grain before the grass and its translucent edges.
  const field = { air, pal, land };
  const seed = panicles(field);
  const silk = blades(field);
  const crowns = tussocks(field);
  const growth = grass.build();
  terrain(model, pal, land, surface);
  model.add(late, air);
  late.visible = air.visible = false;
  const motion = meadowMotion(air, insects);
  pal.uniforms.records.value = instanceSheet(model, renderer.stream);
  pal.bake(renderer, scene);
  late.visible = air.visible = true;
  scene.add(air);
  let lastZoom;
  return {
    light: { ...pal.uniforms, blades: pal.blades },
    road: land.road,
    air,
    motion,
    cull(f) {
      wood.cull(f);
      shadePlants.cull(f);
      stones(f);
      trim(f);
      grass.cull(f);
    },
    update(time, zoom) {
      pal.uniforms.time.value = time;
      // Wind uses the shader clock. Only a change of scale needs new
      // draw ranges for the trees, wildflowers and grass.
      if (zoom !== lastZoom) {
        lastZoom = zoom;
        wood.update(zoom);
        shadePlants.update(zoom);
        growth(zoom);
        garden.update(zoom);
        seed.update(zoom);
        silk.update(zoom);
        crowns.update(zoom);
      }
      insects.update(zoom, time);
    },
  };
}
