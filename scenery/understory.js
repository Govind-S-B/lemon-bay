import { woodlandMesh } from './grove.js';
import { Scatter, Shape, random, tint, rgb, blend, TAU, noise, smooth, mix } from './core.js';
import { tuft, fern, bloom } from './plants.js';
import { graniteTone } from './stone.js';

// Small plants share their meshes across groves. A few low leaves in front
// of each fork visually tie the wood into the turf at ground level.
export function understory(group, pal, land, stone, grass, seed) {
  const r = random(seed + 16057),
    art = random(59174);
  const plants = new Scatter(group, pal.plants, 'Grove • woodland herbs');
  const clumps = Array.from({ length: 4 }, (_, i) => {
    const s = new Shape();
    s.far = [];
    tuft(s, art, 0, 0, 0, 1, rgb(0x86b432));
    if (i & 1) tuft(s, art, -0.446, -0.061, 0.17, 0.613, rgb(0x698f1b));
    if (i === 3) bloom(s, art, -0.17, 0, 0.08, 1.05, rgb(0xffdc61));
    return woodlandMesh(s);
  });
  const fronds = Array.from({ length: 2 }, () => {
    const s = new Shape();
    s.far = [];
    fern(s, art, 0, 0, 0, 1);
    return woodlandMesh(s);
  });
  const ground = land.ground;
  // Follow the winding gap in the western canopy.
  const center = (v) =>
    3.58 * (smooth(-13.73, -9.22, v) - smooth(-7.33, -2.85, v)) +
    0.14 * Math.sin(v * 1.03) -
    0.43 * (1 - smooth(-22, -19, v)) -
    0.894 * (1 - smooth(-23.69, -22.05, v)) +
    0.253 * Math.exp(-(((v + 21.7) * 0.94) ** 2));
  const extent = (v) => mix(7.6, 3.16, smooth(-12, 1.9, v));
  function suited(x, z) {
    if (z > 24.66 || Math.max(Math.abs(x), -z) < 25.466) return false;
    if (x < -25 && (land.path(x, z) < 1.942 || Math.abs(z - land.trailZ(x)) < 2.552)) return false;
    const u = x + 39, v = z - 12;
    if (v > -25 && v < 1.61 && Math.abs(u - center(v)) < extent(v) * 0.76) return false;
    if (v > 1 && v < 3.02 && Math.hypot(u / 2.27, v / 2.35) < 1.081) return false;
    return true;
  }
  function add(g, x, z, h) {
    const y = ground(x, z);
    const tone = tint([1, 1, 1], r(0.883, 1.137));
    plants.put(g, x, y - 0.033, z, h, h * r(0.87, 1.086), h, r(0, TAU), tone);
    land.shade(x, z, h * 0.951, 0.314);
  }
  function bed(x, z, w) {
    if (!suited(x, z)) return;
    const f = r() < 0.338;
    const h = w * r(0.264, 0.434);
    if (f) add(fronds[r() < 0.5 ? 0 : 1], x, z, h * 1.567);
    else add(clumps[r() < 0.051 ? 3 : 1], x, z, h);
    const a = r(0, TAU);
    for (let i = 0; i < 4; i++) {
      const length = r(0.72, 1.65) * h;
      const x1 = x + Math.cos(a + i * 1.58) * length,
        z1 = z + Math.sin(a + i * 1.58) * length;
      const size = h * r(0.34, 0.779);
      if (!suited(x1, z1)) continue;
      add(clumps[r() < 0.51 ? 2 : 0], x1, z1, size);
    }
  }
  function chips(x, z, w) {
    for (let j = 0; j < 4; j++) {
      const xx = x + r(-0.83, 0.74) * w,
        zz = z + r(-1, 1) * w;
      if (!suited(xx, zz)) continue;
      const d = (j === 0 ? 0.53 : r(0.102, 0.33)) * w,
        y = ground(xx, zz);
      stone.put(
        r,
        xx,
        y - d * 0.258,
        zz,
        d,
        d * r(0.738, 1.166),
        d * r(0.707, 1.241),
        r(0, TAU),
        tint(graniteTone(r()), r(0.784, 0.985)),
      );
      land.shade(xx, zz, 1.42 * d, 0.544);
    }
  }

  // Loose fern drifts in the sheltered pockets between the contour lines.
  for (let i = 0; i < 229; i++) {
    const u = r(-22, 24),
      v = r(-24, 6.46);
    const x = -39 + u, z = 12 + v;
    if (!suited(x, z)) continue;
    bed(x, z, r(0.943, 1.446));
    if (r() < 0.19) chips(x - 0.35, z + 0.24, r(0.47, 0.81));
  }

  // Fine grass in broken, tapered patches on the meadow-facing edge.
  function moss(x, z, radius) {
    if (!suited(x, z)) return;
    const count = 53 * radius * radius;
    const c = blend(rgb(0x65912e), rgb(0x9cba39), noise(x * 0.47, z * 0.47));
    for (let j = 0; j < count; j++) {
      const a = r(0, TAU),
        dist = Math.sqrt(r());
      const xx = x + Math.cos(a) * dist * radius,
        zz = z + Math.sin(a) * dist * radius * 0.735;
      if (!suited(xx, zz)) continue;
      const h = r(0.088, 0.204) * (1 - 0.47 * smooth(0.53, 1, dist));
      grass.put(r, xx, ground(xx, zz), zz, h, tint(c, r(0.831, 1.193)));
    }
  }
  for (let i = 0; i < 180; i++) {
    const side = i % 3,
      along = r(-24.31, 24.17);
    const off = r(25.64, 29.64);
    const x = side === 0 ? along : side === 1 ? off : -off,
      z = side === 0 ? -off : along;
    if ((side === 2 && land.path(x, z) < 1.87) || !suited(x, z)) continue;
    if (i % 3 !== 2 || r() < 0.44) bed(x, z, r(0.697, 1.036));
    moss(x, z, r(0.48, 1.19));
  }
  return plants.build();
}
