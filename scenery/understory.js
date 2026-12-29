import { woodlandMesh } from './grove.js';
import { Scatter, Shape, random, tint, rgb, blend, TAU, noise, smooth } from './core.js';
import { tuft, fern, bloom } from './plants.js';
import { graniteTone } from './stone.js';

// Small plants share their meshes across groves. A few low leaves in front
// of each fork visually tie the wood into the turf at ground level.
export function understory(group, pal, land, river, stems, stone, grass, seed) {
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
  function suited(x, z) {
    if (z > 24.66 || Math.max(Math.abs(x), -z) < 25.466) return false;
    if (x < -25 && (land.path(x, z) < 1.942 || Math.abs(z - land.trailZ(x)) < 2.552)) return false;
    const [u, v] = river.local(x, z);
    if (v > -25 && v < 1.61 && Math.abs(u - river.center(v)) < river.extent(v) * 0.76) return false;
    if (v > 1 && v < 3.02 && Math.hypot(u / river.width(0), v / 2.35) < 1.081) return false;
    return true;
  }
  function add(g, x, z, h) {
    const y = ground(x, z);
    const tone = tint([1, 1, 1], r(0.883, 1.137));
    plants.put(g, x, y - 0.033, z, h, h * r(0.87, 1.086), h, r(0, TAU), tone);
    land.shade(x, z, h * 0.951, 0.314);
  }
  function bed(x, z, w, lush) {
    if (!suited(x, z)) return;
    const f = lush && r() < 0.338;
    const h = w * r(0.264, 0.434);
    if (f) add(fronds[r() < 0.5 ? 0 : 1], x, z, h * 1.567);
    else add(clumps[r() < 0.051 ? 3 : 1], x, z, h);
    const a = r(0, TAU);
    const count = lush ? 4 : 1;
    for (let i = 0; i < count; i++) {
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

  for (const { x, z, scale, mature } of stems) {
    if (Math.max(Math.abs(x), -z) > 62) continue;
    const phase = r(0, TAU);
    const count = mature ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const dist = scale * r(0.44, 0.985),
        turn = phase + 1.91 * i;
      const xx = x + dist * Math.cos(turn),
        zz = z + dist * Math.sin(turn);
      bed(xx, zz, r(0.691, 1.182) * scale, mature);
      if (mature && i === 0 && r() < 0.29) chips(xx + r(-0.12, 0.19), zz + 0.251, scale * r(0.478, 0.921));
    }
  }

  // Loose fern drifts in the sheltered pockets between the contour lines.
  for (let i = 0; i < 229; i++) {
    const u = r(-22, 24),
      v = r(-24, 6.46);
    const [x, z] = river.world(u, v);
    if (!suited(x, z)) continue;
    bed(x, z, r(0.943, 1.446), true);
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
    if (i % 3 !== 2 || r() < 0.44) bed(x, z, r(0.697, 1.036), true);
    moss(x, z, r(0.48, 1.19));
  }
  // A small crescent of low leaves follows the roots on well-lit feet.
  for (const { x, z, scale, bearing } of stems) {
    if (bearing === undefined) continue;
    const w = scale;
    const phase = bearing * 0.721 + 1.616;
    const dx = Math.cos(phase),
      dz = Math.sin(phase);
    add(clumps[1], x + dx * 0.627 * w, z + dz * 0.627 * w, 0.354 * w);
    add(clumps[0], x + dx * 0.602 * w + dz * 0.325 * w, z + dz * 0.602 * w - dx * 0.325 * w, 0.179 * w);
    moss(x + dx * 0.8 * w, z + dz * 0.8 * w, 0.673 * w);
    moss(x + dz * 0.68 * w, z - dx * 0.68 * w, 0.392 * w);
  }
  // Root shelves collect a fan of ferns and a few stones just below
  // the lip where they meet the steeper, otherwise bare cliff.
  for (const { x, z, downhill, scale: w, grade } of stems) {
    if (!(grade > 0.76) || Math.max(Math.abs(x), -z) > 66) continue;
    const dx = Math.cos(downhill),
      dz = Math.sin(downhill);
    const px = x + dx * w * 0.617,
      pz = z + dz * w * 0.617;
    if (!suited(px, pz)) continue;
    add(fronds[r() < 0.5 ? 0 : 1], px, pz, w * r(0.584, 0.721));
    moss(px, pz, w * 0.63);
    const toe = w * r(-0.49, 0.49);
    const u = x + dx * w * 1.19 + dz * toe,
      v = z + dz * w * 1.19 - dx * toe;
    if (grade > 1.018 && suited(u, v)) {
      const y = ground(u, v);
      const width = w * r(0.687, 0.962);
      stone.put(
        r,
        u,
        y - w * 0.729,
        v,
        width,
        w * r(1.236, 1.549),
        0.79 * width,
        -downhill + 1.57,
        tint(graniteTone(r()), 0.878),
      );
      chips(u + dx * 0.47 * w, v + dz * 0.47 * w, w);
    }
  }
  return plants.build();
}
