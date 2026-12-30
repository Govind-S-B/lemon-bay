import { random, TAU, smooth, noise, rgb, blend } from '../../scenery/core.js';
import { forest } from '../../scenery/forest.js';
import { settings } from '../../scenery/settings.js';
import { world } from './land.js';

// Plan the tree positions here. The game builds the same trunks,
// folded leaves and rounded crowns for both landscapes.
export function groves(model, pal, land, glade, rock, sod, renderer, firs) {
  const r = random(61764),
    understory = random(1447),
    occupied = new Map();
  const stems = glade.saplings;
  const { woods } = land;
  const woodland = woods ? woods.stands : land.cover;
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
    if (woods && Math.max(Math.abs(x), Math.abs(z)) < 26.5) return;
    if (land.shore(x, z) < 0.53 * w || land.path(x, z) < 3.26 + 0.18 * w || !clear(x, z, w)) return;
    const key = cell(x, z);
    const list = occupied.get(key) || [];
    const tree = { x, z, w, h: w * stretch, kind, a, spruce };
    list.push(tree);
    occupied.set(key, list);
    stems.push(tree);
  }
  if (woods) {
    for (const tree of woods.edgeTrees) oak(...tree);
  } else {
    // Pairs on the two wooded headlands, with most of the near shore open.
    for (const [t, setback, w, shape, angle] of land.first
      ? [
          [0.021, 1.05, 1.14, 6, 0.69],
          [0.045, 1.61, 0.73, 0, 3.57],
          [0.068, 3.54, 0.87, 1, 0.65],
          [0.116, 1.24, 0.57, 4, 3.14],
          [0.31, 1.02, 1.04, 7, 3.98],
          [0.342, 1.46, 0.62, 4, 0.28],
        ]
      : [
          [0.021, 1.05, 1.14, 6, 0.69],
          [0.047, 1.61, 0.73, 0, 3.57],
          [0.071, 3.54, 0.87, 1, 0.65],
          [0.392, 1.78, 0.86, 7, 3.98],
          [0.419, 1.64, 0.48, 4, 0.28],
        ])
      oak(...land.rim(t, setback), w, shape, angle);
    if (!land.first)
      for (const [u, v, size, kind, angle] of [
        [17.1, -32.1, 0.87, 6, 0.51],
        [19.43, -31.7, 1.04, -1, 2.77],
        [22.63, -30.16, 0.81, -1, 1.89],
        [21.04, -29.11, 0.59, -1, 3.51],
        [23.73, -32.52, 0.58, 4, 1.27],
        [35.14, -26.94, 0.74, -1, 0.39],
        [37.05, -25.47, 0.57, -1, 5.41],
        [36.56, -28.8, 0.92, 1, 0.1],
      ])
        oak(...world(u, v), size, Math.max(kind, 0), angle, 1, kind < 0);
  }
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
  // Keep the same density of candidates when the forest spans all four sides.
  const count = woods ? 41000 : 12200;
  for (let i = 0; i < count; i++) {
    const x = r(-84, woods ? 84 : -23),
      z = r(-84, woods ? 84 : 47),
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
    if (land.shore(x, z) < w * 0.77 || land.path(x, z) < 2.23 || !clear(x, z, 0.198 * w)) return;
    if (woods) {
      const offset = woods.setback(x, z);
      x += offset;
      z += offset;
    }
    const y = land.ground(x, z) - w * 0.174;
    glade.trees.push([x, y, z, w]);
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
  for (let i = 0; i < (woods ? 2850 : 840); i++) {
    const x = s(-69, woods ? 69 : -28),
      z = s(-64, woods ? 64 : 37);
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
  if (firs)
    glade.saplings = stems.filter((t) => {
      const { x, z } = t;
      if (t.spruce || (woods && select() < woods.conifers(x, z, woodland(x, z)))) {
        alpine.push(t);
        return false;
      }
      if (woods) return true;
      const pocket = noise(x * 0.174 + 0.22, z * 0.177 - 1.42);
      const deep = smooth(-28, -47, x);
      const rate = (0.094 + 0.62 * smooth(0.35, 0.89, pocket)) * (0.66 + 0.56 * deep);
      if (x > -28 || z > 25 || select() > rate) return true;
      alpine.push(t);
      return false;
    });
  // Set back only the foreground, after spacing and species selection.
  // The other sides retain the same trees and the same silhouettes.
  for (const tree of stems) {
    const offset = woods ? woods.setback(tree.x, tree.z) : 0;
    tree.x += offset;
    tree.z += offset;
    const { x, z, w } = tree;
    tree.y = land.ground(x, z) - 0.087 * w;
    land.shade(x, z, w * 1.27, 0.57);
    land.exclude(x, z, w * 0.78);
  }
  const evergreen = firs?.(model, pal, land, alpine);
  const oaks = forest(
    model,
    pal,
    land,
    glade,
    { ...settings.forest, density: 0, hue: -1.5 },
    rock,
    sod,
    () => false,
    renderer,
  );
  if (woods) woods.tintCanopy(model);
  return {
    update(zoom) {
      oaks.update(zoom);
      evergreen?.update(zoom);
    },
    cull(f) {
      oaks.cull(f);
      evergreen?.cull(f);
    },
    stems,
  };
}
