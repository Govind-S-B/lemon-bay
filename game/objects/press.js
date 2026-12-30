import { TAU } from '../../scenery/core.js';
import { group, joint, box, rod, drum, GOLD, CANVAS } from './kit.js';
import { lemon, lemonade, basket } from './produce.js';
import { surface, sweep, tone, bead } from './sculpt.js';
import { WHITEWASH, WOODGRAIN, FOLDED } from './timberline.js';
import { slab, ware, step, milk, teal, cedar, ink, ease } from './plaster.js';
import { juiceBar } from './juice-bar.js';

// The open stand uses the same timber and paint as the workshops.
// Only the courtyard version sits in the dappled light of a lemon tree.
const openAir = {
  fabric: CANVAS,
  lime: WHITEWASH,
  stain: WOODGRAIN,
  clay: FOLDED,
  counter: WOODGRAIN,
  stall: [-0.063, 0, 0.328, Math.PI / 2],
  table: [0.922, 0, -1.446, Math.PI / 2 + 0.116],
  paving: [0, 0],
};

function sunshade(p, { fabric, stain }, open) {
  const width = 2.452,
    depth = 1.591;
  const cloth = group(p, -0.026, 2.674, open ? -1.415 : -0.964);
  const at = (u, v, offset = 0) => {
    const across = u - 0.5,
      fold = 0.085 * Math.sin(v * 3.1416),
      belly = 0.203 * (1 - 4 * across * across);
    const lip = Math.max(0, (v - 0.908) / 0.092);
    const ripple = 0.017 * Math.cos(u * 24 + 0.37 * v);
    return [
      width * across * (1 - fold * 0.47),
      -0.431 * v - fold - belly * (0.741 + 0.39 * v) - 0.159 * lip + ripple + offset,
      depth * (v - 0.071 * lip) + 0.052 * belly + 0.035 * lip,
      tone(1.01 - 0.102 * lip + 1.762 * ripple),
    ];
  };
  surface(cloth, 0xfca018, 24, 11, at, fabric, false, true);
  for (const v0 of [0.823, 0.959]) {
    surface(
      cloth,
      0xfff3cb,
      24,
      1,
      (u, v) => {
        const pt = at(u, v0 + 0.024 * v, 0.007);
        pt[2] += 0.006;
        return pt;
      },
      fabric,
      false,
      true,
    );
  }
  // The painted slice is wrapped over the sail's actual tension lines.
  // These are open areas of cream cloth showing through the orange dye.
  function polar(a, d) {
    const u = 0.476 + (d * Math.cos(a)) / width,
      v = 0.421 + (d * Math.sin(a)) / depth;
    return at(u, v, 0.013);
  }
  surface(cloth, 0xfff1b9, 28, 1, (u, v) => polar(TAU * u, 0.492 + 0.058 * v), fabric, true);
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) * TAU) / 7;
    surface(
      cloth,
      0xfff1b9,
      4,
      5,
      (u, v) => {
        const t = (u - 0.5) * 0.691;
        return polar(a + t, 0.081 + 0.373 * v - 0.042 * (t / 0.366) ** 2);
      },
      fabric,
    );
  }
  for (const a of [-1, 1]) {
    const x = width * 0.477 * a;
    if (open) {
      // Seat the back stays on the painted rail.
      rod(cloth, cedar, [x, 0, 0.019], [x * 0.934, -1.068, 0.615], 0.063, stain, 0.077, 8);
    } else box(cloth, cedar, x, -1.283, 0.019, 0.102, 2.608, 0.108, 0.028, stain);
    rod(cloth, ink, [x, -0.18, 0], [x, -0.606, 1.436], 0.024, stain, 0.025, 7);
    if (open) {
      // Fasten the front uprights to the counter, leaving the aisle clear.
      rod(cloth, cedar, [x, -1.848, 1.916], [x, -0.602, 1.419], 0.055, stain, 0.045, 8);
    } else box(cloth, cedar, x, -1.6, 1.419, 0.083, 2.085, 0.088, 0.019, stain);
    rod(cloth, 0xffdc8d, [x, -0.688, 1.419], [x, -0.553, 1.419], 0.061, fabric, 0.062, 8);
    rod(
      cloth,
      cedar,
      open ? [x * 0.934, -1.068, 0.615] : [x, -1.068, 0.023],
      [x, -0.525, 1.171],
      0.041,
      stain,
      0.059,
      7,
    );
    rod(cloth, 0xfad797, [x, -0.113, 0.011], [x, -0.011, 0.011], 0.079, fabric, 0.078, 8);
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

function squeeze(p, { clay, stain }) {
  const press = group(p, -0.074, 0.839, 0.76);
  slab(press, teal, 0, 0, 0, 0.532, 0.087, 0.443, 0.144, clay);
  box(press, 0x36645e, 0, 0.397, -0.158, 0.119, 0.728, 0.119, 0.023, stain);
  drum(press, 0x4e8274, 0, 0.224, 0.042, 0.104, 0.274, 0.103, clay, 11);
  drum(press, 0xf8c66f, 0, 0.388, 0.044, 0.13, 0.136, 0.239, clay, 12);
  const bed = joint(press, 0, 0.433, 0.052);
  bead(bed, 0xffc11f, 0, 0.064, 0, 0.164, 0.132, 0.158, clay, 11);
  const head = joint(press, 0, 0.727, 0.053);
  drum(head, 0x426d5b, 0, 0, 0, 0.247, 0.156, 0.14, clay, 12);
  drum(head, 0xd99d56, 0, -0.064, 0, 0.233, 0.051, 0.241, GOLD, 12);
  rod(head, teal, [0, 0.044, -0.199], [0, 0.044, 0.039], 0.073, clay, 0.067, 8);
  const arm = joint(head, 0, 0.07, -0.157);
  rod(arm, ink, [0, 0, 0], [-0.414, 0.23, 0.16], 0.036, stain, 0.036, 7);
  rod(arm, 0xc85630, [-0.363, 0.202, 0.142], [-0.485, 0.277, 0.181], 0.061, clay, 0.059, 7);
  const juice = joint(p, 0.562, 0.847, 0.738);
  juice.name = 'Counter drink';
  lemonade(juice, 0, 0, 0.027, 0.586).rotation.y = 0.578;
  return (t, phase) => {
    const push = ease(0.174, 0.393, phase) - ease(0.53, 0.719, phase);
    arm.rotation.z = 0.594 * push;
    head.position.y = 0.821 - 0.237 * push;
    bed.scale.y = 1 - 0.512 * push;
    juice.scale.setScalar(0.001 + 0.999 * ease(0.216, 0.471, phase) * (1 - ease(0.818, 0.98, phase)));
    juice.visible = juice.scale.x > 0.066;
    juice.position.z = 0.738 + 0.263 * ease(0.674, 0.936, phase);
  };
}

export function press(root, finish = openAir) {
  const { lime, stain, clay, counter = lime } = finish;
  const p = group(root, ...finish.stall);
  step(p, 0xd8b891, -0.122, 0.214, 2.511, 1.691, 0.068, finish.paving[0], lime);
  step(p, 0xe0bb8b, 0.141, 1.233, 1.061, 0.437, 0.059, finish.paving[1], lime);
  ware(
    p,
    milk,
    0,
    0.051,
    0.672,
    [
      [0, 2.189, 0.754, 0.227],
      [0.042, 2.334, 0.79, 0.206],
      [0.591, 2.33, 0.808, 0.225],
      [0.731, 2.306, 0.805, 0.231],
      [0.74, 0.002, 0.002, 0.001],
    ],
    lime,
  );
  slab(p, teal, 0, 0.138, 0.71, 2.351, 0.381, 0.811, 0.224, stain);
  slab(p, 0xf6c687, 0, 0.699, 0.681, 2.571, 0.149, 0.943, 0.237, counter).userData.axis = 0;
  // A low return helps separate the bright counter from the grass.
  slab(p, 0xf9e2ba, -0.03, 0.039, -0.834, 2.34, 1.629, 0.388, 0.16, lime);
  slab(p, 0x528377, -0.03, 1.541, -0.804, 2.435, 0.158, 0.453, 0.141, clay);
  const open = finish === openAir;
  sunshade(p, finish, open);
  if (open) {
    step(root, 0xd8b891, -0.207, 0.173, 0.79, 2.448, 0.202, 0, WOODGRAIN);
    step(root, 0xe6bf90, 0.039, -1.166, 0.869, 0.538, 0.107, 0.042, WOODGRAIN);
    step(root, 0xcdaa85, 0.469, -1.395, 0.776, 0.637, 0.059, -0.085, lime);
    root.userData.juiceBar = true;
  }
  const unattended = joint(p);
  const juice = squeeze(unattended, finish);
  const fruit = open ? joint(p) : group(p);
  const tub = basket(fruit, 0, 0, 0, 1, 0.174);
  fruit.position.set(-0.799, 0.848, 0.718);
  fruit.scale.setScalar(0.713);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4;
    lemon(tub, 0.297 * Math.sin(a), 0.48, 0.297 * Math.cos(a), 0.397).rotation.z = 0.42 * Math.cos(2 * a);
  }
  lemon(tub, 0, 0.702, 0.017, 0.492).rotation.z = -0.25;
  const table = open ? [1.055, 0, -1.462, 0] : finish.table;
  patio(root, table, stain, lime, open ? 0.749 : 1);
  const sample = joint(root, ...table);
  lemonade(sample, 0.047, 0.618, 0.004, 0.461).rotation.y = 0.565;
  const serve = open && juiceBar(root);
  return (t, { phase, service }) => {
    unattended.visible = sample.visible = !service;
    if (serve) {
      fruit.position.set(service ? 0.772 : -0.799, 0.848, service ? 0.871 : 0.718);
      fruit.scale.setScalar(service ? 0.538 : 0.713);
      serve(service);
    }
    if (!service) juice(t, phase);
  };
}

// A three-legged table stands level even on the rough flagstones.
export function patio(root, at, stain = WOODGRAIN, lime = WHITEWASH, radius = 1) {
  const bistro = group(root, ...at);
  bistro.scale.set(radius, 1, radius);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    rod(
      bistro,
      cedar,
      [0.307 * Math.sin(a), 0.021, 0.307 * Math.cos(a)],
      [0.226 * Math.sin(a), 0.579, 0.226 * Math.cos(a)],
      0.046,
      stain,
      0.053,
      7,
    );
  }
  drum(bistro, 0xffcb8d, 0, 0.578, 0, 0.471, 0.081, 0.481, lime, 14);
  return bistro;
}
