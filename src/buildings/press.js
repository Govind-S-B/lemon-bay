import {
  TAU, smooth, knots, both, group, joint, part,
  rod, drum, tier, struts, plank,
  surface, sweep, shade, bead, slab, ware, step,
  milk, teal, ink, cedar,
  GOLD, CANVAS as fabric, WOODGRAIN as stain, FOLDED as clay, WHITEWASH as lime,
} from './cladding.js';
import { pulse } from '../characters/steps.js';
import { lemon, lemonade, basket } from './produce.js';
import { juiceBar } from './juice-bar.js';

function sunshade(p) {
  const width = 2.452,
    depth = 1.591;
  const cloth = group(p, -0.026, 2.674, -1.415);
  function clothPoint(g, u, v, lift = 0, forward = 0) {
    const across = u - 0.5,
      fold = 0.085 * Math.sin(v * 3.1416),
      belly = 0.203 * (1 - 4 * across * across);
    const lip = Math.max(0, (v - 0.908) / 0.092);
    const ripple = 0.017 * Math.cos(u * 24 + 0.37 * v);
    shade(g,
      width * across * (1 - fold * 0.47),
      -0.431 * v - fold - belly * (0.741 + 0.39 * v) - 0.159 * lip + ripple + lift,
      depth * (v - 0.071 * lip) + 0.052 * belly + 0.035 * lip + forward,
      1.01 - 0.102 * lip + 1.762 * ripple,
    );
  }
  surface(cloth, 0xfca018, 24, 11, (g, u, v) => clothPoint(g, u, v), fabric, false, true);
  for (const v0 of [0.823, 0.959]) {
    surface(cloth, 0xfff3cb, 24, 1,
      (g, u, v) => clothPoint(g, u, v0 + 0.024 * v, 0.007, 0.006), fabric, false, true);
  }
  // The painted slice is wrapped over the sail's actual tension lines.
  // These are open areas of cream cloth showing through the orange dye.
  function polar(g, a, d) {
    const u = 0.476 + (d * Math.cos(a)) / width,
      v = 0.421 + (d * Math.sin(a)) / depth;
    clothPoint(g, u, v, 0.013);
  }
  surface(cloth, 0xfff1b9, 28, 1, (g, u, v) => polar(g, TAU * u, 0.492 + 0.058 * v), fabric, true);
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) * TAU) / 7;
    surface(
      cloth,
      0xfff1b9,
      4,
      5,
      (g, u, v) => {
        const t = (u - 0.5) * 0.691;
        polar(g, a + t, 0.081 + 0.373 * v - 0.042 * (t / 0.366) ** 2);
      },
      fabric,
    );
  }
  for (const a of both) {
    const x = width * 0.477 * a;
    // Seat the back stays on the painted rail.
    const stay = [x * 0.934, -1.068, 0.615];
    rod(cloth, cedar, [x, 0, 0.019], stay, 0.063, stain, 8, 0.077);
    rod(cloth, ink, [x, -0.18, 0], [x, -0.606, 1.436], 0.024, stain, 7, 0.025);
    // Fasten the front uprights to the counter, leaving the aisle clear.
    rod(cloth, cedar, [x, -1.848, 1.916], [x, -0.602, 1.419], 0.055, stain, 8, 0.045);
    rod(cloth, 0xffdc8d, [x, -0.688, 1.419], [x, -0.553, 1.419], 0.061, fabric, 8, 0.062);
    rod(cloth, cedar, stay, [x, -0.525, 1.171], 0.041, stain, 7, 0.059);
    rod(cloth, 0xfad797, [x, -0.113, 0.011], [x, -0.011, 0.011], 0.079, fabric, 8, 0.078);
  }
  sweep(
    cloth,
    ink,
    [
      [-width * 0.509, -0.534, 1.372, 0.032],
      [-width * 0.245, -0.728, 1.372, 0.032],
      [0, -0.789, 1.372, 0.029],
      [width * 0.245, -0.728, 1.372, 0.032],
      [width * 0.509, -0.534, 1.372, 0.032],
    ],
    stain,
    { steps: 3, sides: 7 },
  );
}

function squeeze(p) {
  const press = group(p, -0.074, 0.839, 0.76);
  slab(press, teal, 0, 0, 0, 0.532, 0.087, 0.443, 0.144, clay);
  plank(press, 0x36645e, 0, 0.397, -0.158, 0.119, 0.728, 0.119, 0.023);
  drum(press, 0x4e8274, 0, 0.224, 0.042, 0.104, 0.274, 0.103, clay, 11);
  drum(press, 0xf8c66f, 0, 0.388, 0.044, 0.13, 0.136, 0.239, clay, 12);
  const bed = joint(press, 0, 0.433, 0.052);
  bead(bed, 0xffc11f, 0.064, 0.164, 0.132, 0.158, clay, 11);
  const head = joint(press, 0, 0.727, 0.053);
  tier(head, 0x426d5b, 0, 0.247, 0.156, 0.14, clay, 12);
  tier(head, 0xd99d56, -0.064, 0.233, 0.051, 0.241, GOLD, 12);
  rod(head, teal, [0, 0.044, -0.199], [0, 0.044, 0.039], 0.073, clay, 8, 0.067);
  const arm = joint(head, 0, 0.07, -0.157);
  rod(arm, ink, [0, 0, 0], [-0.414, 0.23, 0.16], 0.036, stain, 7);
  rod(arm, 0xc85630, [-0.363, 0.202, 0.142], [-0.485, 0.277, 0.181], 0.061, clay, 7, 0.059);
  const juice = part(p, 'Counter drink', 0.562, 0.847, 0.738);
  lemonade(juice, 0, 0, 0.027, 0.586).rotation.y = 0.578;
  return (phase) => {
    const push = smooth(0.174, 0.393, phase) - smooth(0.53, 0.719, phase);
    arm.rotation.z = 0.594 * push;
    head.position.y = 0.821 - 0.237 * push;
    bed.scale.y = 1 - 0.512 * push;
    juice.scale.setScalar(0.001 + 0.999 * pulse(phase, 0.216, 0.471, 0.818, 0.98));
    juice.visible = juice.scale.x > 0.066;
    juice.position.z = 0.738 + 0.263 * smooth(0.674, 0.936, phase);
  };
}

export function press(root) {
  const p = group(root, -0.063, 0, 0.328, Math.PI / 2);
  step(p, 0xd8b891, -0.122, 0.214, 2.511, 1.691, 0.068, 0, lime);
  step(p, 0xe0bb8b, 0.141, 1.233, 1.061, 0.437, 0.059, 0, lime);
  ware(
    p,
    milk,
    0,
    0.051,
    0.672,
    knots`
      0 2.189 .754 .227, .042 2.334 .79 .206, .591 2.33 .808 .225,
      .731 2.306 .805 .231, .74 .002 .002 .001
    `,
    lime,
  );
  slab(p, teal, 0, 0.138, 0.71, 2.351, 0.381, 0.811, 0.224);
  slab(p, 0xf6c687, 0, 0.699, 0.681, 2.571, 0.149, 0.943, 0.237).userData.axis = 0;
  // A low return helps separate the bright counter from the grass.
  slab(p, 0xf9e2ba, -0.03, 0.039, -0.834, 2.34, 1.629, 0.388, 0.16, lime);
  slab(p, 0x528377, -0.03, 1.541, -0.804, 2.435, 0.158, 0.453, 0.141, clay);
  sunshade(p);
  step(root, 0xd8b891, -0.207, 0.173, 0.79, 2.448, 0.202, 0, stain);
  step(root, 0xe6bf90, 0.039, -1.166, 0.869, 0.538, 0.107, 0.042, stain);
  step(root, 0xcdaa85, 0.469, -1.395, 0.776, 0.637, 0.059, -0.085, lime);
  const unattended = joint(p);
  const juice = squeeze(unattended);
  const fruit = joint(p, -0.799, 0.848, 0.718);
  const tub = basket(fruit, 1, 0.174);
  fruit.scale.setScalar(0.713);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4;
    lemon(tub, 0.297 * Math.sin(a), 0.48, 0.297 * Math.cos(a), 0.397).rotation.z = 0.42 * Math.cos(2 * a);
  }
  lemon(tub, 0, 0.702, 0.017, 0.492).rotation.z = -0.25;
  const table = [1.055, 0, -1.462, 0];
  patio(root, table, 0.749);
  const sample = joint(root, ...table);
  lemonade(sample, 0.047, 0.618, 0.004, 0.461).rotation.y = 0.565;
  const serve = juiceBar(root);
  return (t, { phase, service }) => {
    unattended.visible = sample.visible = !service;
    fruit.position.set(service ? 0.772 : -0.799, 0.848, service ? 0.871 : 0.718);
    fruit.scale.setScalar(service ? 0.538 : 0.713);
    serve(service);
    if (!service) juice(phase);
  };
}

// A three-legged table stands level even on the rough flagstones.
export function patio(root, at, radius = 1) {
  const bistro = group(root, ...at);
  bistro.scale.set(radius, 1, radius);
  struts(bistro, cedar, 3, 0.307, 0.021, 0.226, 0.579, 0.046, 0.053, stain, 7);
  tier(bistro, 0xffcb8d, 0.578, 0.471, 0.081, 0.481, lime);
  return bistro;
}
