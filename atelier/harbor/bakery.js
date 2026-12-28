import { group, joint, timber, relief, beam, rod, WOOD, LAMP, STONE, CANVAS } from '../../game/objects/kit.js';
import {
  form,
  block,
  pier,
  tiles,
  herbs,
  flags,
  pot,
  sides,
  lime,
  shell,
  red,
  clay,
  ochre,
  nut,
  earth,
} from './coast.js';
import { surface, sweep, tone } from '../../game/objects/sculpt.js';
import { glow, smoke } from '../../game/objects/effects.js';
import { loaf, basket } from '../../game/objects/produce.js';
import { smooth } from '../../scenery/core.js';

// A clay vault with a continuous dark lining all the way to the mouth.
// Sections run around the shoulders and back into the oven.
function hearth(p) {
  block(p, 0x9b7860, 0, 0.343, -0.054, 2.14, 0.75, 1.994, 0.127);
  block(p, 0x603428, 0, 0.724, 0.07, 2.275, 0.198, 2.176, 0.077);
  block(p, 0xd2986a, 0, 0.801, 0.075, 2.263, 0.109, 2.193, 0.051);
  const jamb = 1.177;
  const sections = [
    [-1.015, 0.005, 0.005, 0, 0.8],
    [-0.984, 0.66, 0.746, 0.04, 0.88],
    [-0.817, 0.942, 1.053, 0.01, 0.97],
    [-0.398, 1.09, 1.198, 0, 1],
    [0.26, 1.109, 1.143, 0, 1.04],
    [0.601, 1.069, 1.019, 0, 1],
    [0.811, 0.954, 0.88, 0, 0.97],
    [0.877, 0.849, 0.781, 0, 0.92],
    [0.895, 0.681, 0.663, 0, 0.61],
    [0.832, 0.632, 0.608, 0, 0.44],
    [0.37, 0.68, 0.628, 0, 0.25],
    [-0.55, 0.77, 0.616, 0, 0.093],
    [-0.59, 0.001, 0.001, 0, 0.075],
  ];
  const n = 18;
  surface(
    p,
    lime,
    n,
    sections.length - 1,
    (u, v) => {
      const [z, w, h, offset, f] = sections[Math.round(v * (sections.length - 1))];
      const i = Math.round(u * n);
      const a = ((Math.max(1, Math.min(n - 1, i)) - 1) * Math.PI) / (n - 2);
      const shoulder = Math.sin(a);
      return [
        -Math.cos(a) * w + offset,
        i === 0 || i === n ? 0.802 : jamb + h * shoulder,
        z,
        tone(f * (i === 0 || i === n ? 0.741 : 0.938 + 0.062 * shoulder)),
      ];
    },
    STONE,
    false,
    true,
  );
  // Keystone and hand-set arch.
  const colors = [0xb7492d, 0xc95634, 0xd1673b, 0xc55234];
  for (const s of sides) block(p, clay, s * 0.756, 1.012, 0.951, 0.273, 0.346, 0.302, 0.037);
  for (let i = 0; i < 9; i++) {
    const angle = ((i - 4) * Math.PI) / 9;
    const brick = group(p, 0, jamb, 0.948 + (i === 4 ? 0.037 : 0));
    brick.rotation.z = angle;
    const outer = i === 4 ? 0.927 : 0.853;
    relief(
      brick,
      i === 4 ? 0xde8245 : colors[i % 4],
      0,
      0,
      0,
      [
        [-0.087, 0.642],
        [0.087, 0.642],
        [0.128, outer],
        [-0.128, outer],
      ],
      0.247,
      0.018,
      STONE,
    );
  }
  // Splayed flue, with a heavy burnt-clay lip and a black throat.
  const chimney = group(p, -0.251, 0, -0.273, -0.21);
  form(
    chimney,
    0xc7603b,
    0,
    0,
    0,
    [
      [2.046, 0.619, 0.52, 0.52, -0.011, 0.68],
      [2.311, 0.484, 0.423, 0.458, 0, 0.94],
      [2.668, 0.338, 0.332, 0.345, 0.013],
      [3.217, 0.303, 0.302, 0.327, 0.031],
      [3.306, 0.368, 0.364, 0.367, 0.034],
    ],
    0.36,
  );
  block(chimney, 0x873723, 0.034, 3.202, 0, 0.697, 0.138, 0.749, 0.043);
  form(
    chimney,
    clay,
    0.034,
    0,
    0,
    [
      [3.25, 0.38, 0.38, 0.38, 0, 0.78],
      [3.307, 0.433, 0.439],
      [3.48, 0.444, 0.45],
      [3.524, 0.394, 0.412],
      [3.524, 0.286, 0.288],
      [3.473, 0.261, 0.267, 0.267, 0, 0.54],
      [3.275, 0.243, 0.25, 0.25, 0, 0.18],
      [3.209, 0.002, 0.002, 0.002, 0, 0.05],
    ],
    0.392,
  );
  const drift = smoke(chimney, 0.034, 3.501, 0, 0.62);

  const fire = joint(p, 0, 0.862, 0.704);
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * 0.153;
    const h = 0.264 + 0.089 * Math.sin(i * 2.367) + 0.105 * Math.cos(i * 4.723);
    const flame = sweep(
      fire,
      0xffa61c,
      [
        [dx, 0.004, 0.014, 0.116, 0.112],
        [dx - 0.027, h * 0.39, 0.073, 0.102, 0.091],
        [dx + 0.02, h * 0.814, 0.036, 0.079, 0.078],
        [dx + 0.049, h * 1.064, 0.012, 0.043, 0.051],
        [dx + 0.019, h * 1.398, -0.012, 0.001, 0.001],
      ],
      LAMP,
      { steps: 2, sides: 7 },
    );
    const { color, position } = flame.userData.shape.attributes;
    for (let k = 0; k < position.count; k++) {
      const f = position.getY(k) / (h * 1.4);
      const heat = (0.8 + 0.26 * Math.cos(i * 2.1)) * (1 - smooth(0.24, 1, f));
      color.setXYZ(k, 0.943 + 0.164 * heat, 0.192 + 1.084 * heat, 0.26 + 2.318 * heat);
    }
  }
  for (const s of sides) {
    rod(p, 0x571f17, [s * 0.532, 0.899, 0.969], [s * 0.412, 0.988, 0.643], 0.057, WOOD, 0.061, 7);
    rod(p, 0xe94818, [s * 0.532, 0.899, 0.966], [s * 0.544, 0.888, 0.983], 0.041, LAMP, 0.038, 6);
  }
  const warmth = glow(p, 0, 1.129, 1.151, 1.796);
  const peel = joint(p, 0, 0.919, 0.39);
  peel.name = 'Bread peel';
  block(peel, ochre, 0, 0, 0, 1.19, 0.072, 0.789, 0.032, WOOD);
  rod(peel, nut, [0, 0, 0.148], [0, 0.035, 0.901], 0.064, WOOD, 0.041, 9);
  rod(peel, 0xa05b30, [0, 0.035, 0.82], [0, 0.061, 0.972], 0.069, WOOD, 0.077, 9);
  const bread = joint(peel, 0, 0.032, 0);
  bread.name = 'Baking loaf';
  loaf(bread, 0, 0, 0.013, 0.851, true).rotation.y = -0.098;
  return (t, phase) => {
    drift(t);
    fire.scale.y = 0.94 + 0.125 * Math.cos(t * 9.262) + 0.092 * Math.sin(t * 14.93);
    fire.rotation.z = 0.045 * Math.sin(6.423 * t);
    warmth(0.403 + 0.075 * Math.cos(t * 10.29) + 0.039 * Math.sin(t * 5.76));
    const rise = smooth(0.028, 0.132, phase) * (1 - smooth(0.82, 0.885, phase));
    const pull = smooth(0.523, 0.737, phase) * (1 - smooth(0.884, 0.997, phase));
    peel.position.z = 0.365 + 1.067 * pull;
    peel.position.y = 0.913 + 0.043 * pull;
    peel.rotation.x = -0.084 * pull;
    bread.scale.set(0.001 + rise, 0.001 + rise * (0.52 + 0.48 * smooth(0.12, 0.57, phase)), 0.001 + rise);
  };
}

function bakeryCounter(p) {
  const table = group(p, 1.292, 0, 0.713, 0.076);
  for (const s of sides) {
    for (const t of sides) timber(table, nut, s * 0.426, 0.402, t * 0.677, 0.157, 0.81, 0.145);
    timber(table, earth, s * 0.424, 0.658, 0, 0.137, 0.192, 1.419);
  }
  block(table, ochre, 0, 0.805, 0, 1.12, 0.151, 1.769, 0.044, WOOD);
  // One folded linen runner over the corner of the table.
  const path = [
    [-0.52, 0.892],
    [0.366, 0.892],
    [0.537, 0.897],
    [0.572, 0.861],
    [0.581, 0.73],
    [0.592, 0.54],
    [0.579, 0.479],
  ];
  surface(
    table,
    red,
    10,
    path.length - 1,
    (u, v) => {
      const [x, y] = path[Math.round(v * (path.length - 1))];
      const fold = 0.014 * Math.sin(u * 14 + v * 1.7) * v;
      const light = Math.abs(u - 0.5) === 0.4 ? 1.23 : 1 - 0.151 * v + 4.7 * fold;
      return [x + fold, y + 0.014 * Math.cos(12 * u) * v, (u - 0.5) * 0.923 + 0.213, tone(light)];
    },
    CANVAS,
  );
  const b = basket(table, 0.031, 0.872, 0.192, 0.865, 0.477);
  for (let i = 0; i < 3; i++) {
    const bread = loaf(b, (i - 1) * 0.24, 0.571, i === 1 ? -0.142 : 0.155, 0.749);
    bread.rotation.set(0.151, i === 1 ? 0.215 : -0.145, 1.495 + (1 - i) * 0.434);
  }
  loaf(table, -0.034, 0.886, -0.557, 0.669).rotation.y = 0.152;
}

export function bakery(root) {
  const stove = group(root, -0.706, 0, -0.381, 0.269);
  const bake = hearth(stove);
  // A narrow lean-to keeps the serving ledge in shade. The oven mouth
  // and the route from hearth to table are open to the sky.
  block(root, lime, 0.474, 1.167, -1.459, 2.147, 2.347, 0.396, 0.087);
  block(root, 0x996750, 0.503, 0.212, -1.455, 2.302, 0.464, 0.519, 0.081);
  pier(root, 1.527, -0.283, 2.116, 0.203, 0.016);
  beam(root, nut, [1.535, 1.556, -0.307], [1.531, 2.169, -0.955], 0.114);
  timber(root, earth, 0.816, 2.044, -0.295, 1.819, 0.183, 0.202);
  tiles(root, 0.774, 2.743, -1.777, 2.306, 1.696, 0.623, 6, 3);
  timber(root, ochre, 0.931, 1.5, -1.149, 1.24, 0.099, 0.343);
  pot(root, 1.192, 1.542, -1.162, 0.348, 0x29917f);
  bakeryCounter(root);
  flags(root, [
    [-0.867, 1.012, 0.747, 0.559, 0.11],
    [-0.098, 0.737, 0.929, 1.067, -0.15],
    [-0.288, 1.617, 0.912, 0.472, 0.091],
    [0.361, 1.444, 0.415, 0.731, 0.1],
    [0.813, 0.128, 1.367, 0.885, -0.091],
    [1.306, -0.746, 0.811, 0.736, 0.142],
  ]);
  pot(root, -1.488, 0, 1.044, 0.586, 0x287882, shell);
  herbs(root, -1.303, 0.017, 1.476, 0.318, 0, 2);
  herbs(root, 1.413, 0.009, -0.811, 0.406, 0xf3ad35, 1);
  return (t, { phase }) => bake(t, phase);
}
