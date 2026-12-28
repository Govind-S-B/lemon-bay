import { TAU, smooth } from '../../scenery/core.js';
import { group, joint, box, beam, rod, relief, drum, STONE } from './kit.js';
import { surface, sweep } from './sculpt.js';
import { sack } from './produce.js';
import {
  roofSeam,
  roofColors,
  ash,
  iron,
  pine,
  spruce,
  bark,
  dusk,
  sun,
  FOLDED,
  LIT,
  WOODGRAIN,
  WHITEWASH,
  FLUME,
} from './timberline.js';

// The loft bears on two trestles, leaving room for the sluice below.
// The gable looks out over the landing, the eaves over the wheel.
const floor = 1.584,
  knee = 2.432,
  ridge = 4.023;
const half = 1.044,
  length = 2.166,
  slope = (ridge - knee) / half;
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

function roof(p) {
  // The folded sheet has a standing seam at each lap. A single
  // mitred cross section closes the ridge without a raised cap.
  const over = half + 0.029;
  const shape = [
    [-over, knee - 0.047],
    [-over, knee + 0.026],
    [0, ridge + 0.073],
    [over, knee + 0.026],
    [over, knee - 0.047],
    [0, ridge - 0.008],
  ];
  relief(p, roofColors.zinc, 0, 0, 0, shape, length + 0.055, 0.007, FOLDED);
  const rise = ridge - knee + 0.047,
    run = Math.hypot(over, rise);
  for (const side of [-1, 1]) {
    const face = group(p, side * over * 0.5, (ridge + knee + 0.099) * 0.5, 0);
    face.rotation.z = -side * Math.atan2(rise, over);
    for (let j = 1; j < 6; j++) {
      const z = (j / 6 - 0.5) * length;
      roofSeam(member(face, 0x708794, 0, 0.014, z, run - 0.012, 0.026, 0.021, FOLDED, 0.004));
    }
    member(face, 0x5f7483, 0, -0.013, length / 2 + 0.031, run, 0.047, 0.035, FOLDED, 0.006);
  }
}

function gable(p) {
  const z = length / 2 - 0.04;
  const top = (x) => ridge - slope * Math.abs(x);
  const port = [-0.522, 0.348],
    lintel = 3.095;
  // Every board is cut to the pitch. The aperture crosses five bays.
  const board = 0.174;
  for (let j = 0; j < 12; j++) {
    const from = (j - 6) * board + 0.002,
      to = from + board - 0.004;
    const base = j >= 3 && j < 8 ? lintel : floor;
    const color = [0xc78c59, 0xcb905b, 0xce945e, 0xcd9261, 0xce9665][j % 5];
    const b = relief(
      p,
      color,
      0,
      0,
      z,
      [
        [from, base],
        [to, base],
        [to, top(to)],
        [from, top(from)],
      ],
      0.072,
      0.002,
      WOODGRAIN,
    );
    b.userData.axis = 1;
  }
  const [a, b] = port,
    middle = (a + b) / 2,
    center = (floor + lintel) / 2;
  for (const x of [a, b]) {
    member(p, ash, x, center, z - 0.07, 0.053, lintel - floor, 0.235);
  }
  member(p, ash, middle, lintel - 0.026, z - 0.069, b - a, 0.052, 0.233);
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
  member(p, 0x604339, middle + 0.295, center, z - 0.119, 0.21, lintel - floor - 0.038, 0.041);
  member(p, iron, middle + 0.118, center, z - 0.091, 0.033, lintel - floor - 0.021, 0.111, FOLDED, 0.005);
  member(p, pine, middle + 0.197, center - 0.103, z - 0.059, 0.021, 0.293, 0.052, WOODGRAIN, 0.005);
  for (const x of [a, b]) member(p, 0xb9744b, x, center, z - 0.279, 0.054, lintel - floor, 0.169, LIT);
  // The long low opening lights the grain floor at the wheel.
  const x = -half + 0.041;
  const colors = [0xbb7d4e, 0xc38450, 0xca8c58, 0xc98954];
  for (let i = 0; i < 12; i++) {
    const offset = ((i - 5.5) * length) / 12;
    if (i < 2 || i > 8) {
      member(p, colors[i % 4], x, (floor + knee) / 2, offset, 0.082, knee - floor, length / 12 - 0.003);
    } else {
      member(p, colors[i % 4], x, 1.746, offset, 0.082, 0.324, length / 12 - 0.003);
      member(p, colors[i % 4], x, 2.335, offset, 0.082, 0.195, length / 12 - 0.003);
    }
  }
  const glass = -length / 24,
    span = (7 * length) / 12;
  member(p, dusk, x + 0.142, 2.071, glass, 0.135, 0.456, span + 0.053);
  member(p, sun, x + 0.029, 2.071, glass, 0.038, 0.235, span - 0.116, LIT);
  for (const y of [1.924, 2.222]) member(p, ash, x + 0.018, y, glass, 0.161, 0.036, span);
  member(p, larch, half - 0.041, (floor + knee) / 2, 0, 0.082, knee - floor, length);
  relief(
    p,
    larch,
    0,
    0,
    -length / 2 + 0.036,
    [
      [-half, floor],
      [half, floor],
      [half, knee],
      [0, ridge],
      [-half, knee],
    ],
    0.074,
    0.004,
    WOODGRAIN,
  ).userData.axis = 1;
}

function trestles(root) {
  member(root, ebon, ox, floor - 0.062, oz, length, 0.123, 2 * half);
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
  const top = -0.418,
    foot = -1.892,
    n = 9,
    tread = (top - foot) / n;
  member(root, pine, 0.783, floor - 0.054, -0.489, 0.716, 0.107, 1.323);
  member(root, pine, 1.451, floor - 0.054, -0.123, 0.656, 0.107, 0.591);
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
    member(root, pine, 1.437, y, z, 0.671, 0.063, tread + 0.014);
  }
  member(root, 0x918272, 1.44, 0.049, foot + 0.052, 0.728, 0.097, 0.221, STONE);
  const hand = 0.531;
  for (const [x, z, y] of [
    [0.55, 0.132, floor],
    [1.146, 0.132, floor],
    [1.746, 0.132, floor],
    [1.746, top, floor],
    [1.746, (foot + top) / 2, floor * 0.5],
    [1.746, foot, 0.032],
  ]) {
    member(root, iron, x, y + hand * 0.5 - 0.024, z, 0.026, hand + 0.056, 0.026, FOLDED, 0.004);
  }
  member(root, ash, 1.16, floor + hand, 0.132, 1.242, 0.042, 0.044, FOLDED, 0.006);
  member(root, ash, 1.746, floor + hand, -0.147, 0.042, 0.042, 0.578, FOLDED, 0.006);
  brace(root, ash, [1.746, 0.031 + hand, foot], [1.746, floor + hand, top], 0.041);
}

function water(root) {
  // A narrow headrace passes the outer trestle and drops onto the
  // lower paddles. The tailrace disappears under the flour platform.
  const edge = 0x918478;
  member(root, edge, -0.654, 0.047, 0.976, 2.43, 0.094, 0.967, STONE);
  member(root, 0x448e97, -0.654, 0.123, 0.976, 2.359, 0.087, 0.898, FLUME);
  for (const z of [0.536, 1.419]) {
    member(root, edge, -0.651, 0.123, z, 2.461, 0.236, 0.096, STONE);
    member(root, 0xcab99f, -0.651, 0.244, z, 2.46, 0.046, 0.108, WHITEWASH);
  }
  member(root, edge, -1.833, 0.173, 0.975, 0.093, 0.319, 0.859, STONE);
  // A timber flume directs the head of water into one side of the wheel.
  member(root, edge, -1.771, 0.444, -0.467, 0.269, 0.881, 2.379, STONE);
  member(root, 0x4c939f, -1.773, 0.909, -0.401, 0.242, 0.068, 2.479, FLUME);
  for (const x of [-1.913, -1.623]) member(root, bark, x, 0.91, -0.436, 0.058, 0.177, 2.542);
  member(root, ebon, -1.773, 1.028, -1.651, 0.338, 0.251, 0.068);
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
      [0.786, 0.034],
      [0.778, 0.026],
      [0.778, -0.026],
      [0.786, -0.034],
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
    member(spoke, pine, 0, 0.842, 0, 0.047, 0.171, 0.439).rotation.z = -0.173;
    if (i % 2 === 0) {
      member(spoke, 0x914c30, 0, 0.463, -0.195, 0.062, 0.713, 0.064);
      member(spoke, 0xbb7241, 0, 0.463, 0.195, 0.077, 0.713, 0.066);
    }
  }
  for (const [z, r, d, c] of [
    [0, 0.149, 0.492, 0xa86337],
    [0.267, 0.12, 0.074, iron],
    [0.322, 0.056, 0.075, bark],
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
  member(p, larch, 0, 0.534, -0.033, 1.055, 0.091, 1.014);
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
  for (const side of [-1, 1]) drum(stone, 0x55413d, 0, side * 0.094, 0, 0.065, 0.033, 0.065, FOLDED, 10, 0.006);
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
  return (t, phase) => {
    // The crown gear turns the runner four times per three wheel turns.
    runner.rotation.y = (t * speed * 4) / 3;
    stone.rotation.y = (-runner.rotation.y * 0.283) / 0.183;
    bag.scale.y = 0.494 + 0.452 * (smooth(0.027, 0.875, phase) - smooth(0.916, 0.998, phase));
    meal.scale.y = (chute.position.y + drop - bag.position.y - 0.493 * bag.scale.y) / 0.32;
    meal.scale.x = 0.902 + 0.109 * Math.sin(t * 16.836);
    meal.visible = phase > 0.056 && phase < 0.884;
  };
}

export function mill(root) {
  const p = group(root, ox, 0, oz, Math.PI / 2);
  trestles(root);
  roof(p);
  gable(p);
  stair(root);
  const flow = water(root),
    turn = wheel(root),
    grind = grinder(root);
  return (t, { phase }) => {
    flow(t);
    turn(t);
    grind(t, phase);
  };
}
