import { smooth, TAU } from '../../scenery/core.js';
import { beam, CANVAS, group, joint, LAMP, rod, STONE, WOOD } from '../../game/objects/kit.js';
import { curve, sweep } from '../../game/objects/sculpt.js';
import { basket, loaf } from '../../game/objects/produce.js';
import {
  brick,
  cedar,
  cloth,
  cream,
  cut,
  flagstone,
  honey,
  ink,
  leather,
  mark,
  pot,
  slab,
  stone,
} from './wardrobe.js';

const cochineal = 0xb53d29,
  toast = 0xe1683e,
  cinnamon = 0x9b3e32;

function firebox(p) {
  cut(
    p,
    flagstone,
    [
      [0, 1.174, 1.174, 0.497],
      [0.284, 1.204, 1.201, 0.505],
      [0.348, 1.156, 1.156, 0.476],
    ],
    STONE,
  );
  cut(
    p,
    cochineal,
    [
      [0.278, 1.157, 1.125, 0.44],
      [0.653, 1.147, 1.136, 0.45],
    ],
    STONE,
  );
  slab(p, 0xbe9077, 0, 0.661, 0.097, 2.404, 0.179, 2.612, 0.449, STONE, 0.051);
  // The baking chamber is open all the way under the arch. Two thick
  // jambs and a strip of clay turn into the roof at the spring line.
  slab(p, cinnamon, 0, 1.121, -0.539, 2.254, 0.877, 1.124, 0.417, STONE);
  mark(p, 0x4c2525, 0, 1.146, 0.045, 1.448, 0.82, 0.139, 0.233);
  for (const s of [-1, 1]) {
    slab(p, brick, s * 0.891, 1.127, 0.487, 0.537, 0.844, 1.253, 0.162, STONE);
    slab(p, 0x602a27, s * 0.582, 0.774, 0.73, 0.067, 0.069, 0.768, 0.046);
  }
  // Deep barrel vault. The trim follows the curve of the firebricks.
  function arch(u, v) {
    const a = (0.5 - u) * Math.PI;
    const w = 0.723 + 0.102 * v;
    return [Math.sin(a) * w, 1.126 + 0.602 * Math.cos(a), v * 1.18 - 0.04];
  }
  cloth(p, cochineal, 14, 3, arch, 0.289, STONE, true);
  for (const s of [-1, 1]) {
    slab(p, toast, s * 0.73, 0.964, 1.149, 0.233, 0.471, 0.187, 0.055, STONE);
  }
  for (let j = 0; j < 7; j++) {
    const keystone = j === 3;
    cloth(
      p,
      keystone ? 0xe68a4a : j % 2 ? brick : toast,
      3,
      2,
      (u, v) => {
        const a = ((j + 0.016 + 0.968 * u) / 7 - 0.5) * Math.PI;
        return [0.728 * Math.sin(a), 1.123 + 0.585 * Math.cos(a), 1.032 + v * 0.249];
      },
      keystone ? 0.286 : 0.248,
      STONE,
    );
  }
  cut(
    p,
    cream,
    [
      [1.429, 1.116, 1.096, 0.421],
      [1.672, 1.15, 1.116, 0.524],
      [1.958, 1.161, 1.107, 0.633, -0.02, -0.037],
      [2.267, 1.025, 0.986, 0.629, -0.063, -0.101],
      [2.532, 0.779, 0.726, 0.49, -0.163, -0.226],
      [2.667, 0.457, 0.459, 0.297, -0.291, -0.342],
      [2.69, 0.317, 0.356, 0.164, -0.336, -0.405],
    ],
    STONE,
    5,
  );
  // Red cuff around the whitewashed clay. The chimney grows out of
  // the rear shoulder, away from the edge of the bread counter.
  slab(p, cinnamon, 0, 1.548, -0.009, 2.432, 0.202, 2.342, 0.57, STONE);
  slab(p, brick, 0, 1.636, -0.015, 2.423, 0.157, 2.319, 0.606, STONE);
  const flue = group(p, -0.414, 0, -0.52);
  cut(
    flue,
    brick,
    [
      [2.401, 0.449, 0.424, 0.189],
      [2.751, 0.341, 0.337, 0.129],
      [3.356, 0.309, 0.304, 0.114, -0.064, -0.033],
    ],
    STONE,
  );
  slab(flue, cinnamon, -0.071, 3.237, -0.033, 0.761, 0.13, 0.72, 0.154, STONE);
  slab(flue, toast, -0.084, 3.371, -0.03, 0.846, 0.231, 0.839, 0.186, STONE, 0.048);
  slab(flue, ink, -0.084, 3.489, -0.03, 0.564, 0.038, 0.537, 0.133);
  const live = joint(p, 0, 0.753, 0.786);
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * 0.169;
    const dy = 0.119 * Math.sin(j * 2.317);
    const h = 0.224 + dy + 0.121 * Math.abs(j - 3);
    sweep(
      live,
      j % 2 ? 0xff701b : 0xffa427,
      [
        [x, 0, 0.018, 0.105, 0.092],
        [x + 0.019, h * 0.47, 0.085, 0.069, 0.056],
        [x - 0.019, h * 0.886, 0.042, 0.037, 0.04],
        [x + 0.036, h, 0.033, 0.001],
      ],
      LAMP,
      { steps: 1, sides: 7 },
    );
  }
  return live;
}

function counter(root) {
  const p = group(root, 1.068, 0, -0.389);
  slab(p, leather, 0, 0.143, 0, 1.12, 0.32, 2.292, 0.187, WOOD);
  slab(p, cochineal, 0, 0.521, 0, 1.072, 0.664, 2.219, 0.173, WOOD);
  slab(p, honey, 0.098, 0.832, 0.022, 1.276, 0.178, 2.417, 0.242, WOOD);
  for (const s of [-1, 1]) {
    beam(p, leather, [-0.378, 0.849, s * 0.867], [0.291, 1.837, s * 0.978], 0.093);
    beam(p, cedar, [-0.391, 1.899, s * 0.936], [0.301, 1.779, s * 0.976], 0.121);
  }
  const canopy = group(p, 0, 0, 0, TAU / 4);
  const arc = [
    [-0.483, 2.245],
    [-0.149, 2.197],
    [0.126, 2.047],
    [0.337, 1.948],
    [0.382, 1.826],
  ];
  for (const [a, b, c] of [
    [0, 0.207, 0xeac194],
    [0.207, 0.795, 0xbe5136],
    [0.795, 1, 0xeac194],
  ]) {
    cloth(
      canopy,
      c,
      Math.round((b - a) * 25),
      10,
      (s, v) => {
        const u = a + s * (b - a);
        const [z, y] = curve(arc, v * 4);
        const bow = Math.abs(Math.sin(Math.PI * u * 5));
        return [(u - 0.5) * 2.26, y + 0.031 * bow - 0.127 * bow * v ** 8, z + 0.051 * bow, 0.913 + 0.097 * bow];
      },
      0.063,
      CANVAS,
    );
  }
  const tray = basket(root, 1.071, 0.026, 1.279, 1.174, 0.39);
  for (const side of [-1, 0, 1]) {
    const roll = group(tray, side * 0.222, side ? 0.685 : 0.803, side ? 0.048 : -0.283);
    roll.rotation.x = side ? 0.187 : -0.188;
    roll.rotation.z = -Math.PI / 2 - side * 0.354;
    const bread = loaf(roll, 0, 0, 0, side ? 0.689 : 0.774);
    bread.rotation.x = Math.PI / 2 - side * 0.163;
  }
  for (let j = 0; j < 2; j++) {
    const bread = loaf(p, 0.434, 0.923, 0.287 - 0.556 * j, 0.67);
    bread.rotation.y = 0.248;
  }
}

export function bakery(root) {
  const oven = group(root, -0.496, 0, -0.451);
  const fire = firebox(oven);
  counter(root);
  const peel = joint(root, -0.489, 0.765, 0.131);
  peel.name = 'Bread peel';
  slab(peel, honey, 0, 0.049, 0, 1.061, 0.092, 0.815, 0.231, WOOD);
  rod(peel, cedar, [0, 0.049, 0.315], [0, 0.074, 0.774], 0.056, WOOD, 0.081);
  const load = joint(peel, 0, 0.093, 0);
  load.name = 'Baking loaf';
  loaf(load, 0, 0, 0, 0.805).rotation.y = 0.067;
  stone(root, -0.467, 1.261, 0.969, 0.481, -0.046);
  stone(root, -0.557, 1.719, 0.611, 0.313, 0.115);
  pot(root, -1.486, 1.103, 1.131);
  return (t, { phase }) => {
    const out = smooth(0.49, 0.708, phase) - smooth(0.842, 0.998, phase);
    peel.position.z = 0.131 + 1.079 * out;
    peel.position.y = 0.765 + 0.079 * out;
    const rise = smooth(0.019, 0.439, phase) - smooth(0.826, 0.91, phase);
    load.scale.setScalar(0.001 + 0.999 * rise);
    load.scale.y *= 0.716 + 0.284 * smooth(0.346, 0.659, phase);
    load.position.y = 0.093 + 0.294 * smooth(0.791, 0.9, phase);
    const stoke = 1 - 0.718 * (smooth(0.098, 0.468, phase) - smooth(0.638, 0.735, phase));
    fire.scale.y = (0.903 + 0.152 * Math.sin(13 * t) + 0.096 * Math.sin(21 * t)) * stoke;
    fire.position.z = 0.812 - 0.493 * (smooth(0.145, 0.397, phase) - smooth(0.637, 0.717, phase));
  };
}
