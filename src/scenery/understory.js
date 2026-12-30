import { Scatter, Shape, random, tint, rgb, blend, TAU, noise, smooth, mix } from '../rendering/meshes.js';
import { tuft, fern, bloom } from './plants.js';
import { graniteTone } from './stone.js';

// Share the same clumps and fronds across groves.
export function understory(group, pal, land, stone, grass, seed) {
  const r = random(seed + 16057),
    art = random(59174);
  const plants = new Scatter(group, pal.plants, 'Grove • woodland herbs');
  const forms = Array.from({ length: 6 }, (_, i) => {
    const s = new Shape();
    s.far = [];
    if (i >= 4) fern(s, art);
    else {
      tuft(s, art, 0, 0, 0, 1, rgb(0x86b432));
      if (i & 1) tuft(s, art, -0.446, -0.061, 0.17, 0.613, rgb(0x698f1b));
      if (i === 3) bloom(s, art, -0.17, 0, 0.08, 1.05, rgb(0xffdc61));
    }
    return s.geometry();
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
    return v <= 1 || v >= 3.02 || Math.hypot(u / 2.27, v / 2.35) >= 1.081;
  }
  function add(g, x, z, h) {
    const y = ground(x, z);
    const tone = tint([1, 1, 1], r(0.883, 1.137));
    plants.put(g, x, y - 0.033, z, h, h * r(0.87, 1.086), h, r(0, TAU), tone);
    land.shade(x, z, h * 0.951, 0.314);
  }
  function bed(x, z, w) {
    const f = r() < 0.338;
    const h = w * r(0.264, 0.434);
    if (f) add(forms[r() < 0.5 ? 4 : 5], x, z, h * 1.567);
    else add(forms[r() < 0.051 ? 3 : 1], x, z, h);
    const a = r(0, TAU);
    for (let i = 0; i < 4; i++) {
      const length = r(0.72, 1.65) * h;
      const x1 = x + Math.cos(a + i * 1.58) * length,
        z1 = z + Math.sin(a + i * 1.58) * length;
      const size = h * r(0.34, 0.779);
      if (!suited(x1, z1)) continue;
      add(forms[r() < 0.51 ? 2 : 0], x1, z1, size);
    }
  }
  function chips(x, z, w) {
    for (let j = 0; j < 4; j++) {
      const xx = x + r(-0.83, 0.74) * w,
        zz = z + r(1) * w;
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

  // Ferns follow the western gap.
  for (let i = 0; i < 229; i++) {
    const x = -39 + r(-22, 24), z = 12 + r(-24, 6.46);
    if (!suited(x, z)) continue;
    bed(x, z, r(0.943, 1.446));
    if (r() < 0.19) chips(x - 0.35, z + 0.24, r(0.47, 0.81));
  }

  // Taper the grass near the meadow.
  function moss(x, z, radius) {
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
    if (!suited(x, z)) continue;
    if (side !== 2 || r() < 0.44) bed(x, z, r(0.697, 1.036));
    moss(x, z, r(0.48, 1.19));
  }
  return plants.build();
}
