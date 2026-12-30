import { TAU, random } from '../../scenery/core.js';
import { group, joint, box, beam, rod, band, LEAF } from './kit.js';
import { surface, sweep, rings } from './sculpt.js';
import { boardWidth, workshop, flagstone, slot, panel } from './cladding.js';
import { slab, ware } from './plaster.js';
import {
  roofColors,
  ash,
  iron,
  spruce,
  bark,
  dusk,
  WOODGRAIN,
  FOLDED,
  WHITEWASH,
  LIT,
} from './timberline.js';

function timber(parent, color, x, y, z, w, h, d, edge = 0.009) {
  return box(parent, color, x, y, z, w, h, d, edge, WOODGRAIN);
}

// The cart rolls straight out of the gable onto a level apron facing
// the lane. A high window on the long wall looks over the beds.
const bay = -0.91,
  back = -1.815,
  front = 0.379,
  floor = 0.096;
export function fruitHouse(root) {
  const p = group(root, bay, 0, 0);
  const half = 5 * boardWidth,
    opening = 3 * boardWidth;
  const crest = 2.614,
    eave = 1.825,
    lintel = 1.548;
  const length = front - back,
    at = (front + back) / 2;
  const end = length / 2 - 0.047,
    halfLight = end / 2,
    sill = 0.991,
    head = 1.387;
  slab(p, 0xa99478, 0, -0.028, at, 1.742, 0.152, length - 0.034, 0.22, WHITEWASH);
  workshop(p, {
    left: -half,
    right: half,
    back,
    front,
    floor,
    radius: 0.223,
    wood: 0xd49e66,
    roof: roofColors.oxide,
    ridge: [0, crest],
    eaves: [eave, eave],
    bays: 4,
    entry: [[-opening, opening, floor, lintel]],
    east: [[at - halfLight, at + halfLight, sill, head]],
  });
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
  timber(p, 0x77513a, 0, 0.893, -0.408, 1.239, 1.603, 0.091);
  timber(p, 0x824f31, 0, 0.107, -0.014, 1.342, 0.029, 0.732);
  for (const s of [-1, 1]) {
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
    const door = joint(p, 0, 0, front + 0.068);
    door.name = s < 0 ? 'Left barn door' : 'Right barn door';
    panel(door, 0xa85d37, 0, 0.836, 0, 0.538, 1.432, 0.085, 0.092);
    for (const y of [0.202, 1.464]) panel(door, 0x7a412b, 0, y, 0.04, 0.491, 0.082, 0.043, 0.04);
    panel(door, iron, -s * 0.171, 0.828, 0.059, 0.064, 0.273, 0.061, 0.031, FOLDED);
    for (const x of [-0.151, 0.151]) panel(door, ash, x, 1.549, 0.043, 0.072, 0.141, 0.035, 0.03, FOLDED);
    return door;
  });
  panel(p, ash, 0, 1.621, front + 0.073, 1.958, 0.076, 0.096, 0.037, FOLDED);
  slot(p, half, (sill + head) / 2, at, halfLight * 2, head - sill, Math.PI / 2);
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

export function pickingBasket(p) {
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
export function barrow(p, workingPunnet) {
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
    beam(
      cart,
      0xb97840,
      [s * 0.323, 0.302, -0.382],
      [s * 0.263, 0.332, 0.909],
      0.053,
      0.062,
      WOODGRAIN,
      0.007,
    );
    rod(cart, 0x663725, [s * 0.272, 0.329, 0.756], [s * 0.263, 0.332, 0.914], 0.038, WOODGRAIN, 0.039, 8);
  }
  rod(cart, ash, [-0.524, 0.271, -0.045], [0.524, 0.271, -0.045], 0.033, FOLDED, 0.033, 8);
  timber(cart, bark, 0, 0.025, 0.305, 0.531, 0.05, 0.074);
  const crate = group(cart, 0, 0.331, 0);
  // A single strip of bent green ash around the cart's wooden floor.
  slab(crate, 0xbb8049, 0, -0.006, 0, 0.774, 0.054, 0.798, 0.116, WOODGRAIN);
  ware(
    crate,
    0x457971,
    0,
    0,
    0,
    [
      [0.005, 0.767, 0.788, 0.11, 0, 0, 0.73],
      [0.023, 0.802, 0.844, 0.124],
      [0.136, 0.832, 0.864, 0.133],
      [0.155, 0.815, 0.845, 0.125, 0, 0, 1.05],
      [0.155, 0.748, 0.784, 0.101],
      [0.039, 0.728, 0.746, 0.09, 0, 0, 0.76],
    ],
    WOODGRAIN,
  );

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
      // The supermarket swaps the contents of one punnet for individually moving fruit.
      const fruit = punnets.length + 1 === workingPunnet ? joint(pack) : pack;
      if (fruit !== pack) fruit.name = 'Packed berries';
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3 + rnd(-0.15, 0.15);
        strawberry(
          fruit,
          0.087 * Math.sin(a),
          0.156 + rnd(0, 0.03),
          0.084 * Math.cos(a),
          rnd(0.084, 0.102),
          rnd(-0.41, 1.56),
        );
      }
      strawberry(fruit, rnd(-0.041, 0.041), 0.239, rnd(-0.041, 0.041), 0.1, rnd(-0.41, 1.56));
      punnets.push(pack);
    }
  return (stock) => {
    load.visible = stock > 0;
    punnets.forEach((pack, i) => {
      pack.visible = stock * punnets.length > i;
    });
  };
}
