import { TAU, random, smooth } from '../../scenery/core.js';
import {
  group,
  joint,
  box,
  ball,
  timber,
  rod,
  beam,
  drum,
  relief,
  WOOD,
  METAL,
  STONE,
  LEATHER,
  LAMP,
} from './kit.js';
import { fieldstone, block, post, heart, umber, soot, sides, bolt, flue } from './joinery.js';
import { hew } from './planes.js';
import { sweep } from './sculpt.js';
import { glow } from './effects.js';
import { loaf } from './produce.js';

const masonry = [0xb6967c, 0xbd9e82, 0xa38873, 0xd1b592, 0xc4ac91];
const ash = 0x4b3835;
function surround(p) {
  // The bakery sits against an outcrop. The bedrock extends past the
  // cheeks at grade, with larger, dressed stones spanning the hearth.
  box(p, 0x50332a, 0, 1.073, -0.548, 2.274, 2.006, 1.317, 0.14);
  for (const s of sides) {
    fieldstone(p, 0x704837, 0.891 * s, 0.604, 0.408, 0.742, 1.23, 1.053, 344 + s);
    fieldstone(
      p,
      s === 1 ? 0xb49680 : 0x947968,
      1.009 * s,
      0.718,
      0.983,
      0.677,
      0.46,
      0.575,
      1747 + s * 143,
      0.019 * s,
    );
    fieldstone(
      p,
      s === 1 ? 0xbe9b81 : 0xa78367,
      1.043 * s,
      1.133,
      0.915,
      0.612,
      0.438,
      0.619,
      1201 + s * 52,
      -0.021 * s,
    );
    fieldstone(p, 0xa67b59, 0.863 * s, 1.541, 0.739, 0.759, 0.281, 0.682, 717 + s * 81, 0.029 * s);
    timber(p, 0x673926, 0.981 * s, 1.756, 0.849, 0.739, 0.188, 0.536, 0.071);
    fieldstone(p, 0x82797b, s * 1.033, 0.005, 0.564, 0.979, 0.749, 1.197, 1315 + s * 174, -0.029 * s);
    fieldstone(p, 0xab9582, s * 1.071, 0.644, 0.425, 0.853, 0.793, 1.024, 4395 + s * 112, 0.045 * s);
    fieldstone(p, 0xa6866a, s * 1.067, 1.264, 0.346, 0.781, 0.528, 0.859, 861 + s * 79, 0.139 * s);
    fieldstone(p, 0x8f7e77, s * 1.114, 0.008, -0.686, 0.616, 0.981, 1.252, 1513 + s, 0.02 * s);
    fieldstone(p, 0xaf9889, s * 1.109, 0.891, -0.756, 0.646, 0.869, 1.349, 381 + s * 122, -0.012 * s);
    post(p, 1.236 * s, -1.146, 2.336, 0.311, heart, -0.048 * s);
    post(p, 1.208 * s, 0.469, 1.908, 0.245, umber, 0.029 * s);
    timber(p, 0x6c3928, s * 1.209, 1.74, -0.305, 0.276, 0.287, 2.136, 0.047);
    const fascia = group(p, s * 1.168, 1.744, -0.171, Math.PI / 2);
    relief(
      fascia,
      heart,
      0,
      0,
      0,
      [
        [-0.91, -0.137],
        [1.199, -0.127],
        [1.199, 0.671],
        [0.367, 0.43],
        [-0.852, 0.074],
      ],
      0.303,
      0.033,
      WOOD,
    );
    beam(fascia, 0x693525, [-1.11, 0.009, 0.127 * s], [1.22, 0.713, 0.127 * s], 0.133, 0.162);
    bolt(fascia, 0.929, 0.049, 0.196, 0.079);
  }
  box(p, soot, 0, 0.244, 0.716, 1.337, 0.517, 0.648, 0.042);
  for (let i = 0; i < 7; i++) {
    const upper = i >= 4;
    const a = group(
      p,
      -0.444 + (upper ? i - 3.49 : i) * 0.292,
      upper ? 0.369 : 0.141,
      1.164 + 0.048 * Math.sin(i * 17),
      i * 0.031,
    );
    a.rotation.x = 1.568;
    const radius = [0.148, 0.132, 0.148, 0.147, 0.116, 0.133, 0.141][i];
    drum(a, 0x633729, 0, -0.246, 0, radius, 0.621, radius, WOOD, 8);
    drum(a, 0xba7847, 0, 0.072, 0, radius * 0.819, 0.028, radius * 0.817, WOOD, 8);
    drum(a, 0x905026, 0, 0.088, 0, radius * 0.418, 0.014, radius * 0.322, WOOD, 7, 0.003);
  }
  block(p, 0xab8d74, 0, 0.543, 0.733, 1.936, 0.231, 1.536, 127);
  block(p, 0xb99877, 0, 0.55, 1.462, 1.666, 0.193, 0.312, 875);
  // A dark interior and a double ring of skewed voussoirs. The bricks
  // behind the front ring only catch warm light from the fire below.
  const r = random(5283);
  const center = 1.03;
  const edges = [0, 0.349, 0.839, 1.311, 1.841, 2.298, 2.776, Math.PI];
  const radii = [1.094, 1.134, 1.062, 1.012, 1.029, 1.072, 1.083];
  const coord = (theta, r) => [r * Math.cos(theta), center + 0.899 * r * Math.sin(theta)];
  relief(
    p,
    0x553329,
    0,
    0,
    0.32,
    [...edges.map((a) => coord(a, 0.768)), [-0.76, 0.623], [0.76, 0.623]],
    0.12,
    0.012,
  );
  for (const s of sides) {
    block(p, 0x8b4730, 0.791 * s, 0.811, 0.61, 0.246, 0.448, 1.107, 32 * s);
    fieldstone(
      p,
      s === 1 ? 0xd0b398 : 0xad8771,
      s * 0.894,
      0.607,
      1.191,
      0.461,
      0.469,
      0.618,
      4254 + s * 172,
      0.008,
    );
  }
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i] + 0.021,
      b = edges[i + 1] - 0.021;
    const radius = radii[i],
      key = i === 3;
    const pts = (inner, outer) => [
      coord(a, inner),
      coord(a - 0.012, outer),
      coord(b + 0.009, outer),
      coord(b, inner),
    ];
    relief(p, 0x8c4932, 0, 0, 0.706, pts(0.669, 1.058), 0.862, 0.018, STONE);
    const depth = key ? 0.548 : r(0.411, 0.495);
    relief(
      p,
      key ? 0xe7cc9c : masonry[(i + 2) % 5],
      0,
      0,
      1.154,
      pts(key ? 0.688 : 0.715, radius + (key ? 0.063 : 0)),
      depth,
      0.023,
      STONE,
    );
  }
  fieldstone(p, 0x897c7b, -1.291, 0.001, 1.239, 0.91, 0.604, 0.867, 1957, -0.153, false);
  fieldstone(p, 0xa69787, -1.63, 0.01, 1.178, 0.541, 0.297, 0.491, 1017, 0.454, false);
  fieldstone(p, 0xb8a899, -1.248, 0.003, 1.61, 0.482, 0.279, 0.494, 631, -0.26, false);
  fieldstone(p, 0x9d8780, 1.238, 0.004, 1.208, 0.762, 0.586, 0.81, 371, 0.136, false);
  fieldstone(p, 0xc1ac96, 0.977, 0.014, 1.493, 0.601, 0.206, 0.458, 242, 0.1, false);
}

// Thick cleft boards, a little cupped by the heat. The tool over the
// roof makes the trade legible even when the oven is in deep shadow.
function roof(p) {
  const frame = group(p, 0, 2.172, -0.252);
  frame.rotation.x = 0.333;
  timber(frame, 0x783523, 0, -0.061, 0, 3.085, 0.184, 2.157, 0.048);
  for (const s of sides) {
    timber(frame, 0x663524, 0, -0.134, 0.863 * s, 3.313, 0.21, 0.244, 0.044);
    timber(frame, 0x813c21, s * 1.448, -0.159, 0.024, 0.18, 0.143, 2.28, 0.022);
  }
  const glaze = [0xb94124, 0xc64a26, 0xb73922, 0xcd4b24, 0xbc3c20, 0xca4925, 0xad3621];
  const r = random(129);
  for (let j = -3; j <= 3; j++) {
    const x = 0.452 * j,
      tilt = r(-0.033, 0.033);
    const pad = group(frame, x, 0.031 + 0.019 * Math.cos(j), r(-0.036, 0.069), r(-0.008, 0.008));
    pad.rotation.z = tilt;
    const z = r(1.149, 1.199);
    const color = glaze[j + 3];
    const slab = hew(
      pad,
      color,
      [
        [-0.109, 0.207, z - 0.048, 0, 0, 0.692, 0.074],
        [-0.064, 0.224, z + 0.008, 0.004, 0, 0.841, 0.047, 0, 0.002],
        [0.081, 0.222, z, 0, -0.014, 0.985, 0.052, tilt * 0.42, -0.027],
        [0.129, 0.177, z - 0.058, 0.006, -0.014, 1.072, 0.076, tilt * 0.33, -0.01],
      ],
      0.053,
      0.216,
      WOOD,
    );
    slab.userData.axis = 2;
    if (j === 0 || Math.abs(j) === 3)
      for (const s of sides) {
        drum(pad, ash, 0, 0.13, s * 0.862, 0.048, 0.036, 0.041, METAL, 7);
      }
  }
  const brace = group(frame, 0.284, 0.209, -0.012, 0.599);
  // A baker's board laid diagonally across the roof. The wood and
  // bread share a long axis so the scoring can be seen from above.
  const paddle = group(brace, 0, 0.029, 0.403);
  hew(
    paddle,
    0xb2622b,
    [
      [-0.09, 0.425, 0.61],
      [0.016, 0.469, 0.669],
      [0.073, 0.438, 0.628],
    ],
    0.341,
    0.17,
    WOOD,
  );
  hew(
    paddle,
    0xe19749,
    [
      [0.02, 0.442, 0.644],
      [0.081, 0.419, 0.621],
    ],
    0.332,
    0.25,
    WOOD,
  );
  rod(brace, 0x98532c, [0, 0.02, -1.134], [0, 0.037, -0.072], 0.1, WOOD, 0.074, 8);
  rod(brace, 0xd08d46, [0, 0.02, -1.16], [0, 0.021, -1.071], 0.111, METAL, 0.12, 10);
  rod(brace, 0x5f4542, [0, 0.029, -0.358], [0, 0.029, -0.242], 0.099, METAL, 0.107, 8);
  const bread = loaf(paddle, 0, 0.087, 0, 0.999, true);
  bread.rotation.y = -1.541;
  // The chimney grows out of the high, sheltered corner.
  return flue(p, -0.925, 2.414, -0.853, 0.726, 0.598, 0.839);
}

function counter(p) {
  const a = group(p, 1.493, 0.017, -0.249, 1.572);
  for (const x of [-0.638, 0.638])
    for (const z of [-0.209, 0.231]) {
      const leg = post(a, x, z, 0.702, 0.146, 0x753b21, -0.066 * x);
      leg.rotation.x = -0.12 * z;
    }
  timber(a, 0x633a25, 0, 0.278, 0.181, 1.296, 0.167, 0.132, 0.014);
  timber(a, 0x8b4826, 0, 0.613, 0.171, 1.603, 0.242, 0.272, 0.019);
  for (const x of [-0.615, 0.615]) bolt(a, x, 0.611, 0.319, 0.05, 0xd69949);
  for (const s of sides)
    timber(a, s === 1 ? 0xc17b40 : 0xb76026, 0, 0.772, 0.043 + 0.18 * s, 1.692, 0.134, 0.354, 0.034);
  for (const s of sides) {
    timber(a, 0xb0652d, 0.746 * s, 0.901, 0.025, 0.117, 0.218, 0.755, 0.027);
    bolt(a, 0.751 * s, 0.896, 0.413, 0.038);
  }
  timber(a, 0x874425, 0, 0.937, -0.246, 1.414, 0.23, 0.117, 0.022);
  timber(a, 0xce904e, 0, 0.886, 0.4, 1.392, 0.141, 0.072, 0.02);
  const stock = [];
  for (let j = -1; j <= 1; j++) {
    const item = joint(a, j * 0.458, 0.87, 0.139, j * 0.106);
    const bread = loaf(item, 0, 0.035, 0, 0.629, true);
    bread.rotation.y = 1.242 + j * 0.117;
    bread.scale.z = 0.593;
    stock.push(item);
  }
  return (phase) => {
    const first = smooth(0.712, 0.832, phase) - smooth(0.88, 0.982, phase);
    for (const [j, item] of stock.entries()) {
      item.scale.y = 0.886 + 0.121 * (0.5 + 0.5 * Math.sin(j + TAU * phase));
      if (j === 0) item.rotation.x = 0.034 - 0.127 * first;
    }
  };
}

function hearth(p) {
  const coals = group(p, 0, 0.676, 1.055);
  for (let i = -4; i <= 4; i++) {
    const r = i % 2 ? 0.12 : 0.089;
    ball(coals, i % 2 ? 0xc9440c : 0xee7912, i * 0.119, 0.013, 0.028 * Math.cos(i), r, 0.068, r, LAMP, 1);
  }
  const fire = [];
  for (let i = 0; i < 6; i++) {
    const tongue = joint(coals, (i - 2.5) * 0.202, 0.02, 0.029 * Math.sin(7 * i));
    sweep(
      tongue,
      i % 2 ? 0xe6400a : 0xf95b06,
      [
        [0, -0.071, 0, 0.033],
        [0, 0.116, 0, 0.155, 0.084],
        [-0.039, 0.264, 0, 0.117, 0.063],
        [0.012, 0.382, 0, 0.058, 0.043],
        [0.093, 0.583, 0, 0.003],
      ],
      LAMP,
      { sides: 8, steps: 2 },
    );
    sweep(
      tongue,
      0xffac14,
      [
        [0, -0.01, 0.064, 0.046],
        [0.016, 0.117, 0.074, 0.084, 0.048],
        [-0.016, 0.196, 0.074, 0.048, 0.024],
        [-0.04, 0.341, 0.061, 0.001],
      ],
      LAMP,
      { sides: 8, steps: 2 },
    );
    fire.push(tongue);
  }
  const flame = glow(p, 0, 1.074, 1.246, 1.624);
  const inside = glow(p, 0, 0.817, 1.056, 1.231);
  const peel = joint(p, 0, 0.724, 0.803);
  peel.name = 'Bread peel';
  hew(
    peel,
    0xb57239,
    [
      [-0.049, 0.392, 0.36],
      [0.01, 0.423, 0.393],
      [0.056, 0.411, 0.374],
    ],
    0.238,
    0.145,
    WOOD,
  );
  rod(peel, 0xad5931, [0, 0, 0.317], [0, 0.079, 0.847], 0.058, WOOD, 0.082);
  drum(peel, 0xd1925d, 0, 0.083, 0.852, 0.068, 0.02, 0.065, WOOD, 9).rotation.x = Math.PI * 0.451;
  rod(peel, 0x51342a, [0, 0.063, 0.727], [0, 0.071, 0.788], 0.09, LEATHER, 0.092);
  const bun = joint(peel, 0, 0.074, 0.025);
  bun.name = 'Baking loaf';
  loaf(bun, 0, 0.002, 0, 0.642, true);
  return (t, phase) => {
    const pull = smooth(0.539, 0.731, phase) - smooth(0.841, 0.968, phase);
    const heat = 1 - pull * 0.51;
    const flicker = 0.084 * Math.sin(12.2 * t) + 0.094 * Math.cos(7 * t);
    flame(heat * (0.511 + flicker));
    inside(heat * (0.788 + flicker));
    fire.forEach((f, i) => {
      f.rotation.z = 0.168 * Math.sin(8.61 * t + i * 1.48) + 0.096 * Math.cos(i * 1.93 + 4 * t);
      f.scale.y =
        heat *
        (1.134 -
          0.109 * (i - 2.5) ** 2 -
          0.176 * (i % 2) +
          0.173 * Math.sin(9 * t + 1.923 * i) +
          0.17 * Math.cos(t * 16 + i * 2.214));
    });
    peel.position.z = 0.581 + pull * 0.982;
    peel.rotation.x = -0.101 * pull;
    bun.scale.setScalar(0.002 + smooth(0.163, 0.521, phase) * (1 - smooth(0.852, 0.903, phase)));
  };
}

export function bakery(root) {
  const p = group(root, -0.123, 0.006, -0.291, 0.104);
  p.scale.setScalar(0.962);
  surround(p);
  const smoke = roof(p),
    bake = hearth(p),
    stock = counter(p);
  return (t, { phase }) => {
    smoke(t);
    bake(t, phase);
    stock(phase);
  };
}
