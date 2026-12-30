import { TAU, smooth } from '../../scenery/core.js';
import { group, joint, box, beam, rod, drum, lathe, ball, STONE } from './kit.js';
import { surface, sweep } from './sculpt.js';
import { sack } from './produce.js';
import { workshop, reveal, slot, panel } from './cladding.js';
import { slab } from './plaster.js';
import {
  roofColors,
  ash,
  iron,
  pine,
  spruce,
  bark,
  dusk,
  FOLDED,
  LIT,
  WOODGRAIN,
  WHITEWASH,
  FLUME,
} from './timberline.js';

// The loft bears on two trestles, leaving room for the sluice below.
// The gable looks out over the landing, the eaves over the wheel.
const floor = 1.584,
  knee = 2.568,
  ridge = 4.023;
const half = 1.044,
  length = 2.166;
const ox = -0.632,
  oz = -0.613;
const speed = 0.663,
  paddles = 12;
const larch = 0xbe804e,
  ebon = 0x49342f;
function member(p, c, x, y, z, w, h, d, finish = WOODGRAIN, edge = 0.011) {
  return box(p, c, x, y, z, w, h, d, edge, finish);
}
function brace(p, c, a, b, w, d = w) {
  return beam(p, c, a, b, w, d, WOODGRAIN, 0.008);
}

function gable(p) {
  const z = length / 2 - 0.04;
  const port = [-0.558, 0.382],
    lintel = 3.095;
  const glass = -length / 24,
    span = (7 * length) / 12;
  workshop(p, {
    left: -half,
    right: half,
    back: -length / 2,
    front: length / 2,
    floor,
    radius: 0.237,
    wood: 0xcb8e58,
    roof: roofColors.zinc,
    ridge: [0, ridge],
    eaves: [knee, knee],
    bays: 4,
    entry: [[...port, floor, lintel]],
    west: [[glass - span / 2, glass + span / 2, 1.86, 2.246]],
  });
  const [a, b] = port,
    middle = (a + b) / 2,
    center = (floor + lintel) / 2;
  reveal(p, 0x684032, middle, center, length / 2, b - a, lintel - floor, 0.175, 0.148);
  member(p, larch, middle, floor + 0.011, z - 0.078, b - a, 0.029, 0.432);
  // A sliding sash and a low bench behind the deep threshold. The door
  // recess is lined on three sides, including the return behind the post.
  member(p, dusk, middle, center, z - 0.381, b - a, lintel - floor, 0.072);
  member(
    p,
    0xffc478,
    middle - 0.062,
    center + 0.13,
    z - 0.317,
    b - a - 0.159,
    lintel - floor - 0.108,
    0.028,
    LIT,
  );
  member(p, 0xd98f57, middle - 0.06, floor + 0.171, z - 0.307, 0.604, 0.305, 0.055, LIT);
  member(p, spruce, middle - 0.042, floor + 0.341, z - 0.228, 0.648, 0.047, 0.183, LIT);
  member(p, 0x7a4235, middle + 0.256, center, z - 0.185, 0.303, lintel - floor - 0.019, 0.084);
  panel(p, 0x854734, middle + 0.288, center, z - 0.123, 0.306, lintel - floor - 0.038, 0.064, 0.066);
  member(p, iron, middle + 0.118, center, z - 0.091, 0.033, lintel - floor - 0.021, 0.111, FOLDED, 0.005);
  member(p, pine, middle + 0.197, center - 0.103, z - 0.059, 0.021, 0.293, 0.052, WOODGRAIN, 0.005);
  for (const x of [a, b]) member(p, 0xb9744b, x, center, z - 0.279, 0.054, lintel - floor, 0.169, LIT);
  // The long low opening lights the grain floor at the wheel.
  slot(p, -half, 2.053, glass, span, 0.386, -Math.PI / 2);
}

function trestles(root) {
  slab(root, ebon, ox, floor - 0.126, oz, length, 0.149, 2 * half, 0.226, WOODGRAIN);
  for (const x of [-1.361, 0.267]) {
    for (const z of [-1.449, 0.207]) {
      member(root, 0x928377, x, 0.086, z, 0.168, 0.168, 0.168, STONE, 0.014);
      member(root, bark, x, 0.791, z, 0.114, 1.294, 0.115);
    }
    member(root, bark, x, 1.423, oz, 0.118, 0.118, 2.041);
    brace(root, bark, [x, 0.658, -1.449], [x, 1.411, -0.701], 0.088);
    brace(root, bark, [x, 0.863, 0.207], [x, 1.411, -0.349], 0.088);
  }
  for (const z of [-1.449, 0.207]) {
    member(root, bark, ox, 1.386, z, length, 0.14, 0.104);
    brace(root, 0x784732, [-1.361, 0.885, z], [-0.854, 1.372, z], 0.077);
  }
  // A warm, shaded working bay, set well back from the posts.
  member(root, ebon, -0.622, 0.757, -0.48, 1.589, 1.341, 0.108);
  for (let j = 0; j < 8; j++) {
    const x = -1.269 + j * 0.18;
    member(root, 0xc77f4f, x, 0.513, -0.407, 0.175, 0.854, 0.061);
  }
  member(root, 0x824529, -0.605, 1.129, -0.416, 1.393, 0.377, 0.048, LIT);
  member(root, 0x914b29, -0.182, 0.695, -0.078, 0.839, 0.404, 0.053, LIT);
  member(root, bark, -0.182, 0.487, -0.056, 0.9, 0.077, 0.175);
  member(root, bark, -0.631, 0.912, -0.124, 1.521, 0.097, 0.117);
  member(root, bark, -0.631, 0.719, 0.017, 0.125, 1.383, 0.174);
}

function stair(root) {
  // The landing wraps the corner. Nine equal rises leave the door
  // clear of the top step. Both stringers bear on the lower sill.
  const { top, bottom: foot, steps: n } = loadingBay;
  const tread = (top - foot) / n;
  slab(root, pine, 0.783, floor - 0.132, -0.489, 0.756, 0.13, 1.346, 0.121, WOODGRAIN);
  slab(root, pine, 1.451, floor - 0.131, -0.123, 0.675, 0.131, 0.612, 0.093, WOODGRAIN);
  for (const z of [0.079, -0.341]) {
    member(root, bark, 0.992, 1.44, z, 1.513, 0.106, 0.097);
    brace(root, bark, [0.267, 0.499, z > 0 ? 0.207 : -0.341], [1.512, 1.406, z], 0.083);
  }
  member(root, bark, 0.267, 0.499, -0.104, 0.106, 0.126, 0.697);
  // An outside post takes the stair reaction beneath the landing.
  member(root, 0xa39887, 1.625, 0.085, -0.357, 0.149, 0.17, 0.156, STONE);
  member(root, bark, 1.625, 0.774, -0.357, 0.082, 1.267, 0.089);
  member(root, bark, 1.631, 1.376, -0.143, 0.076, 0.118, 0.548);
  brace(root, bark, [1.625, 0.657, -0.357], [1.625, 1.355, 0.079], 0.071);
  for (const x of [1.144, 1.737]) {
    brace(root, ebon, [x, 0.027, foot], [x, 1.552, top], 0.077, 0.079);
  }
  for (let i = 0; i < n; i++) {
    const y = (floor * (i + 1)) / n - 0.031,
      z = foot + (i + 0.5) * tread;
    member(root, 0xa56640, 1.437, y - 0.106, z, 0.636, 0.169, tread - 0.003);
    slab(root, pine, 1.437, y - 0.056, z, 0.685, 0.092, tread + 0.019, 0.046, WOODGRAIN, 0.018);
  }
  slab(root, 0x918272, 1.44, -0.021, foot + 0.052, 0.728, 0.125, 0.214, 0.064, STONE);
  // Bend the handrail in one sweep. Its turn follows the timber corner
  // and the two ends return down to the deck, clear of the steps.
  const rail = floor + 0.544;
  const path = [
    [0.543, floor, 0.115, 0.031],
    [0.543, rail - 0.091, 0.115, 0.031],
    [0.566, rail - 0.024, 0.115, 0.036],
    [0.649, rail, 0.115, 0.04],
    [1.583, rail, 0.115, 0.04],
    [1.693, rail, 0.084, 0.041],
    [1.728, rail, -0.011, 0.04],
    [1.728, rail, top + 0.081, 0.04],
    [1.728, rail - 0.025, top - 0.017, 0.04],
    [1.728, rail - 0.104, top - 0.11, 0.04],
    [1.728, rail - 0.332, top - 0.316, 0.04],
    [1.728, 0.729, foot + 0.117, 0.04],
    [1.728, 0.559, foot + 0.015, 0.036],
    [1.728, 0.426, foot, 0.031],
    [1.728, 0.071, foot, 0.031],
  ];
  // Open just the central span for the grain bin. The service stair has
  // a lower handhold, within reach of the workers on each tread.
  const closed = joint(root),
    working = joint(root);
  working.visible = false;
  const handrail = (parent, points) =>
    sweep(parent, ash, points, FOLDED, { normal: [1, 0, 0], shape: 0.72, tension: 0.206, steps: 3 });
  handrail(closed, path);
  const lower = ([x, y, z, r]) => [x, y - (y !== floor && y > 0.38 ? loadingBay.lower : 0), z, r];
  handrail(
    working,
    [
      ...path.slice(0, 4),
      [1.102, rail, 0.115, 0.031],
      [1.135, rail - 0.029, 0.115, 0.031],
      [1.135, floor, 0.115, 0.031],
    ].map(lower),
  );
  handrail(
    working,
    [
      [1.664, floor, 0.087, 0.03],
      [1.664, rail - 0.112, 0.087, 0.031],
      [1.678, rail - 0.054, 0.071, 0.031],
      ...path.slice(6),
    ].map(lower),
  );
  for (const [x, z, y, h] of [
    [1.135, 0.115, floor, rail],
    [1.701, 0.079, floor, rail],
    [1.728, top, floor, rail - 0.02],
    [1.728, (foot + top) / 2, floor / 2, rail - floor / 2],
  ]) {
    rod(closed, ash, [x, y - 0.042, z], [x, h, z], 0.026, FOLDED, 0.026, 8);
    if (z < 0) rod(working, ash, [x, y - 0.042, z], [x, h - loadingBay.lower, z], 0.026, FOLDED, 0.026, 8);
  }
  return (staffed) => {
    closed.visible = !staffed;
    working.visible = staffed;
  };
}

function water(root) {
  // A narrow headrace passes the outer trestle and drops onto the
  // lower paddles. The tailrace disappears under the flour platform.
  const edge = 0x918478;
  slab(root, edge, -0.654, -0.012, 0.976, 2.43, 0.147, 0.967, 0.116, STONE);
  slab(root, 0x448e97, -0.654, 0.079, 0.976, 2.359, 0.087, 0.898, 0.092, FLUME);
  for (const z of [0.536, 1.419]) {
    slab(root, edge, -0.651, -0.014, z, 2.461, 0.242, 0.127, 0.059, STONE);
    slab(root, 0xcab99f, -0.651, 0.216, z, 2.46, 0.065, 0.136, 0.063, WHITEWASH);
  }
  slab(root, edge, -1.818, 0.002, 0.975, 0.127, 0.322, 0.862, 0.062, STONE);
  // A timber flume directs the head of water into one side of the wheel.
  slab(root, edge, -1.771, 0, -0.467, 0.269, 0.881, 2.379, 0.087, STONE);
  member(root, 0x4c939f, -1.773, 0.909, -0.401, 0.242, 0.068, 2.479, FLUME);
  for (const x of [-1.913, -1.623]) slab(root, bark, x, 0.812, -0.436, 0.085, 0.196, 2.542, 0.042, WOODGRAIN);
  slab(root, ebon, -1.773, 0.91, -1.651, 0.359, 0.258, 0.104, 0.049, WOODGRAIN);
  member(root, 0x1e363a, -1.773, 0.971, -1.606, 0.221, 0.135, 0.081);
  member(root, bark, -1.773, 0.851, 0.847, 0.344, 0.079, 0.648);
  member(root, bark, -1.914, 0.913, 0.991, 0.058, 0.18, 0.414);
  member(root, bark, -1.768, 0.913, 1.174, 0.343, 0.18, 0.054);
  sweep(
    root,
    0x57aeb6,
    [
      [-1.89, 0.904, 0.985, 0.042, 0.151, 0.91],
      [-1.69, 0.908, 0.985, 0.046, 0.173, 1],
      [-1.581, 0.888, 0.985, 0.048, 0.167, 1.07],
      [-1.498, 0.814, 0.985, 0.048, 0.154, 1.17],
      [-1.391, 0.607, 0.985, 0.043, 0.153, 1.2],
      [-1.258, 0.311, 0.985, 0.055, 0.173, 1.28],
      [-1.151, 0.179, 0.985, 0.041, 0.216, 1.26],
      [-0.944, 0.139, 0.985, 0.019, 0.275, 1],
    ],
    FLUME,
    { shape: 0.328, sides: 12, steps: 2 },
  );
  for (let i = 0; i < 5; i++) member(root, larch, 0.419, 0.299, 0.624 + i * 0.176, 0.487, 0.072, 0.169);
  const wake = joint(root, -1.15, 0.172, 1.21);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.072,
      w = 0.154 + 0.061 * Math.cos(i * 4);
    surface(
      wake,
      i % 2 ? 0x83c7c5 : 0xa7dbd1,
      2,
      5,
      (u, v) => [
        (v - 0.5) * 2 * w - 0.027 + 0.043 * Math.sin(5 * i),
        0.028 * Math.sin(Math.PI * v) * (1 - Math.abs(2 * u - 1)) - 0.004,
        z + 0.024 * (2 * u - 1) + 0.038 * Math.cos(Math.PI * v),
      ],
      0,
    );
  }
  const spill = joint(root, -1.55, 0.872, 0.985);
  for (const side of [-1, 1]) {
    const z = 0.142 * side;
    sweep(
      spill,
      0xa8dfda,
      [
        [0, 0, z, 0.004],
        [0.073, -0.083, z, 0.014],
        [0.179, -0.298, z, 0.013],
        [0.293, -0.578, z * 1.174, 0.017],
        [0.397, -0.704, z * 1.36, 0.007],
      ],
      0,
      { sides: 5, steps: 2 },
    );
  }
  return (t) => {
    wake.position.x = -1.11 + 0.078 * Math.sin(3.28 * t);
    wake.scale.x = 1 + 0.244 * Math.cos(4.327 * t);
    spill.scale.z = 1 + 0.035 * Math.cos(speed * paddles * t);
    spill.scale.x = 1 + 0.044 * Math.sin(speed * paddles * t);
  };
}

function wheel(root) {
  const p = group(root, -0.624, 1.026, 0.974);
  rod(p, iron, [0, 0, -1.15], [0, 0, 0.391], 0.068, FOLDED, 0.068, 12);
  const rotor = joint(p);
  // A steamed wood felloe and a thin iron strap share the same
  // twelve-fold pitch as the buckets. Recess the paddles between them.
  for (const z of [-0.234, 0.234]) {
    const profile = [
      [0.855, 0.034],
      [0.769, 0.034],
      [0.75, 0.017],
      [0.75, -0.022],
      [0.769, -0.034],
      [0.855, -0.034],
      [0.861, -0.027],
      [0.861, 0.027],
      [0.855, 0.034],
    ];
    surface(
      rotor,
      0x9d5735,
      paddles * 3,
      8,
      (u, v) => {
        const [r, d] = profile[Math.round(v * 8)],
          a = u * TAU;
        return [Math.cos(a) * r, Math.sin(a) * r, z + d];
      },
      WOODGRAIN,
      true,
    );
    surface(
      rotor,
      0x423734,
      paddles * 3,
      1,
      (u, v) => {
        const a = u * TAU;
        return [0.865 * Math.cos(a), 0.865 * Math.sin(a), z + (v - 0.5) * 0.069];
      },
      FOLDED,
      true,
    );
  }
  for (let i = 0; i < paddles; i++) {
    const spoke = group(rotor);
    spoke.rotation.z = (i * TAU) / paddles;
    slab(spoke, pine, -0.031, 0.848, 0, 0.185, 0.064, 0.444, 0.04, WOODGRAIN, 0.014).rotation.z =
      -Math.PI / 2 - 0.173;
    if (i % 2 === 0) {
      member(spoke, 0x914c30, 0, 0.463, -0.195, 0.079, 0.71, 0.078);
      member(spoke, 0xbb7241, 0, 0.463, 0.195, 0.098, 0.71, 0.081);
    }
  }
  for (const [z, r, d, c] of [
    [0, 0.149, 0.492, 0xa86337],
    [0.267, 0.143, 0.084, ash],
    [0.322, 0.077, 0.079, 0xc18244],
  ])
    drum(rotor, c, 0, 0, z, r, d, r, WOODGRAIN, 12, 0.009).rotation.x = Math.PI / 2;
  return (t) => {
    rotor.rotation.z = t * speed;
  };
}

function grinder(root) {
  // The bedstone sits on a timber frame bridging the tailrace. The
  // edge runner and the wooden rake sweep the inside of its low curb.
  const p = group(root, 1.242, 0, 0.974);
  for (const x of [-0.419, 0.419]) {
    for (const z of [-0.402, 0.335]) member(p, bark, x, 0.273, z, 0.081, 0.536, 0.082);
    member(p, ebon, x, 0.436, -0.039, 0.082, 0.087, 0.975);
  }
  // The spindle is driven from below. Its shaft continues under
  // the landing to the bearing on the wheel shaft.
  rod(p, iron, [-1.865, 0.207, -0.95], [0, 0.207, -0.95], 0.041, FOLDED, 0.041, 8);
  rod(p, iron, [0, 0.207, -0.95], [0, 0.207, 0], 0.041, FOLDED, 0.041, 8);
  member(p, ebon, 0, 0.148, -0.95, 0.151, 0.28, 0.151);
  member(p, ebon, 0, 0.319, 0, 0.201, 0.338, 0.201);
  member(p, bark, 0, 0.442, 0, 0.907, 0.114, 0.124);
  slab(p, larch, 0, 0.463, -0.021, 1.071, 0.121, 1.056, 0.169, WOODGRAIN);
  drum(p, 0xb5a38e, 0, 0.628, 0, 0.463, 0.108, 0.463, STONE, 14, 0.014);
  drum(p, 0xf3e2bd, 0, 0.681, 0, 0.441, 0.026, 0.441, WHITEWASH, 14, 0.008);
  // Stop the stone curb at the two cheeks of the discharge chute.
  const angle = -Math.PI / 4,
    gap = Math.asin(0.079 / 0.451);
  const curb = [
    [0.438, 0.656],
    [0.472, 0.656],
    [0.483, 0.667],
    [0.483, 0.717],
    [0.471, 0.728],
    [0.439, 0.728],
    [0.428, 0.718],
    [0.428, 0.665],
    [0.438, 0.656],
  ];
  surface(
    p,
    0xc7b7a1,
    19,
    curb.length - 1,
    (u, v) => {
      const [r, y] = curb[Math.round(v * (curb.length - 1))],
        a = angle + gap + u * (TAU - 2 * gap);
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    },
    STONE,
  );
  const runner = joint(p, 0, 0.699, 0);
  runner.name = 'Runner stone';
  rod(runner, iron, [0, -0.06, 0], [0, 0.304, 0], 0.043, FOLDED, 0.043, 9);
  rod(runner, bark, [0, 0.174, -0.316], [0, 0.174, 0.394], 0.036, WOODGRAIN, 0.036, 9);
  const axle = group(runner, 0, 0.174, 0.283);
  axle.rotation.x = Math.PI / 2;
  const stone = joint(axle);
  stone.name = 'Grinding wheel';
  drum(stone, 0x8d786b, 0, 0, 0, 0.183, 0.179, 0.183, STONE, 14, 0.014);
  for (const side of [-1, 1])
    drum(stone, 0x55413d, 0, side * 0.094, 0, 0.065, 0.033, 0.065, FOLDED, 10, 0.006);
  member(runner, larch, 0, 0.077, -0.267, 0.288, 0.139, 0.05);
  const chute = group(p, 0, 0.676, 0, angle);
  const tilt = 0.228,
    len = 0.282,
    start = 0.421;
  const channel = group(chute, 0, 0, start);
  channel.rotation.x = tilt;
  member(channel, pine, 0, 0, len / 2, 0.194, 0.041, len);
  for (const x of [-0.081, 0.081]) member(channel, bark, x, 0.026, len / 2, 0.032, 0.067, len);
  sweep(
    channel,
    0xfce9ba,
    [
      [0, 0.018, -0.015, 0.065, 0.008],
      [0, 0.021, 0.027, 0.059, 0.016],
      [0, 0.021, 0.177, 0.045, 0.014],
      [0, 0.021, len, 0.032, 0.012],
    ],
    WHITEWASH,
    { normal: [0, 1, 0], sides: 8, steps: 2 },
  );
  const bag = joint(root, 0.716, 0.028, 1.569, 0.723);
  bag.name = 'Flour bag';
  sack(bag, 0, 0, 0, 0.654, 0, true);
  const drop = 0.02 - Math.sin(tilt) * len;
  const meal = joint(chute, 0, drop, start + Math.cos(tilt) * len);
  meal.name = 'Ground flour';
  sweep(
    meal,
    0xfce9ba,
    [
      [0, 0.008, -0.019, 0.028],
      [0, 0, 0, 0.032],
      [0.004, -0.038, 0.034, 0.023],
      [0.017, -0.132, 0.058, 0.019],
      [0.032, -0.32, 0.082, 0.016],
    ],
    WHITEWASH,
    { sides: 7, steps: 2 },
  );
  return (t, phase, service) => {
    // The crown gear turns the runner four times per three wheel turns.
    runner.rotation.y = (t * speed * 4) / 3;
    stone.rotation.y = (-runner.rotation.y * 0.283) / 0.183;
    bag.scale.y = 0.494 + 0.452 * (smooth(0.027, 0.875, phase) - smooth(0.916, 0.998, phase));
    meal.scale.y = (chute.position.y + drop - bag.position.y - 0.493 * bag.scale.y) / 0.32;
    // When someone is working, the flour follows the grain down the chute.
    // The state of the sack and the ledger still use the production clock.
    const output = service ? service.flour * (service.working ?? 1) : 1;
    meal.scale.x = (0.902 + 0.109 * Math.sin(t * 16.836)) * Math.max(0.01, output);
    meal.visible = service ? output > 0.01 : phase > 0.056 && phase < 0.884;
  };
}

// The miller's route starts at the first tread. The measure stands on the
// loft shelf and empties into the small hopper on the far side of the deck.
export const loadingBay = {
  lower: 0.128,
  bottom: -1.892,
  top: -0.418,
  steps: 9,
  floor,
  shelf: [0.604, 1.924, -0.424],
  hopper: 1.402,
};

function grainFeed(root) {
  const feed = joint(root);
  feed.name = 'Grain feed';
  feed.visible = false;
  const [x, y, z] = loadingBay.shelf;
  // A board extends the bench through the open half of the sliding sash.
  slab(feed, pine, 0.465, y - 0.111, z, 0.533, 0.05, 0.376, 0.046, WOODGRAIN);
  for (const side of [-1, 1])
    brace(feed, bark, [0.359, 1.675, z + side * 0.146], [0.653, y - 0.103, z + side * 0.146], 0.042);
  const nozzle = group(feed, 0.498, y + 0.183, z);
  member(nozzle, bark, -0.195, 0.187, 0, 0.149, 0.242, 0.258);
  const gate = group(nozzle, 0, 0, 0);
  gate.rotation.z = 0.552;
  drum(gate, 0xb87c43, 0, 0.119, 0, 0.054, 0.247, 0.114, WOODGRAIN, 10, 0.012);
  drum(gate, iron, 0, 0.016, 0, 0.059, 0.04, 0.069, FOLDED, 10, 0.004);
  const measure = joint(feed, x, y, z);
  measure.name = 'Grain measure';
  lathe(
    measure,
    0xb85f2a,
    0,
    0,
    0,
    [
      [0, -0.061],
      [0.081, -0.061],
      [0.091, -0.056],
      [0.11, 0.047],
      [0.11, 0.061],
      [0.096, 0.061],
      [0.079, -0.053],
      [0, -0.053],
    ],
    WOODGRAIN,
    12,
  );
  for (const [h, r] of [
    [0.047, 0.112],
    [-0.039, 0.096],
  ])
    lathe(
      measure,
      0xfdc471,
      0,
      h,
      0,
      [
        [r - 0.006, -0.011],
        [r + 0.005, -0.011],
        [r + 0.005, 0.011],
        [r - 0.006, 0.011],
      ],
      FOLDED,
      12,
    );
  for (const side of [-1, 1])
    rod(measure, ebon, [0.093 * side, 0, 0], [0.158 * side, 0, 0], 0.025, WOODGRAIN, 0.025, 8);
  const grain = joint(measure, 0, -0.052, 0);
  grain.name = 'Wheat';
  drum(grain, 0xffbf38, 0, 0.055, 0, 0.081, 0.11, 0.097, WHITEWASH, 12, 0.006);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.028 * Math.sqrt(i);
    ball(
      grain,
      i % 2 ? 0xffdc6e : 0xf4a22b,
      r * Math.cos(a),
      0.12 - 0.163 * r,
      r * Math.sin(a),
      0.024,
      0.016,
      0.032,
      WHITEWASH,
      0,
    ).rotation.y = a;
  }

  // Catch the grain inside the guard rail. The wooden chute directs it
  // past the central axle to the rotating stone below.
  const bin = group(feed, loadingBay.hopper, 1.566, 0.172);
  const amber = 0xc57e36;
  for (const s of [-1, 1]) {
    member(bin, larch, s * 0.152, 0.064, 0, 0.035, 0.237, 0.231).rotation.z = -s * 0.402;
    member(bin, spruce, s * 0.202, 0.18, 0, 0.03, 0.047, 0.349);
  }
  member(bin, ebon, 0, 0.043, 0, 0.277, 0.081, 0.181);
  member(bin, pine, 0, 0.079, -0.108, 0.349, 0.194, 0.033).rotation.x = -0.524;
  member(bin, larch, 0, 0.116, 0.119, 0.338, 0.122, 0.034).rotation.x = 0.331;
  member(bin, pine, 0, 0.181, 0.151, 0.422, 0.047, 0.043);
  member(bin, pine, 0, 0.181, -0.151, 0.422, 0.047, 0.043);
  const heap = joint(bin, 0, 0.074, -0.029);
  ball(heap, 0xfbc13d, 0, 0, 0, 0.121, 0.063, 0.093, WHITEWASH, 1);
  const slide = group(bin, 0, 0.043, 0.077);
  slide.rotation.x = 0.544;
  member(slide, amber, 0, 0, 0.379, 0.173, 0.042, 0.759);
  for (const s of [-1, 1]) member(slide, bark, s * 0.096, 0.041, 0.379, 0.027, 0.104, 0.766);
  // Small groups roll down the channel, then free-fall onto the bedstone.
  // Keep the leading and trailing edges visible as the measure empties.
  const kernels = Array.from({ length: 7 }, (_, i) => {
    const handful = joint(feed);
    for (let j = 0; j < 10; j++) {
      const a = i * 0.688 + j * 2.4;
      ball(
        handful,
        j % 2 ? 0xffde65 : 0xf3ad28,
        0.048 * Math.sin(a),
        0.012 * Math.cos(a),
        0.049 * Math.cos(j * 1.977),
        0.028,
        0.024,
        0.033,
        WHITEWASH,
        0,
      );
    }
    return handful;
  });

  function stream(parent, x, y, z, fall) {
    const q = joint(parent, x, y, z);
    drum(q, 0xffc443, 0, -fall / 2, 0, 0.032, fall, 0.026, WHITEWASH, 8, 0.007);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      ball(
        q,
        i % 2 ? 0xffdf7d : 0xe4912c,
        0.028 * Math.cos(a),
        (-fall * (i + 0.5)) / 6,
        0.028 * Math.sin(a),
        0.013,
        0.023,
        0.014,
        WHITEWASH,
        0,
      );
    }
    return (amount, time) => {
      q.visible = amount > 0.015;
      if (q.visible) {
        q.rotation.y = time * 14;
        q.scale.set(amount, 1, amount);
      }
    };
  }
  const filling = stream(gate, 0, 0, 0, 0.21);
  const pour = joint(feed);
  const pouring = stream(pour, 0, 0, 0, 0.206);
  return (job) => {
    feed.visible = !!job;
    if (!job) return;
    const { t, cup, fill, supply, tip, discharge } = job;
    measure.position.set(cup.x, cup.y, cup.z);
    measure.rotation.set(cup.tilt, cup.yaw, 0, 'YXZ');
    grain.visible = fill > 0.01;
    if (grain.visible) grain.scale.y = fill;
    heap.visible = job.bin > 0.01;
    if (heap.visible) heap.scale.y = job.bin;
    filling(supply, t);
    pour.position.set(
      cup.x,
      cup.y + 0.044 * Math.cos(cup.tilt) - 0.097 * Math.sin(cup.tilt),
      cup.z + 0.044 * Math.sin(cup.tilt) + 0.097 * Math.cos(cup.tilt),
    );
    pouring(tip, t);
    for (let i = 0; i < kernels.length; i++) {
      const packet = kernels[i],
        age = discharge - i * 0.093;
      packet.visible = age >= 0 && age < 0.653;
      if (!packet.visible) continue;
      const travel = Math.min(1, age / 0.42),
        fall = Math.max(0, (age - 0.42) / 0.233);
      const d = travel * (0.527 + 0.473 * travel);
      packet.position.set(
        loadingBay.hopper + 0.014 * Math.sin(i * 3 + 4 * d),
        1.658 - 0.393 * d - 0.629 * fall * fall,
        0.271 + 0.65 * d + 0.048 * fall,
      );
      packet.rotation.x = 0.544 + 2.27 * fall;
    }
  };
}

export function mill(root) {
  const p = group(root, ox, 0, oz, Math.PI / 2);
  trestles(root);
  gable(p);
  const rail = stair(root);
  const flow = water(root),
    turn = wheel(root),
    grind = grinder(root),
    feed = grainFeed(root);
  return (t, { phase, service }) => {
    flow(t);
    turn(t);
    grind(t, phase, service);
    rail(!!service);
    feed(service);
  };
}
