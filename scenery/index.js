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
    land = landscape(options),
    river = cascade(options.falls),
    rock = masonry(model, pal, river);
  pal.blades = { value: undergrowth() };
  pal.plants = plantMaterial(pal);
  const grass = sod(model, pal);
  terrain(model, pal, land, options);
  beach(model, pal, land, rock, options.shore);
  trail(model, pal, land, rock, options.trail);
  ravine(model, pal, rock, river, options.falls, grass);
  rock.finish();
  const details = forest(model, pal, land, river, options.forest);
  pal.bake(renderer, scene);
  meadow(model, pal, land, grass, options.verge);
  const grassDetail = grass.build();
  const water = new T.Group();
  water.name = 'Flowing water';
  scene.add(water);
  sea(water, pal, land, options.shore);
  stream(water, pal, river, options.falls);
  return {
    water,
    cull: details.cull,
    update(time, zoom) {
      pal.uniforms.time.value = time;
      details.update(zoom);
      grassDetail(zoom);
    },
  };
}
