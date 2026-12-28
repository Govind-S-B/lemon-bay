import { group, joint, timber, drum, rod, WOOD, GOLD } from '../../game/objects/kit.js';
import {
  block,
  tiles,
  arcade,
  flags,
  pot,
  herbs,
  sides,
  lime,
  shell,
  clay,
  ochre,
  earth,
  aqua,
  stone,
} from './coast.js';
import { bead, rings } from '../../game/objects/sculpt.js';
import { crown } from '../../game/objects/produce.js';
import { gleam } from '../../game/objects/effects.js';

// The council bell is hung from an oak yoke, free to swing through
// the open front of its little tower.
function belfry(p) {
  const tower = group(p, -0.724, 0, -0.456, 0.183);
  block(tower, stone, 0, 0.186, 0, 1.768, 0.434, 1.663, 0.099);
  block(tower, lime, 0, 1.146, -0.128, 1.582, 1.976, 1.134, 0.078);
  block(tower, 0xa7856b, 0, 0.437, 0, 1.707, 0.199, 1.517, 0.058);
  arcade(tower, 0xffedbd, 0, 0.396, 0.54, 1.569, 1.742, 0.574, 0.945, 0.636);
  block(tower, 0x322631, 0, 1.053, 0.475, 1.034, 1.28, 0.072, 0.014);
  for (const s of sides) {
    const shutter = group(tower, s * 0.455, 0.388, 0.807, s * (s === 1 ? 0.593 : 1.023));
    timber(shutter, 0x428f79, -s * 0.206, 0.646, 0, 0.411, 1.298, 0.094, 0.032);
    for (const h of [0.26, 0.985]) timber(shutter, 0x469c89, -s * 0.202, h, 0.053, 0.42, 0.074, 0.055);
    bead(shutter, 0xe4a54c, -s * 0.327, 0.587, 0.082, 0.048, 0.048, 0.046, GOLD);
  }
  block(tower, earth, 0, 1.981, 0, 1.73, 0.121, 1.56, 0.053, WOOD);
  block(tower, 0xf7dbab, 0, 2.084, 0.021, 1.768, 0.145, 1.526, 0.055);
  arcade(tower, 0xffedbd, 0, 2.145, 0.138, 1.548, 1.438, 0.799, 1.063, 0.543);
  block(tower, 0xe4c3a0, 0, 3.56, 0.153, 1.557, 0.088, 0.926, 0.035);
  // A double half-roof with short blue hips, capped at the ridge.
  for (const s of sides) {
    tiles(tower, 0, 3.951, 0.147, 1.27, 0.966, 0.397, 4, 2, (s * Math.PI) / 2);
  }
  rod(tower, 0x174967, [0, 3.992, -0.523], [0, 3.992, 0.819], 0.114, 0, 0.127, 12);
  const yoke = group(tower, 0, 3.379, 0.361);
  timber(yoke, earth, 0, 0, 0, 1.247, 0.123, 0.137);
  const bell = joint(yoke, 0, 0, 0.055);
  rod(bell, 0x834e30, [0, 0, 0], [0, -0.361, 0], 0.068, WOOD, 0.086, 8);
  rings(
    bell,
    0xffbb33,
    [
      [-0.351, 0.012, 0.012, 0.012, 0, 0.6],
      [-0.855, 0.302, 0.302, 0.302, 0, 0.7],
      [-0.923, 0.374, 0.374],
      [-0.891, 0.42, 0.42],
      [-0.822, 0.416, 0.416],
      [-0.742, 0.352, 0.352],
      [-0.639, 0.317, 0.317],
      [-0.449, 0.277, 0.277],
      [-0.323, 0.221, 0.221],
      [-0.283, 0.097, 0.097],
      [-0.253, 0.075, 0.075],
      [-0.25, 0.002, 0.002],
    ],
    GOLD,
    { segments: 16, steps: 1, shape: 1 },
  );
  drum(bell, 0xc37016, 0, -0.674, 0, 0.346, 0.047, 0.334, GOLD, 14);
  drum(bell, 0xffda71, 0, -0.856, 0, 0.428, 0.044, 0.428, GOLD, 16);
  rod(bell, earth, [0, -0.74, 0], [0, -1.03, 0], 0.046, WOOD, 0.038, 8);
  bead(bell, 0x774429, 0, -1.027, 0, 0.086, 0.112, 0.093, GOLD);
  const shine = gleam(bell, 0.292, -0.728, 0.286, 0.49, 0.294);
  return (t) => {
    const chime = 0.5 + 0.5 * Math.sin(t * 0.773);
    bell.rotation.z = Math.sin(4.43 * t) * (0.025 + 0.126 * chime ** 5);
    bell.rotation.x = -0.08 - 0.22 * Math.cos(4.43 * t) * chime ** 4;
    shine(t);
  };
}

function treasury(p) {
  const desk = group(p, 0.981, 0, 0.791, -0.062);
  block(desk, 0xb0987e, 0, 0.233, 0, 1.357, 0.382, 1.289, 0.047);
  block(desk, aqua, 0, 0.54, 0, 1.238, 0.508, 1.171, 0.062, WOOD);
  block(desk, earth, 0, 0.835, 0, 1.359, 0.115, 1.285, 0.052, WOOD);
  block(desk, ochre, 0, 0.917, 0, 1.398, 0.11, 1.317, 0.045, WOOD);
  const cash = joint(desk, 0.011, 0.975, 0.059, -0.024);
  cash.name = 'Treasury';
  for (const [x, z, n] of [
    [-0.334, -0.22, 7],
    [-0.033, 0.37, 3],
    [0.266, 0.152, 5],
    [-0.407, 0.175, 2],
  ]) {
    for (let i = 0; i < n; i++) {
      drum(
        cash,
        i % 2 ? 0xffbe29 : 0xe79716,
        x + 0.009 * Math.sin(i * 2),
        0.048 + i * 0.087,
        z,
        0.178,
        0.096,
        0.178,
        GOLD,
        11,
        0.016,
      );
    }
  }
  crown(desk, 0, 0.559, 0.61, 0.389);
  const shine = gleam(cash, -0.184, 0.618, -0.111, 0.524, 0.61);
  return (t, stock) => {
    cash.visible = stock > 0;
    cash.scale.y = 0.18 + 0.97 * Math.sqrt(stock);
    shine(t);
  };
}

export function hall(root) {
  const chime = belfry(root);
  // Behind the exchange desk, the side gallery is open on both faces.
  block(root, lime, 0.504, 1.012, -1.436, 2.291, 2.072, 0.413, 0.064);
  block(root, stone, 0.529, 0.232, -1.437, 2.319, 0.424, 0.567, 0.073);
  const loggia = group(root, 1.482, 0, -0.703, Math.PI / 2);
  arcade(loggia, 0xffebc3, 0, 0.139, 0, 1.968, 1.894, 0.395, 1.316, 0.668);
  block(loggia, stone, 0, 0.133, 0, 2.036, 0.324, 0.501, 0.063);
  timber(loggia, earth, 0, 2.06, 0, 2.081, 0.135, 0.516);
  timber(root, earth, 0.854, 2.079, 0.288, 1.667, 0.191, 0.227);
  tiles(root, 0.916, 2.933, -1.792, 1.971, 2.358, 0.78, 5, 4);
  const count = treasury(root);
  flags(root, [
    [0.889, 0.091, 1.657, 2.491, -0.015],
    [-0.668, 0.931, 1.797, 1.25, 0.04],
    [-0.54, 1.696, 1.477, 0.443, 0.057],
    [1.306, 1.418, 0.68, 0.358, -0.182],
  ]);
  for (let k = 0; k < 2; k++)
    block(
      root,
      k ? 0xcebaa5 : 0xbca791,
      -0.605,
      0.079 + k * 0.078,
      1.406 - k * 0.277,
      1.132 - 0.047 * k,
      0.215 + k * 0.16,
      0.442,
      0.037,
    );
  pot(root, -1.572, 0, 0.82, 0.55, clay, 0xff634e);
  herbs(root, -1.445, 0.015, 1.19, 0.376, 0xe84831, 2);
  herbs(root, 1.689, 0, -0.444, 0.296, shell, 1);
  return (t, { stock }) => {
    chime(t);
    count(t, stock);
  };
}
