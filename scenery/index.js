import * as T from 'three';
import { instanceSheet, coastLimit } from './core.js';
import { settings } from './settings.js';
import { palette } from './materials.js';
import { plantMaterial, meadow, sod } from './plants.js';
import { terrain, landscape, undergrowth } from './ground.js';
import { forest } from './forest.js';
import { masonry, beach, trail } from './stone.js';
import { cascade, ravine } from './ravine.js';
import { sea, stream } from './water.js';

// For moderate slopes the vertical normal is within two units of
// the positive hemisphere. Preserve its rounding error in the top
// bits of the horizontal pair. Steep tiles keep all three bytes.
function packSlopes(n) {
  const a = n.array,
    pair = new Uint8Array(2 * n.count);
  for (let i = 0; i < n.count; i++) {
    const x = a[3 * i],
      y = a[3 * i + 1],
      z = a[3 * i + 2];
    if (!(x || y || z)) continue; // unreferenced edge sample
    if (x < -62 || x > 63 || z < -64 || z > 63) return;
    const d = y - Math.round(Math.sqrt(16129 - x * x - z * z)) + 1;
    if (d < 0 || d > 3) return;
    pair[2 * i] = x + 64 + (d & 1) * 128;
    pair[2 * i + 1] = z + 64 + (d >> 1) * 128;
  }
  n.array = pair;
  n.itemSize = 2;
  n.normalized = false;
}

// Different specimens often have exactly the same triangle order.
// Share each longest matching index buffer, preserving the shorter
// draw ranges and keeping count-relative LOD suffixes intact.
function shareTopology(model) {
  const geometries = new Set();
  model.traverse(({ geometry }) => {
    if (geometry?.index) geometries.add(geometry);
  });
  const stored = [];
  for (const g of [...geometries].sort((a, b) => b.index.count - a.index.count)) {
    if (g.attributes.elevation) packSlopes(g.attributes.normal);
    const { index } = g;
    const n = index.count;
    const shared = stored.find((other) => {
      if (other === index) return true;
      if (g.userData.near && n !== other.count) return false;
      const a = index.array,
        b = other.array;
      if (a[n - 1] !== b[n - 1]) return false;
      for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
      return true;
    });
    if (shared) {
      if (shared.count > n && g.drawRange.count > n) g.drawRange.count = n;
      g.setIndex(shared);
    } else stored.push(index);
  }
}

export function buildScenery(scene, renderer, options = settings, pal = palette(options.light)) {
  const model = new T.Group();
  model.name = 'Coastal basin';
  scene.add(model);
  const river = cascade(options.falls),
    land = landscape(options, river),
    rock = masonry(model, pal, river);
  pal.blades = { value: undergrowth(renderer) };
  pal.plants = plantMaterial(pal);
  const late = new T.Group();
  const grass = sod(late, pal);
  beach(model, pal, land, rock, options.shore);
  trail(model, pal, land, rock, options.trail);
  const buried = ravine(model, pal, rock, river, options.falls, grass, land);
  const details = forest(model, pal, land, river, options.forest, rock, grass, buried, renderer);
  const inView = rock.finish();
  terrain(model, pal, land, options, true);
  model.add(late);
  const verge = meadow(late, pal, land, grass, options.verge);
  const grassDetail = grass.build();
  shareTopology(model);
  late.visible = false;
  const end = coastLimit(model, pal.uniforms.sun.value.y);
  pal.uniforms.records.value = instanceSheet(model, renderer.stream);
  pal.bake(renderer, scene, end);
  late.visible = true;
  const water = new T.Group();
  water.name = 'Flowing water';
  scene.add(water);
  sea(water, pal, land, options.shore);
  const bedDepth = stream(water, pal, river, options.falls);
  return {
    light: { ...pal.uniforms, blades: pal.blades },
    road: land.road,
    water,
    bedDepth,
    cull(frustum) {
      details.cull(frustum);
      inView(frustum);
      verge(frustum);
      grass.cull(frustum);
    },
    update(time, zoom) {
      pal.uniforms.time.value = time;
      details.update(zoom);
      grassDetail(zoom);
    },
  };
}
