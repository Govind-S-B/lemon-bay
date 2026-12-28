import { smooth } from '../../scenery/core.js';
import { ball, band, beam, CANVAS, drum, GOLD, group, joint, rod, WOOD } from '../../game/objects/kit.js';
import { curve, sweep } from '../../game/objects/sculpt.js';
import { basket, lemon, lemonade } from '../../game/objects/produce.js';
import { medallion } from '../../game/objects/craft.js';
import {
  butter,
  cedar,
  cloth,
  cream,
  cut,
  honey,
  leather,
  pot,
  slab,
  stone,
} from './wardrobe.js';

const teal = 0x2b8074,
  spruce = 0x245653;

// The long left corner is pulled higher than the right one. Continue
// the same fabric over the bar and into a loose scalloped hem.
function sunshade(root) {
  const rib = [
    [-1.52, 1.979],
    [-1.489, 2.37],
    [-1.289, 2.619],
    [-0.911, 2.894],
    [-0.665, 2.845],
    [-0.413, 2.706],
    [-0.155, 2.517],
    [0.041, 2.435],
    [0.092, 2.359],
    [0.133, 2.204],
  ];
  function canvas(u, v) {
    const [z, y] = curve(rib, v);
    const t = 2 * u - 1;
    const bow = Math.cos(Math.PI * t * 0.5);
    const flute = Math.pow(Math.abs(Math.sin(5 * Math.PI * u)), 0.77);
    const pull = smooth(3, 8, v);
    const tail = smooth(8, 9, v);
    return [
      1.685 * t - 0.064 * (1 - pull) + 0.07 * bow + 0.057 * t * tail,
      y -
        0.181 * t +
        0.096 * (1 - pull) * t * t +
        0.09 * t * pull -
        0.081 * bow +
        0.027 * flute -
        0.166 * tail * flute,
      z - 0.101 * bow + 0.048 * t + 0.042 * flute * pull + 0.036 * tail,
      0.94 + 0.061 * flute - 0.07 * tail,
    ];
  }
  const widths = [0, 0.2, 0.215, 0.8, 0.84, 1];
  const colors = [0xffe7ac, 0xe5911e, 0xffbe28, 0xf0a01f, 0xffe7ac];
  for (let i = 0; i < 5; i++) {
    const u = widths[i],
      dx = widths[i + 1] - u;
    cloth(
      root,
      colors[i],
      Math.max(1, Math.round(dx * 30)),
      18,
      (a, b) => canvas(u + dx * a, 9 * b),
      0.054,
      CANVAS,
    );
  }
  for (const s of [-1, 1]) {
    const end = [1.401 * s, 2.291 - 0.091 * s, -0.067 + 0.029 * s];
    const high = [1.337 * s - 0.12, 2.818 - 0.206 * s, -0.912 + 0.049 * s];
    beam(root, cedar, [1.297 * s, 0.19, -0.71], high, 0.164, 0.153);
    beam(root, honey, [1.299 * s, 1.338, -0.712], end, 0.113, 0.132);
    beam(root, cedar, [1.34 * s - 0.106, 2.225 - 0.177 * s, -1.444 + 0.09 * s], high, 0.134, 0.113);
    beam(root, cedar, high, end, 0.111, 0.129);
    ball(root, butter, ...end, 0.101, 0.101, 0.101, GOLD);
  }
  beam(root, leather, [-1.611, 2.342, -0.131], [1.607, 2.144, -0.076], 0.078, 0.083);
  // A tiny pair of tails where the awning is tied to the right post.
  const knot = joint(root, 1.569, 2.169, 0.213);
  for (const s of [-1, 1]) {
    sweep(
      knot,
      s === 1 ? teal : spruce,
      [
        [0, 0, 0, 0.05, 0.051],
        [0.113, 0.059 * s, 0.025, 0.102, 0.057],
        [0.203, 0.125 * s + 0.041, 0.068, 0.088, 0.038],
        [0.292, 0.214 * s + 0.097, 0.144, 0.006, 0.005],
      ],
      CANVAS,
    );
  }
  ball(root, teal, 1.573, 2.169, 0.202, 0.111, 0.105, 0.11);
  return knot;
}

export function press(root) {
  const knot = sunshade(root);
  // Swept counter on a low plinth. The curved worktop projects towards
  // the lane so Pip can leave a tray on either side of the press.
  cut(
    root,
    leather,
    [
      [0, 1.52, 1.04, 0.385, 0, 0.028, 0.65],
      [0.206, 1.487, 1.035, 0.38, 0, 0.028],
    ],
    WOOD,
  );
  cut(
    root,
    teal,
    [
      [0.144, 1.461, 1.021, 0.354, 0, 0.029, 0.62],
      [0.275, 1.473, 1.04, 0.38, 0, 0.035, 0.91],
      [0.795, 1.553, 1.091, 0.441, 0, 0.062],
      [0.888, 1.582, 1.11, 0.482, 0, 0.061],
    ],
    CANVAS,
  );
  slab(root, 0x4d9e85, 0, 0.245, 0.035, 3.025, 0.118, 2.12, 0.37, WOOD);
  slab(root, leather, 0, 0.86, 0.075, 3.23, 0.181, 2.348, 0.45, WOOD);
  slab(root, honey, 0, 0.965, 0.098, 3.371, 0.144, 2.406, 0.479, WOOD);
  // Back niche and narrow shelf.
  slab(root, spruce, 0, 1.411, -0.793, 2.679, 0.815, 0.186, 0.072, WOOD);
  slab(root, honey, 0, 1.775, -0.671, 2.724, 0.091, 0.528, 0.067, WOOD);

  const apron = group(root, 0, 0.573, 1.171);
  medallion(apron, spruce, 0, 0, 0, 0.304, 0.065);
  medallion(apron, cream, 0, 0, 0.051, 0.277, 0.061);
  const badge = lemon(apron, 0, -0.018, 0.111, 0.324);
  badge.rotation.z = 0.317;
  badge.scale.z *= 0.46;

  const press = group(root, 0.867, 1.042, 0.426, 0.242);
  slab(press, spruce, 0, 0.044, 0, 0.809, 0.104, 0.813, 0.24);
  rod(press, leather, [0, 0.035, -0.324], [0, 0.846, -0.324], 0.074, WOOD);
  drum(press, cream, 0, 0.154, 0.034, 0.158, 0.152, 0.301, 0, 14);
  band(press, butter, 0, 0.24, 0.036, 0.328, 0.061, 0.067, GOLD);
  const half = joint(press, 0, 0.262, 0.028);
  ball(half, 0xffb91c, 0, 0.079, 0, 0.195, 0.156, 0.169).rotation.z = -0.174;
  const lever = joint(press, 0, 0.688, -0.324);
  rod(lever, cedar, [0, 0, -0.09], [0, 0, 0.798], 0.058, WOOD);
  rod(lever, teal, [0, 0, 0.61], [0, 0, 0.914], 0.094, 0, 0.116);
  drum(lever, butter, 0, -0.098, 0.364, 0.251, 0.173, 0.134, GOLD);
  ball(press, butter, 0.062, 0.685, -0.326, 0.073, 0.073, 0.073, GOLD);

  const order = joint(root, -0.14, 1.038, 0.858, 0.218);
  lemonade(order, 0, 0, 0, 0.653);
  const tray = basket(root, -0.975, 1.038, 0.381, 0.815, -0.396);
  for (const [x, y, z] of [
    [-0.214, 0.55, 0.14],
    [0.17, 0.56, 0.162],
    [0.022, 0.506, -0.171],
    [-0.128, 0.782, -0.128],
  ]) {
    lemon(tray, x, y, z, 0.401).rotation.y = y * 3;
  }
  pot(root, 1.483, -0.863, 1.032, 0.332);
  stone(root, 0.035, 1.555, 0.982, 0.562, -0.044);
  stone(root, 1.653, 0.386, 0.514, 0.823, 0.102);
  return (t, { phase, stock }) => {
    knot.rotation.z = -0.154 + 0.14 * Math.sin(3 * t) + 0.071 * Math.sin(5.32 * t);
    const squeeze = smooth(0.075, 0.319, phase) - smooth(0.396, 0.717, phase);
    lever.rotation.x = -0.173 + 0.491 * squeeze;
    half.scale.y = 0.999 - 0.387 * smooth(0.382, 0.963, squeeze);
    order.scale.setScalar(
      0.857 + 0.143 * Math.max(stock, smooth(0.185, 0.636, phase) - smooth(0.883, 0.998, phase)),
    );
    order.position.y = 1.036 + 0.093 * (smooth(0.816, 0.897, phase) - smooth(0.898, 0.993, phase));
  };
}
