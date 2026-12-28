import { smooth, TAU, random } from '../../scenery/core.js';
import { group, ball, LEAF } from '../../game/objects/kit.js';
import { basket, berry } from '../../game/objects/produce.js';
import { sweep, rings, curve, surface } from '../../game/objects/sculpt.js';
import {
  entry,
  lightwell,
  herb,
  mantle,
  move,
  panels,
  paving,
  pot,
  lime,
  soil,
} from './kiln.js';

// One sloping roof folded over a gardener's room. Raise the outer edge
// slightly, as if it has been pinched between finger and thumb.
function shelter(p) {
  const shed = group(p, -0.764, 0, -0.844, 0.116);
  mantle(shed, 0x9b5a44, [
    [0.01, 1.031, 0.848, 0.387],
    [0.303, 1.047, 0.841, 0.362],
    [0.392, 0.966, 0.802, 0.341],
  ]);
  const slope = (x, z) => -0.233 * x - 0.368 * z + 0.094 * x * x;
  mantle(
    shed,
    lime,
    [
      [0.316, 0.968, 0.794, 0.336],
      [1.267, 0.947, 0.766, 0.363],
      [1.751, 0.909, 0.732, 0.298, -0.022, -0.01],
      [2.118, 0.869, 0.71, 0.292, -0.036, -0.025],
    ],
    { bend: ([x, y, z, l], j) => [x, y + slope(x, z) * Math.min(1, j * 0.4), z, l] },
  );
  const hood = [
    [-0.939, 0.873, -0.009, 0.64],
    [-0.997, 0.926, 0.111, 0.716],
    [-0.964, 0.981, 0.192, 1],
    [-0.711, 1, 0.198, 1],
    [0.041, 1, 0.128, 1],
    [0.697, 1, 0.217, 1],
    [0.864, 0.981, 0.22, 1],
    [0.966, 0.923, 0.167, 0.913],
    [0.983, 0.906, 0.058, 0.72],
    [0.855, 0.883, 0.011, 0.61],
    [0.314, 0.864, 0.012, 0.631],
    [-0.772, 0.868, 0.024, 0.641],
    [-0.939, 0.873, -0.009, 0.64],
  ];
  hood.splice(
    4,
    1,
    [-0.478, 0.999, 0.143, 0.893],
    [-0.456, 1, 0.156, 1.031],
    [-0.433, 1, 0.124, 0.952],
    [0.092, 1, 0.13, 0.979],
    [0.267, 1, 0.147, 0.937],
    [0.29, 1, 0.178, 1.041],
    [0.304, 1, 0.152, 0.968],
  );
  const strips = hood.map(([z, w, d, l], j) =>
    Array.from({ length: 46 }, (_, k) => {
      const u = 1 - (k * 2) / 45,
        x = u * w * 1.105,
        rib = (1 - Math.cos((k * TAU) / 5)) * 0.5;
      const v = z - 0.143 * Math.pow(Math.abs(u), 7) * Math.sign(z);
      return [
        x,
        2.082 + slope(x, v) + d + 0.046 * rib * (j > 1 && j < 14 ? 1 : 0.24),
        v + 0.014 * rib,
        l * (0.968 + 0.062 * rib + 0.027 * Math.sin(Math.floor((k + 0.3) / 5) * 5.82 + j * 0.134)),
      ];
    }),
  );
  panels(shed, 0xaf4035, strips, 0, 0.812, false);
  for (const side of [0, 45]) {
    const edge = strips.map((row) => row[side]);
    const inner = edge.map(([x, y, z, l]) => [x * 0.863, y - 0.134, z * 0.933, l * 0.82]);
    panels(shed, 0x943e30, side ? [inner, edge] : [edge, inner], 0, 0.52, false);
  }
  const door = entry(shed, -0.213, 0.169, 0.817, 0.833, 1.39, 0x3b7152);
  door.rotation.x = -0.068;
  const pane = lightwell(shed, 0.969, 0.852, 0.063, 0.626, 0.619, Math.PI / 2);
  pane.rotation.x = -0.077;
  pot(shed, 0.521, 0.003, 0.972, 0.524, 734, 0xffdf76);
}

function strawberry(p, x, y, z, r, lean) {
  const fruit = group(p, x, y, z, lean);
  fruit.scale.setScalar(r);
  // Taper the base so each berry reads even when it is half hidden.
  rings(
    fruit,
    0xe3392a,
    [
      [-1, 0.008, 0.008],
      [-0.638, 0.583, 0.558],
      [-0.07, 0.945, 0.891],
      [0.367, 0.929, 0.864],
      [0.704, 0.636, 0.671],
      [0.756, 0.011, 0.01],
    ],
    0,
    { shape: 0.934, segments: 9, steps: 1 },
  );
  surface(
    fruit,
    0x6f9b28,
    15,
    2,
    (u, t) => {
      const a = u * TAU,
        r = t * (0.579 + 0.251 * Math.cos(5 * a));
      return [r * Math.sin(a), 0.884 - 0.182 * r * r, r * Math.cos(a)];
    },
    LEAF,
    true,
    true,
  );
  fruit.rotation.z = 0.36 + lean * 0.617;
  fruit.rotation.x = 0.339;
  for (let j = 0; j < 3; j++) {
    const a = 0.094 + 1.966 * j;
    ball(fruit, 0xffb239, 0.896 * Math.sin(a), 0.156, 0.883 * Math.cos(a), 0.066, 0.086, 0.047, 0, 0);
  }
}

function terrace(root, path, n, seed, h) {
  const rnd = random(seed);
  const count = (path.length - 1) * 3;
  const plant = (t) => {
    const [x, z, r] = curve(path, t),
      [a, b] = curve(path, t - 0.013),
      [c, d] = curve(path, t + 0.013);
    const len = Math.hypot(d - b, c - a);
    return [x, z, r, (d - b) / len, (a - c) / len];
  };
  const clay = [],
    earth = [];
  for (let j = 0; j <= count; j++) {
    const t = j / count;
    const [x, z, r, dx, dz] = plant((path.length - 1) * t);
    const pt = ([u, y, v = 1]) => [x + u * r * dx, y * h, z + u * r * dz, v];
    clay.push(
      [
        [0.85, 0, 0.63],
        [0.995, 0.733],
        [1.045, 0.791],
        [1.032, 0.989],
        [0.902, 1.056],
        [0.737, 1.036],
        [0.695, 0.814, 0.48],
        [-0.695, 0.814, 0.48],
        [-0.737, 1.036],
        [-0.902, 1.056],
        [-1.032, 0.989],
        [-1.045, 0.791],
        [-0.995, 0.733],
        [-0.85, 0, 0.63],
      ].map(pt),
    );
    earth.push(
      [
        [0.832, 0.879, 0.68],
        [0.667, 1.1],
        [0, 1.207],
        [-0.667, 1.1],
        [-0.832, 0.879, 0.68],
      ].map(pt),
    );
  }
  for (const end of [-1, 1]) {
    const j = end < 0 ? 0 : clay.length - 1;
    const edge = clay[j],
      bed = earth[j];
    const [x, z, , dx, dz] = plant(end < 0 ? 0 : path.length - 1);
    const cap = edge.map(([, y, , l]) => [x - 0.073 * end * dz, y, z + 0.073 * end * dx, l]);
    const cover = bed.map(([, y, , l]) => [x - 0.056 * end * dz, y * 0.934, z + 0.056 * end * dx, l]);
    if (end < 0) {
      clay.unshift(cap);
      earth.unshift(cover);
    } else {
      clay.push(cap);
      earth.push(cover);
    }
  }
  panels(root, 0xa8613e, clay, 0, 0.516, false);
  panels(root, soil, earth, 0, 0.698, false);
  for (let i = 0; i < n; i++) {
    const t = 0.861 + ((path.length - 2.73) * i) / (n - 1);
    const [x, z] = plant(t);
    const plantGroup = group(root, x, h * 1.139, z, rnd(0.06, TAU));
    const r0 = 0.328 + rnd(-0.034, 0.065);
    mantle(
      plantGroup,
      0x396f2d,
      [
        [-0.065, r0 * 0.69, r0 * 0.73, 0.201, 0, 0, 0.53],
        [0.134, r0 * 0.96, r0 * 0.858, 0.223],
        [0.279, r0 * 0.536, r0 * 0.532, 0.171],
      ],
      { finish: LEAF, steps: 1 },
    );
    for (let j = 0; j < 7; ++j) {
      const sprig = group(plantGroup, 0, 0.046, 0, j * 2.4);
      const h = rnd(0.139, 0.361),
        len = rnd(0.307, 0.463),
        w = rnd(0.103, 0.161);
      sweep(
        sprig,
        [0x699336, 0x4c7c29, 0x789d2a, 0x3a6f35][j % 4],
        [
          [0, 0.018, 0, 0.016, 0.019, 0.688],
          [0.022, h * 0.767, len * 0.456, w * 0.882, 0.055, 0.881],
          [0.014, h, len * 0.806, w, 0.056, 1],
          [0, h * 0.658, len, 0.021, 0.017, 1.061],
        ],
        LEAF,
        { sides: 5, steps: 1, normal: [0, 1, 0] },
      );
    }
    strawberry(plantGroup, 0.051, 0.302, 0.201, rnd(0.161, 0.197), rnd(-0.23, 0.54));
    if (i % 2) strawberry(plantGroup, -0.116, 0.242, -0.171, 0.151, rnd(-1, 0.567));
    if (i % 3 === 1) {
      const blossom = group(plantGroup, 0.226, 0.391, -0.117);
      blossom.rotation.x = 0.311;
      for (let j = 0; j < 5; j++) {
        const a = (TAU * j) / 5;
        ball(blossom, 0xfff4d8, 0.065 * Math.sin(a), 0, 0.065 * Math.cos(a), 0.057, 0.032, 0.06, 0, 0);
      }
      ball(blossom, 0xf7b627, 0, 0.029, 0, 0.061, 0.044, 0.06, 0, 0);
    }
  }
}

export function farm(root) {
  shelter(root);
  terrace(
    root,
    [
      [-1.64, 0.084, 0.141],
      [-1.537, 0.37, 0.293],
      [-1.493, 0.97, 0.38],
      [-1.335, 1.476, 0.322],
      [-1.236, 1.688, 0.218],
    ],
    3,
    881,
    0.326,
  );
  terrace(
    root,
    [
      [0.712, -1.41, 0.163],
      [0.621, -1.108, 0.336],
      [0.564, -0.492, 0.385],
      [0.536, 0.106, 0.371],
      [0.401, 0.634, 0.37],
      [0.161, 1.186, 0.422],
      [0.014, 1.489, 0.36],
      [-0.171, 1.662, 0.233],
    ],
    6,
    42,
    0.454,
  );
  terrace(
    root,
    [
      [1.528, -1.68, 0.272],
      [1.464, -1.523, 0.307],
      [1.417, -0.912, 0.422],
      [1.416, -0.322, 0.417],
      [1.409, 0.237, 0.381],
      [1.391, 0.468, 0.242],
    ],
    4,
    179,
    0.316,
  );
  for (const [x, z, w, d, h, a] of [
    [-0.939, 0.287, 0.804, 0.461, 0.174, 0.073],
    [-0.844, 0.701, 0.567, 0.327, 0.088, -0.268],
    [-0.694, 1.062, 0.497, 0.284, 0.068, 0.106],
    [-0.607, 1.417, 0.454, 0.285, 0.051, 0.27],
  ])
    paving(root, x, z, w, d, h, a);
  const crate = group(root, 1.115, 0.024, 1.183, 0.649);
  basket(crate, 0, 0, 0, 1.173, 0, true);
  const crop = move(crate, 'Strawberry harvest', 0, 0.358, 0);
  for (let j = 0; j < 5; ++j)
    strawberry(crop, 0.349 * Math.sin(1.257 * j), 0.168, 0.349 * Math.cos(1.257 * j), 0.197, -0.28 + 0.174 * j);
  berry(crop, -0.032, 0.401, 0.06, 0.595, true).rotation.x = 0.277;
  const tips = move(root, 'Growing strawberries', 1.297, 0.354, 0.218);
  herb(tips, 0, 0, 0, 0.426, 57, 0xffefd6);
  berry(tips, 0.014, 0.559, 0.106, 0.419).rotation.z = 0.431;
  return (t, { stock, phase }) => {
    crop.scale.y = 0.077 + 1.056 * stock;
    crop.visible = stock > 0.001;
    tips.scale.setScalar(0.61 + 0.456 * smooth(0.01, 0.977, phase));
    tips.rotation.z = 0.075 * Math.sin(t * 2.33);
    tips.rotation.x = 0.037 * Math.sin(t * 3.014 + 0.37);
  };
}
