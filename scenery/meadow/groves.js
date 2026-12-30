import { random, TAU, smooth, noise, rgb, blend } from '../core.js';
import { forest } from '../forest.js';
import { settings } from '../settings.js';
import * as woods from './woods.js';
import { firs } from './firs.js';

export function groves(model, pal, land, rock, sod, renderer) {
  const r = random(61764),
    understory = random(1447),
    occupied = new Map();
  const stems = [], bushes = [];
  const woodland = woods.stands;
  const cell = (x, z) => Math.floor(x / 4) * 256 + Math.floor(z / 4);
  function clear(x, z, w) {
    const key = cell(x, z);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const near = occupied.get(key + i * 256 + j);
        if (near)
          for (const tree of near)
            if ((tree.x - x) ** 2 + (tree.z - z) ** 2 < ((tree.w + w) * 1.27) ** 2) return false;
      }
    return true;
  }
  function oak(x, z, w, kind, a, stretch = 1, spruce = false) {
    if (Math.max(Math.abs(x), Math.abs(z)) < 26.5) return;
    if (land.path(x, z) < 3.26 + 0.18 * w || !clear(x, z, w)) return;
    const key = cell(x, z);
    const list = occupied.get(key) || [];
    const tree = { x, z, w, h: w * stretch, kind, a, spruce };
    list.push(tree);
    occupied.set(key, list);
    stems.push(tree);
  }
  for (const tree of woods.edgeTrees) oak(...tree);
  // Leave enough light between the mature oaks for a sequence of younger
  // forms leading out of the wood, then a few isolated field trees.
  for (const [x, z, w, k, a] of [
    [-30.77, -21.4, 0.72, 0, 4.38],
    [-27.6, -20.3, 0.46, 7, 4.13],
    [-27.75, -18.2, 0.38, 4, 0.73],
    [-29.8, -16.3, 0.91, 6, 0.59],
    [-31.7, -13.9, 0.59, 4, 4.18],
    [-32.2, 6, 0.85, 7, 3.6],
    [-31.7, 9, 0.52, 3, 0.73],
    [-30, 10.2, 0.36, 5, 2.93],
    [-29.2, 8.7, 0.28, 4, 3.24],
    [-33.74, 23.41, 0.68, 1, 3.98],
    [-32.1, 25.3, 0.37, 5, 0.91],
    [-31.3, 19.5, 1.07, 1, 0.86],
    [-32, 16.4, 0.69, 0, 3.27],
    [-21.4, -30.8, 0.83, 6, 0.79],
    [-19.34, -29.54, 0.38, 3, 2.9],
    [-18.14, -34.19, 0.54, 1, 0.71],
    [-23.9, -32.3, 0.56, 7, 3.67],
    [-21.2, 35.8, 1.12, 6, 0.97],
    [-23.2, 37.3, 0.64, 4, 3.83],
    [35.2, 15.7, 1.04, 1, 3.92],
    [37.6, 16.44, 0.68, 7, 0.35],
    [36.5, 19, 0.52, 4, 2.94],
    [35.2, -21.6, 0.72, 3, 3.75],
    [38.7, -12.7, 0.32, 4, 0.57],
    [41.2, -9.1, 0.47, 7, 3.19],
    [38, -9.7, 0.28, 0, 1.07],
  ])
    oak(x, z, w, k, a);
  for (let i = 0; i < 41000; i++) {
    const x = r(-84, 84),
      z = r(-84, 84),
      wood = woodland(x, z);
    if (r() > wood * wood || wood < 0.1) continue;
    const w = r(0.51, 1.06) * (0.72 + 0.35 * wood);
    oak(x, z, w, Math.floor(r(0, 8)), r(0, TAU), r(0.89, 1.12));
  }
  // Small copses break up distant hills beyond the opening frame.
  for (let i = 0; i < 148; i++) {
    const x = r(-76, 78),
      z = r(-77, 78);
    if (Math.max(Math.abs(x), Math.abs(z)) < 49 || woodland(x, z) > 0.27) continue;
    const count = r(1, 6);
    for (let j = 0; j < count; j++) oak(x + r(-3, 3), z + r(-3, 3), r(0.49, 1.12), j % 8, r(0, TAU));
  }
  function bush(x, z, w) {
    if (land.path(x, z) < 2.23 || !clear(x, z, 0.198 * w)) return;
    const offset = woods.setback(x, z);
    x += offset;
    z += offset;
    const y = land.ground(x, z) - w * 0.174;
    bushes.push([x, y, z, w]);
    land.shade(x, z, w * 1.84, 0.49);
    land.exclude(x, z, w);
  }
  const s = understory;
  for (const { x, z, w } of stems) {
    if (Math.max(Math.abs(x), Math.abs(z)) > 67 || s() < 0.24) continue;
    const turn = s(0, TAU),
      n = s(1, 5);
    for (let j = 0; j < n; j++) {
      const a = turn + 0.69 * j,
        d = s(1.06, 2.64) * w;
      bush(x + Math.cos(a) * d, z + Math.sin(a) * d, s(0.34, 0.79) * w);
    }
  }
  for (let i = 0; i < 2850; i++) {
    const x = s(-69, 69),
      z = s(-64, 64);
    if (s() < smooth(0.03, 0.77, woodland(x, z))) bush(x, z, s(0.46, 0.965));
  }
  // Low stones on the inside of a few bends. A low growth of leaves
  // shows how far the scale has fallen away from the high woods.
  for (const [x, z, size] of [
    [-27.3, 27.5, 0.84],
    [-8.3, 38, 0.58],
    [12.5, 29.8, 0.59],
    [29.8, 19.7, 0.45],
    [39.2, 4.5, 0.9],
    [30.8, -16.3, 0.57],
    [25.3, -35.2, 0.68],
    [-25.8, -24.4, 0.62],
    [-33.3, 12, 0.67],
    [-35.6, -16.8, 0.57],
    [4, -54, 0.84],
    [32.4, 35.3, 0.75],
  ]) {
    for (let i = 0; i < 4; i++)
      bush(x + s(-2.6, 0.67) * size, z + s(-2.32, 0.41) * size, size * s(0.32, 0.81));
    for (let i = 0; i < 12; i++) {
      const a = s(0, TAU),
        f = i === 0 ? 0 : s(0.65, 2.92) * size;
      const u = x + f * Math.cos(a),
        v = z + f * Math.sin(a);
      const w = size * (i === 0 ? 1 : i < 4 ? s(0.34, 0.68) : s(0.085, 0.27));
      const h = w * s(0.61, 1.32);
      rock.put(
        s,
        u,
        land.ground(u, v) - 0.29 * h,
        v,
        w,
        h,
        w * s(0.59, 1.1),
        a,
        blend(rgb(0x716e73), rgb(0xb3aca1), noise(u * 0.34, v * 0.3)),
      );
      land.shade(u, v, w * 1.32, 0.53);
    }
  }
  const alpine = [],
    select = random(8741);
  const deciduous = stems.filter((tree) => {
    const { x, z } = tree;
    if (!tree.spruce && select() >= woods.conifers(x, z, woodland(x, z))) return true;
    alpine.push(tree);
    return false;
  });
  // Set back only the foreground, after spacing and species selection.
  // The other sides retain the same trees and the same silhouettes.
  for (const tree of stems) {
    const offset = woods.setback(tree.x, tree.z);
    tree.x += offset;
    tree.z += offset;
    const { x, z, w } = tree;
    tree.y = land.ground(x, z) - 0.087 * w;
    land.shade(x, z, w * 1.27, 0.57);
    land.exclude(x, z, w * 0.78);
  }
  const evergreen = firs(model, pal, land, alpine);
  const oaks = forest(model, pal, land, deciduous, bushes, settings.forest, rock, sod, renderer);
  woods.tintCanopy(model);
  return {
    update(zoom) {
      oaks.update(zoom);
      evergreen.update(zoom);
    },
    cull(f) {
      oaks.cull(f);
      evergreen.cull(f);
    },
    stems,
  };
}
