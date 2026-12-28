// A limewashed kitchen wraps a brick oven. The short pitch carries the
// flue, the longer one shelters a recessed timber entrance beside it.
import { ExtrudeGeometry, Path, Shape as Profile } from 'three';
import { group, joint, box, beam, rod, lathe, piece, relief, LAMP, STONE } from './kit.js';
import { dressed } from './planes.js';
import { surface, sweep, tone } from './sculpt.js';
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
import { Shape, mix, smooth, random } from '../../scenery/core.js';

const peak = -0.483,
  high = 2.309,
  iron = 0x606371,
  ash = 0x838994,
  oak = 0xad6943;
const pitch = (x) => high - Math.abs(x - peak) * (x < peak ? 0.497 : 0.307);
const ovenY = 0.63,
  spring = 0.362;
function vault(u, r) {
  const a = Math.PI * u;
  return [Math.cos(a) * (0.603 + r), spring + (0.416 + r) * Math.sin(a)];
}

function walls(p) {
  const wall = new Profile();
  wall.moveTo(-1.364, -0.008);
  wall.lineTo(0.338, -0.008);
  wall.lineTo(0.338, pitch(0.338) - 0.027);
  wall.lineTo(peak, high - 0.026);
  wall.lineTo(-1.364, pitch(-1.364) - 0.021);
  wall.closePath();
  const bore = new Path();
  bore.moveTo(peak + 0.651, ovenY);
  for (let i = 0; i <= 22; i++) {
    const [x, y] = vault(i / 22, 0.048);
    bore.lineTo(peak + x, ovenY + y);
  }
  bore.lineTo(peak - 0.651, ovenY);
  bore.closePath();
  wall.holes.push(bore);
  const core = new ExtrudeGeometry(wall, {
    depth: 1.592,
    bevelEnabled: true,
    bevelSize: 0.026,
    bevelThickness: 0.026,
    bevelSegments: 2,
  });
  piece(p, core, 0xfff1d9, 0, 0, -1.171, WHITEWASH);
  box(p, shell, peak, 1.02, -1.13, 1.434, 1.213, 0.115, 0.029, WHITEWASH);

  // Beyond the oven the casing steps back to form a sheltered doorway.
  const wing = [
    [0.346, -0.011],
    [1.117, -0.011],
    [1.117, pitch(1.117) - 0.023],
    [0.346, pitch(0.346) - 0.023],
  ];
  relief(p, shell, 0, 0, -0.783, wing, 0.773, 0.02, WHITEWASH);
  relief(
    p,
    0xfdebd2,
    0,
    0,
    -0.466,
    [
      [1.103, -0.012],
      [1.344, -0.012],
      [1.344, pitch(1.344) - 0.022],
      [1.103, pitch(1.103) - 0.022],
    ],
    1.431,
    0.026,
    WHITEWASH,
  );
  relief(
    p,
    0xf7e4c9,
    0,
    0,
    -0.033,
    [
      [0.358, 1.603],
      [1.119, 1.603],
      [1.119, pitch(1.119) - 0.028],
      [0.358, pitch(0.358) - 0.028],
    ],
    0.594,
    0.021,
    WHITEWASH,
  );
  box(p, oak, 0.73, 1.595, 0.245, 0.872, 0.099, 0.171, 0.012, WOODGRAIN);
  box(p, shell, 0.871, 0.043, 0.244, 0.975, 0.123, 0.419, 0.018, WHITEWASH);
  // A slim timber return catches the bright edge of the opening.
  for (let i = 0; i < 3; i++) {
    const x = 1.127 + i * 0.093;
    box(p, i === 1 ? 0xc98d58 : 0xce945f, x, 0.861, 0.319, 0.092, 1.735, 0.093, 0.007, WOODGRAIN);
  }
}

function tiles(p) {
  const left = -1.454,
    right = 1.462,
    front = 0.505,
    back = -1.296;
  const roof = [
    [left, pitch(left)],
    [peak, high],
    [right, pitch(right)],
  ];
  relief(
    p,
    0x9c482f,
    0,
    0,
    (front + back) * 0.5,
    [
      ...roof,
      ...roof
        .slice()
        .reverse()
        .map(([x, y]) => [x, y - 0.066]),
    ],
    front - back,
    0.008,
    WHITEWASH,
  );

  const rand = random(929);
  // The overlap is in the fall of the roof, with one half-round turned
  // back over each joint. Rows end against the same continuous ridge.
  for (const side of [-1, 1]) {
    const end = side < 0 ? left : right;
    const rows = side < 0 ? 3 : 5,
      bands = 8,
      samples = 8;
    const profile = [
      [0, 0.012, 1, 0.871],
      [0.083, 0.014, 1, 1.004],
      [0.48, 0.019, 1, 1.014],
      [0.96, 0.027, 1, 1.051],
      [1, 0.025, 0.97, 1.043],
      [1, 0.003, 0.16, 0.889],
      [0.98, -0.008, 0, 0.7],
    ];
    for (let j = 0; j < rows; j++) {
      const tint = Array.from({ length: bands + 1 }, () => rand(0.935, 1.048));
      surface(
        p,
        roofColors.terracotta,
        samples * bands,
        profile.length - 1,
        (u, v) => {
          const k = u * bands;
          const rib = (0.5 - 0.5 * Math.cos(k * Math.PI * 2)) ** 2;
          const [f, rise, radius, light] = profile[Math.round((profile.length - 1) * v)];
          const x = mix(peak, end + side * 0.008, (j + f) / rows);
          const y = pitch(x) + rise + radius * 0.037 * rib;
          const b = mix(tint[Math.floor(k)], tint[Math.min(bands, Math.floor(k) + 1)], k % 1);
          return [x, y, mix(back - 0.009, front + 0.013, u), tone(b * light)];
        },
        WHITEWASH,
        false,
        side < 0,
      );
    }
  }
  const cap = Array.from({ length: 11 }, (_, k) => [
    0.078 * Math.cos((k * Math.PI) / 10),
    0.059 * Math.sin((k * Math.PI) / 10),
  ]);
  cap.push([-0.078, -0.028], [0.078, -0.028]);
  relief(p, 0xc1573f, peak, high + 0.028, (front + back) / 2, cap, front - back + 0.067, 0.006, WHITEWASH);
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

// Rough-cut flags are bedded independently. A few subtle planes in the
// edge catch the same light as the surrounding worn stones.
function landing(p) {
  function flag(points, c, h) {
    const field = new Shape();
    const n = points.length;
    const centre = (axis) => points.reduce((a, b) => a + b[axis], 0) / n;
    const cx = centre(0),
      cz = centre(1);
    for (const [j, [y, cut, value]] of [
      [-0.022, 0.009, 0.72],
      [h - 0.024, 0, 0.957],
      [h, 0.022, 1],
    ].entries()) {
      for (const [k, [x, z]] of points.entries()) {
        const dx = cx - x,
          dz = cz - z,
          r = cut / Math.hypot(dx, dz);
        const m = field.point(x + r * dx, y, z + r * dz, tone(value));
        const next = k === n - 1 ? m + 1 - n : m + 1;
        if (j) field.quad(m - n, m, next, next - n);
      }
    }
    const top = field.point(cx, h + 0.004, cz);
    for (let k = 0; k < n; k++) field.tri(top, 2 * n + ((k + 1) % n), 2 * n + k);
    dressed(p, c, field, 0.126, STONE);
  }
  flag(
    [
      [-1.313, 0.423],
      [-0.536, 0.406],
      [-0.502, 1.013],
      [-0.587, 1.166],
      [-1.26, 1.144],
      [-1.344, 1.054],
    ],
    0xbcae9c,
    0.083,
  );
  flag(
    [
      [-0.519, 0.418],
      [0.312, 0.424],
      [0.278, 1.284],
      [0.163, 1.384],
      [-0.493, 1.326],
      [-0.555, 1.151],
      [-0.475, 1.018],
    ],
    0xc9b9a3,
    0.102,
  );
  flag(
    [
      [0.339, 0.417],
      [1.309, 0.411],
      [1.339, 1.121],
      [1.196, 1.267],
      [0.306, 1.275],
    ],
    0xbcb2a4,
    0.116,
  );
  flag(
    [
      [0.374, 1.306],
      [1.17, 1.295],
      [1.233, 1.494],
      [1.129, 1.625],
      [0.411, 1.594],
      [0.329, 1.547],
    ],
    0xb5a797,
    0.067,
  );
}

function entry(p) {
  const q = group(p, 0.73, 0.118, -0.156);
  const w = 0.712,
    h = 1.469;
  glow(q, 0.022, 0.377, 0.47, 1.26)(0.23);
  // Look past the oak jamb, along the pine-lined passage and into
  // the bakery. The low bench is set against a band of warm light.
  box(q, dusk, 0, h / 2, -0.224, w + 0.134, h + 0.036, 0.072, 0.008, WOODGRAIN);
  box(q, 0xed9849, 0, 0.573, -0.166, w, 0.819, 0.046, 0.004, LIT);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const color = i < 3 ? 0xffb463 : 0xb86839;
      box(q, color, side * 0.335, h / 2, 0.316 - i * 0.105, 0.055, h, 0.104, 0.007, LIT);
    }
    box(q, oak, side * 0.327, h / 2, 0.412, 0.062, h, 0.089, 0.006, FOLDED);
  }
  box(q, oak, 0, h - 0.041, 0.154, w + 0.011, 0.089, 0.623, 0.007, FOLDED);
  box(q, 0x733f26, 0, 0.157, -0.072, 0.649, 0.322, 0.183, 0.007, LIT);
  box(q, spruce, 0, 0.329, -0.029, 0.652, 0.044, 0.24, 0.008, LIT);
  box(q, 0xc98951, 0, 0.017, 0.221, w + 0.014, 0.038, 0.491, 0.005, WOODGRAIN);
  box(q, iron, 0.252, 0.698, 0.462, 0.021, 0.335, 0.027, 0.004, FOLDED);
  for (const h of [0.548, 0.846]) box(q, iron, 0.278, h, 0.456, 0.063, 0.019, 0.033, 0.004, FOLDED);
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
  const light = glow(kiln, 0, 0.211, 0.468, 1.864);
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
    light(0.578 + 0.064 * Math.cos(t * 8.31));
  };
}

function flue(p) {
  const x = -0.995,
    z = -0.782;
  relief(
    p,
    0xfff0d8,
    x,
    0,
    z,
    [
      [-0.154, 1.929],
      [0.156, 1.929],
      [0.113, 2.894],
      [-0.118, 2.894],
    ],
    0.223,
    0.019,
    WHITEWASH,
  );
  const flashing = group(p, x, pitch(x) + 0.052, z);
  flashing.rotation.z = Math.atan(0.497);
  box(flashing, 0x84929a, 0, 0, 0, 0.449, 0.047, 0.361, 0.008, FOLDED);
  box(p, zinc, x, 2.918, z, 0.331, 0.047, 0.343, 0.008, FOLDED);
  lathe(
    p,
    0xb65737,
    x,
    2.934,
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
  return smoke(p, x, 3.169, z, 0.46);
}

export function bakery(root) {
  const house = group(root, 0, 0, 0, 0.411);
  walls(house);
  tiles(house);
  landing(house);
  entry(house);
  const bake = furnace(house);
  const haze = flue(house);
  return (t, { phase }) => {
    bake(t, phase);
    haze(t);
  };
}
