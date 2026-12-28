import { smooth } from '../../scenery/core.js';
import { group, timber, rod, WOOD, LAMP } from '../../game/objects/kit.js';
import { smoke, glow } from '../../game/objects/effects.js';
import { sweep } from '../../game/objects/sculpt.js';
import { loaf } from '../../game/objects/produce.js';
import {
  mantle,
  portal,
  move,
  paving,
  pot,
  lightwell,
  rust,
  soil,
  lime,
  date,
  honey,
  marl,
} from '../../game/objects/kiln.js';

// A communal bread oven built out of river clay. Its shoulder gathers
// into the tall off-centre flue in one unbroken pull.
export function bakery(root) {
  const shop = group(root, -0.061, 0, -0.178, 0.16);
  const body = group(shop, -0.063, 0, -0.43);
  mantle(body, 0xb18265, [
    [-0.018, 1.655, 1.111, 0.592, 0, 0, 0.61],
    [0.247, 1.671, 1.114, 0.619],
    [0.358, 1.595, 1.085, 0.631],
    [0.414, 1.551, 1.063, 0.623],
  ]);
  mantle(body, lime, [
    [0.312, 1.558, 0.814, 0.427, 0, -0.253],
    [0.548, 1.593, 0.784, 0.422, 0, -0.283],
    [1.306, 1.52, 0.725, 0.366, 0.008, -0.23],
    [1.598, 1.497, 0.735, 0.383, 0, -0.22],
    [1.826, 1.407, 0.73, 0.489, 0, -0.208],
    [2.062, 1.193, 0.81, 0.604, -0.084, 0.057],
  ]);
  const hood = [
    [1.492, 1.489, 0.983, 0.557, 0.021, 0.081, 0.56],
    [1.604, 1.628, 1.109, 0.606, 0, 0.11, 0.909],
    [1.773, 1.601, 1.078, 0.634, -0.03, 0.102],
    [2.074, 1.426, 1.014, 0.646, -0.05, 0.133],
    [2.358, 1.125, 0.878, 0.666, -0.124, 0.088],
    [2.585, 0.81, 0.696, 0.576, -0.26, 0.067],
    [2.789, 0.531, 0.518, 0.421, -0.411, 0.035],
    [2.976, 0.411, 0.424, 0.274, -0.47, 0.014],
    [3.484, 0.348, 0.369, 0.208, -0.465, -0.012],
    [3.558, 0.401, 0.421, 0.202, -0.458, -0.031],
  ];
  const fold = ([x, y, z, l], i, u, v) => [
    x,
    y +
      (0.108 * u - 0.069 * u * u + 0.078 * v + 0.145 * Math.max(v, 0) ** 2 * (1 - u * u)) *
        Math.min(1, (9 - i) * 0.23),
    z,
    l,
  ];
  mantle(body, 0xc75a34, hood, {
    roll: 0.729,
    bend: fold,
    flutes: [0.003, 0.012, 0.046, 0.033, 0.011],
    open: true,
  });
  mantle(
    body,
    0x973e2c,
    [
      [1.442, 1.436, 0.789, 0.427, 0, -0.031, 0.67],
      [1.439, 1.546, 0.997, 0.586, 0, 0.084, 0.922],
      [1.577, 1.617, 1.109, 0.591, 0, 0.103],
      [1.62, 1.622, 1.12, 0.596, 0, 0.103],
    ],
    { roll: 0.62, bend: fold, open: true },
  );
  const top = group(body, -0.454, 0, -0.029);
  mantle(
    top,
    0xe49a52,
    [
      [3.195, 0.399, 0.403, 0.244, 0, -0.021, 0.821],
      [3.22, 0.423, 0.43, 0.239],
      [3.294, 0.417, 0.43, 0.228],
      [3.318, 0.364, 0.396, 0.213],
    ],
    { roll: 0.638, open: true },
  );
  mantle(
    top,
    0x9f3f31,
    [
      [3.439, 0.335, 0.356, 0.154],
      [3.517, 0.477, 0.511, 0.244],
      [3.678, 0.462, 0.488, 0.212],
      [3.728, 0.401, 0.422, 0.201],
      [3.728, 0.274, 0.29, 0.121],
      [3.54, 0.279, 0.293, 0.134, 0, 0, 0.266],
    ],
    { open: true, roll: 0.53 },
  );
  mantle(top, 0x382932, [
    [3.43, 0.311, 0.325, 0.141],
    [3.566, 0.302, 0.31, 0.134],
  ]);
  const haze = smoke(top, 0, 3.703, 0, 0.69);
  const oven = group(shop, -0.251, 0.626, 0.624);
  portal(oven, 0xe2a565, [
    [-0.722, 2.08, 1.64, [1.02, 1.261], -0.254, 0.71],
    [0.192, 2.121, 1.595, [1.02, 1.21], -0.203, 0.873],
    [0.302, 2.069, 1.53, [0.978, 1.178], -0.157],
    [0.35, 1.836, 1.362, [0.918, 1.109], -0.093],
    [0.28, 1.705, 1.278, [0.85, 0.965], -0.042, 0.717],
  ]);
  portal(oven, rust, [
    [0.271, 1.796, 1.32, [0.859, 0.99], -0.093],
    [0.317, 1.712, 1.239, [0.843, 0.971], -0.041],
    [0.269, 1.587, 1.149, [0.78, 0.764], -0.026, 0.7],
    [-0.469, 1.531, 1.177, [0.731, 0.761], -0.019, 0.39],
  ]);
  portal(
    oven,
    0x522124,
    [
      [-0.451, 1.632, 1.197, [0.786, 0.796], -0.019],
      [-0.448, 0.007, 0.007, 0.001, 0.39],
    ],
    0,
    0.12,
  );
  const hearth = group(shop, -0.251, 0, 1.024);
  mantle(hearth, marl, [
    [0.002, 1.046, 0.53, 0.321, 0, -0.066, 0.65],
    [0.522, 0.961, 0.43, 0.239, 0, -0.06],
  ]);
  mantle(hearth, 0x654039, [
    [0.479, 1.109, 0.665, 0.254, 0, -0.116],
    [0.586, 1.136, 0.665, 0.231, 0, -0.116],
    [0.635, 1.079, 0.626, 0.232, 0, -0.126],
  ]);
  const blaze = move(oven, 'Embers', 0, 0.039, -0.309);
  for (let i = 0; i < 7; ++i) {
    const x = (i - 3) * 0.196,
      h = [0.222, 0.409, 0.242, 0.511, 0.159, 0.379, 0.208][i];
    const flame = sweep(
      blaze,
      0xff8721,
      [
        [x, 0, 0.04, 0.137, 0.044],
        [x + 0.016, h * 0.417, 0.034, 0.113, 0.035],
        [x - 0.035, h * 0.689, 0.041, 0.059, 0.033],
        [x + 0.046, h, 0.051, 0.001, 0.001],
      ],
      LAMP,
      { steps: 3, sides: 7 },
    );
    const { position, color } = flame.userData.shape.attributes;
    for (let k = 0; k < position.count; k++) {
      const v = position.getY(k) / h;
      color.setXYZ(k, 1.09 - 0.4 * v * v, 1.28 - 1.097 * v, 0.883 - 0.72 * v);
    }
  }
  const firelight = glow(oven, 0.046, 0.34, 0.076, 2.435);
  const peel = move(oven, 'Bread peel', 0, 0.079, 0.069);
  mantle(
    peel,
    0xb17846,
    [
      [-0.062, 0.631, 0.377, 0.276],
      [0.003, 0.63, 0.373, 0.285],
    ],
    { finish: WOOD },
  );
  timber(peel, date, 0, -0.04, 0.368, 0.145, 0.087, 0.361, 0.03);
  const rise = move(peel, 'Baking loaf');
  loaf(rise, 0, 0.009, 0, 0.936, true).rotation.y = -0.113;
  const wood = group(hearth, -0.088, 0.196, 0.478);
  portal(wood, soil, [
    [-0.152, 1.357, 0.35, 0.17, -0.135],
    [0.016, 1.365, 0.358, 0.17, -0.135],
    [0.024, 0.01, 0.01, 0.002, 0, 0.36],
  ]);
  for (let i = -2; i <= 2; ++i) {
    const x = i * 0.243;
    rod(wood, date, [x, 0, -0.44], [x, 0.026, 0.079 - 0.01 * i * i], 0.118, WOOD, 0.119, 8);
    rod(wood, honey, [x, 0.026, 0.077 - 0.01 * i * i], [x, 0.026, 0.109 - 0.01 * i * i], 0.11, WOOD, 0.097, 8);
  }
  lightwell(shop, 1.547, 0.553, -0.657, 0.657, 0.708, Math.PI * 0.5, true);
  const board = group(shop, 1.197, 0, 0.648, -0.08);
  mantle(
    board,
    date,
    [
      [0.011, 0.392, 0.457, 0.224],
      [0.649, 0.34, 0.426, 0.127],
    ],
    { finish: WOOD },
  );
  paving(board, 0, 0, 0.921, 1.004, 0.117, 0, honey, 0.591);
  for (let i = 0; i < 2; ++i) {
    const bread = loaf(board, (i - 0.5) * 0.39, 0.723, 0.069 * i - 0.053, 0.682);
    bread.rotation.y = 1.319 + 0.054 * i;
    bread.rotation.x = -0.079;
  }
  pot(shop, -1.501, 0, 0.914, 0.536, 311, 0xffdfa4);
  return (t, { phase }) => {
    haze(t);
    const hot = 1 + 0.086 * Math.sin(7 * t) + 0.059 * Math.sin(13 * t);
    blaze.scale.y = hot * (0.953 - 0.112 * smooth(0.49, 0.856, phase));
    firelight(0.647 * hot);
    const out = smooth(0.512, 0.75, phase) - smooth(0.871, 0.996, phase);
    peel.position.z = 0.047 + out * 0.869;
    const baked = smooth(0.045, 0.683, phase) * (1 - smooth(0.803, 0.883, phase));
    blaze.position.z = -0.321 + 0.369 * smooth(0.041, 0.664, out);
    rise.visible = baked > 0.01;
    rise.scale.setScalar(0.001 + 0.999 * baked);
    rise.scale.y *= 0.62 + 0.38 * baked;
  };
}
