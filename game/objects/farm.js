import { liftBasket } from './carry.js';
import { TAU, random, smooth, vec } from '../../scenery/core.js';
import { group, joint, box, beam, rod, band, ball, LEAF } from './kit.js';
import { surface, sweep, rings } from './sculpt.js';
import { boardWidth, staves, foldedRoof, flagstone } from './cladding.js';
import {
  roofColors,
  ash,
  iron,
  spruce,
  bark,
  dusk,
  sun,
  WOODGRAIN,
  FOLDED,
  WHITEWASH,
  LIT,
} from './timberline.js';

const larch = [0xd39e67, 0xd8a46f, 0xc99360, 0xd8a671, 0xd89e66, 0xd19b65];
function timber(parent, color, x, y, z, w, h, d, edge = 0.009) {
  return box(parent, color, x, y, z, w, h, d, edge, WOODGRAIN);
}

// The cart rolls straight out of the gable onto a level apron facing
// the lane. A high window on the long wall looks over the beds.
const bay = -0.91,
  back = -1.815,
  front = 0.379,
  floor = 0.096;
function fruitHouse(root) {
  const p = group(root, bay, 0, 0);
  const half = 5 * boardWidth,
    opening = 3 * boardWidth;
  const crest = 2.614,
    eave = 1.825,
    lintel = 1.548;
  const top = (x) => crest - Math.abs(x) * ((crest - eave) / half) - 0.054;
  const length = front - back,
    at = (front + back) / 2;
  box(p, 0xa99478, 0, 0.034, at, 1.783, 0.124, length + 0.014, 0.012, WHITEWASH);
  flagstone(p, 0xbab09d, floor, [
    [-0.882, 0.385],
    [0.093, 0.392],
    [0.066, 1.12],
    [-0.816, 1.197],
    [-0.89, 1.091],
  ]);
  flagstone(p, 0xc8b29b, floor, [
    [0.121, 0.384],
    [0.872, 0.39],
    [0.868, 1.619],
    [0.778, 1.766],
    [0.642, 1.806],
    [0.061, 1.746],
  ]);
  flagstone(p, 0xb3a293, floor, [
    [-0.822, 1.219],
    [0.044, 1.143],
    [0.037, 1.741],
    [-0.613, 1.779],
    [-0.813, 1.638],
  ]);
  // Leave the space between the door and the loading track open.
  timber(p, 0x6f4632, -half + 0.047, 0.912, at, 0.084, 1.724, length - 0.063);
  timber(p, 0x77513a, 0, 0.893, -0.408, 1.239, 1.603, 0.091);
  timber(p, 0x824f31, 0, 0.107, -0.014, 1.342, 0.029, 0.732);
  for (const s of [-1, 1]) {
    const a = s < 0 ? -half : 0,
      b = s < 0 ? 0 : half;
    staves(p, larch, a, b, back + 0.026, floor, top, 5);
    staves(p, larch, s < 0 ? -opening : 0, s < 0 ? 0 : opening, front - 0.023, lintel, top, 3);
    staves(p, larch, s < 0 ? a : opening, s < 0 ? -opening : b, front - 0.023, floor, top, 2);
    timber(p, dusk, s * (opening + 0.036), 0.81, 0.016, 0.095, 1.45, 0.69);
    timber(p, 0x57332b, s * (opening + 0.011), 0.817, front - 0.038, 0.044, 1.456, 0.111);
    timber(p, 0xb5663b, s * 0.448, 0.81, -0.053, 0.115, 1.417, 0.082);
  }
  timber(p, dusk, 0, lintel - 0.024, 0.018, 1.185, 0.055, 0.717);
  for (let j = 0; j < 8; j++) {
    const color = [0x703928, 0x93552f, 0xc67943, 0xe39b50, 0xf2ab55, 0xffbf6d, 0xffc972, 0xffbb61][j];
    box(p, color, 0, 0.215 + j * 0.171, -0.032, 0.907, 0.17, 0.038, 0.004, LIT);
  }
  for (const s of [-1, 1]) {
    box(p, 0xec9950, s * 0.473, 0.824, 0.139, 0.039, 1.383, 0.29, 0.004, LIT);
    timber(p, spruce, 0, 0.137, 0.198 + 0.111 * s, 0.932, 0.028, 0.189);
  }
  const doors = [-1, 1].map((s) => {
    const door = joint(p, 0, 0, front + 0.058);
    door.name = s < 0 ? 'Left barn door' : 'Right barn door';
    for (let j = -1; j <= 1; j++)
      timber(door, j === 0 ? 0x995535 : 0xa05d38, 0.175 * j, 0.836, 0, 0.174, 1.422, 0.053, 0.006);
    for (const y of [0.191, 1.487]) timber(door, 0x78402a, 0, y, 0.042, 0.528, 0.079, 0.037);
    box(door, iron, -s * 0.186, 0.828, 0.043, 0.035, 0.237, 0.044, 0.006, FOLDED);
    for (const x of [-0.171, 0.171]) box(door, ash, x, 1.559, 0.037, 0.053, 0.125, 0.027, 0.006, FOLDED);
    return door;
  });
  box(p, ash, 0, 1.621, front + 0.058, 1.954, 0.043, 0.081, 0.007, FOLDED);

  const side = group(p, half - 0.025, 0, at, Math.PI / 2);
  const end = length / 2 - 0.047,
    halfLight = end / 2;
  for (const [l, r] of [
    [-end, -halfLight],
    [halfLight, end],
  ]) {
    staves(side, larch, l, r, 0, floor, eave - 0.037, 3);
  }
  const sill = 0.991,
    head = 1.387;
  staves(side, larch, -halfLight, halfLight, 0, floor, sill, 6);
  staves(side, larch, -halfLight, halfLight, 0, head, eave - 0.037, 6);
  timber(side, bark, 0, 0.931, -0.205, 2 * end, 1.68, 0.073);
  timber(side, dusk, 0, 1.187, -0.14, halfLight * 2 + 0.044, 0.477, 0.07);
  box(side, sun, 0, 1.195, -0.076, halfLight * 2 - 0.052, 0.297, 0.042, 0.005, LIT);
  for (const y of [sill + 0.017, head - 0.017])
    box(side, ash, 0, y, -0.023, 2 * halfLight, 0.042, 0.183, 0.006, FOLDED);
  for (const x of [-halfLight + 0.019, 0.193, halfLight - 0.019])
    timber(side, dusk, x, 1.189, -0.03, 0.034, 0.367, 0.134);
  foldedRoof(
    p,
    roofColors.oxide,
    [-half - 0.027, eave - 0.023],
    [0, crest],
    [half + 0.027, eave - 0.023],
    back - 0.031,
    front + 0.041,
    6,
  );
  return (arrival = 0) => {
    const travel = 0.343 + 0.449 * arrival;
    doors[0].position.x = -travel;
    doors[1].position.x = travel;
  };
}

function strawberry(parent, x, y, z, size, twist) {
  const fruit = group(parent, x, y, z, twist);
  const color = twist > 1 ? 0xa62b24 : twist < 0.09 ? 0xe25331 : 0xca3329;
  fruit.scale.setScalar(size);
  rings(
    fruit,
    color,
    [
      [-1.202, 0.006, 0.006, 0.006, 0, 0.58],
      [-0.573, 0.548, 0.545, 0.545, 0, 0.89],
      [0.126, 0.876, 0.795],
      [0.539, 0.791, 0.727],
      [0.754, 0.46, 0.434],
      [0.759, 0.009, 0.009],
    ],
    0,
    { shape: 0.94, segments: 8, steps: 1 },
  );
  surface(
    fruit,
    0x6a9036,
    15,
    1,
    (u, t) => {
      const a = TAU * u,
        r = t * (0.453 + 0.246 * Math.cos(5 * a));
      return [r * Math.sin(a), 0.782 - 0.234 * r * r, r * Math.cos(a)];
    },
    LEAF,
    true,
    true,
  );
  fruit.rotation.z = -0.337 + twist * 0.089;
  fruit.rotation.x = 0.215;
}

// Three leaflets fan out of each stem. Darker old leaves turn outwards
// while the smaller, newer rosettes hold their centre leaves up to the sun.
function leaflet(p, color, length, lift, width, curl) {
  surface(
    p,
    color,
    4,
    5,
    (u, v) => {
      const across = 2 * u - 1;
      const tip = Math.sin(v * Math.PI) ** 0.69;
      const w = (0.6 + 0.77 * v) * tip * width;
      const y = lift * Math.sin(v * 2.244) + 0.026 * tip * Math.abs(across);
      const value = 0.411 + 0.568 * Math.sin(v * 1.832) - 0.072 * Math.abs(across);
      return [across * w + curl * v * v, y, v * length, [value, value, value]];
    },
    LEAF,
    false,
    true,
  );
}

function rosette(tray, parent, x, z, rnd, index) {
  const angle = rnd(0, TAU);
  const leaves = group(tray, x, 0.158, z, angle);
  const plant = group(parent, x, 0, z, angle);
  const old = [0x345823, 0x3d6828, 0x2d5029, 0x436332];
  const newLeaf = [0x689037, 0x548535, 0x497b2e, 0x729733];
  for (let k = 0; k < 3; k++) {
    const stem = group(leaves, 0, 0, 0, k * 2.094 + rnd(-0.237, 0.237));
    const h = rnd(0.071, 0.148);
    const length = rnd(0.218, 0.329);
    for (const s of [-1, 0, 1]) {
      const leaf = group(stem, 0, 0, 0, s * 0.661);
      leaflet(
        leaf,
        old[(4 + k + s) % 4],
        length - Math.abs(s) * 0.043,
        h + (s ? 0 : 0.019),
        rnd(0.078, 0.094),
        s * 0.01,
      );
    }
  }
  for (const k of [0, 1]) {
    const shoot = group(plant, 0, 0.055, 0, k * 2.672 + 0.689);
    for (const s of [-1, 0, 1]) {
      const leaf = group(shoot, 0, 0, 0, s * 0.814);
      leaflet(
        leaf,
        newLeaf[(index + 4 + s + k) % 4],
        rnd(0.171, 0.243),
        rnd(0.096, 0.173),
        rnd(0.058, 0.081),
        s * 0.013,
      );
    }
  }
  const direction = group(plant, 0, 0, 0, 0.617 + rnd(-0.295, 0.275));
  const sprig = (x, y, z, r, twist) => {
    strawberry(direction, x, y, z, r, twist);
    sweep(
      direction,
      0x48722c,
      [
        [0, 0.024, 0, 0.013],
        [0.317 * x, y + 0.031, 0.43 * z, 0.012],
        [x + 0.018, y + r * 0.737, z, 0.009],
      ],
      LEAF,
      { sides: 4, steps: 2 },
    );
  };
  sprig(0.034, 0.193, 0.143, rnd(0.092, 0.117), rnd(-0.4, 1.13));
  if (index % 3 !== 1) sprig(-0.127, 0.161, 0.107, 0.076, 1.39);
  if (index % 4 === 1) {
    const flower = group(plant, 0.099, 0.202, -0.037);
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5;
      ball(flower, 0xfff4d6, 0.032 * Math.sin(a), 0, 0.032 * Math.cos(a), 0.024, 0.01, 0.025, 0, 0);
    }
    ball(flower, 0xe9a624, 0, 0.012, 0, 0.026, 0.019, 0.026, 0, 0);
  }
}

// A low bentwood edge follows the run of each bed. The last section
// narrows and turns back inwards to leave room to set the basket down.
function bed(p, x, z, length, n, seed, bend) {
  const rnd = random(seed);
  const tray = group(p, x, 0, z);
  const path = (t) => bend * Math.sin(t * 2.513 - 0.407) + 0.036 * Math.sin(t * 6.83);
  const end = Math.min(0.228, length * 0.241);
  const samples = [];
  // Two half ellipses joined to the straight boards. Cut the end rounds
  // from the same perimeter as the soil so no daylight shows at the join.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const angle = Math.PI * (j / 8 - 0.5);
      const dz = sign * (length / 2 - end + end * Math.cos(angle));
      samples.push([-sign * Math.sin(angle), dz, sign * Math.cos(angle)]);
    }
    for (let j = 0; j < 12; j++) {
      const dz = sign * (length / 2 - end) * (1 - j / 6);
      samples.push([-sign, dz, 0]);
    }
  }
  const rim = [
    [0, 0.001, 0.591],
    [0.014, 0.135, 0.962],
    [0.007, 0.15, 1.082],
    [-0.017, 0.15, 1],
    [-0.024, 0.126, 0.823],
    [-0.024, 0.089, 0.502],
  ];
  const point = (u, pad, height, fill) => {
    const [dx, dz, tz] = samples[Math.round(u * samples.length)];
    const z = (dz + tz * pad) * fill;
    const radius = 0.247 + 0.023 * Math.cos(2.682 * z - seed);
    return [path(z / length + 0.5) + dx * (radius + pad) * fill, height, z];
  };
  surface(
    tray,
    0xad7552,
    samples.length,
    rim.length - 1,
    (u, v) => {
      const [pad, h, value] = rim[Math.round(v * (rim.length - 1))];
      return [...point(u, pad, h, 1), [value, value, value]];
    },
    WOODGRAIN,
    true,
    true,
  ).userData.axis = 2;
  surface(
    tray,
    0x4e3024,
    samples.length,
    3,
    (u, v) => point(u, -0.021, 0.121 + 0.064 * Math.sin(v * 1.52), 1 - 0.9999 * v),
    WHITEWASH,
    true,
    true,
  );
  const plants = joint(tray, 0, 0.16, 0);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const dz = (t - 0.5) * (length - 0.061);
    rosette(
      tray,
      plants,
      path(t) + rnd(-0.047, 0.035) + (k % 2 ? -0.041 : 0.037),
      dz + rnd(-0.023, 0.023),
      rnd,
      k,
    );
  }
  return plants;
}

function pickingBasket(p) {
  const crate = group(p, 1.294, 0.004, 1.356, 0.268);
  crate.scale.setScalar(1.077);
  rings(
    crate,
    0xb47c48,
    [
      [0, 0.237, 0.159],
      [0.028, 0.254, 0.174],
      [0.213, 0.319, 0.22],
      [0.237, 0.327, 0.227],
      [0.253, 0.312, 0.213],
      [0.244, 0.282, 0.184],
      [0.053, 0.223, 0.145, 0.145, 0, 0.66],
      [0.048, 0.001, 0.001, 0.001, 0, 0.58],
    ],
    WOODGRAIN,
    { shape: 0.652, steps: 1, segments: 16 },
  );
  sweep(
    crate,
    0xe4b477,
    [
      [-0.293, 0.181, 0, 0.02],
      [-0.319, 0.358, -0.048, 0.021],
      [-0.237, 0.565, -0.099, 0.024],
      [0, 0.641, -0.11, 0.023],
      [0.237, 0.565, -0.099, 0.024],
      [0.319, 0.358, -0.048, 0.021],
      [0.293, 0.181, 0, 0.018],
    ],
    WOODGRAIN,
    { shape: 0.52, sides: 6, steps: 2 },
  );
  for (const y of [0.077, 0.128, 0.179]) {
    const w = 0.255 + y * 0.32;
    rings(
      crate,
      0xc79057,
      [
        [y - 0.011, w, w * 0.683],
        [y + 0.013, w + 0.009, w * 0.683 + 0.009],
      ],
      WOODGRAIN,
      { shape: 0.652, steps: 1, segments: 16 },
    );
  }
  const pile = joint(crate, 0, 0.058, 0);
  pile.name = 'Fresh pickings';
  for (let i = -1; i <= 1; i++) {
    for (const sign of [-1, 1]) {
      strawberry(pile, i * 0.141, 0.166, sign * 0.072, 0.087, i + 0.4 * sign);
    }
  }
  strawberry(pile, -0.082, 0.243, -0.019, 0.113, 0.672);
  strawberry(pile, 0.099, 0.263, 0.045, 0.112, -0.613);
  return pile;
}

// Side wheels sit outside the body. The little heel below the shafts
// keeps the cart level while the pickers fill it.
function barrow(p) {
  const cart = group(p, bay + 0.041, floor, 1.002, 0.143);
  for (const s of [-1, 1]) {
    const wheel = group(cart, s * 0.445, 0.271, -0.045);
    wheel.rotation.z = Math.PI / 2;
    band(wheel, iron, 0, 0, 0, 0.276, 0.065, 0.033, FOLDED);
    band(wheel, 0x97522e, 0, 0, 0, 0.251, 0.056, 0.034, WOODGRAIN);
    for (let i = 0; i < 4; i++)
      timber(wheel, 0xc08047, 0, 0, 0, 0.456, 0.039, 0.037, 0.005).rotation.y = (i * Math.PI) / 4 + 0.13;
    rod(wheel, bark, [0, -0.062, 0], [0, 0.062, 0], 0.062, WOODGRAIN, 0.061, 10);
    beam(cart, bark, [s * 0.271, 0.302, 0.238], [s * 0.236, 0.026, 0.301], 0.046, 0.056, WOODGRAIN, 0.006);
    beam(cart, 0xb97840, [s * 0.323, 0.302, -0.382], [s * 0.263, 0.332, 0.909], 0.053, 0.062, WOODGRAIN, 0.007);
    rod(cart, 0x663725, [s * 0.272, 0.329, 0.756], [s * 0.263, 0.332, 0.914], 0.038, WOODGRAIN, 0.039, 8);
  }
  rod(cart, ash, [-0.524, 0.271, -0.045], [0.524, 0.271, -0.045], 0.033, FOLDED, 0.033, 8);
  timber(cart, bark, 0, 0.025, 0.305, 0.531, 0.05, 0.074);
  const crate = group(cart, 0, 0.331, 0);
  const paint = 0x457971;
  for (let j = -2; j <= 2; j++)
    timber(crate, j % 2 ? 0xb1784a : 0xc28b52, 0, 0.018, j * 0.154, 0.782, 0.036, 0.151, 0.005);
  for (const s of [-1, 1]) {
    timber(crate, paint, s * 0.381, 0.076, 0, 0.041, 0.124, 0.748);
    timber(crate, paint, 0, 0.076, s * 0.397, 0.805, 0.124, 0.046);
    for (const t of [-1, 1]) box(crate, ash, s * 0.363, 0.079, t * 0.421, 0.047, 0.128, 0.018, 0.003, FOLDED);
  }

  // One shallow willow punnet per uncollected batch. They load from
  // the axle towards the handles so an empty cart still reads clearly.
  const load = joint(crate, 0, 0.034, 0);
  load.name = 'Strawberry harvest';
  const rnd = random(198);
  const punnets = [];
  for (const z of [-0.183, 0.183])
    for (const x of [0.177, -0.177]) {
      const pack = joint(load, x, 0, z, rnd(-0.131, 0.131));
      pack.name = 'Punnet ' + (punnets.length + 1);
      rings(
        pack,
        0xb17648,
        [
          [0, 0.123, 0.121],
          [0.015, 0.141, 0.142],
          [0.103, 0.157, 0.159],
          [0.147, 0.161, 0.159],
          [0.147, 0.135, 0.136],
          [0.103, 0.131, 0.13],
          [0.092, 0.002, 0.002],
        ],
        WOODGRAIN,
        { shape: 0.629, steps: 1, segments: 12 },
      );
      rings(
        pack,
        0xe0a661,
        [
          [0.115, 0.157, 0.157],
          [0.127, 0.165, 0.163],
          [0.148, 0.168, 0.164],
          [0.153, 0.15, 0.151],
        ],
        WOODGRAIN,
        { shape: 0.629, steps: 1, segments: 12 },
      );
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3 + rnd(-0.15, 0.15);
        strawberry(
          pack,
          0.087 * Math.sin(a),
          0.156 + rnd(0, 0.03),
          0.084 * Math.cos(a),
          rnd(0.084, 0.102),
          rnd(-0.41, 1.56),
        );
      }
      strawberry(pack, rnd(-0.041, 0.041), 0.239, rnd(-0.041, 0.041), 0.1, rnd(-0.41, 1.56));
      punnets.push(pack);
    }
  // The handled delivery basket hangs from the near grip, clear of the
  // four uncollected punnets. Her walking pose supplies the other end
  // of the handoff as she reaches down to collect it.
  const hook = vec(-0.269, 0.369, 0.767).applyQuaternion(cart.quaternion).add(cart.position);
  const point = vec();
  return (stock, pickerPosition, pickup) => {
    load.visible = stock > 0;
    punnets.forEach((pack, i) => {
      pack.visible = stock * punnets.length > i;
    });
    // Packing or moving the farm can leave the usual stop inaccessible.
    // Measure from the real handle so a visit elsewhere leaves it alone.
    if (!pickerPosition) return 0;
    p.localToWorld(point.copy(hook));
    const distance = Math.hypot(point.x - pickerPosition.x, point.z - pickerPosition.z);
    const arrival = 1 - smooth(0.78, 1.83, distance);
    if (pickup && arrival > 0) liftBasket(pickup, point, cart.quaternion, arrival);
    return arrival;
  };
}

export function farm(root) {
  const slide = fruitHouse(root);
  const load = barrow(root);
  const beds = [
    bed(root, 0.648, -1.08, 1.526, 4, 309, -0.061),
    bed(root, 0.493, 0.813, 1.846, 5, 612, 0.139),
    bed(root, 1.395, -0.545, 2.612, 7, 473, 0.129),
  ];
  const crate = pickingBasket(root);
  return (t, { stock, phase, pickerPosition, pickup }) => {
    const arrival = load(stock, pickerPosition, pickup);
    slide(arrival);
    // As this cycle's berries ripen, the field basket fills. At the
    // end of the cycle the lot is packed for delivery.
    const fill = smooth(0.136, 0.809, phase) * (1 - smooth(0.935, 1, phase));
    crate.scale.y = 0.62 + 0.427 * fill;
    crate.position.y = -0.101 + fill * 0.163;
    crate.visible = fill > 0.012;
    for (let j = 0; j < beds.length; j++) {
      const plants = beds[j];
      const ripeness = smooth(0.019 + j * 0.064, 0.794, phase) * (1 - smooth(0.919, 0.999, phase));
      plants.scale.y = 0.674 + 0.373 * ripeness;
      plants.rotation.z = 0.049 * Math.sin(2.167 * t + j * 1.74);
    }
  };
}
