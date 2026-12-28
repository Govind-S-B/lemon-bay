// A timber bakehouse with a firebrick oven built into its gable.
import { boardWidth as board, staves, foldedRoof, flagstone } from './cladding.js';
import { group, joint, box, beam, rod, lathe, relief, LAMP } from './kit.js';
import { sweep } from './sculpt.js';
import {
  roofColors,
  zinc,
  pine,
  spruce,
  shell,
  bark,
  dusk,
  WOODGRAIN,
  FOLDED,
  LIT,
  WHITEWASH,
} from './timberline.js';
import { glow, smoke } from './effects.js';
import { loaf } from './produce.js';
import { smooth } from '../../scenery/core.js';

const peak = -0.483,
  high = 2.58,
  iron = 0x606371,
  ash = 0x838994,
  oak = 0xad6943;
const left = peak - 5 * board,
  jamb = peak + 5 * board;
const post = jamb + 4 * board,
  right = post + 2 * board;
const short = 0.766,
  long = 0.409;
const pitch = (x) => high - Math.abs(x - peak) * (x < peak ? short : long);
const ovenY = 0.63,
  spring = 0.362;
function vault(u, r) {
  const a = Math.PI * u;
  return [Math.cos(a) * (0.603 + r), spring + (0.416 + r) * Math.sin(a)];
}

const pineWash = [0xedcea4, 0xe9c89e, 0xf3d7b2, 0xe9c59a, 0xf0cea2, 0xeaccaa];
const back = -1.185,
  front = 0.438;
function walls(p) {
  // The plaster follows the arch. Timber stops short of the hot firebrick.
  const crown = (x) => ovenY + spring + 0.658 * Math.sqrt(1 - ((x - peak) / (5 * board)) ** 2);
  const top = (x) => pitch(x) - 0.056;
  const bore = Array.from({ length: 23 }, (_, k) => {
    const [x, y] = vault(1 - k / 22, 0.048);
    return [peak + x, ovenY + y];
  });
  const lintel = [
    [left + 0.038, 0.061],
    [peak - 0.651, 0.061],
    ...bore,
    [peak + 0.651, 0.061],
    [jamb - 0.022, 0.061],
    [jamb - 0.022, top(jamb) - 0.018],
    [peak, high - 0.076],
    [left + 0.038, top(left)],
  ];
  relief(p, 0xd3b89c, 0, 0, -0.375, lintel, 1.555, 0.012, WHITEWASH);
  box(p, 0xba9f84, peak, 0.354, -0.372, 1.558, 0.606, 1.567, 0.013, WHITEWASH);
  // The lintel returns over a deep, pine-lined passage.
  function infill(a, b, y, end) {
    relief(
      p,
      bark,
      0,
      0,
      (back + end) / 2,
      [
        [a, y],
        [b, y],
        [b, top(b) - 0.012],
        [a, top(a) - 0.012],
      ],
      end - back - 0.064,
      0.008,
      WOODGRAIN,
    );
  }
  infill(jamb - 0.026, post + 0.008, 0.064, -0.327);
  infill(jamb - 0.007, post + 0.008, 1.594, front);
  infill(post + 0.003, right - 0.037, 0.067, front);
  for (const z of [front - 0.023, back + 0.023]) {
    const face = z > 0;
    staves(p, pineWash, left, peak, z, face ? crown : 0.12, top, 5);
    staves(p, pineWash, peak, jamb, z, face ? crown : 0.12, top, 5);
    staves(p, pineWash, jamb, post, z, face ? 1.638 : 0.12, top, 4);
    staves(p, pineWash, post, right, z, 0.12, top, 2);
  }
  for (const x of [left + 0.024, right - 0.024]) {
    const wall = group(p, x, 0, 0, Math.PI / 2);
    staves(wall, pineWash, -front + 0.047, -back - 0.047, 0, 0.12, top(x), 9);
  }
  box(p, oak, (jamb + post) / 2, 1.603, front - 0.072, post - jamb, 0.078, 0.145, 0.009, WOODGRAIN);
  box(p, shell, 0.039, 0.053, -0.382, 2.817, 0.151, 1.63, 0.016, WHITEWASH);
}

function roof(p) {
  const a = left - 0.033,
    b = right + 0.031;
  foldedRoof(
    p,
    roofColors.terracotta,
    [a, pitch(a)],
    [peak, high],
    [b, pitch(b)],
    back - 0.079,
    front + 0.053,
    5,
  );
}

function arch(kiln) {
  const colors = [0xca6646, 0xb94e37, 0xc35939, 0xb9583d, 0xd5744c];
  const blocks = 11;
  const outline = (a, b, r1, r2) => [vault(a, r1), vault(a, r2), vault(b, r2), vault(b, r1)];
  // Tapered voussoirs bear on the springers. The return is deep enough
  // to read the thickness of the fireclay at the mouth.
  for (let j = 0; j < blocks; j++) {
    const a = j / blocks,
      b = (j + 1) / blocks;
    const stone = outline(a + 0.006, b - 0.006, 0.004, 0.149);
    relief(kiln, colors[(j * 3 + 2) % 5], 0, 0, 0.41, stone, 0.188, 0.006, WHITEWASH);
  }
  const lining = Array.from({ length: blocks + 1 }, (_, i) => vault(i / blocks, 0));
  for (let i = blocks; i >= 0; i--) lining.push(vault(i / blocks, 0.088));
  relief(kiln, 0x722e1b, 0, 0, -0.09, lining, 0.822, 0, LIT);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++)
      box(
        kiln,
        colors[j + (s > 0 ? 2 : 0)],
        s * 0.679,
        0.146 + j * 0.143,
        0.409,
        0.157,
        0.1418,
        0.201,
        0.009,
        WHITEWASH,
      );
  }
}

function landing(p) {
  flagstone(p, 0xbcae9c, 0.083, [
    [-1.313, 0.423],
    [-0.536, 0.406],
    [-0.502, 1.013],
    [-0.587, 1.166],
    [-1.26, 1.144],
    [-1.344, 1.054],
  ]);
  flagstone(p, 0xc9b9a3, 0.102, [
    [-0.519, 0.418],
    [0.312, 0.424],
    [0.278, 1.284],
    [0.163, 1.384],
    [-0.493, 1.326],
    [-0.555, 1.151],
    [-0.475, 1.018],
  ]);
  flagstone(p, 0xbcb2a4, 0.116, [
    [0.339, 0.417],
    [1.309, 0.411],
    [1.339, 1.121],
    [1.196, 1.267],
    [0.306, 1.275],
  ]);
  flagstone(p, 0xb5a797, 0.067, [
    [0.374, 1.306],
    [1.17, 1.295],
    [1.233, 1.494],
    [1.129, 1.625],
    [0.411, 1.594],
    [0.329, 1.547],
  ]);
}

function entry(p) {
  const q = group(p, (post + jamb) / 2, 0.118, -0.074);
  const w = 0.712,
    h = 1.469;
  glow(q, 0.042, 0.487, 0.704, 1.17)(0.198);
  // A recessed sliding door leaves a narrow view into the warm room.
  // The iron pull sits on the leading stile with its feet in the oak.
  box(q, dusk, 0, h / 2, -0.224, w + 0.134, h + 0.036, 0.072, 0.008, WOODGRAIN);
  for (let j = 0; j < 8; j++) {
    const color = [0x8b4628, 0xb7642f, 0xe08a40, 0xffb357, 0xffbc69, 0xffbf6a, 0xffb557, 0xf8a857][j];
    box(q, color, 0, 0.116 + 0.177 * j, -0.157, w, 0.176, 0.048, 0.004, LIT);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const color = [0xffc067, 0xffb35f, 0xf8ab5c, 0xd18444, 0xac5423][i];
      box(q, color, side * 0.335, h / 2, 0.316 - i * 0.105, 0.055, h, 0.104, 0.005, LIT);
    }
    box(q, oak, side * 0.327, h / 2, 0.412, 0.062, h, 0.089, 0.006, WOODGRAIN);
  }
  box(q, oak, 0, h - 0.041, 0.154, w + 0.011, 0.089, 0.623, 0.007, WOODGRAIN);
  for (let j = 0; j < 5; j++) {
    box(q, j % 2 ? spruce : pine, 0, 0.017, 0.414 - 0.121 * j, w, 0.038, 0.119, 0.005, WOODGRAIN);
  }
  const slider = group(q, 0.052, 0.039, 0.347);
  for (let i = 0; i < 2; i++)
    box(
      slider,
      i % 2 ? 0x995130 : 0xa7653f,
      (i + 0.5) * board,
      0.691,
      0,
      board - 0.005,
      1.38,
      0.073,
      0.005,
      WOODGRAIN,
    );
  box(slider, 0x53362a, 0, 0.69, 0, 0.032, 1.38, 0.079, 0.004, WOODGRAIN);
  box(slider, 0xc4894a, 0.072, 0.682, 0.083, 0.026, 0.313, 0.028, 0.004, FOLDED);
  for (const y of [0.538, 0.826]) box(slider, 0xc4894a, 0.072, y, 0.053, 0.026, 0.023, 0.067, 0.004, FOLDED);
}

function furnace(p) {
  const kiln = group(p, peak, ovenY, 0);
  arch(kiln);
  const w = 1.37,
    h = 0.883;
  box(kiln, 0x5c2316, 0, h / 2, -0.471, w + 0.023, h, 0.059, 0.008, LIT);
  box(kiln, 0x3f2923, 0, 0.035, 0, w, 0.073, 0.985, 0.007, WHITEWASH);
  for (const s of [-1, 1]) {
    box(kiln, 0x582e21, s * 0.659, 0.177, -0.062, 0.115, 0.379, 0.818, 0.006, LIT);
  }
  box(kiln, 0xb8977d, 0, 0.036, 0.562, 1.546, 0.083, 0.767, 0.011, WHITEWASH);
  box(kiln, iron, 0, -0.002, 0.616, 1.531, 0.049, 0.632, 0.009, FOLDED);
  // Two shallow iron brackets take the load off the sill. A shorter
  // pair of tongues slides along the guides to receive the bread peel.
  const carriage = joint(kiln);
  for (const s of [-1, 1]) {
    const x = s * 0.454;
    box(kiln, iron, x, -0.176, 0.479, 0.062, 0.338, 0.068, 0.006, FOLDED);
    beam(kiln, iron, [x, -0.302, 0.488], [x, -0.046, 0.871], 0.053, 0.049, FOLDED, 0.005);
    box(kiln, iron, x, -0.044, 0.691, 0.069, 0.048, 0.477, 0.005, FOLDED);
    box(kiln, iron, s * 0.326, 0.085, 0.669, 0.076, 0.031, 0.544, 0.005, FOLDED);
    box(carriage, ash, s * 0.326, 0.1, 0.621, 0.052, 0.035, 0.552, 0.004, FOLDED);
  }
  box(carriage, iron, 0, 0.077, 0.892, 0.706, 0.068, 0.053, 0.005, FOLDED);
  const ember = joint(kiln, 0, 0.08, 0.286);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = side * (0.374 + j * 0.047),
        z = j * 0.021;
      const h = 0.081 + 0.167 * Math.abs(Math.sin(j + side * 1.712));
      const flame = sweep(
        ember,
        0xff9224,
        [
          [x, 0, z, 0.046, 0.037],
          [x - side * 0.012, h * 0.41, z, 0.038, 0.038],
          [x + side * 0.009, h * 0.793, z - 0.014, 0.017, 0.021],
          [x - side * 0.018, h, z - 0.032, 0.001, 0.001],
        ],
        LAMP,
        { steps: 2, sides: 6 },
      );
      const { color, position } = flame.userData.shape.attributes;
      for (let i = 0; i < color.count; i++) {
        const hot = (0.804 + j * 0.064) * (1 - smooth(0.31, 1, position.getY(i) / h));
        color.setXYZ(i, 0.769 + hot * 0.311, 0.237 + 1.06 * hot, 0.386 + 1.53 * hot);
      }
    }
  }
  const light = glow(kiln, 0, 0.379, 0.768, 1.758);
  const peel = joint(kiln);
  peel.name = 'Bread peel';
  const paddle = group(peel);
  paddle.rotation.x = -Math.PI / 2;
  relief(
    paddle,
    pine,
    0,
    0,
    0,
    [
      [-0.346, 0.197],
      [-0.308, 0.264],
      [0.308, 0.264],
      [0.346, 0.197],
      [0.346, -0.129],
      [0.244, -0.214],
      [0.045, -0.283],
      [-0.045, -0.283],
      [-0.244, -0.214],
      [-0.346, -0.129],
    ],
    0.036,
    0.008,
    WOODGRAIN,
  );
  rod(peel, bark, [0, 0.0, 0.196], [0, 0.022, 0.802], 0.031, WOODGRAIN, 0.025, 10);
  const bread = joint(peel, 0, 0.021, 0.012);
  bread.name = 'Baking loaf';
  loaf(bread, 0, 0, -0.019, 0.522, true).rotation.y = 0.096;
  return (t, phase) => {
    const rise = smooth(0.024, 0.107, phase) * (1 - smooth(0.817, 0.877, phase));
    const draw = smooth(0.521, 0.736, phase) * (1 - smooth(0.883, 0.999, phase));
    peel.position.set(0, 0.141, 0.089 + draw * 0.941);
    carriage.position.z = 0.342 * smooth(0.45, 1, draw);
    bread.scale.set(0.001 + rise, 0.001 + rise * (0.471 + smooth(0.13, 0.58, phase) * 0.528), 0.001 + rise);
    ember.scale.y = 0.875 + Math.cos(t * 9.14) * 0.097 + Math.sin(12.319 * t) * 0.108;
    light(0.456 + 0.052 * Math.cos(t * 8.31));
  };
}

function flue(p) {
  const x = -0.995,
    z = -0.734;
  relief(
    p,
    0xfff0d8,
    x,
    0,
    z,
    [
      [-0.154, 1.948],
      [0.156, 1.948],
      [0.113, 3.017],
      [-0.118, 3.017],
    ],
    0.223,
    0.019,
    WHITEWASH,
  );
  const flashing = group(p, x, pitch(x) + 0.026, z);
  flashing.rotation.z = Math.atan(short);
  box(flashing, 0x84929a, 0, 0, 0, 0.453, 0.043, 0.32, 0.008, FOLDED);
  box(p, zinc, x, 3.041, z, 0.331, 0.047, 0.343, 0.008, FOLDED);
  lathe(
    p,
    0xb65737,
    x,
    3.057,
    z,
    [
      [0.123, 0],
      [0.123, 0.032],
      [0.108, 0.077],
      [0.102, 0.204],
      [0.111, 0.211],
      [0.111, 0.243],
      [0.077, 0.243],
      [0.077, 0.008],
    ],
    WHITEWASH,
    14,
  );
  return smoke(p, x, 3.292, z, 0.46);
}

export function bakery(root) {
  // The oven serves the +Z lane. Mirror the floor plan so the flue
  // breaks the sunlit slope and the peel comes out by the near corner.
  const house = group(root);
  house.scale.x = -1;
  walls(house);
  roof(house);
  landing(house);
  entry(house);
  const bake = furnace(house);
  const haze = flue(house);
  return (t, { phase }) => {
    bake(t, phase);
    haze(t);
  };
}
