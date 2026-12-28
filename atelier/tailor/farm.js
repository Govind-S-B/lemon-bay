import { smooth, TAU } from '../../scenery/core.js';
import { ball, CANVAS, group, joint, STONE, WOOD } from '../../game/objects/kit.js';
import { curve, sweep } from '../../game/objects/sculpt.js';
import { basket, berry } from '../../game/objects/produce.js';
import {
  butter,
  cedar,
  cloth,
  cream,
  cut,
  door,
  flagstone,
  honey,
  leather,
  plaster,
  slab,
  slit,
  sprig,
  stone,
} from './wardrobe.js';

const leaf = 0x507848,
  red = 0xd24728,
  russet = 0x9e3627;

// The ridge sits off centre, leaving one lock of roof to fall well below
// the other. Each tile rises very slightly before the tip turns down.
function barn(p) {
  cut(
    p,
    flagstone,
    [
      [0, 1.028, 0.907, 0.225],
      [0.292, 1.041, 0.898, 0.206],
      [0.341, 0.993, 0.856, 0.185],
    ],
    STONE,
  );
  cut(
    p,
    plaster,
    [
      [0.284, 0.985, 0.857, 0.198],
      [1.548, 0.947, 0.813, 0.145],
      [1.81, 0.849, 0.769, 0.123, -0.021],
      [2.492, 0.149, 0.713, 0.136, 0.073],
    ],
    STONE,
  );
  slab(p, leaf, 0, 0.488, 0, 2.001, 0.461, 1.75, 0.201, WOOD);
  slab(p, 0x729343, 0, 0.711, 0, 2.033, 0.115, 1.782, 0.191, WOOD);
  door(p, 0.237, 0.127, 0.816, 0.842, 1.381, leaf);
  slit(p, -0.519, 1.201, 0.81, 0.211, 0.543, cedar);
  slit(p, 0.953, 1.134, -0.298, 0.544, 0.523, leaf, TAU / 4);
  const ridge = [
    [0.098, 2.705],
    [0.44, 2.537],
    [0.782, 2.146],
    [1.043, 1.853],
    [1.205, 1.721],
  ];
  const colors = [0xba442d, 0xcf5331, 0xd54e2f, 0xc2442e, 0xbc3d28];
  for (const s of [-1, 1]) {
    const pitch = (u, t) => {
      const [w, h] = curve(ridge, t);
      const bias = t / 4;
      return [
        s * w + (1 - s) * 0.09 * (1 - bias),
        h + (s < 0 ? -0.138 * bias : 0) + 0.151 * (u - 0.55) ** 2,
        (u - 0.5) * (2.02 + 0.186 * bias) + 0.049 * bias,
      ];
    };
    cloth(p, russet, 4, 9, (u, v) => pitch(1 - u, 4 * v), 0.146, WOOD, s < 0);
    for (let j = 0; j < 5; j++) {
      const color = colors[(j + (s > 0 ? 2 : 0)) % colors.length];
      for (let course = 0; course < 2; course++) {
        const begin = course === 0 ? 0 : 2.166,
          end = course === 0 ? 2.587 : 4;
        cloth(
          p,
          color,
          5,
          5,
          (a, v) => {
            const bite = Math.sin(Math.PI * a);
            const slipped = 0.073 * Math.cos(j * 2.158 + course * 0.84);
            const t = begin + (end - begin) * v;
            const [x, y, z] = pitch((j + 1 - a) * 0.2, t);
            const lip = (slipped + 0.066 * bite) * v * v;
            const layer = course === 0 ? 0.102 : 0.058;
            return [
              x + s * (layer + 0.034 * bite + lip) * Math.sin(t * 0.47),
              y + layer + 0.048 * bite + 0.024 * v - 0.029 * v ** 5,
              z + (1 - 2 * a) * 0.004 + 0.017 * v,
              0.905 + 0.102 * bite + 0.017 * v,
            ];
          },
          0.112,
          CANVAS,
          s < 0,
        );
      }
    }
  }
  sweep(
    p,
    red,
    [
      [0.084, 2.699, -1.067, 0.056, 0.094],
      [0.084, 2.756, -0.924, 0.135, 0.132],
      [0.102, 2.761, 0.08, 0.141, 0.117],
      [0.083, 2.805, 0.932, 0.125, 0.144],
      [0.086, 2.779, 1.084, 0.071, 0.095],
      [0.092, 2.748, 1.116, 0.001, 0.001],
    ],
    CANVAS,
    { normal: [0, 1, 0], shape: 0.716, sides: 10 },
  );
}

function blossom(p, x, y, z, s) {
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5;
    ball(
      p,
      cream,
      x + s * 0.599 * Math.sin(a),
      y,
      z + s * 0.599 * Math.cos(a),
      s * 0.516,
      s * 0.291,
      s * 0.526,
      0,
      0,
    );
  }
  ball(p, butter, x, y + s * 0.241, z, s * 0.442, s * 0.322, s * 0.419, 0, 0);
}

function row(root, x, z, length, count, angle) {
  const bed = group(root, x, 0, z, angle);
  slab(bed, cedar, 0, 0.156, 0, 0.987, 0.316, length, 0.267, WOOD, 0.058);
  slab(bed, honey, 0, 0.302, 0, 1.023, 0.113, length + 0.034, 0.278, WOOD);
  slab(bed, leather, 0, 0.342, 0, 0.928, 0.136, length - 0.125, 0.247);
  const fruit = joint(bed, 0, 0.435, 0);
  for (let i = 0; i < count; i++) {
    const dz = ((i + 0.5) / count - 0.5) * length;
    const s = i % 2 ? -1 : 1;
    sprig(bed, 0.047 * s, 0.374, dz, 0.539, 1.887 * i, 8);
    const b = berry(fruit, 0.077 * s, 0.346, dz, 0.597);
    b.rotation.z = 0.578 * s;
    b.rotation.x = 0.315;
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6 + i * 0.31;
      const h = j % 2 ? 0.163 : -0.086;
      ball(b, 0xffbf5a, 0.418 * Math.sin(a), h, 0.413 * Math.cos(a), 0.034, 0.055, 0.037, 0, 0);
    }
    berry(fruit, -0.274 * s, 0.248, dz + 0.152, 0.432).rotation.z = -0.529 * s;
    blossom(bed, -0.242 * s, 0.739, dz - 0.183, 0.109);
  }
  return fruit;
}

export function farm(root) {
  const house = group(root, -0.556, 0, -0.772);
  barn(house);
  const right = row(root, 1.327, -0.583, 2.473, 4, 0);
  const left = row(root, -1.274, 1.049, 1.351, 2, 0.016);
  const tub = basket(root, 1.215, 0.023, 1.389, 1.041, 0.43);
  sweep(
    tub,
    0xd99045,
    [
      [-0.499, 0.371, 0.007, 0.049],
      [-0.494, 0.666, -0.104, 0.046],
      [-0.307, 0.913, -0.251, 0.045],
      [0, 1.027, -0.327, 0.046],
      [0.312, 0.898, -0.257, 0.045],
      [0.489, 0.637, -0.091, 0.046],
      [0.501, 0.372, 0.003, 0.049],
    ],
    WOOD,
    { sides: 7, steps: 3 },
  );
  // A field cloth lines the basket and folds over its front. A single
  // berry leaves the near row at the end of the picking cycle.
  slab(tub, 0xe1b78b, 0, 0.395, 0, 0.861, 0.052, 0.851, 0.399, CANVAS, 0.019);
  const fold = [
    [0.074, 0.427],
    [0.31, 0.459],
    [0.496, 0.448],
    [0.546, 0.329],
    [0.519, 0.158],
  ];
  for (const [x0, x1, color] of [
    [0, 0.712, cream],
    [0.712, 0.812, leaf],
    [0.812, 1, cream],
  ]) {
    cloth(
      tub,
      color,
      Math.ceil((x1 - x0) * 8),
      8,
      (u, v) => {
        const x = (x0 + (x1 - x0) * u - 0.5) * 0.457;
        const [z, h] = curve(fold, 4 * v);
        return [
          x - 0.047 * v + h * 0.1,
          h + x * 0.146 + 0.009 * Math.sin(x * 16),
          z - 0.84 * x * x + 0.023 * Math.cos(x * 20) * v,
        ];
      },
      0.022,
      CANVAS,
    );
  }
  const picked = joint(root);
  berry(picked, 0, 0, 0, 0.504);
  const crop = joint(tub, 0, 0.346, 0);
  crop.name = 'Strawberry harvest';
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5;
    const b = berry(crop, 0.281 * Math.sin(a), 0.15, 0.269 * Math.cos(a), 0.411);
    b.rotation.z = 0.498 * Math.cos(3 * a);
    b.rotation.x = 0.481 * Math.sin(2 * a);
  }
  berry(crop, 0.032, 0.411, 0.067, 0.603, true).rotation.z = 0.362;
  stone(root, -0.201, 0.757, 0.674, 0.517, -0.104);
  stone(root, 0.017, 1.33, 0.653, 0.514, 0.182);
  return (t, { phase, stock }) => {
    const rise = (a) => smooth(0.013 + a, 0.664 + a, phase) - smooth(0.807, 0.998, phase);
    left.scale.y = 0.687 + 0.364 * rise(0);
    right.scale.y = 0.634 + 0.379 * rise(0.115);
    const lift = smooth(0.776, 0.957, phase);
    picked.visible = phase > 0.745 && phase < 0.984;
    picked.position.set(
      1.421 - 0.255 * lift,
      0.674 + 0.591 * Math.sin(Math.PI * lift) + 0.183 * lift,
      0.282 + 1.091 * lift,
    );
    picked.scale.setScalar(0.001 + 0.999 * (smooth(0.745, 0.804, phase) - smooth(0.937, 0.984, phase)));
    picked.rotation.z = 0.371 - 1.462 * lift;
    crop.visible = stock > 0;
    crop.scale.y = 0.071 + stock * 0.921;
    crop.rotation.y = 0.145 * Math.sin(3.241 * t) * Math.sin(Math.PI * lift);
  };
}
