import { press as stand } from '../../game/objects/press.js';
import { TAU, random } from '../../scenery/core.js';
import { group, joint, drum } from '../../game/objects/kit.js';
import { lemon } from '../../game/objects/produce.js';
import { rings, sweep, tone } from '../../game/objects/sculpt.js';
import { clay, stain, frond, linen, lime } from '../../game/objects/fresco.js';
import { spray, planter, leaf, cedar } from '../../game/objects/courtyard.js';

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

export function press(root) {
  // This version makes room on the right for the citrus tree.
  const pour = stand(root, {
    fabric: linen,
    lime,
    stain,
    clay,
    stall: [-0.328, 0, -0.063, 0.301],
    table: [1.446, 0, 0.922, 0.116],
    paving: [-0.037, -0.149],
  });
  const wind = citrus(root);
  planter(root, -0.986, 0.006, 1.458, 0.892, 0xca5b38, 0xff6147);
  return (t, state) => {
    wind(t);
    pour(t, state);
  };
}
