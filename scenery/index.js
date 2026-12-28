import * as T from 'three';
import { settings } from './settings.js';
import { palette } from './materials.js';
import { plantMaterial, meadow, sod } from './plants.js';
import { terrain, landscape, undergrowth } from './ground.js';
import { forest } from './forest.js';
import { masonry, beach, trail } from './stone.js';
import { cascade, ravine } from './ravine.js';
import { sea, stream } from './water.js';

export function buildScenery(scene, renderer, options = settings) {
  const model = new T.Group();
  model.name = 'Coastal basin';
  scene.add(model);
  const pal = palette(options.light),
    river = cascade(options.falls),
    land = landscape(options, river),
    rock = masonry(model, pal, river);
  pal.blades = { value: undergrowth() };
  pal.plants = plantMaterial(pal);
  const grass = sod(model, pal);
  beach(model, pal, land, rock, options.shore);
  trail(model, pal, land, rock, options.trail);
  const buried = ravine(model, pal, rock, river, options.falls, grass, land);
  const details = forest(model, pal, land, river, options.forest, rock, grass, buried);
  const inView = rock.finish();
  terrain(model, pal, land, options);
  pal.bake(renderer, scene);
  const verge = meadow(model, pal, land, grass, options.verge);
  const grassDetail = grass.build();
  const water = new T.Group();
  water.name = 'Flowing water';
  scene.add(water);
  sea(water, pal, land, options.shore);
  const bedDepth = stream(water, pal, river, options.falls);
  return {
    light: { ...pal.uniforms, blades: pal.blades },
    water,
    bedDepth,
    cull(frustum) {
      details.cull(frustum);
      inView(frustum);
      verge(frustum);
    },
    update(time, zoom) {
      pal.uniforms.time.value = time;
      details.update(zoom);
      grassDetail(zoom);
    },
  };
}
