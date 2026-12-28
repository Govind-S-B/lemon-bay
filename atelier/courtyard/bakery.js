import { group, joint, box, rod } from '../../game/objects/kit.js';
import { loaf } from '../../game/objects/produce.js';
import { bead, sweep, surface, tone } from '../../game/objects/sculpt.js';
import { lime, clay, stain, glow, ember, linen } from '../../game/objects/fresco.js';
import {
  step,
  slab,
  ware,
  arch,
  casement,
  spray,
  planter,
  ivy,
  rail,
  sail,
  milk,
  teal,
  tile,
  night,
  cedar,
  sand,
  ease,
} from '../../game/objects/courtyard.js';

function fireplace(p) {
  slab(p, 0xb86345, 0, 0.041, -0.09, 1.762, 0.499, 1.48, 0.268, clay);
  arch(p, night, 0, 0.108, 0.65, 1.047, 0.357, 0.071, 0.24, stain);
  for (let i = 0; i < 6; i++) {
    const a = i > 3 ? i - 4 + 0.45 : i;
    rod(
      p,
      i % 3 === 0 ? 0x995434 : 0x693326,
      [(a - 1.57) * 0.232, 0.174 + 0.14 * (i > 3), 0.667],
      [(a - 1.57) * 0.228, 0.174 + 0.145 * (i > 3), 0.772 + 0.031 * Math.sin(i * 2.6)],
      0.115,
      stain,
      0.096,
      7,
    );
  }
  slab(p, 0xe0af79, 0, 0.469, 0.094, 1.953, 0.151, 1.792, 0.289, lime, 0.038);
  // A thumb-shaped dome pulls up into one offset flue.
  ware(p, 0xf8dda9, 0, 0.584, -0.13, [
    [0, 1.826, 1.49, 0.295],
    [0.211, 1.846, 1.5, 0.332],
    [0.676, 1.701, 1.326, 0.428, -0.025, -0.046],
    [0.941, 1.35, 1.174, 0.46, -0.102, -0.076],
    [1.105, 1.087, 0.924, 0.387, -0.196, -0.109],
    [1.251, 0.756, 0.742, 0.258, -0.303, -0.152],
    [1.543, 0.631, 0.644, 0.166, -0.328, -0.167],
    [2.488, 0.566, 0.559, 0.12, -0.303, -0.139],
    [2.544, 0.521, 0.521, 0.117, -0.298, -0.135],
  ]);
  const flue = group(p, -0.302, 3.087, -0.26);
  slab(flue, 0xa04a35, 0, -0.128, 0, 0.64, 0.069, 0.633, 0.134, clay);
  slab(flue, 0xd9683e, 0, -0.015, 0, 0.743, 0.142, 0.731, 0.159, clay);
  slab(flue, 0x412431, 0, 0.116, 0, 0.475, 0.025, 0.452, 0.139, stain, 0.006);
  slab(flue, 0x251e2a, 0, 0.139, 0, 0.391, 0.014, 0.367, 0.107, stain, 0.004);
  const opening = group(p, 0, 0.616, 0.571);
  arch(opening, 0x9b3c29, 0, 0, -0.088, 1.48, 0.871, 0.277, 0.45, clay, 0.053);
  arch(opening, 0xcc5430, 0, 0.025, 0.003, 1.434, 0.812, 0.263, 0.476, clay, 0.048);
  arch(opening, 0x943523, 0, 0.02, 0.113, 1.326, 0.747, 0.11, 0.464, clay, 0.025);
  arch(opening, 0x341828, 0, 0.007, 0.187, 1.263, 0.718, 0.085, 0.461, stain, 0.022);
  arch(opening, 0xb9280d, 0, 0.004, 0.244, 1.138, 0.638, 0.027, 0.454, ember, 0.01);

  for (let i = 0; i < 4; i++) {
    const x = [-0.387, -0.174, 0.109, 0.337][i],
      h = [0.228, 0.409, 0.289, 0.351][i];
    sweep(
      opening,
      0xffcd3f,
      [
        [x - 0.016, 0, 0.312, 0.128, 0.026],
        [x + 0.036, h * 0.39, 0.315, 0.105, 0.023],
        [x - 0.027, h * 0.728, 0.313, 0.052, 0.019],
        [x + 0.022, h, 0.31, 0.006, 0.011],
      ],
      glow,
      { sides: 6, steps: 2 },
    );
  }
  // Place the peel on the stone ledge so it can come straight out of the fire.
  const peel = joint(p, 0, 0.656, 0);
  peel.name = 'Bread peel';
  slab(peel, 0xcd793f, 0, -0.033, 0, 1.066, 0.087, 0.708, 0.204, stain, 0.02);
  rod(peel, cedar, [0, -0.031, 0.209], [0, -0.076, 0.626], 0.068, stain, 0.062, 8);
  const bread = joint(peel, 0, 0.05, 0.016);
  bread.name = 'Baking loaf';
  loaf(bread, 0, 0, 0, 0.846).rotation.y = 0.063;
  const steam = [];
  for (let i = 0; i < 3; i++) {
    const puff = joint(flue);
    bead(puff, 0xf7e9cb, 0, 0, 0, 0.193, 0.219, 0.182, linen, 8);
    bead(puff, 0xffefdd, -0.137, -0.03, -0.029, 0.151, 0.166, 0.128, linen, 7);
    steam.push(puff);
  }
  return (t, phase) => {
    const reach = ease(0.539, 0.747, phase) - ease(0.853, 0.993, phase);
    peel.position.z = 0.304 + 1.021 * reach;
    const rise = 0.001 + 0.999 * ease(0.118, 0.703, phase) * (1 - ease(0.791, 0.86, phase));
    bread.scale.setScalar(rise);
    bread.position.y = 0.05 + ease(0.795, 0.866, phase) * 0.264;
    steam.forEach((p, i) => {
      const q = (0.33 * t + i / steam.length) % 1;
      p.position.set(0.75 * q * q - 0.056 * Math.sin(q * 6.28), 0.132 + 1.291 * q, 0.089 * Math.cos(4 * q));
      p.scale.setScalar(0.021 + Math.sin(Math.PI * q) ** 0.84 * (0.63 + 0.35 * q));
    });
  };
}

function rooftop(parent) {
  const p = group(parent, 0, 2.739, 0);
  slab(p, 0x9c5039, 0, -0.115, 0, 2.071, 0.093, 1.812, 0.361, clay);
  slab(p, milk, 0, -0.069, 0, 2.276, 0.174, 1.993, 0.398, lime);
  slab(p, 0xf0bf89, 0, 0.095, 0, 2.169, 0.043, 1.892, 0.387, lime, 0.012);
  const trough = group(p, -0.065, 0.125, -0.567);
  slab(trough, 0xc75935, 0, 0, 0, 1.889, 0.314, 0.612, 0.213, clay);
  slab(trough, 0xf28952, 0, 0.271, 0, 1.919, 0.075, 0.652, 0.211, clay);
  slab(trough, night, 0, 0.339, 0, 1.776, 0.021, 0.536, 0.153, stain, 0.006);
  for (let i = 0; i < 4; i++) {
    spray(
      trough,
      -0.672 + 0.437 * i,
      0.352,
      0.037,
      [0.426, 0.581, 0.482, 0.496][i],
      113 + i,
      [0xf6633d, 0, 0xf876b3, 0xdc3b44][i],
    );
  }
  rail(p, 0.089, 0.138, 0.849, 1.642, 0.332);
  rail(p, 0.986, 0.138, 0.314, 0.958, 0.332, Math.PI / 2);
  planter(p, -0.753, 0.134, 0.377, 0.865, teal, 0xff4539);
  planter(p, -0.312, 0.134, 0.517, 0.551, tile);
  ivy(p, -0.638, 0.324, 0.643, 0.346);
  // A gingham tea towel draped over the front rail.
  surface(
    p,
    0xe46247,
    12,
    6,
    (u, v) => {
      const r = v < 0.333 ? 0 : (v - 0.333) * 1.5;
      return [
        0.167 + u * 0.408,
        0.496 - 0.354 * r - 0.046 * Math.cos(u * 7) * r,
        0.655 + 0.239 * Math.min(v * 3, 1) + 0.024 * Math.sin(u * 17),
        tone(1 - 0.137 * Math.cos(u * 17)),
      ];
    },
    linen,
    false,
    true,
  );
}

export function bakery(root) {
  step(root, 0xcca780, 0.614, -0.268, 1.907, 2.89, 0.089, 0.034);
  step(root, 0xdabe96, 0.616, 1.177, 1.369, 0.708, 0.085, 0.153);
  step(root, 0xe5c895, 0.829, 1.627, 0.729, 0.334, 0.047, 0.16);
  step(root, 0xc9ad82, 0.152, 1.784, 0.441, 0.247, 0.047, 0.345);
  step(root, 0xd4b38a, -0.77, 0.476, 1.522, 1.486, 0.067, 0.24);
  const home = group(root, 0.414, 0, -0.729, -0.056);
  ware(home, milk, 0, 0, 0, [
    [0.015, 2.117, 1.894, 0.373],
    [0.139, 2.119, 1.897, 0.374],
    [0.344, 2.028, 1.844, 0.306],
    [1.332, 1.976, 1.806, 0.304],
    [1.675, 1.974, 1.809, 0.317],
    [2.74, 1.956, 1.752, 0.332],
  ]);
  const side = group(home, 0.97, 0, -0.052, Math.PI / 2);
  casement(side, 0.1, 1.667, 0, 0.659, 0.709, 0, 0x438278, false);
  arch(side, 0x9f5a3c, 0.01, 0.155, 0.017, 0.922, 1.306, 0.084, 0.403);
  arch(side, night, 0.01, 0.162, 0.068, 0.807, 1.234, 0.05, 0.337);
  arch(side, teal, 0.134, 0.173, 0.094, 0.522, 1.162, 0.036, 0.36);
  bead(side, 0xfac15b, -0.032, 0.694, 0.124, 0.046, 0.046, 0.063, clay);
  slab(side, sand, 0.01, 0.059, 0.16, 1.163, 0.15, 0.419, 0.166, lime);
  planter(side, -0.617, 0.108, 0.333, 0.764, 0x558791, 0xff4331);
  const front = group(home, 0.166, 0, 0.9);
  casement(front, 0.013, 1.701, 0.001, 0.824, 0.803, 0, teal, true);
  casement(front, 0, 0.694, 0.021, 1.17, 0.706, 0, 0, true);
  rooftop(home);
  sail(front, 0.184, 1.608, -0.016, 1.438, 0.682, 0.219, 0xce4831);
  for (let sign of [-1, 1]) {
    box(front, cedar, 0.185 + 0.685 * sign, 1.008, 0.626, 0.061, 0.747, 0.064, 0.017, stain);
  }
  slab(front, 0xad5635, 0.189, 0.089, 0.512, 1.33, 0.504, 0.654, 0.178, clay);
  slab(front, 0xf6ce8d, 0.189, 0.562, 0.526, 1.431, 0.127, 0.718, 0.19, lime);
  for (let i = 0; i < 3; i++) {
    loaf(front, -0.218 + 0.408 * i, 0.677, 0.542, 0.456).rotation.y = 1.287 - 0.103 * i;
  }
  planter(root, 1.496, 0.102, 0.856, 0.867, teal, 0xff683f);
  const oven = group(root, -0.862, 0, 0.046, 0.281);
  const fire = fireplace(oven);
  planter(root, -1.42, 0.018, 1.044, 0.883, tile, 0xff6042);
  return (t, { phase }) => fire(t, phase);
}
