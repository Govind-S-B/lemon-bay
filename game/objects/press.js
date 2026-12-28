import { TAU, random } from '../../scenery/core.js';
import { group, joint, box, rod, drum, GOLD } from './kit.js';
import { lemon, lemonade, basket } from './produce.js';
import { rings, surface, sweep, tone, bead } from './sculpt.js';
import { lime, clay, stain, linen, frond } from './fresco.js';
import { slab, ware, step, spray, planter, leaf, milk, teal, cedar, ink, ease } from './courtyard.js';

// Fruit on the sunny side of a clipped kitchen tree. Most of the canopy
// is a few large planes with leaves breaking away along the bright edge.
function citrus(p) {
  const r = random(8843);
  const base = group(p, 1.104, 0.014, -0.881);
  rings(
    base,
    0xb6573b,
    [
      [0, 0.372, 0.372],
      [0.074, 0.394, 0.394],
      [0.399, 0.451, 0.451],
      [0.471, 0.493, 0.493],
      [0.541, 0.492, 0.492],
      [0.564, 0.418, 0.418],
      [0.391, 0.378, 0.378],
    ],
    clay,
    { segments: 13, steps: 1, shape: 0.754 },
  );
  drum(base, 0x532734, 0, 0.478, 0, 0.429, 0.023, 0.43, stain, 13);
  spray(base, 0.139, 0.511, 0.154, 0.447, 729);
  sweep(
    base,
    cedar,
    [
      [0, 0.413, 0.014, 0.177, 0.142],
      [-0.046, 1.044, 0.05, 0.109],
      [0.04, 1.56, -0.054, 0.119],
      [0.313, 2.119, -0.067, 0.074],
    ],
    stain,
    { sides: 8, steps: 3 },
  );
  sweep(
    base,
    cedar,
    [
      [0.062, 1.474, 0.021, 0.087],
      [-0.211, 1.662, 0.093, 0.074],
      [-0.485, 2.079, 0.06, 0.063],
    ],
    stain,
    { sides: 7, steps: 2 },
  );
  sweep(
    base,
    cedar,
    [
      [0.096, 1.714, -0.079, 0.074],
      [0.029, 1.964, 0.305, 0.069],
      [0.01, 2.108, 0.387, 0.041],
    ],
    stain,
    { sides: 7, steps: 2 },
  );
  const crown = joint(base, 0, 1.86, 0);
  for (const [x, y, z, w, h, c] of [
    [-0.501, 0.367, -0.122, 0.579, 0.486, 0x588731],
    [0.212, 0.537, -0.091, 0.584, 0.529, 0x63982f],
    [0.076, 0.101, 0.421, 0.483, 0.386, 0x417b39],
    [-0.212, 0.796, 0.021, 0.532, 0.435, 0x83a932],
  ]) {
    const b = group(crown, x, y, z, r(0, TAU));
    rings(
      b,
      c,
      [
        [-0.86 * h, 0.004, 0.004],
        [-0.754 * h, 0.782 * w, 0.721 * w],
        [-0.292 * h, w, 0.882 * w],
        [0.429 * h, 0.954 * w, 0.864 * w],
        [0.839 * h, 0.668 * w, 0.552 * w],
        [h, 0.038, 0.033],
      ],
      frond,
      {
        steps: 1,
        segments: 11,
        shape: 0.723,
        adjust: (v, a, u) => {
          v[1] += 0.015 * Math.cos(3 * a + 4 * u);
          v[3] = tone(0.552 + 0.711 * u);
          return v;
        },
      },
    );
    for (let i = 0; i < 13; i++) {
      const a = i * 2.399,
        radius = w * (0.221 + (0.707 * i) / 13);
      const fall = h * Math.min(0.98, 1.215 - 0.743 * (radius / w) ** 2);
      leaf(
        b,
        radius * Math.sin(a) * 0.66,
        fall,
        radius * Math.cos(a) * 0.589,
        a + 0.363,
        0.34,
        0.114,
        -0.243,
        [0x719e34, 0x92b435, 0x82ab3c][i % 3],
        0.067,
      );
    }
  }
  for (const [x, y, z, size, a] of [
    [0.194, 0.017, 0.801, 0.298, 0.37],
    [0.512, 0.427, 0.241, 0.317, 0.756],
    [0.18, 0.481, 0.479, 0.248, 0.716],
    [-0.255, 0.851, 0.401, 0.285, 0.434],
    [-0.728, 0.119, 0.172, 0.298, -0.438],
    [-0.577, 0.741, -0.013, 0.232, -0.471],
    [0.173, 0.932, 0.009, 0.292, 0.308],
  ]) {
    const fruit = lemon(crown, x + 0.106, y - 0.021, z + 0.091, size * 1.031);
    fruit.rotation.y = 0.671;
    fruit.rotation.z = a;
  }
  return (t) => {
    crown.rotation.z = 0.039 * Math.cos(t * 1.39);
    crown.rotation.y = 0.063 * Math.sin(t * 0.938);
  };
}

function sunshade(p) {
  const width = 2.452,
    depth = 1.591;
  const cloth = group(p, -0.026, 2.674, -0.964);
  const at = (u, v, offset = 0) => {
    const across = u - 0.5,
      fold = 0.085 * Math.sin(v * 3.1416),
      belly = 0.203 * (1 - 4 * across * across);
    const lip = Math.max(0, (v - 0.908) / 0.092);
    const ripple = 0.017 * Math.cos(u * 24 + 0.37 * v);
    return [
      width * across * (1 - fold * 0.47),
      -0.431 * v - fold - belly * (0.741 + 0.39 * v) - 0.159 * lip + ripple + offset,
      depth * (v - 0.071 * lip) + 0.052 * belly + 0.035 * lip,
      tone(1.01 - 0.102 * lip + 1.762 * ripple),
    ];
  };
  surface(cloth, 0xfca018, 24, 11, at, linen, false, true);
  for (const v0 of [0.823, 0.959]) {
    surface(
      cloth,
      0xfff3cb,
      24,
      1,
      (u, v) => {
        const pt = at(u, v0 + 0.024 * v, 0.007);
        pt[2] += 0.006;
        return pt;
      },
      linen,
      false,
      true,
    );
  }
  // The painted slice is wrapped over the sail's actual tension lines.
  // These are open areas of cream cloth showing through the orange dye.
  function polar(a, d) {
    const u = 0.476 + (d * Math.cos(a)) / width,
      v = 0.421 + (d * Math.sin(a)) / depth;
    return at(u, v, 0.013);
  }
  surface(cloth, 0xfff1b9, 28, 1, (u, v) => polar(TAU * u, 0.492 + 0.058 * v), linen, true);
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) * TAU) / 7;
    surface(
      cloth,
      0xfff1b9,
      4,
      5,
      (u, v) => {
        const t = (u - 0.5) * 0.691;
        return polar(a + t, 0.081 + 0.373 * v - 0.042 * (t / 0.366) ** 2);
      },
      linen,
    );
  }
  for (const a of [-1, 1]) {
    const x = width * 0.477 * a;
    box(cloth, cedar, x, -1.283, 0.019, 0.102, 2.608, 0.108, 0.028, stain);
    rod(cloth, ink, [x, -0.18, 0], [x, -0.606, 1.436], 0.024, stain, 0.025, 7);
    box(cloth, cedar, x, -1.6, 1.419, 0.083, 2.085, 0.088, 0.019, stain);
    rod(cloth, 0xffdc8d, [x, -0.688, 1.419], [x, -0.553, 1.419], 0.061, linen, 0.062, 8);
    rod(cloth, cedar, [x, -1.068, 0.023], [x, -0.525, 1.171], 0.041, stain, 0.059, 7);
    rod(cloth, 0xfad797, [x, -0.113, 0.011], [x, -0.011, 0.011], 0.079, linen, 0.078, 8);
  }
  sweep(
    cloth,
    ink,
    [
      [-width * 0.509, -0.534, 1.372, 0.032],
      [-width * 0.245, -0.728, 1.372, 0.032],
      [0, -0.789, 1.372, 0.029],
      [width * 0.245, -0.728, 1.372, 0.032],
      [width * 0.509, -0.534, 1.372, 0.032],
    ],
    stain,
    { steps: 3, sides: 7 },
  );
}

function squeeze(p) {
  const press = group(p, -0.074, 0.839, 0.76);
  slab(press, teal, 0, 0, 0, 0.532, 0.087, 0.443, 0.144, clay);
  box(press, 0x36645e, 0, 0.397, -0.158, 0.119, 0.728, 0.119, 0.023, stain);
  drum(press, 0x4e8274, 0, 0.224, 0.042, 0.104, 0.274, 0.103, clay, 11);
  drum(press, 0xf8c66f, 0, 0.388, 0.044, 0.13, 0.136, 0.239, clay, 12);
  const bed = joint(press, 0, 0.433, 0.052);
  bead(bed, 0xffc11f, 0, 0.064, 0, 0.164, 0.132, 0.158, clay, 11);
  const head = joint(press, 0, 0.727, 0.053);
  drum(head, 0x426d5b, 0, 0, 0, 0.247, 0.156, 0.14, clay, 12);
  drum(head, 0xd99d56, 0, -0.064, 0, 0.233, 0.051, 0.241, GOLD, 12);
  rod(head, teal, [0, 0.044, -0.199], [0, 0.044, 0.039], 0.073, clay, 0.067, 8);
  const arm = joint(head, 0, 0.07, -0.157);
  rod(arm, ink, [0, 0, 0], [-0.414, 0.23, 0.16], 0.036, stain, 0.036, 7);
  rod(arm, 0xc85630, [-0.363, 0.202, 0.142], [-0.485, 0.277, 0.181], 0.061, clay, 0.059, 7);
  const juice = joint(p, 0.562, 0.847, 0.738);
  lemonade(juice, 0, 0, 0.027, 0.586).rotation.y = 0.578;
  return (t, phase) => {
    const push = ease(0.174, 0.393, phase) - ease(0.53, 0.719, phase);
    arm.rotation.z = 0.594 * push;
    head.position.y = 0.821 - 0.237 * push;
    bed.scale.y = 1 - 0.512 * push;
    juice.scale.setScalar(0.001 + 0.999 * ease(0.216, 0.471, phase) * (1 - ease(0.818, 0.98, phase)));
    juice.position.z = 0.738 + 0.263 * ease(0.674, 0.936, phase);
  };
}

export function press(root) {
  const p = group(root, -0.328, 0, -0.063, 0.301);
  step(p, 0xd8b891, -0.122, 0.214, 2.511, 1.691, 0.068, -0.037);
  step(p, 0xe0bb8b, 0.141, 1.233, 1.061, 0.437, 0.059, -0.149);
  ware(p, milk, 0, 0.051, 0.672, [
    [0, 2.189, 0.754, 0.227],
    [0.042, 2.334, 0.79, 0.206],
    [0.591, 2.33, 0.808, 0.225],
    [0.731, 2.306, 0.805, 0.231],
    [0.74, 0.002, 0.002, 0.001],
  ]);
  slab(p, teal, 0, 0.138, 0.71, 2.351, 0.381, 0.811, 0.224, stain);
  slab(p, 0xf6c687, 0, 0.699, 0.681, 2.571, 0.149, 0.943, 0.237, lime);
  // A low return helps separate the bright counter from the grass.
  slab(p, 0xf9e2ba, -0.03, 0.039, -0.834, 2.34, 1.629, 0.388, 0.16, lime);
  slab(p, 0x528377, -0.03, 1.541, -0.804, 2.435, 0.158, 0.453, 0.141, clay);
  sunshade(p);
  const juice = squeeze(p);
  const tub = basket(p, -0.799, 0.836, 0.718, 0.713, 0.174);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4;
    lemon(tub, 0.297 * Math.sin(a), 0.48, 0.297 * Math.cos(a), 0.397).rotation.z = 0.42 * Math.cos(2 * a);
  }
  lemon(tub, 0, 0.702, 0.017, 0.492).rotation.z = -0.25;
  const wind = citrus(root);
  const bistro = group(root, 1.446, 0, 0.922, 0.116);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    rod(
      bistro,
      cedar,
      [0.307 * Math.sin(a), 0.021, 0.307 * Math.cos(a)],
      [0.226 * Math.sin(a), 0.579, 0.226 * Math.cos(a)],
      0.046,
      stain,
      0.053,
      7,
    );
  }
  drum(bistro, 0xffcb8d, 0, 0.578, 0, 0.471, 0.081, 0.481, lime, 14);
  lemonade(bistro, 0.047, 0.618, 0.004, 0.461).rotation.y = 0.565;
  planter(root, -0.986, 0.006, 1.458, 0.892, 0xca5b38, 0xff6147);
  return (t, { phase }) => {
    wind(t);
    juice(t, phase);
  };
}
