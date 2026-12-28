import { group, joint, beam, rod, timber, LEAF } from '../../game/objects/kit.js';
import { bead, surface, tone } from '../../game/objects/sculpt.js';
import { random, TAU, smooth } from '../../scenery/core.js';
import { block, flags, herbs, flower, pier, tiles, sides, ochre, earth, nut, shell, lime } from '../../game/objects/coast.js';
import { berry, basket } from '../../game/objects/produce.js';

function leaf(p, x, y, z, a, size, tilt, c) {
  const q = group(p, x, y, z, a);
  q.scale.setScalar(size);
  q.rotation.order = 'YXZ';
  q.rotation.x = tilt;
  // Folded heart-shaped leaves with a high centre rib and a turned tip.
  surface(
    q,
    c,
    4,
    6,
    (u, v) => {
      const w = 2 * u - 1;
      const k = Math.max(0.013, Math.sin(v * Math.PI)) ** 0.65;
      const tip = smooth(0.611, 1, v);
      return [
        w * k * (0.531 + 0.159 * v),
        k * (0.512 - 0.24 * w * w) - 0.387 * tip,
        v * 1.36,
        tone((0.686 + 0.425 * smooth(0, 0.447, v)) * (0.931 + 0.069 * Math.abs(w))),
      ];
    },
    LEAF,
    false,
    true,
  );
}

function plant(p, x, y, z, size, seed, bloom) {
  const q = group(p, x, y, z, seed * 2.4);
  q.scale.setScalar(size);
  const rand = random(seed * 8191 + 107);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.401;
    const c = [0x406c29, 0x63932f, 0x518929, 0x7caa29][j % 4];
    // New growth stands erect at the back. Mature leaves at the edge
    // of the bed turn down, leaving room for the fruit in front.
    const front = smooth(0.18, 0.683, Math.cos(a + 2.4 * seed - 0.1));
    const tilt = 0.466 * front - (0.041 + 0.119 * j) * (1 - front);
    leaf(q, 0, 0.121, 0, a, rand(0.779, 1.09) * (1 - 0.034 * j), tilt, c);
  }
  if (bloom) {
    for (let i = 0; i < 2; i++) {
      const a = i * 2.43,
        pos = [Math.sin(a) * 0.504, rand(0.902, 1.239), Math.cos(a) * 0.5];
      rod(q, 0x527431, [0, 0, 0], pos, 0.024, LEAF, 0.017, 5);
      flower(q, ...pos, rand(0.149, 0.228)).rotation.x = rand(0.029, 0.84);
    }
  }
}

// Tilt ripe fruit over the lip of the bed. A few raised seeds on the
// lit cheeks are enough to read the shape without stippling every berry.
function ripe(p, x, y, z, size, tilt) {
  const fruit = berry(p, x, y, z, size);
  fruit.rotation.set(-0.218, 0.357, tilt);
  fruit.scale.y *= 1.079;
  for (const [a, h, r] of [
    [-0.7, 0.151, 0.424],
    [0.139, 0.12, 0.427],
    [1.054, 0.137, 0.427],
    [-0.257, -0.104, 0.379],
    [0.628, -0.121, 0.38],
  ]) {
    const seed = bead(fruit, 0xffcf62, r * Math.sin(a), h, r * Math.cos(a), 0.035, 0.059, 0.026, 0, 4);
    seed.rotation.y = a;
  }
}
function bed(p, x, y, z, w, d, seed, n) {
  const q = group(p, x, 0, z);
  block(q, seed === 1 ? lime : 0xc26942, 0, y * 0.5, 0, w, y, d, 0.104);
  block(q, 0x943c23, 0, y - 0.126, 0, w + 0.073, 0.072, d + 0.106, 0.031);
  block(q, 0xde8051, 0, y - 0.043, 0, w + 0.102, 0.117, d + 0.146, 0.052);
  block(q, earth, 0, y + 0.005, 0, w - 0.099, 0.064, d - 0.074, 0.04);
  const crop = joint(q, 0, y + 0.085, 0);
  const rand = random(seed * 273);
  for (let j = 0; j < n; j++) {
    const x = ((j + 0.5) * w) / n - w * 0.5;
    plant(q, x, y + 0.019, rand(-0.11, 0.046), rand(0.406, 0.492), seed * 3 + j, j % 2 === seed % 2);
    const z = d * 0.414;
    const fruitHeight = rand(0.084, 0.179);
    const fruitX = x - 0.092 + 0.026 * Math.sin(5 * seed + j * 1.97);
    ripe(crop, fruitX, fruitHeight, z, rand(0.443, 0.511), rand(-0.282, 0.371));
    rod(crop, 0x608132, [x, 0.119, 0.012], [fruitX, fruitHeight + 0.15, z - 0.042], 0.024, LEAF, 0.017, 5);
    if (j % 2 === 0) berry(crop, x + 0.213, rand(0.122, 0.226), z - 0.127, 0.292).rotation.x = -0.271;
  }
  return (phase) => {
    const v = smooth(0.07, 0.822, phase) * (1 - smooth(0.861, 0.986, phase));
    crop.scale.y = 0.779 + 0.269 * v;
    crop.position.y = y + 0.064 + 0.032 * v;
  };
}

function shade(p) {
  const frame = group(p, -0.268, 0, -1.226);
  for (const s of sides) {
    pier(frame, s * 1.231, 0.133, 2.367, 0.181);
    beam(frame, earth, [s * 1.229, 1.749, 0.119], [s * 0.611, 2.341, 0.132], 0.109);
    beam(frame, nut, [s * 1.231, 1.879, 0.116], [s * 1.23, 2.42, -0.412], 0.129);
  }
  timber(frame, nut, 0, 2.352, 0.137, 2.878, 0.17, 0.172);
  tiles(
    frame,
    0,
    2.861,
    -0.571,
    3.057,
    1.184,
    0.492,
    8,
    2,
    0,
    [0xbb4837, 0xc54c35, 0xd3583d, 0xcd5039, 0xd25c40],
  );
  timber(frame, earth, 0.987, 2.086, 0.05, 0.994, 0.117, 0.147);
  // Open slats behind the plants let light through the potting shed.
  for (let j = 0; j < 3; j++) timber(frame, ochre, 0, 1.24 + 0.291 * j, 0.073, 2.546, 0.107, 0.111);
  for (let j = 0; j < 4; j++) timber(frame, nut, -0.843 + 0.559 * j, 1.596, 0.006, 0.087, 1.303, 0.093, 0.017);
  // A narrow ladder for gathering from the upper bed.
  const ladder = group(p, 1.37, 0.034, -0.624, 0.103);
  ladder.rotation.x = -0.258;
  for (const s of sides) timber(ladder, ochre, 0.223 * s, 1.067, 0, 0.112, 2.216, 0.097);
  for (let j = 0; j < 6; j++)
    beam(ladder, 0xd19451, [-0.238, 0.221 + j * 0.335, 0], [0.237, 0.221 + j * 0.335, 0], 0.087);
}

function pick(p) {
  const b = basket(p, 0.973, 0.131, 0.863, 1.36, 0.514, true);
  const harvest = joint(b, 0, 0.349, 0);
  harvest.name = 'Strawberry harvest';
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    const fruit = berry(harvest, 0.314 * Math.sin(a), 0.132, 0.324 * Math.cos(a), 0.372);
    fruit.rotation.z = 0.383 * Math.sin(a);
  }
  berry(harvest, 0, 0.266, 0, 0.61, true).rotation.z = -0.264;
  return (stock, phase) => {
    const picked = Math.min(1, stock + 0.25 * smooth(0.761, 0.959, phase));
    harvest.visible = picked > 0.001;
    const fill = smooth(0, 0.154, picked);
    harvest.position.y = 0.07 + 0.259 * fill + 0.031 * picked;
    harvest.scale.x = harvest.scale.z = 0.748 + 0.216 * fill;
    harvest.scale.y = harvest.visible ? 0.787 + 0.232 * picked : 0.059;
  };
}

export function farm(root) {
  shade(root);
  const beds = [
    bed(root, -0.284, 1.115, -0.723, 2.764, 0.918, 1, 4),
    bed(root, -0.564, 0.757, 0.132, 2.177, 0.775, 2, 3),
    bed(root, -0.814, 0.389, 0.993, 1.671, 0.755, 3, 2),
  ];
  flags(root, [
    [1.097, 0.732, 1.49, 1.086, 0.084],
    [0.217, 1.537, 1.038, 0.45, -0.047],
    [1.12, 1.479, 0.609, 0.481, 0.137],
    [1.274, -0.319, 0.99, 0.842, 0.144],
  ]);
  herbs(root, -1.458, 0.012, 1.396, 0.357, 0, 7);
  herbs(root, 1.561, 0.015, -0.568, 0.334, shell, 1);
  const store = pick(root);
  return (t, { phase, stock }) => {
    beds.forEach((grow) => grow(phase));
    store(stock, phase);
  };
}
