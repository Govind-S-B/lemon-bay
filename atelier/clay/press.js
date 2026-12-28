import { smooth } from '../../scenery/core.js';
import { group, rod, drum, WOOD, CANVAS, LEAF } from '../../game/objects/kit.js';
import { panels, mantle, pot, move, lime, date, honey, brass, lightwell } from '../../game/objects/kiln.js';
import { lemonade, lemon } from '../../game/objects/produce.js';
import { sweep, rings } from '../../game/objects/sculpt.js';

// The awning is laced between two bows. Cutting the front bow deeper
// than the rear keeps the counter visible from the high village camera.
function cloth(p) {
  const seams = [-1, -0.868, -0.671, 0.671, 0.868, 1];
  const spine = [
    [-1.38, 2.059, 0.94, 0.03, 0.677],
    [-1.299, 2.344, 0.973, 0.141, 0.88],
    [-1.07, 2.61, 0.976, 0.261, 0.968],
    [-0.75, 2.752, 1, 0.283, 1],
    [-0.329, 2.689, 1, 0.252, 1],
    [0.141, 2.501, 0.991, 0.246, 1],
    [0.497, 2.322, 0.982, 0.191, 1],
    [0.608, 2.214, 0.976, 0.161, 0.962],
    [0.637, 2.004, 0.976, 0.132, 0.911],
    [0.59, 1.973, 0.97, 0.132, 0.76],
    [0.541, 2.037, 0.962, 0.127, 0.66],
  ];
  for (let k = 0; k < seams.length - 1; ++k) {
    const left = seams[k],
      right = seams[k + 1];
    const n = k === 2 ? 24 : 5;
    const sheet = spine.map(([z, y, w, v, l], j) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const u = right + ((left - right) * i) / n,
          a = 1 - u * u;
        const crown = 0.194 * a - 0.046 * u;
        const pleat = Math.cos(8 * Math.PI * u);
        const rim = smooth(6, 8, j);
        return [
          u * w * 1.761,
          y + crown + 0.024 * pleat + 0.023 * rim * pleat,
          z + v * a + 0.014 * rim * pleat,
          l * (0.979 + 0.021 * pleat),
        ];
      }),
    );
    panels(p, k % 2 ? 0xffe8ac : 0xf0a418, sheet, CANVAS, 0.94, false);
  }
}

export function press(root) {
  const p = group(root, -0.066, 0, -0.071, 0.133);
  const stand = group(p, 0, 0, 0.069);
  mantle(stand, date, [
    [0.018, 1.457, 1.316, 0.769],
    [0.149, 1.556, 1.34, 0.741],
    [0.26, 1.552, 1.331, 0.768],
  ]);
  mantle(
    stand,
    0x286c62,
    [
      [0.222, 1.502, 1.296, 0.722, 0, 0, 0.776],
      [0.769, 1.586, 1.361, 0.916],
      [0.881, 1.548, 1.331, 0.824],
    ],
    { finish: WOOD },
  );
  mantle(
    stand,
    honey,
    [
      [0.762, 1.514, 1.319, 0.829, 0, 0, 0.694],
      [0.841, 1.687, 1.512, 0.921],
      [0.97, 1.679, 1.496, 0.92],
      [1.018, 1.607, 1.431, 0.906],
    ],
    { finish: WOOD },
  );
  const wall = group(p, 0, 0, -0.864);
  mantle(wall, lime, [
    [0.844, 1.513, 0.495, 0.324],
    [1.855, 1.414, 0.494, 0.272],
    [2.397, 1.367, 0.451, 0.272],
  ]);
  for (const side of [-1, 1]) {
    const x = side * 1.384;
    rod(p, date, [x, 0.889, 0.361], [x * 1.097, 2.301, 0.348], 0.106, WOOD, 0.081, 9);
    rod(p, honey, [x, 1.635, 0.35], [x * 1.047, 2.458, -0.309], 0.076, WOOD, 0.076, 8);
    rod(p, brass, [x * 1.01, 0.997, 0.36], [x * 1.016, 1.101, 0.36], 0.129, 0, 0.113, 10);
  }
  const hatch = lightwell(p, 1.481, 1.281, -0.829, 0.413, 0.664, Math.PI * 0.5);
  hatch.rotation.x = -0.086;
  cloth(p);
  const tray = group(p, -0.819, 1.02, 0.947, -0.122);
  mantle(
    tray,
    date,
    [
      [0, 0.526, 0.331, 0.283],
      [0.164, 0.625, 0.377, 0.302],
      [0.189, 0.613, 0.363, 0.283],
      [0.176, 0.529, 0.283, 0.239],
      [0.129, 0.508, 0.242, 0.238],
    ],
    { finish: WOOD },
  );
  for (let j = 0; j < 5; ++j) {
    const fruit = lemon(
      tray,
      0.305 * ((j % 3) - 1) + (j > 2 ? 0.159 : 0),
      0.255 + (j > 2 ? 0.138 : 0),
      0.154 * Math.sin(j * 2.53),
      0.354,
    );
    fruit.rotation.y = j * 1.895;
    fruit.rotation.x = 0.091 * j;
  }
  const arm = group(p, 0.572, 1.023, 0.206, 0.046);
  drum(arm, date, 0, 0.041, 0, 0.33, 0.094, 0.335, WOOD);
  rod(arm, honey, [0, 0, -0.234], [0, 0.939, -0.234], 0.069, WOOD, 0.061, 8);
  drum(arm, 0xe6941f, 0, 0.246, 0, 0.288, 0.322, 0.31, 0, 12);
  const press = move(arm, 'Fruit press', 0, 0.917, -0.234);
  rod(press, date, [0, 0, 0], [0.178, 0, 0.708], 0.063, WOOD, 0.071, 9);
  drum(press, lime, 0.047, -0.135, 0.247, 0.153, 0.249, 0.102);
  const cup = move(p, 'Lemonade', 0.351, 1.027, 1.143, 0.518);
  lemonade(cup, 0, 0, 0, 0.642);
  lemonade(p, 0.941, 1.023, 0.823, 0.477).rotation.y = 0.222;
  pot(p, 1.485, 0.006, 1.539, 0.548, 994, 0xffda42);
  const sign = move(p, 'Lemon', 0.027, 2.659, 0.93, 0.148);
  sign.rotation.x = -0.727;
  sign.scale.setScalar(0.762);
  rod(p, date, [0.02, 2.337, 0.539], [0.053, 2.647, 0.939], 0.069, WOOD, 0.051, 9);
  const back = group(sign);
  back.rotation.x = Math.PI * 0.5;
  mantle(
    back,
    0x345b41,
    [
      [-0.109, 0.713, 0.474, 0.397],
      [0.021, 0.742, 0.497, 0.426],
      [0.081, 0.698, 0.466, 0.39],
    ],
    { steps: 4, finish: 0 },
  );
  const emblem = group(sign, 0, -0.014, 0.104);
  emblem.rotation.z = 0.114;
  rings(
    emblem,
    0xffc320,
    [
      [-0.318, 0.032, 0.023],
      [-0.287, 0.246, 0.11],
      [-0.146, 0.416, 0.168],
      [0, 0.538, 0.176],
      [0.179, 0.401, 0.15],
      [0.27, 0.21, 0.063],
      [0.29, 0.021, 0.009],
    ],
    0,
    { steps: 1, segments: 14, shape: 0.866 },
  );
  for (let s of [-1, 1]) {
    const l = group(emblem, 0, 0.237, 0.042, 0);
    l.rotation.z = s > 0 ? -0.23 : 0.03;
    sweep(
      l,
      s > 0 ? 0x91af32 : 0x5f9733,
      [
        [0, 0, 0, 0.009, 0.007],
        [s * 0.169, 0.13, 0, 0.094, 0.05],
        [s * 0.341, 0.176, 0.003, 0.076, 0.039],
        [s * 0.431, 0.209, 0.009, 0.002, 0.001],
      ],
      LEAF,
      { sides: 7, steps: 2 },
    );
  }
  return (t, { phase, stock }) => {
    const squeeze = smooth(0.041, 0.387, phase) - smooth(0.432, 0.771, phase);
    press.rotation.x = 0.462 * squeeze;
    cup.scale.y = 0.68 + 0.247 * smooth(0.166, 0.781, phase) + 0.171 * stock;
    sign.rotation.z = 0.046 * Math.sin(2.304 * t) + 0.14;
  };
}
