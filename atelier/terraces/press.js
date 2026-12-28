import { TAU, random, smooth } from '../../scenery/core.js';
import { group, joint, drum, rod, WOOD, CANVAS, LEAF } from '../../game/objects/kit.js';
import { surface, rings, sweep, bead, tone } from '../../game/objects/sculpt.js';
import { lemon, lemonade, basket } from '../../game/objects/produce.js';
import { slab, courses, pot, spruce, wood, terracotta, sprig } from '../../game/objects/terrace.js';

// The shade is a fruiting tree. Each leaf sits on the same tapered
// cushion as the dark mass beneath, so the leaves hold together at a
// distance while the separate points still show against the sky.
function crown(p, x, y, z, radius, seed) {
  const a = group(p, x, y, z);
  a.scale.setScalar(radius);
  const rand = random(seed),
    bend = Math.sign((seed % 3) - 1);
  const pow = (x, k) => Math.sign(x) * Math.abs(x) ** k;
  function skin(t, u) {
    const b = (t * Math.PI) / 2,
      w = pow(Math.cos(b), 0.717),
      sag = 0.063 * Math.sin(u * 4 + 0.382);
    return [
      w * pow(Math.cos(u), 0.744) + bend * t * 0.059,
      0.799 * pow(Math.sin(b), 0.686) + sag * w,
      w * pow(Math.sin(u), 0.75) * 0.917,
    ];
  }
  surface(
    a,
    0x679b27,
    16,
    10,
    (u, v) => {
      const t = v * 1.9998 - 0.9999,
        theta = TAU * u;
      return [...skin(t, theta), tone(0.692 + 0.415 * v + 0.043 * Math.cos(theta * 3))];
    },
    0,
    true,
    true,
  );
  for (let i = 0; i < 77; i++) {
    const t = 0.89 - i / 78,
      u = i * 2.4 + seed * 0.37;
    const [x, y, z] = skin(t, u);
    const f = group(a, x, y, z, Math.PI / 2 - u + rand(-0.23, 0.23));
    f.rotation.order = 'YXZ';
    f.rotation.x = Math.max(0.072, 0.987 - t * 1.26) + rand(-0.129, 0.117);
    f.rotation.z = rand(-0.261, 0.337);
    const l = rand(0.183, 0.247),
      w = rand(0.107, 0.149);
    const q = 0.79 + 0.21 * t + rand(-0.044, 0.088);
    surface(
      f,
      0x75a72b,
      2,
      4,
      (u, v) => {
        const k = Math.round(v * 4);
        const s = [0.043, 0.891, 1, 0.74, 0.044][k];
        return [
          (u - 0.5) * 2 * w * s,
          0.011 + (0.057 - 0.082 * Math.abs(u - 0.5)) * s - 0.051 * v ** 5,
          2 * l * (v - 0.469),
          tone(q * (1 + 0.089 * v)),
        ];
      },
      LEAF,
      false,
      true,
    );
  }
}

function lemonTree(root) {
  const a = group(root, -0.854, 0, -0.713);
  sweep(
    a,
    wood,
    [
      [0, -0.014, 0, 0.358, 0.319, 0.62],
      [0, 0.231, 0, 0.232, 0.246, 0.8],
      [0.095, 0.898, -0.057, 0.174, 0.194, 0.993],
      [-0.124, 1.376, 0.063, 0.157, 0.151, 1],
      [-0.056, 1.93, -0.057, 0.119, 0.14, 1],
      [0.267, 2.576, -0.116, 0.102, 0.086, 0.83],
    ],
    WOOD,
    { steps: 2, sides: 10 },
  );
  sweep(
    a,
    wood,
    [
      [0.047, 0.971, -0.017, 0.145, 0.144, 0.698],
      [0.339, 1.295, 0.105, 0.113],
      [0.822, 1.586, 0.046, 0.104],
      [1.114, 2.304, -0.117, 0.075],
    ],
    WOOD,
    { steps: 2, sides: 8 },
  );
  sweep(
    a,
    wood,
    [
      [-0.111, 1.417, -0.002, 0.134],
      [-0.428, 1.768, 0.088, 0.113],
      [-0.462, 1.904, 0.468, 0.088],
      [-0.393, 2.124, 0.647, 0.064],
    ],
    WOOD,
    { steps: 2, sides: 8 },
  );
  crown(a, 1.21, 2.32, -0.14, 0.733, 12);
  crown(a, -0.42, 2.237, 0.64, 0.614, 6);
  crown(a, 0.122, 2.769, -0.104, 0.978, 1);
  for (const [x, y, z, size, k] of [
    [-0.443, 3.211, 0.708, 0.408, 0.376],
    [0.074, 2.546, 0.895, 0.456, 0.368],
    [0.543, 3.507, 0.211, 0.432, -0.41],
    [1.03, 2.886, 0.493, 0.438, 0.42],
    [-0.533, 2.418, 1.183, 0.462, 0.198],
    [1.573, 2.428, 0.501, 0.441, -0.297],
    [1.891, 2.533, -0.247, 0.362, 0.283],
  ]) {
    const fruit = group(a, x, y, z, k);
    fruit.scale.setScalar(size);
    fruit.rotation.z = 0.269 - k;
    rings(
      fruit,
      0xffc414,
      [
        [-0.547, 0.001, 0.001],
        [-0.455, 0.143, 0.138],
        [-0.296, 0.32, 0.31],
        [-0.104, 0.407, 0.376],
        [0.128, 0.412, 0.377],
        [0.316, 0.312, 0.301],
        [0.414, 0.143, 0.141],
        [0.466, 0.01, 0.01],
      ],
      0,
      { segments: 11, steps: 1 },
    );
    const leaf = bead(fruit, 0x4f9433, 0.197, 0.523, 0, 0.33, 0.088, 0.149, LEAF);
    leaf.rotation.z = 0.363;
  }
  sprig(a, 0.341, 0.035, 0.062, 0.581);
  sprig(a, -0.262, 0.035, 0.121, 0.552, 6);
}

function stall(root) {
  const stand = group(root, -0.023, 0, 0.781);
  courses(stand, spruce, [
    [0.048, 3.015, 1.177, 0.368, 0.723],
    [0.197, 3.022, 1.21, 0.379, 0.91],
    [0.756, 3.141, 1.28, 0.398, 1.069],
    [0.895, 3.147, 1.281, 0.401, 0.928],
  ]);
  slab(stand, wood, 0, 0.114, 0, 3.108, 0.163, 1.245, 0.371, 0.044, WOOD);
  slab(stand, 0xd38d4e, 0, 0.917, 0, 3.341, 0.163, 1.509, 0.479, 0.038, WOOD);
  // A tea towel under the lemon bowl falls over the lip of the counter.
  const hem = [
    [-0.39, 1.009],
    [0.475, 1.012],
    [0.708, 1.009],
    [0.775, 0.982],
    [0.797, 0.934],
    [0.791, 0.832],
    [0.739, 0.683],
    [0.711, 0.58],
    [0.719, 0.563],
  ];
  surface(
    stand,
    0xffbf2b,
    12,
    8,
    (u, v) => {
      const [z, y] = hem[Math.round(8 * v)],
        crease = Math.cos(5 * Math.PI * u + 0.357 * v);
      return [
        -1.085 + u * 0.79,
        y + 0.027 * v * crease,
        z + 0.04 * v * v * crease,
        tone(0.94 + 0.054 * crease),
      ];
    },
    CANVAS,
    false,
    true,
  );
  const b = basket(stand, -1.024, 0.998, 0.124, 0.759);
  for (let i = 0; i < 3; i++) {
    const t = i * 2.1;
    lemon(b, 0.231 * Math.cos(t), 0.481, 0.231 * Math.sin(t), 0.437).rotation.y = t + 0.718;
  }
  lemon(b, 0, 0.695, 0.047, 0.473).rotation.z = -0.208;
  const cup = lemonade(stand, -0.255, 1.01, 0.249, 0.543);
  cup.rotation.y = 0.42;
  pot(root, 1.424, 0.017, -0.216, 0.978, terracotta, 0xfff5d7);
}

function juicer(root) {
  const p = group(root, 0.763, 0.994, 0.739, 0.377);
  slab(p, 0x195d62, 0, 0.073, 0, 0.828, 0.141, 0.769, 0.262, 0.038);
  drum(p, 0x3c8390, 0, 0.181, -0.077, 0.237, 0.178, 0.209, 0, 12);
  drum(p, 0xdf9540, 0, 0.317, -0.077, 0.212, 0.16, 0.342, 0, 12);
  drum(p, 0xffcb54, 0, 0.399, -0.077, 0.367, 0.079, 0.363, 0, 12);
  drum(p, 0xffe49b, 0, 0.441, -0.077, 0.263, 0.025, 0.263, 0, 12);
  rod(p, 0x235e68, [0, 0.082, -0.315], [0, 1.182, -0.315], 0.077, 0, 0.077, 10);
  const fruit = joint(p, 0, 0.438, -0.077);
  lemon(fruit, 0, 0.097, 0, 0.392).rotation.y = -0.129;
  const arm = joint(p, 0, 1.106, -0.315);
  slab(arm, 0x285069, 0, 0, 0.176, 0.147, 0.156, 0.586, 0.078, 0.038);
  drum(arm, 0x307b82, 0, -0.197, 0.255, 0.294, 0.23, 0.102, 0, 12);
  drum(arm, 0x255464, 0, -0.315, 0.255, 0.314, 0.072, 0.31, 0, 12);
  const handle = joint(p, 0, 1.103, -0.312);
  rod(handle, 0xda8943, [0, 0, 0], [0.377, 0, 0.477], 0.048, 0, 0.058);
  rod(handle, 0xb7482c, [0.359, 0, 0.449], [0.576, 0, 0.731], 0.088, 0, 0.094);
  // The articulated lever slides the platen down the column above the reamer.
  const cup = joint(p, 0, 0.136, 0.417);
  lemonade(cup, 0, 0, 0, 0.318);
  return (phase) => {
    const push = smooth(0.162, 0.511, phase) - smooth(0.533, 0.747, phase);
    arm.position.y = 1.097 - 0.284 * push;
    handle.rotation.x = -0.88 + 1.074 * push;
    fruit.scale.y = Math.max(
      0.001,
      (1 - 0.741 * push) * (1 - smooth(0.571, 0.634, phase) + smooth(0.882, 0.963, phase)),
    );
    fruit.visible = fruit.scale.y > 0.01;
    cup.scale.setScalar(0.008 + smooth(0.014, 0.184, phase) - smooth(0.803, 0.939, phase));
    const serve = smooth(0.674, 0.798, phase);
    cup.position.set(-0.096 * serve, 0.136 + 0.087 * serve, 0.417 + 0.086 * serve);
  };
}

export function press(root) {
  lemonTree(root);
  stall(root);
  const push = juicer(root);
  return (t, { phase }) => push(phase);
}
