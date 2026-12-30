import {
  TAU, random, knots, both, group, part, scaled,
  beam, rod, band,
  boardWidth, workshop, plank, lining, slot, panel, flagstone, litBoards,
  sweep, wicker, slab, ware,
  roofColors, ash, iron, spruce, bark, dusk, WOODGRAIN, FOLDED, WHITEWASH,
} from './cladding.js';
import { strawberry } from './produce.js';

// The cart rolls straight out of the gable onto a level apron facing
// the lane. A high window on the long wall looks over the beds.
const bay = -0.91,
  back = -1.815,
  front = 0.379,
  floor = 0.096;
export function fruitHouse(root) {
  const p = group(root, bay);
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
  workshop(p, 0xd49e66, roofColors.oxide, {
    right: half,
    back,
    front,
    floor,
    radius: 0.223,
    gable: [crest, eave],
    entry: [[-opening, opening, floor, lintel]],
    east: [[at - halfLight, at + halfLight, sill, head]],
  });
  flagstone(p, 0xbab09d, floor, knots`-.882 .385, .093 .392, .066 1.12, -.816 1.197, -.89 1.091`);
  flagstone(p, 0xc8b29b, floor, knots`.121 .384, .872 .39, .868 1.619, .778 1.766, .642 1.806, .061 1.746`);
  flagstone(p, 0xb3a293, floor, knots`-.822 1.219, .044 1.143, .037 1.741, -.613 1.779, -.813 1.638`);
  // Leave the space between the door and the loading track open.
  plank(p, 0x77513a, 0, 0.893, -0.408, 1.239, 1.603, 0.091, 0.009);
  plank(p, 0x824f31, 0, 0.107, -0.014, 1.342, 0.029, 0.732, 0.009);
  for (const s of both) {
    plank(p, dusk, s * (opening + 0.036), 0.81, 0.016, 0.095, 1.45, 0.69, 0.009);
    plank(p, 0x57332b, s * (opening + 0.011), 0.817, front - 0.038, 0.044, 1.456, 0.111, 0.009);
    plank(p, 0xb5663b, s * 0.448, 0.81, -0.053, 0.115, 1.417, 0.082, 0.009);
  }
  plank(p, dusk, 0, lintel - 0.024, 0.018, 1.185, 0.055, 0.717, 0.009);
  const glowColors = [0x703928, 0x93552f, 0xc67943, 0xe39b50, 0xf2ab55, 0xffbf6d, 0xffc972, 0xffbb61];
  litBoards(p, glowColors, (j) => 0.215 + j * 0.171, -0.032, 0.907, 0.17, 0.038);
  for (const s of both) {
    lining(p, 0xec9950, s * 0.473, 0.824, 0.139, 0.039, 1.383, 0.29, 0.004);
    plank(p, spruce, 0, 0.137, 0.198 + 0.111 * s, 0.932, 0.028, 0.189, 0.009);
  }
  const doors = both.map((s) => {
    const door = part(p, s < 0 ? 'Left barn door' : 'Right barn door', 0, 0, front + 0.068);
    panel(door, 0xa85d37, 0, 0.836, 0, 0.538, 1.432, 0.085, 0.092);
    for (const y of [0.202, 1.464]) panel(door, 0x7a412b, 0, y, 0.04, 0.491, 0.082, 0.043, 0.04);
    panel(door, iron, -s * 0.171, 0.828, 0.059, 0.064, 0.273, 0.061, 0.031, FOLDED);
    for (const x of [-0.151, 0.151]) panel(door, ash, x, 1.549, 0.043, 0.072, 0.141, 0.035, 0.03, FOLDED);
    return door;
  });
  panel(p, ash, 0, 1.621, front + 0.073, 1.958, 0.076, 0.096, 0.037, FOLDED);
  slot(p, half, (sill + head) / 2, at, halfLight * 2, head - sill, TAU / 4);
  return (arrival = 0) => {
    const travel = 0.343 + 0.449 * arrival;
    doors[0].position.x = -travel;
    doors[1].position.x = travel;
  };
}

export function pickingBasket(p) {
  const crate = scaled(p, 1.077, 1.294, 0.004, 1.356, 0.268);
  const weave = wicker(0.652, 16);
  weave(crate, 0xb47c48, knots`
    0 .237 .159 1, .028 .254 .174 1, .213 .319 .22 1,
    .237 .327 .227 1, .253 .312 .213 1, .244 .282 .184 1,
    .053 .223 .145 .66, .048 .001 .001 .58
  `);
  sweep(
    crate,
    0xe4b477,
    knots`
      -.293 .181 0 .02, -.319 .358 -.048 .021, -.237 .565 -.099 .024,
      0 .641 -.11 .023, .237 .565 -.099 .024, .319 .358 -.048 .021,
      .293 .181 0 .018
    `,
    WOODGRAIN,
    { shape: 0.52, sides: 6, steps: 2 },
  );
  for (const y of [0.077, 0.128, 0.179]) {
    const w = 0.255 + y * 0.32;
    weave(crate, 0xc79057, [
      [y - 0.011, w, w * 0.683],
      [y + 0.013, w + 0.009, w * 0.683 + 0.009],
    ]);
  }
  const pile = part(crate, 'Fresh pickings', 0, 0.058);
  for (let i = -1; i <= 1; i++) {
    for (const sign of both) {
      strawberry(pile, i * 0.141, 0.166, sign * 0.072, 0.087, i + 0.4 * sign);
    }
  }
  strawberry(pile, -0.082, 0.243, -0.019, 0.113, 0.672);
  strawberry(pile, 0.099, 0.263, 0.045, 0.112, -0.613);
  return pile;
}

// Side wheels sit outside the body. The little heel below the shafts
// keeps the cart level while the pickers fill it.
export function barrow(p) {
  const cart = group(p, bay + 0.041, floor, 1.002, 0.143);
  for (const s of both) {
    const wheel = group(cart, s * 0.445, 0.271, -0.045, 0, 0, TAU / 4);
    band(wheel, iron, 0, 0, 0, 0.276, 0.065, 0.033, FOLDED);
    band(wheel, 0x97522e, 0, 0, 0, 0.251, 0.056, 0.034, WOODGRAIN);
    for (let i = 0; i < 4; i++)
      plank(wheel, 0xc08047, 0, 0, 0, 0.456, 0.039, 0.037, 0.005).rotation.y = (i * TAU) / 8 + 0.13;
    rod(wheel, bark, [0, -0.062, 0], [0, 0.062, 0], 0.062, WOODGRAIN, 10, 0.061);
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
    rod(cart, 0x663725, [s * 0.272, 0.329, 0.756], [s * 0.263, 0.332, 0.914], 0.038, WOODGRAIN, 8, 0.039);
  }
  rod(cart, ash, [-0.524, 0.271, -0.045], [0.524, 0.271, -0.045], 0.033, FOLDED, 8);
  plank(cart, bark, 0, 0.025, 0.305, 0.531, 0.05, 0.074, 0.009);
  const crate = group(cart, 0, 0.331);
  // A single strip of bent green ash around the cart's wooden floor.
  slab(crate, 0xbb8049, 0, -0.006, 0, 0.774, 0.054, 0.798, 0.116);
  ware(
    crate,
    0x457971,
    0,
    0,
    0,
    knots`
      .005 .767 .788 .11 .73, .023 .802 .844 .124 1,
      .136 .832 .864 .133 1, .155 .815 .845 .125 1.05,
      .155 .748 .784 .101 1, .039 .728 .746 .09 .76
    `,
    WOODGRAIN,
  );

  // One shallow willow punnet per uncollected batch. They load from
  // the axle towards the handles so an empty cart still reads clearly.
  const load = part(crate, 'Strawberry harvest', 0, 0.034);
  const rnd = random(198);
  const punnets = [];
  const weave = wicker(0.629, 12);
  const shell = knots`
    0 .123 .121, .015 .141 .142, .103 .157 .159,
    .147 .161 .159, .147 .135 .136, .103 .131 .13,
    .092 .002 .002
  `;
  const rim = knots`.115 .157 .157, .127 .165 .163, .148 .168 .164, .153 .15 .151`;
  let packed;
  for (const z of [-0.183, 0.183])
    for (const x of [0.177, -0.177]) {
      const pack = part(load, 'Punnet ' + (punnets.length + 1), x, 0, z, rnd(-0.131, 0.131));
      weave(pack, 0xb17648, shell);
      weave(pack, 0xe0a661, rim);
      // The supermarket swaps the contents of one punnet for individually moving fruit.
      const fruit = punnets.length === 2 ? part(pack, 'Packed berries') : pack;
      if (fruit !== pack) packed = fruit;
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
  function fill(stock) {
    load.visible = stock > 0;
    for (let i = 0; i < punnets.length; i++) punnets[i].visible = stock * punnets.length > i;
  }
  return { fill, pack: punnets[2], packed };
}
