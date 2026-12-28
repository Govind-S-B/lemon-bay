import { TAU, random } from '../../scenery/core.js';
import {
  group,
  joint,
  box,
  ball,
  rod,
  timber,
  drum,
  relief,
  bark,
  cream,
  WOOD,
  LEAF,
  METAL,
  LAMP,
} from './kit.js';

// Whitewashed stone, natural cedar, weathered paint and wool are shared
// across the market. Give each trade one distinctive roof and accent.
export const milk = 0xf1e4c9,
  oat = 0xe3c698,
  plaster = 0xeeddb8,
  biscuit = 0xccad86,
  espresso = 0x55382c,
  cedar = 0x985f39,
  caramel = 0xbc834d,
  slate = 0x464553,
  glass = 0x3d5453,
  frame = 0x815038,
  poppy = 0xe25136,
  pineGreen = 0x416959,
  moss = 0x83af3a,
  flax = 0xffc743,
  trimStone = 0xc0afa1;
export const terracotta = [0xb0603e, 0xa55036, 0xb96744, 0x954e35, 0xb35738];
export const bay = [0x486066, 0x52696c, 0x516266, 0x576c6d, 0x617473];
export const slateTiles = [0x5a5756, 0x705f54, 0x635958, 0x766358];
export const ochre = [0xc5814e, 0xc48751, 0xd19457, 0xbb7145, 0xd08e55];

// Local +z is the front of a facade. Turn a frame once to reuse the same
// joinery on the sides of a house or on the face of a circular tower.
export function medallion(parent, c, x, y, z, r, d, finish = 0, sides = 20) {
  const disc = drum(parent, c, x, y, z, r, d, r, finish, sides, 0.032);
  disc.rotation.x = Math.PI * 0.5;
  return disc;
}
export function arch(parent, c, x, y, z, w, h, d, round = 0.5, finish = 0, edge = 0.023) {
  const points = [
    [-w / 2, 0],
    [w / 2, 0],
  ];
  for (let i = 0; i <= 12; i++) {
    const a = (Math.PI * i) / 12;
    points.push([w * 0.5 * Math.cos(a), h - round * w + round * w * Math.sin(a)]);
  }
  return relief(parent, c, x, y, z, points, d, edge, finish);
}
export function frontDoor(parent, x, y, z, w, h, c, metal = 0xf5b647) {
  const p = group(parent, x, y, z);
  arch(p, espresso, 0, 0, 0, w + 0.192, h + 0.126, 0.135, 0.44, WOOD, 0.036);
  arch(p, caramel, 0, 0.012, 0.07, w + 0.124, h + 0.088, 0.105, 0.44, WOOD);
  arch(p, 0x492f2c, 0, 0, 0.127, w + 0.03, h + 0.012, 0.073, 0.44);
  arch(p, c, 0, 0, 0.171, w - 0.052, h - 0.025, 0.042, 0.44, WOOD, 0.019);
  for (let j = -2; j <= 2; j++) {
    const dx = (j * w) / 5;
    const height = h - w * 0.44 * (1 - Math.sqrt(1 - (Math.abs(j) * 0.4 + 0.104) ** 2)) - 0.073;
    timber(p, c, dx, height * 0.5, 0.199, w * 0.18, height, 0.045, 0.018);
  }
  for (const a of [0.195, 0.643]) {
    const b = group(p, -0.33 * w, a * h, 0.248);
    box(b, espresso, 0, 0, 0, 0.316 * w, 0.066, 0.04, 0.017, WOOD);
    ball(b, metal, 0.116 * w, 0, 0.021, 0.026, 0.026, 0.022);
  }
  medallion(p, espresso, 0.289 * w, h * 0.394, 0.262, 0.082, 0.046);
  ball(p, metal, 0.289 * w, h * 0.394, 0.323, 0.073, 0.074, 0.079, METAL);
  const eye = group(p, 0, h - 0.31 * w, 0.257);
  medallion(eye, oat, 0, 0, 0, w * 0.188, 0.057);
  medallion(eye, glass, 0, 0, 0.043, w * 0.145, 0.05);
  for (let i = 0; i < 2; i++)
    timber(eye, milk, 0, 0, 0.074, w * 0.294, 0.033, 0.025, 0.01).rotation.z = i * Math.PI * 0.5;
  return p;
}
export function pane(parent, x, y, z, width, h, shutters = 0, lit = false) {
  const p = group(parent, x, y, z);
  timber(p, espresso, 0, 0, 0, width + 0.164, h + 0.166, 0.142);
  box(p, oat, 0, 0, 0.053, width + 0.107, h + 0.109, 0.104, 0.038);
  box(p, lit ? 0xffb146 : glass, 0, 0, 0.12, width, h, 0.041, 0.024, lit ? LAMP : 0);
  for (const sx of [-1, 1]) {
    if (shutters) {
      const f = group(p, sx * (width * 0.5 + 0.191), 0, 0.076);
      f.rotation.y = -sx * 0.2;
      timber(f, shutters, 0, 0, 0, 0.222, h + 0.06, 0.087, 0.031);
      for (const dy of [-1, 1]) timber(f, shutters, 0, dy * h * 0.313, 0.044, 0.248, 0.081, 0.041, 0.014);
    }
    if (!lit) box(p, 0x788e88, sx * 0.244 * width, 0.216 * h, 0.14, width * 0.39, h * 0.398, 0.018, 0.007);
  }
  timber(p, cream, 0, 0, 0.156, 0.055, h + 0.036, 0.049, 0.012);
  timber(p, cream, 0, 0, 0.156, width + 0.036, 0.051, 0.052, 0.012);
  timber(p, cedar, 0, -h * 0.5 - 0.108, 0.105, width + 0.344, 0.116, 0.242, 0.03);
  return p;
}

// Shingled gable. The profile is a sequence of ridge-to-eave points.
// Offset the end joints from course to course, and ease the fascia outward.
export function pitchedRoof(parent, profile, depth, colors, seed, trim = caramel) {
  const rand = random(seed);
  const n = Math.max(4, Math.round(depth / 0.48));
  for (const side of [-1, 1]) {
    for (let i = 1; i < profile.length; i++) {
      const [x, y] = profile[i - 1],
        [u, v] = profile[i];
      const run = Math.hypot(u - x, v - y);
      const slope = Math.atan2(v - y, u - x) * side;
      const course = group(parent, (side * (x + u)) / 2, (y + v) / 2, 0);
      course.rotation.z = slope;
      timber(course, espresso, 0, -0.026, 0, run + 0.094, 0.144, depth + 0.103, 0.04);
      for (const end of [-1, 1]) {
        timber(course, trim, 0, -0.018, end * (depth / 2 + 0.017), run + 0.091, 0.148, 0.119, 0.035);
      }
      const width = depth / n;
      const shift = i % 2 ? 0.5 : 0;
      for (let j = 0; j < n + shift; j++) {
        const a = Math.max(0, j - shift) * width,
          b = Math.min(n, j + 1 - shift) * width;
        const tile = box(
          course,
          colors[Math.floor(rand(0, colors.length))],
          side * 0.036,
          0.101 + rand(-0.009, 0.01),
          (a + b - depth) / 2,
          run + 0.146,
          0.126,
          b - a + 0.015,
          0.047,
        );
        tile.rotation.z = 0.081 * side;
        tile.rotation.y = rand(-0.013, 0.013);
      }
      if (i === profile.length - 1)
        timber(course, trim, side * run * 0.5, -0.046, 0, 0.167, 0.203, depth + 0.116);
    }
  }
  const high = profile[0][1];
  for (let i = 0; i < n; i++) {
    const z = depth * ((i + 0.5) / n - 0.5);
    const ridge = drum(
      parent,
      colors[i % colors.length],
      0,
      high + 0.124,
      z,
      0.149,
      depth / n + 0.096,
      0.171,
      0,
      12,
      0.045,
    );
    ridge.rotation.x = Math.PI / 2;
  }
}
export function foundation(parent, width, d, color = trimStone) {
  box(parent, 0x8c766d, 0, 0.124, 0, width, 0.248, d, 0.084);
  for (let k = 0; k < 4; k++) {
    const len = k % 2 ? d : width;
    const side = group(parent, 0, 0, 0, (k * Math.PI) / 2);
    const n = Math.ceil(len / 0.721);
    for (let i = 0; i < n; i++)
      box(
        side,
        i % 3 ? color : 0xbba697,
        len * ((i + 0.5) / n - 0.5),
        0.186,
        (k % 2 ? width : d) * 0.5 - 0.046,
        len / n - 0.012,
        0.337,
        0.239,
        0.061,
      );
  }
}
export function steps(parent, x, z, width = 1.2, rise = 0.378, n = 3) {
  for (let i = 0; i < n; i++) {
    const dim = rise * (1 - i / n);
    box(parent, i % 2 ? 0xbda895 : 0xd5c1a8, x, dim / 2, z + 0.22 * i, width + i * 0.044, dim, 0.39, 0.047);
  }
}
export function fence(parent, x, z, length, turn = 0, h = 0.709, c = 0xc59865) {
  const p = group(parent, x, 0, z, turn);
  for (const height of [0.315, 0.699]) timber(p, c, 0, height * h, 0, length, 0.145 * h, 0.086, 0.022);
  const n = Math.max(2, Math.round(length / 0.489));
  for (let i = 0; i <= n; i++) {
    const height = h * (1 - 0.065 * Math.sin(2.41 * i));
    const post = timber(p, c, (i / n - 0.5) * length, 0.454 * height, 0.082, 0.177, height, 0.155, 0.051);
    post.rotation.z = 0.048 * Math.sin(1.85 * i);
  }
}

export function leafSpray(parent, x, y, z, size, seed, flowers = false) {
  const r = random(seed),
    p = group(parent, x, y, z, r(0, TAU));
  p.scale.setScalar(size);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const stem = group(p, 0, 0, 0, a);
    const l = ball(
      stem,
      [0x5f9229, 0x84ae2c, 0x499139, 0x99c53e][i % 4],
      0,
      r(0.26, 0.52),
      r(0.29, 0.654),
      0.283,
      0.159,
      r(0.455, 0.595),
      LEAF,
      0,
    );
    l.rotation.x = r(0.21, 0.81);
  }
  if (flowers) {
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4,
        px = 0.48 * Math.sin(a),
        pz = 0.48 * Math.cos(a);
      const h = r(0.63, 1.12);
      ball(p, i % 3 === 0 ? flax : flowers === true ? 0xffebe2 : flowers, px, h, pz, 0.247, 0.167, 0.218, 0, 0);
      ball(p, 0xffb226, px, h + 0.119, pz, 0.092, 0.066, 0.087, 0, 0);
    }
  }
  return p;
}
export function flowerBox(parent, x, y, z, width, flower = 0xf86a4d) {
  const p = group(parent, x, y, z);
  box(p, cedar, 0, 0.044, 0, width, 0.229, 0.284, 0.034, WOOD);
  timber(p, caramel, 0, 0.146, 0, width + 0.071, 0.071, 0.333, 0.031);
  for (const u of [-0.32, 0, 0.32])
    leafSpray(p, u * width, 0.147, 0.056, 0.237, 328 + Math.floor(u * 99), flower);
}
export function planter(parent, x, z, size, petals = 0xff8052) {
  const p = group(parent, x, 0.01, z);
  p.scale.setScalar(size);
  drum(p, 0xd47348, 0, 0.19, 0, 0.208, 0.404, 0.29, 0, 11);
  drum(p, 0xeb8c54, 0, 0.357, 0, 0.325, 0.113, 0.326, 0, 11);
  leafSpray(p, 0, 0.402, 0, 0.391, 3481, petals);
  return p;
}
export function pennant(parent, x, y, z, size = 1, cloth = poppy) {
  const p = group(parent, x, y, z, 0.731);
  p.scale.setScalar(size);
  rod(p, bark, [0, 0, 0], [0, 1, 0], 0.035, WOOD);
  ball(p, flax, 0, 1.014, 0, 0.077, 0.082, 0.077);
  const flag = joint(p, 0, 0.89, 0);
  relief(
    flag,
    cloth,
    0,
    0,
    0,
    [
      [0, 0.047],
      [-0.287, 0.079],
      [-0.572, 0.043],
      [-0.839, 0.083],
      [-0.586, -0.084],
      [-0.814, -0.271],
      [-0.501, -0.203],
      [-0.232, -0.261],
      [0, -0.239],
    ],
    0.043,
    0.012,
  );
  ball(flag, cream, -0.226, -0.093, 0.043, 0.073, 0.081, 0.024);
  return (t) => {
    flag.rotation.y = 0.19 + 0.263 * Math.sin(t * 3.14);
    flag.rotation.z = 0.062 * Math.sin(t * 2.51);
  };
}

// Wide split shakes. Work in the plane of the roof so the stepped edges
// and small corner cuts stay in proportion on roofs of different pitches.
// Each strip is one face even where the colour changes between courses.
export function shakes(
  parent,
  profile,
  depth,
  colors,
  seed,
  { fascia = cedar, cap = espresso, spacing = 0.633 } = {},
) {
  const r = random(seed);
  const n = Math.max(3, Math.round(depth / spacing));
  const sides = [-1, 1];
  for (const s of sides) {
    for (let i = 1; i < profile.length; i++) {
      const [x0, h0] = profile[i - 1],
        [x1, h1] = profile[i];
      const len = Math.hypot(x1 - x0, h1 - h0);
      const a = group(parent, (s * (x0 + x1)) / 2, (h0 + h1) / 2);
      a.rotation.z = s * Math.atan2(h1 - h0, x1 - x0);
      timber(a, 0x4d2730, 0, -0.065, 0, len + 0.076, 0.179, depth + 0.05, 0.026);
      const width = depth / n,
        shift = i % 2 ? 0.342 : 0;
      for (let j = 0; j < n + shift; j++) {
        const start = Math.max(0, j - shift) * width,
          end = Math.min(n, j + 1 - shift) * width;
        const offset = r(0.022, 0.063);
        const p = group(a, s * offset, 0.068, (start + end - depth) / 2);
        p.rotation.z = 0.112 * s;
        const l = len + 0.139;
        const w = end - start - 0.008;
        const board = group(p);
        board.rotation.x = -Math.PI / 2;
        const cut = r(0.021, 0.084);
        const wood = colors[Math.floor(r(0, colors.length))];
        const outline = [
          [-l * 0.5, -w * 0.5],
          [l * 0.5 - cut, -w * 0.5],
          [l * 0.5, -w * 0.5 + cut],
          [l * 0.5, w * 0.5 - cut * 0.6],
          [l * 0.5 - cut * 0.6, w * 0.5],
          [-l * 0.5, w * 0.5],
        ];
        if (s < 0) for (const v of outline) v[0] *= -1;
        relief(board, wood, 0, 0, 0, outline, 0.118, 0.009);
        if (r() > 0.731 && w > 0.41) {
          const dx = s * (len * 0.5 + 0.012),
            z = r(-0.27, 0.27) * w;
          box(p, 0x61382b, dx, 0.058, z, 0.116, 0.005, 0.018, 0.002);
        }
      }
      for (const end of sides) {
        const z = end * (depth * 0.5 + 0.056);
        timber(a, fascia, s * 0.019, -0.012, z, len + 0.133, 0.258, 0.139, 0.027);
        timber(a, cap, s * 0.023, -0.094, z + 0.069 * end, len + 0.118, 0.07, 0.063, 0.012);
        if (i === profile.length - 1) {
          const x = s * (len * 0.5 + 0.044);
          box(a, cap, x, 0.036, z, 0.162, 0.279, 0.179, 0.024);
          box(a, 0xffbd61, x, 0.041, z + end * 0.096, 0.062, 0.058, 0.029, 0.007);
        }
      }
      if (i === profile.length - 1)
        timber(a, fascia, s * len * 0.5, -0.067, 0, 0.133, 0.206, depth + 0.136, 0.019);
    }
  }
  const top = profile[0][1];
  timber(parent, cap, 0, top + 0.112, 0, 0.291, 0.223, depth + 0.446, 0.048);
  for (const s of sides) {
    box(parent, fascia, 0, top + 0.122, s * (depth * 0.5 + 0.034), 0.326, 0.266, 0.145, 0.026);
    box(parent, 0xf6be67, 0, top + 0.113, s * (depth * 0.5 + 0.229), 0.101, 0.101, 0.027, 0.012).rotation.z =
      Math.PI * 0.25;
  }
}

// Stacked produce boxes. The open top can hold a separate animated load.
export function crate(parent, x, y, z, size = 1, turn = 0, paint = caramel) {
  const b = group(parent, x, y, z, turn);
  b.scale.setScalar(size);
  box(b, espresso, 0, 0.107, 0, 0.938, 0.19, 0.771, 0.026);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) timber(b, cedar, s * 0.413, 0.237, t * 0.312, 0.128, 0.493, 0.127, 0.011);
    for (const j of [0, 1]) {
      const color = j ? paint : 0xa75928;
      timber(b, color, 0, 0.125 + 0.201 * j, 0.394 * s, 0.995, 0.177, 0.064, 0.016);
      timber(b, color, 0.487 * s, 0.124 + 0.201 * j, 0, 0.078, 0.177, 0.798, 0.012);
      for (const t of [-1, 1])
        box(b, espresso, t * 0.412, 0.124 + 0.202 * j, 0.432 * s, 0.044, 0.046, 0.012, 0.004);
    }
    timber(b, 0xffbd66, 0.477 * s, 0.445, 0, 0.131, 0.097, 0.877, 0.017);
    timber(b, 0xe99244, 0, 0.441, 0.401 * s, 0.887, 0.106, 0.076, 0.02);
  }
  return b;
}
