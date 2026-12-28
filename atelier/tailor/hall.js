import { TAU } from '../../scenery/core.js';
import { ball, beam, CANVAS, drum, GOLD, group, joint, STONE, WOOD } from '../../game/objects/kit.js';
import { curve, rings, sweep } from '../../game/objects/sculpt.js';
import { crown } from '../../game/objects/produce.js';
import {
  butter,
  cedar,
  cloth,
  cut,
  honey,
  ink,
  leather,
  lilac,
  mark,
  plaster,
  pot,
  slab,
  slit,
  stone,
} from './wardrobe.js';

const plum = 0x87365b,
  wine = 0x53273f,
  mulberry = 0x702d51,
  blue = 0x345d92,
  navy = 0x293d65;

function belfry(root) {
  const tower = group(root, -0.553, 0, -0.417, 0.602);
  drum(tower, wine, 0, 2.773, 0, 0.732, 0.208, 0.725, WOOD, 14);
  drum(tower, 0xe59634, 0, 2.877, 0, 0.719, 0.091, 0.709, 0, 14);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = 0.447 * s,
        z = 0.447 * t;
      beam(tower, leather, [x, 2.892, z], [x * 0.93, 3.807, z * 0.93], 0.127, 0.141);
    }
  }
  drum(tower, wine, 0, 2.919, 0, 0.601, 0.024, 0.596, WOOD, 14);
  const cloche = joint(tower, 0, 3.734, 0.053);
  cloche.scale.set(0.952, 1.059, 0.952);
  rings(
    cloche,
    0xf6ab2b,
    [
      [-0.533, 0.017, 0.017],
      [-0.537, 0.29, 0.29],
      [-0.501, 0.359, 0.359],
      [-0.457, 0.349, 0.349],
      [-0.423, 0.291, 0.291],
      [-0.24, 0.241, 0.241],
      [-0.112, 0.201, 0.201],
      [-0.083, 0.114, 0.114],
      [-0.016, 0.074, 0.074],
      [0.01, 0.005, 0.005],
    ],
    GOLD,
    { shape: 0.99, steps: 1, segments: 16 },
  );
  ball(cloche, 0xc07126, 0, -0.609, 0.054, 0.085, 0.092, 0.092, GOLD);
  slab(tower, leather, 0, 3.823, -0.045, 1.048, 0.145, 1.083, 0.263, WOOD);
  cut(
    tower,
    plum,
    [
      [3.841, 0.594, 0.555, 0.284, 0, -0.073, 0.76],
      [3.957, 0.558, 0.519, 0.302, -0.011, -0.082],
      [4.096, 0.419, 0.438, 0.307, -0.037, -0.106],
      [4.239, 0.246, 0.241, 0.216, -0.108, -0.101],
      [4.292, 0.123, 0.123, 0.114, -0.127, -0.119],
    ],
    CANVAS,
    4,
  );
  drum(tower, butter, -0.135, 4.287, -0.124, 0.102, 0.158, 0.07, GOLD, 12);
  ball(tower, butter, -0.154, 4.435, -0.143, 0.122, 0.134, 0.117, GOLD);
  return cloche;
}

function skirt(p) {
  // Interpolate between a broad overhanging eave and an off-centre
  // square throat. Each side has a swept hip and a small kick at the
  // corner, so a moving highlight can follow the roof into the tower.
  const throat = [-0.255, -0.231];
  function point(k, u, v) {
    const a = (k * TAU) / 4,
      across = (u - 0.5) * 2;
    const rise = 1 - v;
    const spread = curve(
      [
        [0.416, 2.692],
        [0.675, 2.543],
        [1.093, 2.354],
        [1.357, 2.209],
        [1.439, 2.164],
      ],
      v * 4,
    );
    const [r, h] = spread;
    const x = across * r;
    const round = 0.063 * Math.abs(across) ** 8 * v;
    const bow = 0.087 * (1 - across * across) * v;
    return [
      throat[0] * rise + Math.cos(a) * x * (1 - round) + Math.sin(a) * (r * (1 - round) + bow),
      h -
        0.064 * Math.pow(1 - v, 3) -
        0.056 * v * (1 - across * across) +
        0.049 * (0.6 + 0.4 * rise) * Math.sin(a + 0.25 * Math.PI * across),
      throat[1] * rise + Math.cos(a) * (r * (1 - round) + bow) - Math.sin(a) * x * (1 - round),
    ];
  }
  for (let k = 0; k < 4; k++) {
    cloth(p, wine, 8, 8, (u, v) => point(k, u, v), 0.144, WOOD);
    for (let j = 0; j < 5; j++) {
      cloth(
        p,
        [mulberry, plum, 0x903a60, 0x823154, mulberry][j],
        6,
        8,
        (u, v) => {
          const c = (j + u) / 5;
          const [x, h, z] = point(k, c, v);
          const curl = Math.sin(Math.PI * u);
          return [x, h + 0.102 + 0.066 * curl - 0.043 * (1 - curl) * v ** 6, z, 0.929 + 0.077 * curl];
        },
        0.102,
        CANVAS,
      );
    }
    const seam = [];
    for (let j = 0; j <= 8; j++) {
      const [x, h, z] = point(k, 1, j / 8);
      const r = j === 8 ? 0.063 : 0.094;
      seam.push([x, h + 0.106, z, r, r * 0.839]);
    }
    sweep(p, plum, seam, CANVAS, { normal: [0, 1, 0], steps: 1, sides: 8 });
  }
}

function publicDoor(p) {
  const f = group(p, -0.114, 0, 1.224);
  mark(f, leather, 0, 1.142, 0.015, 1.426, 1.812, 0.175, 0.437, WOOD);
  mark(f, ink, 0, 1.13, 0.073, 1.257, 1.667, 0.182, 0.357);
  mark(f, blue, 0, 1.113, 0.142, 1.126, 1.613, 0.113, 0.297, WOOD);
  mark(f, navy, 0, 1.113, 0.21, 0.045, 1.594, 0.038, 0.019);
  for (const s of [-1, 1]) {
    mark(f, navy, s * 0.183, 0.966, 0.221, 0.184, 0.331, 0.036, 0.052);
    ball(f, butter, s * 0.184, 1.011, 0.282, 0.089, 0.091, 0.067, GOLD);
  }
  const crest = crown(f, 0, 1.601, 0.242, 0.466);
  crest.rotation.x = -0.161;
  slab(f, 0xb39b8c, 0, 0.15, 0.357, 1.802, 0.296, 0.749, 0.237, STONE, 0.051);
  slab(f, 0xd1b9a3, 0, 0.273, 0.196, 1.591, 0.199, 0.622, 0.227, STONE, 0.052);
}

function till(root) {
  const safe = group(root, 1.368, 0, 0.409, 0.141);
  cut(
    safe,
    navy,
    [
      [0, 0.386, 0.659, 0.166],
      [0.243, 0.399, 0.677, 0.181],
      [0.778, 0.374, 0.639, 0.148],
    ],
    WOOD,
  );
  slab(safe, honey, 0, 0.786, 0, 0.898, 0.146, 1.449, 0.195, WOOD);
  slab(safe, leather, 0, 0.861, 0, 0.814, 0.058, 1.354, 0.162);
  mark(safe, leather, 0, 0.567, 0.641, 0.192, 0.324, 0.088, 0.051);
  ball(safe, butter, 0, 0.542, 0.708, 0.076, 0.081, 0.067, GOLD);
  const pile = joint(safe, 0, 0.876, 0);
  pile.name = 'Treasury';
  for (const [x, z, n] of [
    [-0.164, -0.378, 9],
    [0.137, -0.126, 5],
    [-0.117, 0.133, 7],
    [0.148, 0.401, 4],
  ]) {
    for (let j = 0; j < n; j++) {
      const dx = 0.011 * Math.sin(j * 2.381);
      drum(
        pile,
        j % 2 ? 0xe89021 : 0xffc43b,
        x + dx,
        0.046 + 0.088 * j,
        z,
        0.171,
        0.087,
        0.166,
        GOLD,
        10,
        0.016,
      );
    }
    drum(pile, butter, x, 0.024 + 0.088 * n, z, 0.118, 0.034, 0.115, GOLD, 10);
  }
  return pile;
}

export function hall(root) {
  const p = group(root, -0.297, 0, -0.186);
  cut(
    p,
    lilac,
    [
      [0, 1.343, 1.354, 0.394],
      [0.248, 1.35, 1.345, 0.431],
      [0.428, 1.261, 1.273, 0.409],
    ],
    STONE,
  );
  cut(
    p,
    plaster,
    [
      [0.298, 1.248, 1.255, 0.364, 0, 0, 0.87],
      [0.613, 1.223, 1.224, 0.324],
      [1.879, 1.197, 1.237, 0.326],
      [2.266, 1.223, 1.239, 0.344],
    ],
    STONE,
  );
  slab(p, navy, 0, 0.451, 0, 2.561, 0.39, 2.61, 0.381, WOOD);
  slab(p, blue, 0, 0.637, 0, 2.558, 0.136, 2.595, 0.397, WOOD);
  slab(p, wine, 0, 2.046, 0, 2.637, 0.175, 2.688, 0.411, WOOD);
  slab(p, cedar, 0, 2.114, 0, 2.688, 0.123, 2.689, 0.402, WOOD);
  publicDoor(p);
  slit(p, 1.202, 1.389, -0.348, 0.397, 0.716, honey, TAU / 4);
  slit(p, 1.202, 1.421, 0.355, 0.251, 0.616, honey, TAU / 4);
  skirt(p);
  const bell = belfry(root);
  const pile = till(root);
  pot(root, -1.538, 1.273, 1.172, 0.579);
  stone(root, -0.431, 1.806, 1.017, 0.297, 0.054);
  stone(root, 0.608, 1.523, 0.396, 0.401, 0.212);
  return (t, { stock }) => {
    bell.rotation.z = 0.393 * Math.sin(t * 4.53) * (0.264 + 0.736 * Math.pow(Math.sin(t * 0.534), 8));
    pile.visible = stock > 0;
    pile.scale.y = 0.122 + 0.878 * stock;
  };
}
