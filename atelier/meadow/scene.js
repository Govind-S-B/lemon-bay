import * as T from 'three';
import { instanceSheet } from '../../scenery/core.js';
import { settings } from '../../scenery/settings.js';
import { palette } from '../../scenery/materials.js';
import { plantMaterial, meadow as verge, sod } from '../../scenery/plants.js';
import { undergrowth } from '../../scenery/ground.js';
import { masonry, trail } from '../../scenery/stone.js';
import { cascade } from '../../scenery/ravine.js';
import { meadowMotion } from './motion.js';
import { landscape } from './land.js';
import { terrain } from './terrain.js';
import { groves } from './groves.js';
import { fringe } from './fringe.js';
import { flowers } from './flowers.js';

export function buildMeadow(scene, renderer, study = {}) {
  const model = new T.Group(),
    late = new T.Group(),
    air = new T.Group(),
    water = new T.Group();
  model.name = study.woods ? 'Lemon Bay • Glade' : 'Lemon Bay • summer pasture';
  late.name = 'Meadow • ground cover';
  air.name = 'Meadow • breeze';
  scene.add(model);
  const pal = palette(settings.light);
  const land = landscape(study);
  // Use the shaded understory coordinates in a dry fold of woodland. No
  // cascade, cliff or coast geometry is added to the study.
  const glade = cascade({ ...settings.falls, x: -39, z: 12, rotation: 0 });
  const granite = masonry(model, pal, glade);
  const rock = {
    put(r, x, y, z, w, h, d, ...rest) {
      land.exclude(x, z, Math.max(w, d) * 0.81);
      return granite.put(r, x, y, z, w, h, d, ...rest);
    },
  };
  pal.blades = { value: undergrowth(renderer) };
  pal.plants = plantMaterial(pal);
  const grass = sod(late, pal);
  study.headlands?.(model, pal, land, rock, grass);
  trail(model, pal, land, rock, settings.trail);
  const wood = groves(model, pal, land, glade, rock, grass, renderer, study.firs);
  if (land.rim) study.bank(land, rock);
  const stones = granite.finish();
  const shadePlants = fringe(model, pal, land, wood.stems, grass);
  const trim = verge(late, pal, land, grass, settings.verge);
  const waving = Boolean(study.meadow) && study.sway;
  const garden = flowers(waving ? air : late, pal, land, waving);
  const insects = study.butterflies?.(air, pal, land, garden.pollen, waving);
  const tall = study.meadow?.({ late, air, pal, land, renderer });
  const growth = grass.build();
  terrain(model, pal, land, study.surface);
  model.add(late, air);
  late.visible = air.visible = false;
  if (land.woods) water.userData.motion = meadowMotion(air, insects);
  pal.uniforms.records.value = instanceSheet(model, renderer.stream);
  pal.bake(renderer, scene);
  const extra = study.water?.reflection?.({ scene, model, renderer, pal, land });
  late.visible = air.visible = true;
  scene.add(water);
  // The renderer also uses this live pass for windblown grass on dry land.
  const bedDepth = land.rim
    ? study.lake(water, pal, land, study.minnows, study.water, extra)
    : { value: null, crop: { value: null } };
  if (air.children.length) {
    water.add(air);
    // Grass tips move outside the lake's projected scissor rectangles.
    delete water.userData.channel;
  }
  let lastZoom;
  return {
    light: { ...pal.uniforms, blades: pal.blades },
    road: land.road,
    water,
    bedDepth,
    cull(f) {
      wood.cull(f);
      shadePlants.cull(f);
      stones(f);
      trim(f);
      grass.cull(f);
      garden.cull(f);
      tall?.cull?.(f);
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
        tall?.update?.(zoom, time);
      }
      insects?.update?.(zoom, time);
    },
  };
}
