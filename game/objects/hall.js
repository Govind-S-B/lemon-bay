import { box, group, joint, drum, rod, lathe, GOLD, STONE } from './kit.js';
import { boardWidth as pitch, workshop, reveal, panel, flagstone } from './cladding.js';
import { glow } from './effects.js';
import { crown } from './produce.js';
import { slab } from './plaster.js';
import { roofColors, iron, pine, spruce, bark, dusk, sun, WOODGRAIN, LIT, FOLDED } from './timberline.js';

// A broad, pale gable carries the two counters. The door opens on
// the longer face, leaving the window and the bell visible together.
const x = pitch * 7,
  z = pitch * 9,
  plinth = 0.149,
  eave = 2.262,
  rise = 0.839,
  ridge = eave + rise,
  jamb = 3 * pitch,
  lintel = eave - 0.221,
  sill = 0.728,
  head = 1.536,
  half = 5 * pitch,
  bellHead = 2.71,
  bellFoot = 1.814,
  throat = pitch * 2;

function shell(p) {
  slab(p, 0x91847a, 0, -0.017, 0, 2 * x - 0.105, plinth + 0.051, 2 * z - 0.11, 0.207, STONE);
  workshop(p, {
    left: -x,
    right: x,
    back: -z,
    front: z,
    floor: plinth,
    radius: 0.277,
    wood: 0xf2dbb6,
    roof: roofColors.slate,
    ridge: [0, ridge],
    eaves: [eave, eave],
    bays: 6,
    entry: [
      [-half, half, sill, head],
      [-throat, throat, bellFoot, bellHead],
    ],
    east: [[-jamb, jamb, plinth, lintel]],
  });
}

// Flagstones wrap the public corner. Let the outside corner break back
// in two cuts like the weathered stones at the shoreline.
function landing(p) {
  flagstone(p, 0xb1a497, 0.169, [
    [1.196, -0.739],
    [1.828, -0.734],
    [1.86, -0.683],
    [1.851, 0.711],
    [1.22, 0.698],
  ]);
  flagstone(p, 0x989090, 0.113, [
    [1.897, -0.607],
    [2.053, -0.592],
    [2.092, -0.515],
    [2.103, 0.631],
    [1.91, 0.682],
  ]);
  flagstone(p, 0xc0ab94, 0.17, [
    [1.179, 0.746],
    [1.848, 0.762],
    [1.835, 1.811],
    [1.771, 1.945],
    [1.534, 2.072],
    [1.013, 2.079],
    [0.988, 1.405],
    [1.177, 1.391],
  ]);
  flagstone(p, 0xb3a491, 0.167, [
    [-0.234, 1.563],
    [0.939, 1.555],
    [0.962, 2.082],
    [0.843, 2.109],
    [-0.231, 2.025],
    [-0.252, 1.978],
  ]);
  flagstone(p, 0xaaa096, 0.184, [
    [-1.023, 1.563],
    [-0.288, 1.567],
    [-0.311, 1.988],
    [-0.882, 1.971],
    [-1.022, 1.901],
  ]);
}

// The sliding leaf can disappear between the pale siding and the lobby.
export function lobby(p, leaf, trim) {
  const q = group(p, x, 0, 0, Math.PI / 2);
  const h = lintel - plinth,
    cy = plinth + 0.5 * h;
  const depth = 0.871;
  reveal(q, trim, 0, cy, 0, jamb * 2, h, 0.192, 0.084);
  for (const s of [-1, 1]) {
    box(q, trim, s * (jamb - 0.015), cy, -0.089, 0.029, h, 0.204, 0.003, FOLDED);
    box(q, dusk, s * jamb, cy, -depth * 0.5, 0.066, h, depth, 0.007, WOODGRAIN);
    const count = 6;
    for (let j = 0; j < count; j++) {
      const light = [0x68422f, 0x9c5324, 0xdf8741, 0xf9b951, 0xffce7b, 0xffc47a][j];
      box(
        q,
        light,
        s * (jamb - 0.056),
        cy,
        -0.142 - ((j + 0.5) * 0.726) / count,
        0.063,
        h - 0.055,
        0.726 / count - 0.008,
        0.004,
        s > 0 ? LIT : WOODGRAIN,
      );
    }
  }
  box(q, trim, 0, lintel - 0.015, -0.151, jamb * 2, 0.032, 0.316, 0.006, FOLDED);
  box(q, bark, 0, plinth + 0.002, -depth * 0.415, jamb * 2, 0.069, depth + 0.079, 0.006, WOODGRAIN);
  for (let i = 0; i < 7; i++) {
    box(
      q,
      i % 2 ? pine : spruce,
      0,
      plinth + 0.047,
      0.024 - i * 0.135,
      2 * jamb - 0.087,
      0.026,
      0.131,
      0.004,
      WOODGRAIN,
    );
  }
  slab(q, 0xab5b39, 0, plinth + 0.012, 0.069, 2 * jamb + 0.052, 0.061, 0.2, 0.093, WOODGRAIN, 0.019);
  box(q, dusk, 0, cy, -depth - 0.045, jamb * 2, h, 0.086, 0.002, WOODGRAIN);
  const row = (h - 0.09) / 9;
  for (let i = 0; i < 9; i++) {
    const v = plinth + 0.049 + (i + 0.5) * row;
    const c = i < 2 ? 0xb46a36 : [sun, 0xfec16e, 0xf7b064, 0xfab15a][i % 4];
    box(q, c, 0, v, -depth, jamb * 2 - 0.038, row - 0.006, 0.031, 0.002, LIT);
  }
  // At this angle only the back of the built-in oak bench is visible.
  box(q, 0xc87538, 0, plinth + 0.302, -depth + 0.077, jamb * 2 - 0.154, 0.093, 0.208, 0.009, WOODGRAIN);
  box(q, spruce, 0, plinth + 0.353, -depth + 0.077, jamb * 2 - 0.144, 0.022, 0.222, 0.003, LIT);
  const door = joint(q, 0, cy, -0.051);
  door.name = 'Sliding oak door';
  panel(door, leaf, -2.5 * pitch, 0, 0, 5 * pitch, h - 0.074, 0.069, 0.087);
  const handle = -0.273;
  for (const offset of [-0.188, 0.188])
    rod(
      door,
      bark,
      [-0.079, handle + offset, 0.018],
      [-0.079, handle + offset, 0.068],
      0.018,
      GOLD,
      0.016,
      8,
    );
  rod(door, 0xcf8b3f, [-0.079, handle - 0.2, 0.076], [-0.079, handle + 0.2, 0.076], 0.021, GOLD, 0.021, 8);
  landing(p);
  const pool = glow(q, 0.163, 0.433, 0.162, 1.527);
  return (open) => {
    door.position.x = -0.112 - 0.315 * open;
    pool(0.226 + 0.118 * open);
  };
}

function cashier(p, trim) {
  const q = group(p, 0, sill, z);
  const h = head - sill;
  reveal(q, trim, 0, h / 2, 0, half * 2, h, 0.147, 0.277);
  box(q, dusk, 0, h * 0.5, -0.373, half * 2, h, 0.053, 0.007, WOODGRAIN);
  for (let i = 0; i < 4; i++) {
    box(
      q,
      [0xc37635, 0xf3ae56, 0xffdc98, 0xffcf94][i],
      0,
      h * (0.125 + 0.25 * i),
      -0.284,
      half * 2,
      0.25 * h - 0.006,
      0.026,
      0.003,
      LIT,
    );
  }
  slab(q, 0x954731, 0, 0.001, -0.112, half * 2 + 0.067, 0.069, 0.448, 0.083, WOODGRAIN, 0.017);

  // Seen through the horizontal opening, the piles share a single
  // stock transform with the balance displayed in the player's treasury.
  const cash = joint(q, 0, 0.071, 0);
  cash.name = 'Treasury';
  cash.userData.piles = [];
  for (const [u, v, count, deposit] of [
    [-0.371, -0.164, 4],
    [-0.154, -0.149, 7, true],
    [0.099, -0.131, 10],
    [0.327, -0.151, 3],
    [0.536, -0.143, 6, true],
  ]) {
    // Only the upper face of each pile is ever exposed. Keep the
    // chamfered edges underneath and use the village mint's lemon stamp.
    for (let i = 0; i < count - 1; i++) {
      lathe(
        cash,
        [0xffbf28, 0xc88114, 0xe9a016][i % 3],
        u,
        0.043 * i,
        v,
        [
          [0.084, 0],
          [0.092, 0.008],
          [0.092, 0.035],
          [0.084, 0.043],
        ],
        GOLD,
        14,
      );
    }
    // The two deposit lanes feed the stacks just to the right of
    // each teller. Keep the landing point on the actual scaled pile.
    if (deposit) cash.userData.piles.push([u, 0.043 * count + 0.006, v]);
    const top = crown(cash, u, 0.043 * (count - 1) + 0.024, v, 0.187);
    top.rotation.set(-Math.PI * 0.5, 0.0, 0.81 + 0.22 * Math.sin(count * 2.4));
  }
  const glint = glow(q, 0.073, 0.301, 0.062, 1.626);
  return (stock) => {
    cash.visible = stock > 0;
    cash.scale.y = 0.138 + 0.862 * Math.sqrt(stock);
    glint(0.111 + 0.132 * stock);
  };
}

export function hall(root) {
  const p = group(root, -0.19, 0, -0.209);
  shell(p);
  const invite = lobby(p, 0xb2452d, roofColors.oxide),
    count = cashier(p, roofColors.oxide),
    chime = bell(p, roofColors.oxide);
  return (t, { stock, portrait, arrival = 0 }) => {
    invite(portrait ? 0.62 : arrival);
    count(stock);
    chime(t, stock, portrait);
  };
}

// A small bronze town bell sits within the depth of the end wall.
function bell(p, trim) {
  const bay = group(p, 0, bellFoot, z);
  const height = bellHead - bellFoot;
  reveal(bay, trim, 0, height / 2, 0, throat * 2, height, 0.188, 0.351);
  box(bay, dusk, 0, height / 2, -0.415, throat * 2, height, 0.09, 0.003, WOODGRAIN);
  slab(bay, 0x8e4833, 0, 0, -0.172, throat * 2 + 0.036, 0.062, 0.488, 0.068, WOODGRAIN);
  box(bay, trim, 0, height - 0.165, -0.059, 0.676, 0.076, 0.084, 0.008, WOODGRAIN);
  const cradle = joint(bay, -0.012, height - 0.16, -0.01);
  cradle.scale.set(0.834, 0.81, 0.834);
  cradle.name = 'Town bell';
  const bronze = 0xf9af3c;
  rod(cradle, iron, [0, 0, 0], [0, -0.179, 0], 0.038, FOLDED, 0.038, 10);
  lathe(
    cradle,
    bronze,
    0,
    0,
    0,
    [
      [0.008, -0.17],
      [0.07, -0.17],
      [0.119, -0.191],
      [0.146, -0.228],
      [0.157, -0.289],
      [0.172, -0.402],
      [0.196, -0.463],
      [0.248, -0.521],
      [0.252, -0.551],
      [0.236, -0.564],
      [0.202, -0.565],
      [0.163, -0.504],
      [0.129, -0.327],
      [0, -0.327],
    ].reverse(),
    GOLD,
    14,
  );
  drum(cradle, 0xffce68, 0, -0.516, 0, 0.246, 0.035, 0.246, GOLD, 16, 0.008);
  rod(cradle, bronze, [0, -0.447, 0], [0, -0.631, 0], 0.016, GOLD, 0.024, 10);
  drum(cradle, bronze, 0, -0.641, 0, 0.052, 0.069, 0.053, GOLD, 12, 0.019);
  // One damped swing when the balance rises, even for a whole batch.
  let previous,
    paid = -Infinity;
  return (t, stock, portrait) => {
    if (!portrait && stock > previous) paid = t;
    if (!portrait) previous = stock;
    const age = t - paid;
    const swing = age >= 0 && age < 3.8 ? 0.233 * Math.exp(-age * 1.22) * Math.sin(age * 8) : 0;
    cradle.rotation.z = 0.024 * Math.sin(t * 2.62) + swing;
    cradle.rotation.x = -0.058 + 0.29 * swing;
  };
}
