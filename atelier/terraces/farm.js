import { group, joint, rod, WOOD, LEAF, STONE } from '../../game/objects/kit.js';
import { smooth } from '../../scenery/core.js';
import { berry, basket } from '../../game/objects/produce.js';
import { bead } from '../../game/objects/sculpt.js';
import { courses, roof, slab, slit, door, panel, pot, sprig, night, lime, wood } from '../../game/objects/terrace.js';

function shed(root) {
  // The lean-to faces into the berry beds. One tall shoulder, with the
  // tiles dropping away towards the lower, planted side of the plot.
  const p = group(root, -0.493, 0, -1.028);
  const line = (x, z) => 2.058 - 0.418 * x + 0.101 * x * x + 0.057 * z * z;
  courses(
    p,
    lime,
    [
      [0.113, 2.182, 1.296, 0.303, 0.821],
      [0.307, 2.133, 1.275, 0.271, 0.963],
      [1.427, 2.061, 1.233, 0.266, 1.014],
      [-0.033, 2.091, 1.283, 0.286, 0.967],
    ],
    0,
    { subdivisions: 6, bend: (x, z, j) => (j === 3 ? line(x, z) : 0) },
  );
  roof(p, 2.526, 1.661, line, 0x9c374d, -1.263, 0.425, true);
  slab(p, wood, 0, 0.162, 0, 2.208, 0.293, 1.328, 0.269, 0.043, WOOD);
  door(p, -0.293, 0.636, 0x477d56, 0.717, 1.556);
  slit(p, 0.425, 1.173, 0.606, 0.214, 0.563);
  const s = group(p, 1.039, 0, 0.009, Math.PI / 2);
  panel(s, wood, 0, 1.117, 0.013, 0.711, 0.735, 0.106, 0.139);
  for (const x of [-0.14, 0.14]) panel(s, night, x, 1.141, 0.066, 0.218, 0.531, 0.068, 0.081);
  slab(s, 0xcd7a42, 0, 0.749, 0.083, 0.867, 0.127, 0.212, 0.046, 0.014);
  pot(p, -0.909, 0.015, 0.846, 0.834, 0x397d81, 0xffc74b);
}

function bed(root, x, z, len, turn, seed) {
  const p = group(root, x, 0, z, turn);
  slab(p, 0x965539, 0, 0.176, 0, len, 0.332, 0.859, 0.182, 0.057, WOOD);
  slab(p, 0xc07a4d, 0, 0.326, 0, len + 0.027, 0.148, 0.893, 0.176, 0.036, WOOD);
  slab(p, 0x643729, 0, 0.384, 0, len - 0.127, 0.106, 0.751, 0.144, 0.031);
  const n = Math.round(len / 0.784);
  for (let j = 0; j < n; j++) {
    const x = ((j - (n - 1) / 2) * (len - 0.091)) / n,
      k = j + seed;
    sprig(p, x, 0.412, 0.014, 0.842, k);
    const fruit = berry(p, x + 0.044 * Math.cos(k), 0.672 + 0.049 * Math.cos(k), 0.251, 0.539);
    for (const [dx, dy, dz] of [
      [-0.17, -0.097, 0.352],
      [0.139, -0.11, 0.36],
      [0.003, -0.244, 0.293],
      [-0.048, 0.049, 0.426],
    ])
      bead(fruit, 0xffc36a, dx, dy, dz, 0.026, 0.047, 0.027, 0, 5);
    fruit.rotation.z = 0.263 + 0.219 * Math.cos(2 * k);
    fruit.rotation.x = -0.364;
    if (k % 3 === 1) berry(p, x - 0.121, 0.811, -0.125, 0.457).rotation.z = -0.654;
    if (k % 2 === 0) {
      const a = group(p, x - 0.137, 0.91, -0.167);
      rod(a, 0x55812f, [0.067, -0.437, 0.082], [0, 0, 0], 0.019, LEAF, 0.012, 6);
      for (let i = 0; i < 5; i++) {
        const t = (2 * Math.PI * i) / 5;
        bead(a, 0xfff4df, 0.077 * Math.cos(t), 0, 0.077 * Math.sin(t), 0.061, 0.041, 0.065, 0, 6);
      }
      bead(a, 0xffbd26, 0, 0.018, 0, 0.047, 0.047, 0.044, 0, 6);
    }
  }
}

export function farm(root) {
  shed(root);
  bed(root, 1.291, -0.5, 2.364, Math.PI / 2 - 0.069, 1);
  bed(root, -0.477, 1.252, 2.341, -0.064, 5);
  slab(root, 0xc8a97f, -0.511, 0.059, 0.388, 0.684, 0.113, 0.366, 0.146, 0.022, STONE).rotation.y = 0.291;
  slab(root, 0xb49974, 0.087, 0.052, 0.552, 0.484, 0.097, 0.356, 0.126, 0.027, STONE).rotation.y = 0.012;
  const b = group(root, 1.242, 0.015, 1.274, 0.413);
  basket(b, 0, 0, 0, 1.003, 0, true);
  const crop = joint(b, 0, 0.296, 0);
  crop.name = 'Strawberry harvest';
  for (let i = 0; i < 5; i++) {
    const t = i * Math.PI * 0.4;
    berry(crop, 0.305 * Math.cos(t), 0.191, 0.305 * Math.sin(t), 0.407).rotation.x = 0.411;
  }
  berry(crop, 0, 0.437, 0.063, 0.627, true).rotation.z = 0.392;
  const ripen = joint(root, 0.139, 0.379, 0.876);
  berry(ripen, 0, 0.48, 0, 0.471).rotation.z = 0.671;
  return (t, { stock, phase }) => {
    crop.visible = stock > 0.005;
    crop.scale.y = 0.063 + 0.972 * stock;
    const growth = smooth(0.062, 0.69, phase) - smooth(0.937, 0.995, phase);
    const hop = smooth(0.722, 0.961, phase);
    ripen.scale.setScalar(0.04 + 0.961 * growth);
    ripen.position.set(0.139 + 1.178 * hop, 0.379 + 0.622 * Math.sin(hop * Math.PI), 0.876 + 0.38 * hop);
  };
}
