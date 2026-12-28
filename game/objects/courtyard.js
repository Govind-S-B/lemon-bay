import { TAU, random } from '../../scenery/core.js';
import { group, box, beam, drum, rod, relief } from './kit.js';
import { surface, sweep, rings, bead, tone, sat } from './sculpt.js';
import { lime, clay, stain, frond, linen, glow } from './fresco.js';

export const milk = 0xffebc7,
  sand = 0xe6c492,
  tile = 0xc05534,
  teal = 0x438278,
  night = 0x332232,
  ink = 0x382630,
  cedar = 0x86402d,
  apricot = 0xf8ab53;
export const ease = (a, b, t) => {
  const k = sat((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// Section through a moulded plaster wall, planter or kiln. Each ring gives
// height, width, depth and corner radius, with an optional shift and value.
export function ware(p, color, x, y, z, rows, finish = lime, deform) {
  const sides = 5;
  const node = surface(
    p,
    color,
    4 * sides,
    rows.length - 1,
    (u, v) => {
      const [h, w, d, r, dx = 0, dz = 0, value = 1] = rows[Math.round(v * (rows.length - 1))];
      const i = Math.round(u * 4 * sides),
        corner = Math.floor(i / sides);
      const a = (corner + (i % sides) / (sides - 1)) * Math.PI * 0.5;
      const radius = Math.min(r, 0.499 * w, 0.499 * d);
      const s = (corner < 2 ? 1 : -1) * (w * 0.5 - radius) + radius * Math.sin(a);
      const t = (corner === 0 || corner === 3 ? 1 : -1) * (d * 0.5 - radius) + radius * Math.cos(a);
      const point = [s + dx, h, t + dz, tone(value)];
      return deform ? deform(point, s, t, v) : point;
    },
    finish,
    true,
  );
  node.position.set(x, y, z);
  return node;
}

// y is the underside. A tight roll on a broader corner keeps the edge
// bright without blowing the whole plane up like a cushion.
export function slab(p, color, x, y, z, w, h, d, r = 0.14, finish = lime, edge = 0.031) {
  const e = Math.min(h * 0.31, r * 0.71, edge, w * 0.22, d * 0.22);
  return ware(
    p,
    color,
    x,
    y,
    z,
    [
      [0, 0.001, 0.001, 0.001],
      [0, w - 2 * e, d - 2 * e, r - e, 0, 0, 0.89],
      [e, w, d, r, 0, 0, 0.94],
      [h - e, w, d, r],
      [h, w - 2 * e, d - 2 * e, r - e, 0, 0, 1.039],
      [h, 0.001, 0.001, 0.001],
    ],
    finish,
  );
}

export function step(p, color, x, z, w, d, h = 0.105, angle = 0, finish = lime) {
  slab(p, color, x, 0.003, z, w, h, d, 0.22, finish, 0.027).rotation.y = angle;
}

// A portal springs from straight jambs; the shoulders ease into its crown.
export function arch(p, c, x, y, z, w, h, d, round = 0.39, finish = stain, edge = 0.013) {
  const pts = [
    [-w / 2, 0],
    [w / 2, 0],
  ];
  const r = Math.min(0.5 * w, round * w, 0.68 * h);
  for (const sign of [1, -1]) {
    for (let i = 0; i <= 5; i++) {
      const a = ((sign > 0 ? i : 5 - i) * Math.PI) / 10;
      pts.push([sign * (w * 0.5 - r + r * Math.cos(a)), h - r + r * Math.sin(a)]);
    }
  }
  return relief(p, c, x, y, z, pts, d, edge, finish);
}

export function casement(parent, x, y, z, w, h, angle = 0, shutter = teal, lit = true) {
  const p = group(parent, x, y, z, angle);
  arch(p, 0x815040, 0, -0.028, 0, w + 0.108, h + 0.085, 0.057, 0.196);
  arch(p, night, 0, 0, 0.033, w + 0.029, h + 0.027, 0.041, 0.185);
  if (lit) {
    arch(p, 0xffb557, 0.022 * w, 0.052, 0.063, w * 0.86, h - 0.088, 0.021, 0.15, glow, 0.004);
    arch(p, 0xffde87, 0.042 * w, 0.075, 0.08, w * 0.72, h * 0.56, 0.012, 0.13, glow, 0.003);
  }
  const l = shutter ? -0.13 : 0.072;
  box(p, ink, l * w, 0.493 * h, 0.1, 0.041, h * 0.977, 0.049, 0.011, stain);
  if (h > 0.49) box(p, ink, 0, 0.731 * h, 0.102, w, 0.036, 0.051, 0.009, stain);
  if (shutter) {
    const slide = group(p, -0.55 * w, 0.019, 0.093, -0.249);
    box(slide, shutter, 0.198 * w, 0.492 * h, 0, 0.411 * w, h, 0.067, 0.025, stain);
    box(slide, 0x365456, 0.391 * w, 0.49 * h, 0.023, 0.024, h * 0.999, 0.043, 0.007, stain);
  }
  slab(p, sand, 0, -0.06, 0.075, w + 0.203, 0.075, 0.245, 0.061, lime, 0.018);
  return p;
}

// Leaves are a folded triangle across a bent blade, grouped by the light
// on one stem. The folded edge is still visible at the village camera.
export function leaf(parent, x, y, z, yaw, length, width, lift, color, bow = 0.13) {
  const p = group(parent, x, y, z, yaw);
  return surface(
    p,
    color,
    4,
    5,
    (u, t) => {
      const f = Math.sin(Math.PI * t);
      const shape = Math.max(0.003, Math.sqrt(Math.max(f, 0)) * (1.16 - 0.35 * t));
      const side = (2 * u - 1) * width * shape;
      const ridge = shape * width * (0.35 - 0.524 * (2 * u - 1) ** 2);
      return [
        side + 0.067 * length * f,
        t * lift + bow * f + ridge,
        length * t,
        tone((0.743 + 0.441 * t) * (u === 0.5 ? 1.07 : 0.944)),
      ];
    },
    frond,
    false,
    true,
  );
}
export function spray(parent, x, y, z, size, seed = 1, flower = 0) {
  const r = random(seed * 111 + 4);
  const p = group(parent, x, y, z, r(0, TAU));
  p.scale.setScalar(size);
  for (let i = 0; i < 10; i++) {
    const k = i / 9;
    const span = r(0.76, 1.13);
    leaf(
      p,
      0,
      0.014,
      0,
      i * 2.397,
      (1.02 - 0.81 * k) * span,
      r(0.157, 0.265),
      (-0.278 + 1.47 * k) * span,
      [0x377355, 0x609c43, 0x8ba438, 0x447656][i % 4],
      0.277,
    );
  }
  if (flower) {
    for (let j = 0; j < 4; j++) {
      const a = j * 2.34;
      const tint = j === 1 ? 0xffb64e : flower;
      const dx = 0.5 * Math.sin(a),
        dz = 0.431 * Math.cos(a),
        dy = r(0.47, 1.25);
      beam(p, 0x567633, [0, 0, 0], [dx, dy, dz], 0.034, 0.034, frond, 0.003);
      bead(p, tint, dx, dy, dz, 0.194, 0.174, 0.173, linen, 7);
      bead(p, 0xffc856, dx + 0.042, dy + 0.114, dz + 0.038, 0.101, 0.084, 0.099, glow, 5);
    }
  }
  return p;
}
export function planter(parent, x, y, z, size = 1, tint = tile, flower = 0) {
  const p = group(parent, x, y, z, 0.81);
  p.scale.setScalar(size);
  rings(
    p,
    tint,
    [
      [0, 0.148, 0.14],
      [0.04, 0.174, 0.179],
      [0.27, 0.22, 0.22],
      [0.322, 0.248, 0.239],
      [0.356, 0.237, 0.231],
      [0.362, 0.19, 0.19],
      [0.316, 0.18, 0.18],
    ],
    clay,
    { segments: 11, steps: 1 },
  );
  drum(p, night, 0, 0.314, 0, 0.19, 0.021, 0.19, stain, 9);
  spray(p, 0, 0.337, 0, 0.371, 31 + Math.round(size * 331), flower);
  return p;
}
export function ivy(parent, x, y, z, s = 0.32, tint = 0x629b3c) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(s);
  const stem = [
    [0, 0, 0, 0.048],
    [0.28, 0.01, 0.38, 0.05],
    [0.32, -0.54, 0.53, 0.04],
    [0.022, -1.431, 0.46, 0.031],
    [0.13, -2.023, 0.376, 0.009],
  ];
  sweep(p, 0x507533, stem, frond, { sides: 5, steps: 2 });
  for (let j = 0; j < 8; j++) {
    const t = j / 8;
    const a = j % 2 ? -1.052 : 1.131;
    leaf(
      p,
      0.28 * (1 - t),
      0.015 - t * 1.92,
      0.426,
      a,
      0.591 * (1 - t * 0.61),
      0.24 * (1 - t * 0.53),
      -0.443,
      j % 3 ? tint : 0x9ab93e,
      0.158,
    );
  }
  return p;
}
export function rail(p, x, y, z, w, h = 0.406, angle = 0) {
  const frame = group(p, x, y, z, angle);
  const n = Math.ceil(w / 0.356);
  for (let i = 0; i <= n; i++) {
    const dx = w * (i / n - 0.5);
    box(frame, 0x485552, dx, h * 0.5, 0, 0.034, h, 0.035, 0.008, stain);
  }
  box(frame, 0x4f645c, 0, h, 0, w + 0.061, 0.049, 0.053, 0.012, stain);
  return frame;
}

// A single sun sail. The tension is higher at the two cords, so the
// scallop belongs to the whole sheet rather than a series of stripes.
export function sail(parent, x, y, z, width, depth, fall, color, angle = 0) {
  const p = group(parent, x, y, z, angle);
  const at = (u, v) => {
    const roll = 0.5 - 0.5 * Math.cos(TAU * u);
    const pull = roll * (0.51 + 0.49 * v);
    const rim = Math.max(0, v - 0.922) / 0.078;
    return [
      width * (u - 0.5) * (1 - 0.031 * Math.sin(Math.PI * v)),
      -fall * v -
        0.118 * pull -
        0.091 * Math.sin(v * Math.PI) +
        0.019 * Math.cos(u * TAU * 5) -
        rim * (0.084 + 0.071 * roll),
      depth * (v - rim * 0.056) + 0.029 * pull,
      tone(1 - 0.151 * rim + 0.042 * Math.cos(u * TAU * 5)),
    ];
  };
  surface(p, color, 20, 13, at, linen, false, true);
  surface(
    p,
    0xffefc4,
    20,
    1,
    (u, v) => {
      const pt = at(u, 0.801 + 0.062 * v);
      pt[1] += 0.007;
      return pt;
    },
    linen,
    false,
    true,
  );
  for (const i of [-1, 1]) {
    const dx = width * 0.496 * i;
    rod(p, ink, [dx, -0.011, 0], [dx, -fall, depth * 0.95], 0.019, stain, 0.018, 6);
  }
  return p;
}
