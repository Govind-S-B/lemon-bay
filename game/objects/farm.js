import { TAU, mix, random, smooth } from '../../scenery/core.js';
import { group, joint, box, relief, ball, LEAF } from './kit.js';
import { surface, sweep, rings } from './sculpt.js';
import {
  roofSeam,
  roofColors,
  ash,
  iron,
  zinc,
  spruce,
  bark,
  dusk,
  sun,
  WOODGRAIN,
  FOLDED,
  WHITEWASH,
  LIT,
} from './timberline.js';

const larch = [0xd39e67, 0xd8a46f, 0xc99360, 0xd8a671, 0xd89e66, 0xd19b65];

function timber(parent, color, x, y, z, w, h, d, edge = 0.011) {
  return box(parent, color, x, y, z, w, h, d, edge, WOODGRAIN);
}

// Square-cut, matched staves. The angled cuts are part of each plank so
// there is no extra triangle of siding above the eaves.
function staves(p, a, b, z, sill, top, count) {
  const width = (b - a) / count;
  for (let i = 0; i < count; i++) {
    const x = a + width * (i + 0.5);
    const half = width * 0.5 - 0.008;
    const high = (u) => (typeof top === 'function' ? top(u) : top) - sill;
    const panel = relief(
      p,
      larch[(count + 5 * i) % larch.length],
      x,
      sill,
      z,
      [
        [-half, 0],
        [half, 0],
        [half, high(x + half)],
        [-half, high(x - half)],
      ],
      0.039,
      0.005,
      WOODGRAIN,
    );
    panel.userData.axis = 1;
  }
}

// Fold a sheet over a hidden timber deck. The standing seams turn down at
// the edge without a projecting fascia, keeping the eaves to a single line.
function pitch(p, color, x0, y0, x1, y1, z0, z1, seams) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const depth = z1 - z0;
  const slope = group(p, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  slope.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  timber(slope, bark, 0, -0.04, 0, length - 0.042, 0.052, depth - 0.044, 0.007);
  box(slope, color, 0, 0, 0, length + 0.008, 0.047, depth, 0.008, FOLDED);
  for (let i = 1; i < seams; i++) {
    const z = depth * (i / seams - 0.5);
    roofSeam(box(slope, color, 0, 0.029, z, length + 0.005, 0.022, 0.021, 0.004, FOLDED));
  }
}

function platform(p) {
  const top = 0.126;
  box(p, 0xaa9b84, -0.874, 0.059, -0.029, 1.881, 0.148, 3.684, 0.014, WHITEWASH);
  box(p, 0xc0ad95, 0.14, 0.048, -0.781, 0.363, 0.106, 1.069, 0.014, WHITEWASH);
  box(p, 0xb4a189, 0.482, 0.031, -0.654, 0.322, 0.066, 0.693, 0.014, WHITEWASH);
  for (let i = 0; i < 9; i++) {
    timber(p, larch[(i * 5) % 6], -1.707 + 0.192 * i, top, -0.023, 0.188, 0.047, 3.62, 0.006);
  }
}

function dryingRoom(p) {
  const left = -1.812,
    right = -0.064,
    ridge = -1.014;
  const back = -1.835,
    front = 0.301;
  const eave = 1.805,
    apex = 2.569;
  const profile = (x) =>
    x < ridge ? mix(eave, apex, (x - left) / (ridge - left)) : mix(apex, eave, (x - ridge) / (right - ridge));

  for (const z of [back + 0.042, front - 0.042]) {
    staves(p, left + 0.016, ridge, z, 0.132, (x) => profile(x) - 0.045, 5);
    staves(p, ridge, right - 0.016, z, 0.132, (x) => profile(x) - 0.045, 6);
  }
  timber(p, bark, left + 0.057, 0.957, -0.767, 0.083, 1.633, 2.01);
  const facade = group(p, right - 0.04, 0, 0, Math.PI / 2);
  // Front-facing coordinates here run from the passage back to the far end.
  const near = -front + 0.026,
    far = -back - 0.026;
  const a = 0.378,
    b = 1.266;
  staves(facade, near, a, 0, 0.137, 1.774, 4);
  staves(facade, b, far, 0, 0.137, 1.774, 3);
  staves(facade, a, b, 0, 1.686, 1.774, 5);
  for (const [lo, hi] of [
    [near, a],
    [b, far],
  ]) {
    timber(facade, 0x876144, (lo + hi) / 2, 0.952, -0.066, hi - lo, 1.63, 0.084);
  }
  const door = group(facade, (a + b) / 2, 0.143, 0);
  for (const sign of [-1, 1]) {
    timber(door, dusk, sign * 0.421, 0.767, -0.094, 0.051, 1.557, 0.241, 0.007);
  }
  timber(door, iron, 0, 1.523, -0.097, 0.846, 0.044, 0.247, 0.006);
  timber(door, bark, 0, 0.017, -0.073, 0.846, 0.034, 0.209);
  // The shadowed slot is a deep recess with a half-open timber slider.
  box(door, 0x573939, 0, 0.77, -0.242, 0.876, 1.523, 0.049, 0.007, WOODGRAIN);
  box(door, sun, 0.097, 0.837, -0.207, 0.59, 1.333, 0.019, 0.005, LIT);
  timber(door, 0xbb7b49, -0.244, 0.761, -0.135, 0.351, 1.492, 0.056);
  timber(door, iron, -0.096, 0.761, -0.095, 0.036, 1.501, 0.04);
  timber(door, bark, 0.166, 0.769, -0.167, 0.027, 1.487, 0.048);
  timber(door, 0x784630, 0.179, 0.156, -0.161, 0.46, 0.195, 0.058);
  pitch(p, roofColors.oxide, left, eave, ridge, apex, back, front, 6);
  pitch(p, roofColors.oxide, ridge, apex, right, eave, back, front, 6);
  box(
    p,
    roofColors.oxide,
    ridge,
    apex + 0.008,
    (front + back) / 2,
    0.042,
    0.047,
    front - back + 0.011,
    0.01,
    FOLDED,
  );
}

// A sheltered walk separates the packing bench from the drying room.
// Leave the cross-passage dark and keep light between the posts.
function packingBay(p) {
  timber(p, dusk, -1.605, 0.909, 0.611, 0.076, 1.597, 0.793);
  timber(p, 0x462e29, -0.88, 0.91, 0.317, 1.432, 1.573, 0.057);
  timber(p, 0x523226, -0.906, 0.87, 0.629, 1.329, 0.044, 0.591);
  timber(p, 0x572e21, -0.906, 1.464, 0.629, 1.329, 0.044, 0.591);
  box(p, ash, -1.017, 1.684, 0.611, 1.451, 0.061, 0.739, 0.008, FOLDED);

  const left = -1.786,
    right = -0.026,
    back = 0.858,
    front = 1.831;
  const height = (x) => 1.708 - 0.297 * x;
  pitch(p, zinc, left, height(left), right, height(right), back, front, 3);
  for (const z of [back + 0.062, front - 0.062]) {
    for (const x of [left + 0.082, right - 0.082]) {
      const post = group(p, x, 0.133, z);
      const h = height(x) - 0.185;
      const strut = relief(
        post,
        spruce,
        0,
        0,
        0,
        [
          [-0.027, 0],
          [0.027, 0],
          [0.045, h],
          [-0.045, h],
        ],
        0.064,
        0.006,
        WOODGRAIN,
      );
      strut.userData.axis = 1;
    }
  }
  timber(p, 0x965e40, -1.611, 1.126, 1.341, 0.101, 1.995, 0.798);
  for (let i = 0; i < 4; ++i) {
    const z = back + 0.131 + i * 0.232;
    timber(p, larch[i], -1.677, 1.107, z, 0.039, 1.95, 0.226);
  }
  timber(p, bark, -0.116, 1.615, 1.352, 0.071, 0.088, 0.855);
  timber(p, 0x45302b, -0.949, 0.953, 1.015, 1.381, 1.63, 0.053);
  box(p, 0xbe7b44, -1.417, 1.052, 1.046, 0.227, 0.743, 0.022, 0.006, LIT);
  for (const x of [-1.133, -0.766, -0.442]) timber(p, 0x70513b, x, 0.991, 1.061, 0.051, 1.584, 0.041);
  // Part of the gable screen is left open as a pass-through at bench height.
  staves(p, -1.667, -1.074, 1.767, 0.14, (x) => height(x) - 0.042, 4);
  staves(p, -1.074, -0.163, 1.767, 0.14, 0.809, 6);
  staves(p, -1.074, -0.163, 1.767, 1.434, (x) => height(x) - 0.042, 6);
  timber(p, 0x8a5535, -0.611, 1.431, 1.739, 0.913, 0.047, 0.108);
  timber(p, spruce, -0.675, 0.833, 1.551, 1.067, 0.058, 0.568);
  for (const x of [-1.164, -0.201]) {
    timber(p, bark, x, 0.478, 1.304, 0.059, 0.713, 0.061);
  }
}

function strawberry(parent, x, y, z, size, twist) {
  const fruit = group(parent, x, y, z, twist);
  const color = twist > 1 ? 0xa62b24 : twist < 0.09 ? 0xe25331 : 0xca3329;
  fruit.scale.setScalar(size);
  rings(
    fruit,
    color,
    [
      [-1.202, 0.006, 0.006, 0.006, 0, 0.58],
      [-0.573, 0.548, 0.545, 0.545, 0, 0.89],
      [0.126, 0.876, 0.795],
      [0.539, 0.791, 0.727],
      [0.754, 0.46, 0.434],
      [0.759, 0.009, 0.009],
    ],
    0,
    { shape: 0.94, segments: 8, steps: 1 },
  );
  surface(
    fruit,
    0x6a9036,
    15,
    1,
    (u, t) => {
      const a = TAU * u,
        r = t * (0.453 + 0.246 * Math.cos(5 * a));
      return [r * Math.sin(a), 0.782 - 0.234 * r * r, r * Math.cos(a)];
    },
    LEAF,
    true,
    true,
  );
  fruit.rotation.z = -0.337 + twist * 0.089;
  fruit.rotation.x = 0.215;
}

// Three leaflets fan out of each stem. Darker old leaves turn outwards
// while the smaller, newer rosettes hold their centre leaves up to the sun.
function leaflet(p, color, length, lift, width, curl) {
  surface(
    p,
    color,
    4,
    5,
    (u, v) => {
      const across = 2 * u - 1;
      const tip = Math.sin(v * Math.PI) ** 0.69;
      const w = (0.6 + 0.77 * v) * tip * width;
      const y = lift * Math.sin(v * 2.244) + 0.026 * tip * Math.abs(across);
      const value = 0.411 + 0.568 * Math.sin(v * 1.832) - 0.072 * Math.abs(across);
      return [across * w + curl * v * v, y, v * length, [value, value, value]];
    },
    LEAF,
    false,
    true,
  );
}

function rosette(tray, parent, x, z, rnd, index) {
  const angle = rnd(0, TAU);
  const leaves = group(tray, x, 0.158, z, angle);
  const plant = group(parent, x, 0, z, angle);
  const old = [0x345823, 0x3d6828, 0x2d5029, 0x436332];
  const newLeaf = [0x689037, 0x548535, 0x497b2e, 0x729733];
  for (let k = 0; k < 3; k++) {
    const stem = group(leaves, 0, 0, 0, k * 2.094 + rnd(-0.237, 0.237));
    const h = rnd(0.071, 0.148);
    const length = rnd(0.218, 0.329);
    for (const s of [-1, 0, 1]) {
      const leaf = group(stem, 0, 0, 0, s * 0.661);
      leaflet(
        leaf,
        old[(4 + k + s) % 4],
        length - Math.abs(s) * 0.043,
        h + (s ? 0 : 0.019),
        rnd(0.078, 0.094),
        s * 0.01,
      );
    }
  }
  for (const k of [0, 1]) {
    const shoot = group(plant, 0, 0.055, 0, k * 2.672 + 0.689);
    for (const s of [-1, 0, 1]) {
      const leaf = group(shoot, 0, 0, 0, s * 0.814);
      leaflet(
        leaf,
        newLeaf[(index + 4 + s + k) % 4],
        rnd(0.171, 0.243),
        rnd(0.096, 0.173),
        rnd(0.058, 0.081),
        s * 0.013,
      );
    }
  }
  const direction = group(plant, 0, 0, 0, 0.617 + rnd(-0.295, 0.275));
  const sprig = (x, y, z, r, twist) => {
    strawberry(direction, x, y, z, r, twist);
    sweep(
      direction,
      0x48722c,
      [
        [0, 0.024, 0, 0.013],
        [0.317 * x, y + 0.031, 0.43 * z, 0.012],
        [x + 0.018, y + r * 0.737, z, 0.009],
      ],
      LEAF,
      { sides: 4, steps: 2 },
    );
  };
  sprig(0.034, 0.193, 0.143, rnd(0.092, 0.117), rnd(-0.4, 1.13));
  if (index % 3 !== 1) sprig(-0.127, 0.161, 0.107, 0.076, 1.39);
  if (index % 4 === 1) {
    const flower = group(plant, 0.099, 0.202, -0.037);
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5;
      ball(flower, 0xfff4d6, 0.032 * Math.sin(a), 0, 0.032 * Math.cos(a), 0.024, 0.01, 0.025, 0, 0);
    }
    ball(flower, 0xe9a624, 0, 0.012, 0, 0.026, 0.019, 0.026, 0, 0);
  }
}

// A low bentwood edge follows the run of each bed. The last section
// narrows and turns back inwards to leave room to set the basket down.
function bed(p, x, z, length, n, seed, bend) {
  const rnd = random(seed);
  const tray = group(p, x, 0, z);
  const path = (t) => bend * Math.sin(t * 2.513 - 0.407) + 0.036 * Math.sin(t * 6.83);
  const end = Math.min(0.228, length * 0.241);
  const samples = [];
  // Two half ellipses joined to the straight boards. Cut the end rounds
  // from the same perimeter as the soil so no daylight shows at the join.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const angle = Math.PI * (j / 8 - 0.5);
      const dz = sign * (length / 2 - end + end * Math.cos(angle));
      samples.push([-sign * Math.sin(angle), dz, sign * Math.cos(angle)]);
    }
    for (let j = 0; j < 12; j++) {
      const dz = sign * (length / 2 - end) * (1 - j / 6);
      samples.push([-sign, dz, 0]);
    }
  }
  const rim = [
    [0, 0.001, 0.591],
    [0.014, 0.135, 0.962],
    [0.007, 0.15, 1.082],
    [-0.017, 0.15, 1],
    [-0.024, 0.126, 0.823],
    [-0.024, 0.089, 0.502],
  ];
  const point = (u, pad, height, fill) => {
    const [dx, dz, tz] = samples[Math.round(u * samples.length)];
    const z = (dz + tz * pad) * fill;
    const radius = 0.247 + 0.023 * Math.cos(2.682 * z - seed);
    return [path(z / length + 0.5) + dx * (radius + pad) * fill, height, z];
  };
  surface(
    tray,
    0xad7552,
    samples.length,
    rim.length - 1,
    (u, v) => {
      const [pad, h, value] = rim[Math.round(v * (rim.length - 1))];
      return [...point(u, pad, h, 1), [value, value, value]];
    },
    WOODGRAIN,
    true,
    true,
  ).userData.axis = 2;
  surface(
    tray,
    0x4e3024,
    samples.length,
    3,
    (u, v) => point(u, -0.021, 0.121 + 0.064 * Math.sin(v * 1.52), 1 - 0.9999 * v),
    WHITEWASH,
    true,
    true,
  );
  const plants = joint(tray, 0, 0.16, 0);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const dz = (t - 0.5) * (length - 0.061);
    rosette(
      tray,
      plants,
      path(t) + rnd(-0.047, 0.035) + (k % 2 ? -0.041 : 0.037),
      dz + rnd(-0.023, 0.023),
      rnd,
      k,
    );
  }
  return plants;
}

function pickingBasket(p) {
  const crate = group(p, 1.294, 0.004, 1.356, 0.268);
  crate.scale.setScalar(1.077);
  rings(
    crate,
    0xb47c48,
    [
      [0, 0.237, 0.159],
      [0.028, 0.254, 0.174],
      [0.213, 0.319, 0.22],
      [0.237, 0.327, 0.227],
      [0.253, 0.312, 0.213],
      [0.244, 0.282, 0.184],
      [0.053, 0.223, 0.145, 0.145, 0, 0.66],
      [0.048, 0.001, 0.001, 0.001, 0, 0.58],
    ],
    WOODGRAIN,
    { shape: 0.652, steps: 1, segments: 16 },
  );
  sweep(
    crate,
    0xe4b477,
    [
      [-0.293, 0.181, 0, 0.02],
      [-0.319, 0.358, -0.048, 0.021],
      [-0.237, 0.565, -0.099, 0.024],
      [0, 0.641, -0.11, 0.023],
      [0.237, 0.565, -0.099, 0.024],
      [0.319, 0.358, -0.048, 0.021],
      [0.293, 0.181, 0, 0.018],
    ],
    WOODGRAIN,
    { shape: 0.52, sides: 6, steps: 2 },
  );
  for (const y of [0.077, 0.128, 0.179]) {
    const w = 0.255 + y * 0.32;
    rings(
      crate,
      0xc79057,
      [
        [y - 0.011, w, w * 0.683],
        [y + 0.013, w + 0.009, w * 0.683 + 0.009],
      ],
      WOODGRAIN,
      { shape: 0.652, steps: 1, segments: 16 },
    );
  }
  const pile = joint(crate, 0, 0.058, 0);
  pile.name = 'Strawberry harvest';
  for (let i = -1; i <= 1; i++) {
    for (const sign of [-1, 1]) {
      strawberry(pile, i * 0.141, 0.166, sign * 0.072, 0.087, i + 0.4 * sign);
    }
  }
  strawberry(pile, -0.082, 0.243, -0.019, 0.113, 0.672);
  strawberry(pile, 0.099, 0.263, 0.045, 0.112, -0.613);
  return pile;
}

export function farm(root) {
  platform(root);
  dryingRoom(root);
  packingBay(root);
  const beds = [
    bed(root, 0.691, -1.441, 0.763, 2, 309, -0.061),
    bed(root, 0.493, 0.813, 1.846, 5, 612, 0.139),
    bed(root, 1.395, -0.545, 2.612, 7, 473, 0.129),
  ];
  const crate = pickingBasket(root);
  return (t, { stock, phase }) => {
    crate.visible = stock > 0.001;
    // Lift each harvest through the rim and keep the fruit plump even
    // with just one batch in the basket.
    crate.scale.y = stock > 0 ? 0.818 + 0.301 * stock : 0.001;
    crate.position.y = 0.114 * stock - 0.043;
    for (let j = 0; j < beds.length; j++) {
      const plants = beds[j];
      const ripeness = smooth(0.019 + j * 0.064, 0.794, phase) * (1 - smooth(0.919, 0.999, phase));
      plants.scale.y = 0.674 + 0.373 * ripeness;
      plants.rotation.z = 0.049 * Math.sin(2.167 * t + j * 1.74);
    }
  };
}
