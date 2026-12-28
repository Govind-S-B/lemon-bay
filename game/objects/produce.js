import { rings, sweep, tone, surface } from './sculpt.js';
import { TEXTILE } from './kit.js';
import { TAU } from '../../scenery/core.js';
import { group, box, ball, rod, drum, ring, band, lathe, pipe, relief, oak, GOLD, LEAF, WOOD } from './kit.js';
import { milk, poppy, caramel, cedar, medallion } from './craft.js';

export function lemon(parent, x, y, z, size = 1) {
  const l = group(parent, x, y, z);
  l.scale.setScalar(size);
  ball(l, 0xffc41a, 0, 0, 0, 0.524, 0.413, 0.419, 0, 2);
  for (const side of [-1, 1]) ball(l, 0xffbc0c, 0.497 * side, 0, 0, 0.103, 0.109, 0.115);
  for (const side of [-1, 1]) {
    const leaf = ball(
      l,
      side === 1 ? 0x70ad29 : 0x4c9533,
      0.25 * side,
      0.451,
      -0.036,
      0.307,
      0.094,
      0.162,
      LEAF,
    );
    leaf.rotation.z = side * 0.38;
  }
  return l;
}

export function lemonade(parent, x, y, z, size = 1) {
  const cup = group(parent, x, y, z);
  cup.scale.setScalar(size);
  drum(cup, 0xffedaf, 0, 0.061, 0, 0.309, 0.118, 0.326, 0, 18);
  drum(cup, 0xf69f09, 0, 0.469, 0, 0.313, 0.793, 0.418, 0, 18);
  drum(cup, 0xffc715, 0, 0.593, 0, 0.352, 0.561, 0.421, 0, 18);
  band(cup, milk, 0, 0.875, 0, 0.451, 0.104, 0.075, 0, 20);
  drum(cup, 0xffda2a, 0, 0.886, 0, 0.382, 0.051, 0.381, 0, 20);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4;
    box(cup, 0xffef97, 0.197 * Math.sin(a), 0.923, 0.192 * Math.cos(a), 0.202, 0.112, 0.191, 0.038).rotation.y =
      i;
  }
  const straw = group(cup, 0.199, 0.874, -0.135);
  straw.rotation.z = -0.312;
  for (let i = 0; i < 7; i++) drum(straw, i % 2 ? milk : poppy, 0, 0.089 * i, 0, 0.048, 0.091, 0.048, 0, 10);
  const wheel = group(cup, -0.302, 0.89, 0.091, 0.425);
  wheel.rotation.z = 0.28;
  medallion(wheel, 0xffb617, 0, 0, 0, 0.294, 0.125);
  medallion(wheel, 0xfff3c5, 0, 0, 0.069, 0.258, 0.024);
  for (let j = 0; j < 6; j++) {
    const a = group(wheel);
    a.rotation.z = (j * TAU) / 6;
    relief(
      a,
      0xffb800,
      0,
      0,
      0.091,
      [
        [0, 0.044],
        [0.099, 0.187],
        [0.067, 0.209],
        [0, 0.226],
        [-0.082, 0.201],
        [-0.096, 0.178],
      ],
      0.013,
      0.005,
    );
  }
  box(cup, 0xffee95, -0.167, 0.48, 0.327, 0.069, 0.44, 0.044, 0.025).rotation.z = 0.061;
  return cup;
}

export function wheat(parent, x, y, z, size = 1) {
  const ear = group(parent, x, y, z);
  ear.scale.setScalar(size);
  rod(ear, 0xe2942a, [0, 0, 0], [0, 0.936, 0], 0.026, 0, 0.024, 6);
  for (let i = 0; i < 6; i++) {
    const k = i % 2 ? 1 : -1;
    ball(
      ear,
      i % 2 ? 0xffd556 : 0xf7b13c,
      0.068 * k,
      0.434 + i * 0.086,
      0,
      0.061,
      0.134,
      0.057,
      0,
      0,
    ).rotation.z = -k * 0.58;
  }
  ball(ear, 0xffdc71, 0, 0.948, 0, 0.065, 0.146, 0.062, 0, 0);
  return ear;
}
export function sack(parent, x, y, z, size = 1, turn = 0, open = false) {
  const p = group(parent, x, y, z, turn);
  p.scale.setScalar(size);
  const rim = open
    ? [
        [0.661, 0.328, 0.312],
        [0.755, 0.326, 0.307],
        [0.804, 0.347, 0.339],
        [0.842, 0.304, 0.292],
        [0.819, 0.263, 0.261],
        [0.753, 0.262, 0.241, undefined, 0, 0.656],
        [0.631, 0.312, 0.275, undefined, 0, 0.48],
      ]
    : [
        [0.701, 0.226, 0.226],
        [0.826, 0.106, 0.121],
        [0.914, 0.182, 0.133],
        [0.989, 0.215, 0.169],
        [1.018, 0.187, 0.138],
        [1.01, 0.159, 0.102, undefined, 0, 0.666],
        [0.899, 0.012, 0.008, undefined, 0, 0.433],
      ];
  const form = [
    [-0.029, 0.001, 0.001],
    [-0.021, 0.164, 0.153],
    [0.002, 0.246, 0.23],
    [0.028, 0.373, 0.313],
    [0.115, 0.418, 0.367],
    [0.302, 0.411, 0.391],
    [0.534, 0.363, 0.338],
    ...rim,
  ];
  rings(p, 0xe6cd9e, form, TEXTILE, {
    segments: 25,
    steps: 2,
    shape: 0.853,
    adjust: (v, a) => {
      const h = v[1],
        pinch = Math.exp(-Math.pow((h - 0.764) / 0.142, 2));
      const wrinkle = 0.5 + 0.5 * Math.sin(a * 7 + h * 1.84 + Math.cos(3 * a));
      const crease = Math.pow(wrinkle, 3) * (1.12 + 0.57 * Math.cos(a * 4));
      const flare = 1 - 0.079 * pinch * crease - 0.02 * crease - 0.214 * h ** 5 * Math.sin(a * 5);
      v[0] = v[0] * flare + h * h * 0.058;
      v[1] += (0.018 - 0.026 * Math.cos(a * 4)) * (open ? 0.5 : 1) * h ** 3;
      v[2] = v[2] * flare + 0.015 * Math.sin(5 * a - 6 * h);
      v[3] = tone(v[3][0] * (0.963 - 0.112 * crease * pinch - 0.05 * crease + 0.07 * h));
      return v;
    },
  });
  if (open) {
    rings(
      p,
      0xfff0bc,
      [
        [0.562, 0.311, 0.29],
        [0.744, 0.29, 0.268],
        [0.779, 0.107, 0.093],
        [0.782, 0.001, 0.001],
      ],
      0,
    );
  } else {
    for (const h of [0.774, 0.827]) {
      const tie = ring(p, 0xad4729, 0.041, h, 0, 0.149, 0.044, TEXTILE, 17);
      tie.rotation.z = (h - 0.803) * 3.62;
    }
    sweep(
      p,
      0x843023,
      [
        [0.15, 0.821, 0.018, 0.013],
        [0.195, 0.802, 0.033, 0.037],
        [0.237, 0.751, 0.012, 0.026],
        [0.237, 0.668, 0.066, 0.018],
      ],
      TEXTILE,
    );
  }
  const patch = group(p, 0, 0.371, 0.362);
  patch.rotation.x = -0.121;
  medallion(patch, 0x914628, 0, 0, 0, 0.149, 0.045);
  wheat(patch, 0, -0.116, 0.033, 0.243).rotation.z = -0.287;
  return p;
}
export function berry(parent, x, y, z, size = 1, detail = false) {
  const fruit = group(parent, x, y, z);
  fruit.scale.setScalar(size);
  lathe(
    fruit,
    0xdd3932,
    0,
    0,
    0,
    [
      [0, -0.476],
      [0.184, -0.393],
      [0.344, -0.21],
      [0.429, 0.054],
      [0.422, 0.213],
      [0.341, 0.343],
      [0.185, 0.395],
      [0, 0.374],
    ],
    0,
    detail ? 18 : 10,
  );
  const n = detail ? 6 : 5;
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    const whorl = group(fruit, 0, 0.389, 0, a);
    ball(
      whorl,
      i % 2 ? 0x759926 : 0x548029,
      0,
      0,
      0.157,
      0.089,
      0.053,
      0.204,
      LEAF,
      detail ? 1 : 0,
    ).rotation.x = 0.17;
  }
  if (detail) {
    for (let j = 0; j < 3; j++) {
      const d = [0.307, 0.415, 0.433][j];
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + j * 0.39;
        ball(fruit, 0xffd063, d * Math.sin(a), -0.242 + j * 0.212, d * Math.cos(a), 0.026, 0.044, 0.022, 0, 1);
      }
    }
    rod(fruit, 0x41902c, [0, 0.36, 0], [-0.06, 0.593, 0.01], 0.046, 0, 0.031);
  }
  return fruit;
}

// Scoring is cut into the loaf. Each slash pulls open across the crown,
// exposing a little pale crumb below the raised edge of the crust.
export function loaf(parent, x, y, z, size = 1, detail = false) {
  const bread = group(parent, x, y, z);
  bread.scale.setScalar(size);
  surface(
    bread,
    0xea9f42,
    detail ? 42 : 24,
    detail ? 72 : 36,
    (u, v) => {
      const a = (u - 0.5) * TAU,
        t = 2 * v - 1,
        k = Math.sin(a),
        m = Math.cos(a);
      const w = Math.pow(Math.max(0.00001, 1 - t * t), 0.41);
      const along = t * 0.62;
      const d = 0.322 * k * w * (1 + 0.048 * Math.sin(t * 6.21));
      let slash = 0,
        ridge = 0;
      if (m > 0) {
        for (const j of [-1, 0, 1]) {
          const dx = (along - j * 0.259 - d * 0.478) / 0.067;
          const dz = d / 0.247;
          const split = dx * dx + dz * dz;
          slash = Math.max(slash, (1 - Math.min(1, Math.pow(split * 0.86, 2))) * w);
          ridge += 0.022 * Math.exp(-Math.pow((split - 1) * 1.772, 2)) * (0.862 + 0.18 * dx);
        }
      }
      const up = 0.151 + 0.251 * w * (m < 0 ? m * 0.603 : m) + 0.012 * k * t;
      const side = 0.871 + 0.186 * Math.max(0, m) + 0.011 * Math.sin(17 * a) * Math.cos(64 * v);
      const base = up < 0.09 ? 0.733 : 1;
      return [
        along,
        up + ridge - 0.027 * slash,
        d,
        [
          base * (0.965 * side + 0.143 * slash),
          base * (0.809 * side + 0.548 * slash),
          base * (0.687 * side + 1.661 * slash),
        ],
      ];
    },
    0,
    true,
  );
  return bread;
}
export function pretzel(parent, x, y, z, size = 1) {
  const knot = group(parent, x, y, z);
  knot.scale.setScalar(size);
  const points = [
    [-0.368, -0.275, 0.081],
    [-0.231, -0.06, 0.164],
    [0.118, 0.264, 0.011],
    [0.302, 0.359, 0],
    [0.491, 0.295, 0],
    [0.602, 0.115, 0.012],
    [0.557, -0.112, 0.04],
    [0.305, -0.285, 0.016],
    [0, -0.328, 0],
    [-0.305, -0.285, -0.023],
    [-0.562, -0.11, 0],
    [-0.603, 0.121, 0],
    [-0.508, 0.293, 0],
    [-0.345, 0.366, 0],
    [-0.128, 0.304, 0.038],
    [0.172, 0.028, 0.15],
    [0.372, -0.297, 0.095],
  ];
  pipe(knot, 0xe78a2f, points, 0.121, 0, 64);
  for (const s of [1, -1]) ball(knot, 0xe78a2f, s * 0.373, -0.287, 0.09, 0.116, 0.114, 0.118, 0, 1);
  for (let j = 0; j < 8; j++) {
    const p = points[2 * j + 1];
    box(knot, milk, p[0], p[1], p[2] + 0.119, 0.055, 0.042, 0.024, 0.012).rotation.z = 0.68 * j;
  }
  return knot;
}
export function basket(parent, x, y, z, size = 1, turn = 0, handle = false) {
  const b = group(parent, x, y, z, turn);
  b.scale.setScalar(size);
  drum(b, cedar, 0, 0.199, 0, 0.392, 0.404, 0.498, WOOD, 11);
  for (let j = 0; j < 4; j++)
    band(b, j === 3 ? 0xf0ad59 : caramel, 0, 0.072 + j * 0.102, 0, 0.443 + j * 0.033, 0.073, 0.072, WOOD, 14);
  for (let j = 0; j < 8; j++) {
    const a = (TAU * j) / 8;
    rod(
      b,
      oak,
      [0.414 * Math.sin(a), 0.04, 0.414 * Math.cos(a)],
      [0.507 * Math.sin(a), 0.372, 0.507 * Math.cos(a)],
      0.026,
      WOOD,
      0.033,
      6,
    );
  }
  if (handle)
    pipe(
      b,
      0xd99045,
      [
        [-0.493, 0.393, 0],
        [-0.416, 0.816, 0],
        [0, 1.012, 0],
        [0.416, 0.816, 0],
        [0.493, 0.393, 0],
      ],
      0.053,
      WOOD,
      18,
    );
  return b;
}
export function punnet(p, x, y, z, size = 1) {
  const b = basket(p, x, y, z, size);
  for (let i = 0; i < 5; i++)
    berry(b, Math.sin(i * 2.4) * 0.327, 0.481, 0.3 * Math.cos(i * 2.4), 0.409).rotation.x = 0.16 * i;
  berry(b, 0.006, 0.651, 0.044, 0.668, true).rotation.z = 0.354;
  return b;
}
export function parcel(p, id) {
  switch (id) {
    case 'press':
      return lemonade(p, 0, 0, 0, 0.367);
    case 'mine':
      return sack(p, 0, 0, 0, 0.58);
    case 'drill':
      return punnet(p, 0, 0, 0, 0.523);
    case 'works': {
      const crate = basket(p, 0, 0, 0, 0.548);
      for (let i = 0; i < 3; i++) {
        const b = loaf(
          crate,
          0.107 + (i - 1) * 0.243,
          i === 1 ? 0.624 : 0.598,
          i === 1 ? -0.127 : 0.084,
          0.767,
        );
        b.rotation.z = (i - 1) * -0.398 + 1.554;
        b.rotation.x = i === 1 ? 0.384 : 0.592;
      }
      return crate;
    }
  }
}
export function crown(parent, x, y, z, size = 1) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(size);
  medallion(p, 0xde841c, 0, 0, -0.046, 0.491, 0.179, GOLD, 20);
  medallion(p, 0xffc326, 0, 0, 0.026, 0.486, 0.145, GOLD, 20);
  medallion(p, 0xffab0e, 0, 0, 0.107, 0.388, 0.037, 0, 20);
  medallion(p, 0xffcc32, 0, 0, 0.122, 0.342, 0.03, 0, 20);
  const emboss = group(p, 0, -0.045, 0.164);
  ball(emboss, 0xffef7a, 0, 0, 0, 0.194, 0.14, 0.061, 0, 1).rotation.z = 0.61;
  ball(emboss, 0xffef7a, 0.027, 0.162, 0, 0.103, 0.051, 0.031, 0, 1).rotation.z = -0.451;
  return p;
}
