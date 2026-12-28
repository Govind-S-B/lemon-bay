// Limewashed masonry, split chestnut posts and the runnels of blue clay
// tiles used by the open workshops along the bay.
import { group, timber, rod, WOOD, LEAF, STONE } from '../../game/objects/kit.js';
import { rings, surface, sweep, tone, bead } from '../../game/objects/sculpt.js';
import { random, TAU } from '../../scenery/core.js';

export const lime = 0xf0dec0,
  shell = 0xffecd0,
  ochre = 0xc7874c,
  nut = 0x8e5031,
  earth = 0x5c3226,
  clay = 0xc35031,
  red = 0xc33227,
  iron = 0x394353,
  aqua = 0x28847b,
  stone = 0xb7a597;
export const sides = [-1, 1];

// Each section describes an asymmetric superellipse. Use straighter sides
// at knee level, rounding into a softer plane as the mass rises.
export function form(p, c, x, y, z, sections, power = 0.45, mat = STONE, n = 20) {
  const q = group(p, x, y, z);
  rings(q, c, sections, mat, { shape: power, segments: n, steps: 1 });
  return q;
}

// Each block has a short worn arris, a subtly tapered face, and a
// quarter tone of staining under the lip.
export function block(p, c, x, y, z, w, h, d, r = 0.064, mat = STONE) {
  const a = 0.5 * w,
    b = 0.5 * d,
    u = 0.5 * h;
  const e = Math.min(u * 0.62, a * 0.4, b * 0.4, r);
  return form(
    p,
    c,
    x,
    y,
    z,
    [
      [-u, 0.001, 0.001],
      [-u, a - e, b - e, b - e, 0, 0.8],
      [-u + e, a, b, b, 0, 0.95],
      [u - e, a * 0.994, b, b, 0.063 * e],
      [u - e * 0.25, a - 0.31 * e, b - 0.31 * e],
      [u, a - e, b - e],
      [u, 0.001, 0.001],
    ],
    Math.max(0.19, Math.min(0.48, 0.22 + e / Math.min(w, d))),
    mat,
    16,
  );
}

export function pier(p, x, z, h, w = 0.205, dx = 0, dz = 0) {
  const m = group(p, x, 0, z);
  block(m, stone, 0, 0.135, 0, w + 0.134, 0.31, w + 0.143, 0.053);
  const a = w / 2;
  form(
    m,
    nut,
    0,
    0,
    0,
    [
      [0.22, a * 1.07, a * 1.11, a * 1.06, 0, 0.71],
      [0.39, a * 1.02, a * 1.04, a, 0, 0.97],
      [h * 0.63, a * 0.9, a * 0.96 + dz * 0.66, a * 0.91 - dz * 0.66, dx * 0.63],
      [h, a, a + dz, a - dz, dx, 0.81],
      [h, 0.001, 0.001 + dz, 0.001 - dz, dx, 0.88],
    ],
    0.29,
    WOOD,
    12,
  );
  return m;
}

// Roof coordinates start at the high edge, with rain running toward +z.
// The tile shoulders brighten along the arch, with a narrow dark return
// where one course laps over the next.
export function tiles(
  p,
  x,
  y,
  z,
  width,
  depth,
  drop,
  n,
  m,
  turn = 0,
  colors = [0x266b99, 0x235c82, 0x29658b, 0x317499, 0x326d8b],
) {
  const q = group(p, x, y, z, turn);
  const w = width / n,
    len = depth / m;
  const rand = random(3791 + n);
  const rise = (t) => -drop * t - Math.min(0.077, depth * 0.048) * Math.sin(Math.PI * t);
  const slope = Math.atan2(drop, depth);
  const thick = Math.hypot(depth, drop);
  timber(
    q,
    0x1c3954,
    0,
    -0.5 * drop - 0.167,
    0.5 * depth,
    width - 0.074,
    0.133,
    thick - 0.045,
    0.028,
  ).rotation.x = slope;
  for (const s of sides) {
    timber(
      q,
      nut,
      s * (width * 0.5 - 0.101),
      -drop * 0.5 - 0.173,
      depth * 0.5,
      0.104,
      0.193,
      thick - 0.076,
      0.031,
    ).rotation.x = slope;
  }
  timber(q, nut, 0, rise(1) - 0.097, depth - 0.093, width - 0.054, 0.146, 0.148, 0.033);
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * w - width * 0.5;
    for (let j = 0; j < m; j++) {
      const color = colors[Math.floor(rand(0, colors.length))];
      const start = j * len,
        run = len + (j === m - 1 ? 0.026 : 0.107) + rand(-0.012, 0.013);
      const offset = rand(-0.008, 0.008);
      const rows = [
        [0, -0.012, 0.79],
        [0.25, 0.007, 0.95],
        [0.925, 0.052, 1.02],
        [1, 0.05, 1.03],
        [1.014, 0.033, 0.9],
        [1.014, -0.019, 0.59],
        [0.968, -0.064, 0.48],
        [0.72, -0.092, 0.5],
      ];
      surface(
        q,
        color,
        8,
        rows.length - 1,
        (u, v) => {
          const [t, h, f] = rows[Math.round(v * (rows.length - 1))];
          const arch = Math.pow(Math.sin(Math.PI * u), 0.69);
          const d = start + t * run;
          const widthScale = 1.017 + 0.051 * t;
          const corner = Math.abs(2 * u - 1) ** 5;
          return [
            cx + (u - 0.5) * w * widthScale,
            rise(d / depth) + arch * w * 0.24 + h + offset,
            d - 0.022 * corner * t * t,
            tone(f * (0.817 + 0.183 * arch)),
          ];
        },
        0,
        false,
        true,
      );
    }
  }
  return q;
}

export function flower(p, x, y, z, size = 0.09, c = shell) {
  const f = group(p, x, y, z);
  for (let k = 0; k < 5; k++) {
    const a = (k * TAU) / 5;
    bead(
      f,
      c,
      0.61 * size * Math.sin(a),
      0,
      0.61 * size * Math.cos(a),
      0.485 * size,
      0.39 * size,
      0.48 * size,
      0,
      5,
    );
  }
  bead(f, 0xf7ac22, 0, 0.28 * size, 0, 0.39 * size, 0.31 * size, 0.39 * size, 0, 5);
  return f;
}

// A tight heart, three mature leaves and several slender new shoots.
export function herbs(p, x, y, z, size = 0.4, bloom = 0, seed = 0) {
  const q = group(p, x, y, z, seed);
  q.scale.setScalar(size);
  const rand = random(1707 + seed * 100);
  for (let k = 0; k < 8; k++) {
    const l = group(q, 0, 0, 0, 2.4 * k);
    const reach = rand(0.73, 1.04) * (1 - k * 0.085);
    const h = 0.42 + 0.132 * k + rand(-0.11, 0.23);
    const w = rand(0.194, 0.34);
    sweep(
      l,
      [0x538432, 0x79a331, 0x609635, 0x94b134][k % 4],
      [
        [0, 0, 0, 0.042, 0.023, 0.48],
        [0, h * 0.62, reach * 0.46, w * 0.76, 0.058, 0.88],
        [-0.042, h * 0.82, reach * 0.73, w, 0.079],
        [0.033, h * 0.76, reach * 0.95, 0.81 * w, 0.069],
        [0.066, h * 0.57, reach * 1.12, 0.121 * w, 0.018, 1.09],
      ],
      LEAF,
      { sides: 6, steps: 1 },
    );
  }
  if (bloom) {
    for (let i = 0; i < 3; i++) {
      const a = 2.41 * i,
        r = rand(0.26, 0.63),
        h = rand(0.95, 1.62);
      const end = [Math.sin(a) * r, h, Math.cos(a) * r];
      rod(q, 0x50732b, [0, 0, 0], end, 0.026, LEAF, 0.017, 5);
      flower(q, ...end, rand(0.16, 0.24), bloom).rotation.x = 0.27 + i * 0.25;
    }
  }
  return q;
}
export function pot(p, x, y, z, size = 0.5, c = clay, bloom = shell) {
  const a = group(p, x, y, z);
  a.scale.setScalar(size);
  form(
    a,
    c,
    0,
    0,
    0,
    [
      [-0.012, 0.43, 0.43],
      [0.08, 0.52, 0.52],
      [0.44, 0.618, 0.618],
      [0.67, 0.6, 0.6],
      [0.695, 0.666, 0.666],
      [0.86, 0.665, 0.665],
      [0.91, 0.607, 0.607],
      [0.91, 0.54, 0.54],
      [0.776, 0.52, 0.52, 0.52, 0, 0.63],
      [0.69, 0.001, 0.001, 0.001, 0, 0.28],
    ],
    0.945,
    0,
    12,
  );
  herbs(a, 0, 0.76, 0, 0.822, bloom, x + z);
  return a;
}

export function flags(p, stones) {
  const rand = random(617);
  for (const [x, z, w, d, turn = 0] of stones) {
    const q = block(
      p,
      [0xc3ac8d, 0xcdb89c, 0xdac5a7][Math.floor(rand(0, 3))],
      x,
      0.021,
      z,
      w,
      rand(0.109, 0.172),
      d,
      0.056,
    );
    q.rotation.y = turn;
  }
}

// A vaulted passage. The shadow inside the opening comes from the
// thickness of the wall and the undersides of its springers.
export function arcade(p, c, x, y, z, width, height, d, opening, rise = 0.61) {
  const arch = group(p, x, y, z);
  const r = opening / 2,
    a = width / 2,
    spring = height - rise;
  const sections = [
    [-d / 2 + 0.058, r + 0.048, 0.027, 0.806],
    [-d / 2 + 0.043, r, 0.012, 0.64],
    [d / 2 - 0.061, r, 0, 0.71],
    [d / 2 - 0.012, r + 0.025, 0.022, 0.94],
    [d / 2, r + 0.081, 0.088, 1],
    [d / 2 - 0.003, a - 0.041, height - spring - 0.048, 1],
    [d / 2 - 0.046, a, rise, 0.98],
    [-d / 2 + 0.045, a, rise, 0.961],
    [-d / 2, a - 0.04, rise - 0.047, 0.86],
    [-d / 2 + 0.003, r + 0.039, 0.069, 0.78],
    [-d / 2 + 0.058, r + 0.048, 0.027, 0.806],
  ];
  const n = 18;
  surface(
    arch,
    c,
    n,
    sections.length - 1,
    (u, v) => {
      const [z, w, b, f] = sections[Math.round(v * (sections.length - 1))];
      const i = Math.round(u * n),
        j = i - 1;
      const t = Math.max(0, Math.min(1, j / (n - 2)));
      const angle = t * Math.PI;
      // The outer edge runs along the side, over the roof and back down.
      const outer = Math.round(v * (sections.length - 1)) >= 5 && Math.round(v * (sections.length - 1)) <= 8;
      const X = outer ? Math.max(-1, Math.min(1, (t - 0.5) * 2.667)) : -Math.cos(angle);
      const Y = outer ? Math.min(1, t * 8, (1 - t) * 8) : Math.sin(angle);
      const brightness = i === 0 || i === n ? 0.786 : 1 + 0.217 * Math.min(1, (z + d / 2) / d);
      return [
        X * w,
        i === 0 || i === n ? 0 : spring + Y * (outer ? b : rise * 0.69 + b),
        z,
        tone(f * brightness),
      ];
    },
    STONE,
    false,
    false,
  );
  return arch;
}
