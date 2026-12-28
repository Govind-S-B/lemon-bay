import { TAU, random } from '../../scenery/core.js';
import { group, joint, box, band } from '../../game/objects/kit.js';
import { surface, rings, sweep, bead, tone } from '../../game/objects/sculpt.js';
import { berry } from '../../game/objects/produce.js';
import { lime, clay, stain, linen, frond, glow } from '../../game/objects/fresco.js';
import {
  step,
  slab,
  ware,
  arch,
  casement,
  planter,
  leaf,
  ivy,
  milk,
  night,
  cedar,
  teal,
  ease,
} from '../../game/objects/courtyard.js';

// A barrel of curved clay over an open garden room. The projecting lip
// throws the upper part of the lime plaster into cool shade.
function seedRoom(root) {
  const p = group(root, -0.719, 0, -0.723, 0.081);
  arch(p, milk, 0, 0.064, 0, 1.854, 2.116, 1.553, 0.476, lime, 0.064);
  slab(p, 0xc66543, 0, 0.028, 0, 2.024, 0.296, 1.698, 0.184, clay);
  const archPoint = (u, v, depth, raise) => {
    const a = (0.5 - u) * Math.PI * 0.912;
    const f = 0.038 * Math.cos(v * TAU) + 0.041 * Math.sin(a * 2);
    const r = 1.055 + f + raise;
    return [
      -Math.sin(a) * r,
      1.341 + Math.cos(a) * r - 0.051 * Math.sin(Math.PI * v),
      depth * (v - 0.501),
      tone(0.924 + 0.038 * Math.cos(a * 6) + 0.064 * Math.cos(v * TAU)),
    ];
  };
  surface(p, 0x743931, 24, 7, (u, v) => archPoint(u, v, 1.92, 0), stain, false, true);
  for (let k = 0; k < 5; k++) {
    const at = (u, v, shift = 0) => archPoint(u, (k + v) / 5, 2.049, 0.044 + 0.034 * v + shift);
    surface(p, [0xc95741, 0xc45437, 0xd25938, 0xb74836, 0xd45935][k], 24, 3, at, clay, false, true);
    surface(p, 0x9d432e, 24, 1, (u, v) => at(u, 1, (v - 1) * 0.112), clay);
    for (const s of [0, 1]) {
      surface(p, 0x993f29, 2, 1, (u, v) => at(s, u, (v - 1) * 0.106), clay);
    }
  }
  // One high vent and the lit potting room beneath it.
  const front = group(p, 0, 0, 0.818);
  arch(front, 0x602e29, 0.057, 1.611, 0.015, 0.325, 0.394, 0.074, 0.41, stain);
  arch(front, night, 0.062, 1.64, 0.067, 0.247, 0.309, 0.014, 0.42, stain);
  casement(front, 0.352, 0.659, 0.013, 0.64, 0.738, 0, 0, true);
  arch(front, 0xad5737, -0.393, 0.141, 0.046, 0.751, 1.383, 0.091, 0.399, stain);
  arch(front, night, -0.393, 0.139, 0.119, 0.659, 1.316, 0.049, 0.383, stain);
  arch(front, teal, -0.509, 0.148, 0.175, 0.43, 1.294, 0.054, 0.426, stain);
  bead(front, 0xffb633, -0.349, 0.74, 0.226, 0.042, 0.041, 0.041, clay);
  slab(front, 0xe1c38a, -0.36, 0.085, 0.237, 1.014, 0.116, 0.419, 0.126, lime);
  slab(front, teal, 0.45, 0.479, 0.203, 0.769, 0.144, 0.336, 0.069, stain);
  planter(front, 0.526, 0.622, 0.245, 0.548, 0x9b4631);
  // A stem crosses the eave and drops into the little rectangle of light.
  const vine = group(p, 0.647, 1.437, 0.446);
  sweep(
    vine,
    0x497144,
    [
      [0.27, -0.37, 0.2, 0.031],
      [0.203, 0.44, 0.291, 0.046],
      [0.059, 0.796, 0.347, 0.037],
      [-0.358, 1.01, 0.258, 0.023],
    ],
    frond,
    { sides: 6, steps: 3 },
  );
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    leaf(
      vine,
      0.217 - 0.55 * u,
      0.437 + 0.585 * u,
      0.32,
      0.32 + (i % 2 ? 1.371 : -1.31),
      0.31,
      0.118,
      0.132,
      0.5 > u ? 0x548339 : 0x82aa33,
      0.127,
    );
  }
  ivy(p, 0.538, 2.427, 0.713, 0.329);
}

function plant(p, x, y, z, s, seed, drape) {
  const r = random(seed * 1451 + 391);
  const plant = group(p, x, y, z);
  plant.scale.setScalar(s);
  const angle = r(0, TAU);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.399 + angle;
    const k = i / 7;
    leaf(
      plant,
      0,
      0,
      0,
      a,
      0.563 - 0.261 * k,
      r(0.134, 0.217),
      -0.247 + 0.516 * k,
      [0x407643, 0x609b3a, 0x82aa34, 0x488242][i % 4],
      0.224,
    );
  }
  for (let j = 0; j < 2; j++) {
    const dx = j === 0 ? -0.219 : 0.203;
    const dz = j === 0 ? 0.316 : -0.143;
    const h = 0.341 + j * 0.039;
    bead(plant, 0xffefb6, dx, h, dz, 0.063, 0.042, 0.063, linen, 6);
    bead(plant, 0xffae29, dx, h + 0.032, dz, 0.033, 0.025, 0.031, glow, 5);
  }
  return [
    [x - 0.127 * s, y + 0.357 * s, z + 0.131 * s, r(0.371, 0.452) * s, r(-0.3, 0.34)],
    [x + 0.194 * s, y + 0.235 * s, z - 0.083 * s, r(0.267, 0.361) * s, r(-0.28, 0.28)],
    ...(drape ? [[x + 0.079 * s, y - 0.056 * s, z + 0.513 * s, 0.359 * s, 0.087]] : []),
  ];
}

function bed(root, x, z, w, height, angle, seed) {
  const p = group(root, x, 0, z, angle);
  ware(
    p,
    0xb75534,
    0,
    0,
    0,
    [
      [0.014, w - 0.121, 0.739, 0.227],
      [0.089, w - 0.056, 0.804, 0.231],
      [height * 0.68, w, 0.943, 0.262],
      [height - 0.077, w, 0.927, 0.244],
      [height, w - 0.058, 0.862, 0.24],
      [height, 0.002, 0.002, 0.001],
    ],
    clay,
  );
  slab(p, 0xf49958, 0, height - 0.122, 0, w + 0.084, 0.133, 0.976, 0.274, clay, 0.03);
  slab(p, 0x62342d, 0, height + 0.004, 0, w - 0.046, 0.057, 0.817, 0.27, stain, 0.018);
  const n = Math.round(w / 0.77),
    rise = height + 0.053;
  const growing = joint(p, 0, rise, 0);
  for (let i = 0; i < n; i++) {
    const xx = ((i + 0.5) / n - 0.5) * (w - 0.082);
    const fruits = plant(p, xx, rise, -0.05 + 0.06 * (i % 2), i % 2 ? 0.901 : 1.021, seed + i, i % 2 === 0);
    for (const [x, y, z, r, twist] of fruits) {
      const fruit = berry(growing, x, y - rise, z, r);
      fruit.rotation.z = twist;
      fruit.rotation.x = 0.244 + twist;
    }
  }
  return (phase) => {
    const gain = ease(0.077, 0.761, phase);
    growing.scale.y = 0.498 + 0.502 * gain - 0.213 * ease(0.88, 0.998, phase);
    growing.position.y = rise + 0.027 * Math.sin(phase * TAU);
  };
}

function harvest(root) {
  const tub = group(root, 1.264, 0.012, 1.145, 0.421);
  rings(
    tub,
    0xb26b32,
    [
      [0, 0.001, 0.001],
      [0, 0.391, 0.393],
      [0.386, 0.499, 0.504],
      [0.438, 0.484, 0.491],
      [0.436, 0.436, 0.446],
      [0.069, 0.321, 0.32],
      [0.068, 0.001, 0.001],
    ],
    stain,
    {
      steps: 1,
      segments: 14,
      adjust: (v, a, u) => {
        if (u > 0.69) v[3] = tone(0.576);
        return v;
      },
    },
  );
  for (let j = 0; j < 4; j++) {
    const r = 0.421 + j * 0.033;
    band(tub, j === 3 ? 0xf3b662 : 0xd68445, 0, 0.076 + 0.104 * j, 0, r, 0.067, 0.051, stain, 13);
  }
  sweep(
    tub,
    0xe6994d,
    [
      [-0.481, 0.393, 0, 0.045],
      [-0.419, 0.793, 0, 0.046],
      [0, 0.955, 0, 0.042],
      [0.433, 0.792, 0, 0.042],
      [0.478, 0.394, 0, 0.045],
    ],
    stain,
    { sides: 7, steps: 4 },
  );
  const picked = joint(tub, 0, 0.264, 0);
  picked.name = 'Strawberry harvest';
  for (let j = 0; j < 5; j++) {
    const a = (TAU * j) / 5;
    berry(picked, 0.316 * Math.sin(a), 0.219, 0.307 * Math.cos(a), 0.416).rotation.z = 0.27 * Math.sin(a);
  }
  berry(picked, 0, 0.392, 0, 0.581).rotation.z = -0.314;
  return (stock) => {
    picked.visible = stock > 0.001;
    picked.scale.y = 0.009 + 1.134 * Math.sqrt(stock);
  };
}

export function farm(root) {
  seedRoom(root);
  const high = bed(root, 0.949, -0.562, 2.281, 0.768, Math.PI * 0.494, 71);
  const low = bed(root, -0.378, 1.157, 1.957, 0.453, 0.034, 134);
  step(root, 0xddc092, -1.435, 0.359, 0.788, 0.464, 0.116, 0.064);
  step(root, 0xc8a272, -1.651, 0.795, 0.427, 0.322, 0.068, 0.259);
  step(root, 0xdab47d, -1.681, 1.28, 0.41, 0.376, 0.044, 0.111);
  const pick = harvest(root);
  // Trellis and the short side of the garden wall.
  const brace = group(root, 1.542, 0, -0.746, Math.PI / 2);
  for (const a of [-1, 1]) {
    box(brace, cedar, a * 0.792, 0.794, 0, 0.067, 1.58, 0.078, 0.019, stain);
  }
  for (let j = 0; j < 2; j++) {
    box(brace, 0xf0bc76, 0, 1.13 + j * 0.302, 0, 1.787, 0.052, 0.059, 0.011, stain);
  }
  ivy(brace, 0.431, 1.441, -0.094, 0.349);
  ivy(brace, -0.287, 1.432, -0.064, 0.239);
  return (t, { phase, stock }) => {
    high(phase);
    low(phase);
    pick(stock);
  };
}
