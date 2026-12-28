import {
  group,
  joint,
  rod,
  drum,
  beam,
  ball,
  WOOD,
  CANVAS,
  METAL,
  GOLD,
  LEAF,
} from '../../game/objects/kit.js';
import {
  form,
  block,
  pier,
  herbs,
  flags,
  sides,
  lime,
  earth,
  nut,
  ochre,
  clay,
  iron,
} from '../../game/objects/coast.js';
import { surface, sweep, tone } from '../../game/objects/sculpt.js';
import { lemon, lemonade } from '../../game/objects/produce.js';
import { smooth, TAU, random } from '../../scenery/core.js';

function citrus(p) {
  const tree = group(p, 1.039, 0, -1.046);
  form(
    tree,
    clay,
    0,
    0,
    0,
    [
      [-0.015, 0.363, 0.37],
      [0.127, 0.41, 0.41],
      [0.514, 0.471, 0.471],
      [0.561, 0.52, 0.52],
      [0.683, 0.534, 0.534],
      [0.725, 0.48, 0.48],
      [0.725, 0.413, 0.413],
      [0.528, 0.386, 0.386, 0.386, 0, 0.43],
      [0.515, 0.001, 0.001],
    ],
    0.948,
    0,
    14,
  );
  sweep(
    tree,
    nut,
    [
      [-0.078, 0.43, 0, 0.153],
      [-0.112, 1.102, 0.083, 0.118],
      [0.046, 1.691, 0.132, 0.087],
      [0.215, 2.074, 0.015, 0.059],
      [0.156, 2.53, 0.035, 0.034],
    ],
    WOOD,
    { sides: 8, steps: 2, shape: 0.68 },
  );
  for (const s of sides)
    rod(tree, nut, [0.028, 1.632, 0.135], [s * 0.374, 2.176, s * 0.317], 0.08, WOOD, 0.04, 8);
  const leaves = joint(tree, 0, 1.806, 0);
  const rand = random(710);
  for (const [x, y, z, w, h, c] of [
    [-0.407, 0.477, -0.123, 0.466, 0.49, 0x437729],
    [0.297, 0.422, 0.281, 0.496, 0.416, 0x548524],
    [-0.143, 0.575, 0.32, 0.442, 0.46, 0x679622],
    [0.205, 0.814, -0.107, 0.573, 0.582, 0x719923],
  ]) {
    const q = form(
      leaves,
      c,
      x,
      y,
      z,
      [
        [-h, 0.047, 0.047, 0.047, 0, 0.613],
        [-h * 0.74, w * 0.83, w * 0.723, w * 0.744, 0, 0.8],
        [-h * 0.242, w * 0.98, w, w, 0, 0.925],
        [h * 0.492, w * 0.928, w * 0.862, w * 0.953, 0.017],
        [h * 0.873, w * 0.631, w * 0.55, w * 0.528, -0.017, 1.06],
        [h, 0.016, 0.016, 0.012, 0, 1.126],
      ],
      0.669,
      LEAF,
      12,
    );
    for (let k = 0; k < 24; k++) {
      const leaf = group(q, 0, 0, 0, 2.4 * k);
      const a = rand(0.17, 1.873);
      const start = Math.sin(a) * w * 1.079,
        high = Math.cos(a) * h * 1.044;
      const length = rand(0.203, 0.3);
      const l = ball(
        leaf,
        k % 3 === 1 ? 0x81a82b : c,
        0,
        high,
        start,
        length * 0.397,
        0.068,
        length * 0.73,
        LEAF,
        0,
      );
      l.rotation.x = a * 0.847;
    }
  }
  for (const [x, y, z] of [
    [0.689, 0.666, 0.428],
    [0.238, 0.706, 0.768],
    [-0.152, 0.629, 0.444],
    [0.437, 1.219, 0.217],
    [0.677, 0.783, -0.137],
  ]) {
    const fruit = lemon(leaves, x, y, z, 0.304);
    fruit.rotation.z = rand(-1.267, 0.821);
    fruit.rotation.y = rand(-0.33, 0.67);
  }
  return (t) => {
    leaves.rotation.z = 0.029 * Math.cos(t * 1.81) + 0.013 * Math.sin(t * 3.42);
    leaves.rotation.x = 0.017 * Math.sin(1.534 * t);
  };
}

// Broad saffron sail, bleached at the ridge and held at four points.
// Sewn side panels roll down over the leading lath.
function sail(p) {
  const roof = group(p, -0.322, 0, -0.417, 0.029);
  const w = 3.096,
    d = 1.92;
  for (const side of sides) {
    const x = side * (w * 0.5 - 0.231);
    pier(roof, x, -0.711, 2.587, 0.166, -side * 0.027);
    const upright = x + 0.143;
    beam(roof, nut, [upright, 0, 0.998], [upright, 2.097, 0.884], 0.132, 0.145);
    beam(roof, ochre, [upright, 1.714, 0.908], [upright - 0.423 * side, 2.083, 0.893], 0.087);
    beam(roof, nut, [upright, 1.729, 0.919], [upright, 2.161, 0.371], 0.098);
    beam(roof, nut, [x, 1.752, -0.694], [x, 2.163, 0.449], 0.113, 0.152);
    beam(roof, ochre, [x, 2.161, 0.428], [x, 2.074, 0.901], 0.154, 0.139);
    beam(roof, earth, [x, 2.547, -0.883], [x, 2.109, 0.913], 0.099, 0.096);
  }
  for (const s of sides) {
    rod(
      roof,
      earth,
      [-w * 0.5, s === 1 ? 2.082 : 2.534, s * d * 0.457],
      [w * 0.5, s === 1 ? 2.082 : 2.534, s * d * 0.457],
      0.064,
      WOOD,
      0.064,
      8,
    );
  }
  const header = joint(roof, 0, 2.268, d * 0.5);
  const sections = [0, 0.033, 0.043, 0.171, 0.185, 0.815, 0.829, 0.957, 0.967, 1];
  for (let j = 0; j < sections.length - 1; j++) {
    const a = sections[j],
      b = sections[j + 1];
    const c =
      j === 4
        ? 0xf9b323
        : j === 0 || j === 8
          ? 0xe5961b
          : j === 1 || j === 7
            ? 0xd8731a
            : j === 3 || j === 5
              ? 0xeb8d18
              : 0xffe9b7;
    const cols = Math.ceil((b - a) * 30);
    const drape = (u, v) => {
      const f = a + (b - a) * u,
        dx = 2 * f - 1;
      return [
        dx * w * 0.5,
        -0.078 * (1 - dx * dx) + 0.022 * Math.sin(f * 16 + 2 * v) - 0.014 * Math.cos(f * 39 + 0.4 * v) - 0.018,
        0,
      ];
    };
    surface(
      roof,
      c,
      cols,
      11,
      (u, v) => {
        const [x, dy] = drape(u, v);
        const dip = 0.107 * Math.sin(Math.PI * v);
        return [x, 2.735 - 0.426 * v + dy + dip, d * (v - 0.5), tone(0.913 + 0.116 * Math.sin(v * Math.PI))];
      },
      CANVAS,
      false,
      true,
    );
    surface(
      header,
      c,
      cols,
      5,
      (u, v) => {
        const [x, dy] = drape(u, 1);
        const ripple = Math.cos((a + (b - a) * u) * Math.PI * 5) * 0.023;
        return [
          x,
          0.042 + dy - v * (0.248 + ripple),
          0.023 * Math.sin(v * Math.PI) + ripple * v,
          tone(0.897 + 0.099 * v),
        ];
      },
      CANVAS,
      false,
      true,
    );
  }
  return (t) => {
    header.rotation.x = 0.129 + 0.103 * Math.sin(t * 2.63) + 0.058 * Math.cos(t * 4.27);
  };
}

function squeeze(p) {
  const juicer = group(p, -0.127, 1.038, 0.962, 0.487);
  const paint = 0x22706a;
  block(juicer, paint, 0, 0.063, 0.024, 0.571, 0.106, 0.741, 0.045);
  rod(juicer, iron, [0, 0.023, -0.187], [0, 0.824, -0.187], 0.079, METAL, 0.066, 10);
  drum(juicer, lime, 0, 0.218, 0.088, 0.168, 0.193, 0.229, 0, 12);
  drum(juicer, paint, 0, 0.349, 0.089, 0.229, 0.085, 0.256, 0, 12);
  drum(juicer, 0xffcd23, 0, 0.433, 0.087, 0.187, 0.106, 0.107, 0, 10);
  const lever = joint(juicer, 0, 0.824, -0.187);
  rod(lever, iron, [0, 0, 0], [0, 0.108, 0.617], 0.041, METAL, 0.041, 8);
  rod(lever, nut, [0, 0.099, 0.519], [0, 0.142, 0.773], 0.07, WOOD, 0.074, 10);
  rod(juicer, 0xc88433, [-0.128, 0.822, -0.187], [0.128, 0.822, -0.187], 0.084, GOLD, 0.076, 9);
  const lid = joint(juicer, 0, 0.678, 0.089);
  drum(lid, paint, 0, 0, 0, 0.217, 0.123, 0.134, 0, 12);
  rod(lid, iron, [0, 0, 0], [0, 0.207, 0], 0.046, METAL, 0.045, 8);
  return (phase) => {
    const push = smooth(0.154, 0.37, phase) * (1 - smooth(0.576, 0.764, phase));
    lever.rotation.x = -0.245 + push * 0.84;
    lid.position.y = 0.824 + 0.276 * Math.tan(0.173 - lever.rotation.x) - 0.202;
  };
}

export function press(root) {
  const flutter = sail(root);
  const sway = citrus(root);
  // Rounded end bar. The fruit, press and finished cup run left to
  // right along the route of the server's hands.
  const bar = group(root, 0.012, 0, 1.081, -0.073);
  block(bar, earth, 0, 0.159, 0, 3.056, 0.286, 0.829, 0.075, WOOD);
  block(bar, 0x287971, 0, 0.546, 0, 3.131, 0.716, 0.881, 0.084, WOOD);
  block(bar, earth, 0, 0.862, 0, 3.24, 0.145, 0.98, 0.067, WOOD);
  block(bar, 0xdca057, 0, 0.977, 0, 3.337, 0.161, 1.089, 0.064, WOOD);
  const squeezeLemon = squeeze(root);
  const bowl = group(bar, -1.016, 1.04, 0.013, 0.271);
  form(
    bowl,
    lime,
    0,
    0,
    0,
    [
      [0.008, 0.186, 0.186],
      [0.029, 0.273, 0.273],
      [0.14, 0.397, 0.397],
      [0.32, 0.451, 0.451],
      [0.344, 0.436, 0.436],
      [0.343, 0.389, 0.389],
      [0.216, 0.308, 0.308],
      [0.05, 0.001, 0.001],
    ],
    0.967,
    0,
    14,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 3;
    const fruit = lemon(
      bowl,
      i === 3 ? 0 : Math.sin(a) * 0.231,
      i === 3 ? 0.536 : 0.334,
      i === 3 ? 0 : Math.cos(a) * 0.23,
      0.381,
    );
    fruit.rotation.y = a + 0.27;
    fruit.rotation.z = 0.31 - i * 0.146;
  }
  const drink = joint(bar, 0.86, 1.061, 0.048, 0.318);
  lemonade(drink, 0, 0, 0, 0.856);
  flags(root, [
    [-0.683, -0.268, 1.402, 1.186, 0.041],
    [0.702, 0.013, 1.09, 0.868, 0.048],
    [0.837, 1.74, 0.914, 0.367, 0.012],
    [-0.01, 1.712, 0.721, 0.317, -0.082],
  ]);
  herbs(root, -1.417, 0.014, 0.03, 0.474, lime, 2);
  herbs(root, 1.373, 0.012, -0.318, 0.394, 0, 3);
  return (t, { phase, stock }) => {
    flutter(t);
    sway(t);
    squeezeLemon(phase);
    const serve = smooth(0.641, 0.884, phase) * (1 - smooth(0.921, 1, phase));
    drink.position.y = 1.061 + 0.077 * serve;
    drink.rotation.y = 0.318 + 0.188 * serve;
    drink.scale.setScalar(0.904 + 0.114 * stock);
  };
}
