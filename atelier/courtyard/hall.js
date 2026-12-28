import { TAU } from '../../scenery/core.js';
import { group, joint, box, drum, GOLD } from '../../game/objects/kit.js';
import { rings, sweep, bead, tone } from '../../game/objects/sculpt.js';
import { lime, clay, stain, glow, glaze, doorway } from '../../game/objects/fresco.js';
import {
  step,
  slab,
  ware,
  arch,
  casement,
  rail,
  spray,
  planter,
  ivy,
  milk,
  sand,
  night,
  teal,
  tile,
  ink,
} from '../../game/objects/courtyard.js';

function dial(parent) {
  const clock = group(parent, 0, 2.472, 0.724);
  clock.rotation.x = -0.168;
  for (const [z, r, h, c, f] of [
    [-0.048, 0.568, 0.229, 0x6b372d, stain],
    [0.039, 0.532, 0.139, 0xc37933, GOLD],
    [0.103, 0.481, 0.058, 0x452437, stain],
    [0.128, 0.445, 0.039, 0xffdc86, glow],
  ]) {
    drum(clock, c, 0, 0, z, r, h, r, f, 14, 0.018).rotation.x = Math.PI * 0.5;
  }
  for (let i = 0; i < 12; i++) {
    const a = (-TAU * i) / 12,
      k = i % 3 === 0;
    const r = k ? 0.364 : 0.382;
    box(
      clock,
      k ? 0x5d3031 : 0xba7442,
      r * Math.sin(a),
      r * Math.cos(a),
      0.151,
      k ? 0.038 : 0.022,
      k ? 0.093 : 0.044,
      0.029,
      0.008,
      stain,
    ).rotation.z = -a;
  }
  const minute = joint(clock, 0, 0, 0.197),
    hour = joint(clock, 0, 0, 0.17);
  box(hour, night, 0, 0.092, 0, 0.069, 0.266, 0.038, 0.018, stain);
  box(minute, night, 0, 0.141, 0, 0.046, 0.375, 0.042, 0.012, stain);
  drum(clock, 0xc36a2a, 0, 0, 0.225, 0.058, 0.063, 0.057, GOLD, 10).rotation.x = Math.PI / 2;
  return (t) => {
    minute.rotation.z = -1.091 - (t * TAU) / 61;
    hour.rotation.z = 0.984 - (t * TAU) / (61 * 12);
  };
}

function belfry(parent) {
  const p = group(parent, -0.489, 0, -0.534, 0.042);
  ware(p, milk, 0, 0.021, 0, [
    [0, 1.916, 1.793, 0.348],
    [0.346, 1.94, 1.849, 0.376],
    [0.658, 1.837, 1.697, 0.324],
    [1.502, 1.844, 1.683, 0.317],
    [1.796, 1.704, 1.574, 0.317],
    [2.82, 1.591, 1.531, 0.303],
    [3.291, 1.648, 1.604, 0.318],
  ]);
  slab(p, 0xb65237, 0, 0.102, 0, 1.994, 0.267, 1.91, 0.367, clay);
  slab(p, 0xc46d41, 0, 1.709, 0, 1.874, 0.101, 1.781, 0.282, clay);
  slab(p, sand, 0, 1.804, 0, 1.984, 0.113, 1.873, 0.357, lime);
  const gate = group(p, 0, 0.33, 0.907);
  arch(gate, 0xf7bd74, 0, 0, 0.005, 1.428, 1.404, 0.173, 0.334, clay, 0.047);
  arch(gate, 0x783629, 0, 0.011, 0.087, 1.347, 1.336, 0.16, 0.337, stain, 0.039);
  arch(gate, night, 0, 0.019, 0.156, 1.23, 1.273, 0.109, 0.318, stain, 0.031);
  arch(gate, 0xffaa34, 0, 0.049, 0.22, 1.107, 1.141, 0.027, 0.365, doorway);
  for (const s of [-1, 1]) {
    const door = group(gate, s * 0.537, 0.014, 0.212, s * 0.25);
    arch(door, 0xa82e23, -s * 0.224, 0, 0.033, 0.456, 1.071, 0.083, 0.192, clay);
    box(door, 0xe96336, -s * 0.221, 0.625, 0.087, 0.253, 0.252, 0.027, 0.014, clay).rotation.z = 0.7854;
    bead(door, 0xffb951, -s * 0.226, 0.63, 0.112, 0.059, 0.061, 0.023, glow, 7);
    bead(door, 0xfdac42, -s * 0.381, 0.383, 0.109, 0.048, 0.047, 0.038, clay);
  }
  for (let i = 0; i < 3; i++) {
    slab(
      gate,
      [0xeacb98, 0xd8b381, 0xc5a67e][i],
      0,
      -0.323,
      0.323 + 0.237 * i,
      1.595 + 0.096 * i,
      0.337 - 0.104 * i,
      0.487,
      0.124,
      lime,
      0.029,
    );
  }
  // The corners lift above the deep wooden eave. The roof is pinched
  // in height, so the dial stays the brightest part of the silhouette.
  slab(p, ink, 0, 3.131, 0, 1.824, 0.129, 1.764, 0.309, stain);
  slab(p, 0xb96635, 0, 3.239, 0, 1.983, 0.083, 1.901, 0.353, clay);
  const roof = group(p, 0, 3.28, 0);
  const roll = ([x, h, z], angle, v) => {
    const edge = 0.064 * Math.cos(angle * 4 + 0.096);
    const seam = Math.cos(angle * 8);
    const lift = 0.084 * Math.sin(2 * angle + 0.158) - edge;
    return [x, h + (1 - v) * lift, z, tone(0.94 + 0.06 * v + 0.042 * seam)];
  };
  const course = [
    [-0.071, 0.923, 0.901],
    [0.006, 1.078, 1.052],
    [0.089, 1.103, 1.065],
    [0.135, 1.042, 1.001],
    [0.251, 0.821, 0.811],
    [0.303, 0.786, 0.766],
    [0.349, 0.814, 0.793],
    [0.413, 0.763, 0.739],
    [0.664, 0.516, 0.509],
    [0.801, 0.323, 0.307],
    [0.902, 0.163, 0.158],
    [0.929, 0.001, 0.001],
  ];
  rings(roof, 0x2c7299, course, glaze, { steps: 1, shape: 0.467, segments: 32, adjust: roll });
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + Math.PI * 0.25;
    const width = 0.5 ** (0.467 * 0.5);
    const rib = course.slice(1, -1).map(([h, w, d], j) => {
      const x = Math.sign(Math.sin(a)) * w * width,
        z = Math.sign(Math.cos(a)) * d * width;
      const [u, v, s] = roll([x, h, z], a, (j + 1) / (course.length - 1));
      return [u, v + 0.009, s, 0.042 - 0.002 * j, 0.036 - 0.001 * j];
    });
    sweep(roof, 0x47869e, rib, glaze, { normal: [0, 1, 0], steps: 2, sides: 7 });
  }
  drum(roof, 0x9f5d2e, 0, 0.896, 0, 0.158, 0.117, 0.128, clay, 12);
  bead(roof, 0xe69532, 0, 1.033, 0, 0.129, 0.134, 0.129, GOLD, 10);
  roof.scale.set(0.966, 1, 0.924);
  const side = group(p, 0.819, 2.155, -0.068, Math.PI / 2);
  arch(side, night, 0, 0, 0.004, 0.293, 0.649, 0.065, 0.451);
  arch(side, 0xffc86a, 0.023, 0.051, 0.043, 0.172, 0.466, 0.023, 0.473, glow);
  return dial(p);
}

function countingHouse(p) {
  const wing = group(p, 0.832, 0, -0.431, -0.079);
  slab(wing, 0xf5dcae, 0, 0.053, 0, 1.474, 1.733, 1.946, 0.327, lime);
  slab(wing, 0xaa5838, 0, 0.047, 0, 1.537, 0.251, 1.979, 0.318, clay);
  slab(wing, 0xeeb370, 0, 1.629, 0, 1.588, 0.146, 2.122, 0.341, clay);
  slab(wing, milk, 0, 1.734, 0.022, 1.727, 0.152, 2.227, 0.42, lime);
  slab(wing, 0xffcf8d, 0, 1.878, 0, 1.501, 0.047, 2.022, 0.342, lime);
  rail(wing, 0.079, 1.912, 0.957, 1.058, 0.353);
  rail(wing, 0.697, 1.916, 0.209, 1.388, 0.359, Math.PI / 2);
  const back = group(wing, 0.007, 1.902, -0.637);
  slab(back, tile, 0, 0, 0, 1.348, 0.266, 0.539, 0.165, clay);
  slab(back, 0xef8259, 0, 0.244, 0, 1.411, 0.075, 0.607, 0.188, clay);
  for (let i = 0; i < 3; i++) {
    spray(back, -0.393 + 0.406 * i, 0.289, 0.028, [0.462, 0.311, 0.448][i], 37 + i, [0xf66749, 0, 0xeb5159][i]);
  }
  ivy(back, 0.551, 0.286, 0.068, 0.336);
  const line = group(wing, 0.429, 1.913, 0.641, 0.913);
  spray(line, 0, 0.126, 0, 0.251, 683, 0xf43e37);
  slab(line, tile, 0, 0.003, 0, 0.361, 0.161, 0.314, 0.077, clay);
  const side = group(wing, 0.73, 0.028, -0.265, Math.PI / 2);
  casement(side, 0, 0.592, 0, 0.821, 0.727, 0, teal, true);
  const office = group(wing, 0.081, 0.025, 0.986);
  arch(office, 0x743a2e, 0, 0.53, 0.003, 1.073, 1.013, 0.104, 0.27, stain);
  arch(office, night, 0, 0.581, 0.052, 0.974, 0.897, 0.094, 0.267, stain);
  slab(office, teal, 0, 0.087, 0.318, 1.074, 0.441, 0.678, 0.182, stain);
  slab(office, 0xd7904f, 0, 0.494, 0.297, 1.212, 0.129, 0.782, 0.192, clay);
  const coins = joint(office, 0, 0.622, 0.331);
  coins.name = 'Treasury';
  for (const [x, z, n] of [
    [-0.271, 0.017, 3],
    [0.102, -0.126, 6],
    [0.249, 0.129, 2],
  ]) {
    for (let i = 0; i < n; i++) {
      drum(
        coins,
        i % 2 === 0 ? 0xffb420 : 0xec9322,
        x,
        0.048 + i * 0.076,
        z,
        0.176,
        0.092,
        0.173,
        GOLD,
        11,
        0.018,
      );
    }
  }
  return (stock) => {
    coins.visible = stock > 0.0001;
    coins.scale.y = 0.196 + stock * 1.347;
  };
}

export function hall(root) {
  const p = group(root, 0, 0, -0.073, 0.303);
  const clock = belfry(p),
    count = countingHouse(p);
  planter(p, -1.465, 0.012, 0.682, 0.966, teal, 0xe44f4a);
  planter(p, 0.621, 0.015, 1.338, 0.779, tile, 0xff6729);
  step(p, 0xd3ad75, -0.524, 1.643, 0.96, 0.294, 0.061, 0.067);
  return (t, { stock }) => {
    clock(t);
    count(stock);
  };
}
