import { knots } from '../../rendering/knots.js';
import { random, TAU, smooth, noise, rgb, blend } from '../../rendering/meshes.js';
import { forest } from '../forest.js';
import { stands, setback } from './woods.js';
import { firs } from './firs.js';

// Cluster firs on the northern ridge and behind the meadow.
function conifers(x, z) {
  const patch = 0.81 * noise(0.077 * x + 9.12, 0.096 * z - 7.1) + 0.19 * noise(0.246 * x, 0.191 * z + 0.64);
  const shadow = smooth(0.451, 0.726, patch);
  const ridge = Math.max(smooth(-25, -45, z), 0.71 * smooth(44, 58, z));
  return (0.036 + 0.76 * shadow + 0.101 * ridge) * (0.24 + 0.76 * stands(x, z));
}

export async function groves(model, pal, land, rock, sod, shapes, renderer, terrainJob) {
  const r = random(61764),
    occupied = new Array(44 * 44);
  const stems = [], bushes = [];
  // The planting square is [-84, 84). A one-cell border covers the
  // largest crown spacing. Probe only cells this particular tree can reach.
  const extent = (x, z) => Math.max(Math.abs(x), Math.abs(z));
  const cell = (v) => Math.floor(v / 4) + 22;
  let widest = 0;
  function clear(x, z, w) {
    const d = (widest + w) * 1.27;
    const left = cell(x - d) * 44, right = cell(x + d) * 44;
    const low = cell(z - d), high = cell(z + d);
    for (let i = left; i <= right; i += 44)
      for (let j = i + low; j <= i + high; j++) {
        for (let tree = occupied[j]; tree; tree = tree.next) {
          if ((tree.x - x) ** 2 + (tree.z - z) ** 2 < ((tree.w + w) * 1.27) ** 2) return false;
        }
      }
    return true;
  }
  function oak(x, z, w, kind, a, fir, stretch = fir || 1) {
    if (extent(x, z) < 26.5) return;
    if (!clear(x, z, w) || land.path(x, z) < 3.26 + 0.18 * w) return;
    const key = cell(x) * 44 + cell(z);
    const tree = { x, z, w, h: w * stretch, kind, a, spruce: !!fir, y: NaN, next: occupied[key] };
    occupied[key] = tree;
    widest = Math.max(widest, w);
    stems.push(tree);
  }
  // Reserve these groups on the fringe before filling the surrounding woods.
  // x, z, width, crown shape, bearing and fir height scale (zero for hardwood).
  for (const tree of knots`
    -27.25 -17.6 .93 6 .65 0, -26.7 -15 .61 1 3.57 0,
    -27.4 6.85 .73 1 .64 0, -29.3 9 .93 0 3.31 1.08,
    -27.8 18.7 .93 6 4.21 0, -28.7 21.4 .68 3 1.09 0,
    -20.6 -27.1 .97 7 3.64 0, -17.7 -27 .6 0 3.11 1.06,
    -4.3 -26.8 1.12 6 .76 0, -1.7 -26.9 .68 1 2.85 0,
    1.85 -27.1 .88 7 3.6 0, 13.9 -27.4 .68 0 .87 0,
    17.7 -27.25 1.09 1 3.88 0, 25.8 -28.3 .97 2 .54 1.08,
    30.34 -21.3 .79 3 3.05 0, 29.6 -13.7 .93 6 .56 0,
    29.2 -11.2 .53 1 4.9 0, 31.28 6.5 .86 7 3.64 0,
    29.5 8.04 .59 3 3.89 0, 29.5 17.7 .97 1 .81 0,
    30.8 20.6 .63 6 3.15 0, 31.1 26.1 .73 7 .7 0,
    -24.3 32.4 .91 1 .52 0, -26.4 32.7 .59 7 3.94 0,
    -12.7 41.6 .92 1 2.2 1.05, -11.9 39.1 .52 7 .43 0,
    -10.4 43.12 .84 0 1.2 0, -11.9 44.4 .51 2 1.4 .96,
    -23.61 45.1 .88 6 .71 0, -24.94 47.1 .48 7 .241 0,
    17.6 36.35 1.04 1 3.74 0, 19.9 35.25 .71 7 .6 0,
    23.8 32.6 .68 1 4.9 1
  `) oak(...tree);
  // Younger trees and isolated field trees follow the mature stands.
  for (const tree of knots`
    -30.77 -21.4 .72 0 4.38, -27.6 -20.3 .46 7 4.13,
    -27.75 -18.2 .38 4 .73, -29.8 -16.3 .91 6 .59,
    -31.7 -13.9 .59 4 4.18, -32.2 6 .85 7 3.6,
    -31.7 9 .52 3 .73, -30 10.2 .36 5 2.93,
    -29.2 8.7 .28 4 3.24, -33.74 23.41 .68 1 3.98,
    -32.1 25.3 .37 5 .91, -31.3 19.5 1.07 1 .86,
    -32 16.4 .69 0 3.27, -21.4 -30.8 .83 6 .79,
    -19.34 -29.54 .38 3 2.9, -18.14 -34.19 .54 1 .71,
    -23.9 -32.3 .56 7 3.67, -21.2 35.8 1.12 6 .97,
    -23.2 37.3 .64 4 3.83, 35.2 15.7 1.04 1 3.92,
    37.6 16.44 .68 7 .35, 36.5 19 .52 4 2.94,
    35.2 -21.6 .72 3 3.75, 38.7 -12.7 .32 4 .57,
    41.2 -9.1 .47 7 3.19, 38 -9.7 .28 0 1.07
  `) oak(...tree);
  for (let i = 0; i < 41000; i++) {
    const x = r(84),
      z = r(84),
      wood = stands(x, z);
    if (r() > wood * wood || wood < 0.1) continue;
    const w = r(0.51, 1.06) * (0.72 + 0.35 * wood);
    oak(x, z, w, Math.floor(r(0, 8)), r(0, TAU), 0, r(0.89, 1.12));
  }
  // Small copses break up distant hills beyond the opening frame.
  for (let i = 0; i < 148; i++) {
    const x = r(-76, 78),
      z = r(-77, 78);
    if (extent(x, z) < 49 || stands(x, z) > 0.27) continue;
    const count = r(1, 6);
    for (let j = 0; j < count; j++) oak(x + r(3), z + r(3), r(0.49, 1.12), j % 8, r(0, TAU));
  }
  function root(tree, shrub) {
    const offset = setback(tree.x, tree.z);
    tree.x += offset;
    tree.z += offset;
    const { x, z, w } = tree;
    tree.y = land.ground(x, z) - w * (shrub ? 0.174 : 0.087);
    land.shade(x, z, w * (shrub ? 1.84 : 1.27), shrub ? 0.49 : 0.57);
    land.exclude(x, z, shrub ? w : w * 0.78);
    return tree;
  }
  function bush(x, z, w) {
    if (!clear(x, z, 0.198 * w) || land.path(x, z) < 2.23) return;
    bushes.push(root({ x, y: NaN, z, w }, true));
  }
  const s = random(1447);
  for (const { x, z, w } of stems) {
    if (extent(x, z) > 67 || s() < 0.24) continue;
    const turn = s(0, TAU),
      n = s(1, 5);
    for (let j = 0; j < n; j++) {
      const a = turn + 0.69 * j,
        d = s(1.06, 2.64) * w;
      bush(x + Math.cos(a) * d, z + Math.sin(a) * d, s(0.34, 0.79) * w);
    }
  }
  for (let i = 0; i < 2850; i++) {
    const x = s(69),
      z = s(64);
    if (s() < smooth(0.03, 0.77, stands(x, z))) bush(x, z, s(0.46, 0.965));
  }
  // Stone clusters on the inside of bends.
  for (const [x, z, size] of knots`
    -27.3 27.5 .84, -8.3 38 .58, 12.5 29.8 .59,
    29.8 19.7 .45, 39.2 4.5 .9, 30.8 -16.3 .57,
    25.3 -35.2 .68, -25.8 -24.4 .62, -33.3 12 .67,
    -35.6 -16.8 .57, 4 -54 .84, 32.4 35.3 .75
  `) {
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
  const alpine = [], deciduous = [], select = random(8741);
  for (const tree of stems) {
    // Preserve species selection and spacing at the original coordinates.
    const group = tree.spruce || select() < conifers(tree.x, tree.z) ? alpine : deciduous;
    group.push(root(tree, false));
  }
  const evergreen = firs(model, pal, land, alpine, shapes);
  const crowns = await terrainJob?.canopy?.();
  const oaks = forest(model, pal, land, deciduous, bushes, rock, sod, renderer, crowns);
  return { stems, oaks, evergreen };
}
