import { smooth, TAU } from '../../scenery/core.js';
import { ball, band, beam, CANVAS, drum, GOLD, group, joint, rod, STONE, WOOD } from '../../game/objects/kit.js';
import { rings, tone } from '../../game/objects/sculpt.js';
import { sack, wheat } from '../../game/objects/produce.js';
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
  stone,
} from './wardrobe.js';

const blue = 0x416d89,
  deep = 0x304965,
  copper = 0xd07934,
  saffron = 0xf69b34;

function sails(root) {
  const mount = group(root, -0.434, 2.329, -0.387, 0.317);
  mount.rotation.x = -0.175;
  rod(mount, leather, [0, 0, 0.623], [0, 0, 1.286], 0.211, WOOD, 0.167);
  const rotor = joint(mount, 0, 0, 1.265);
  for (let i = 0; i < 4; i++) {
    const blade = group(rotor);
    blade.rotation.z = (i * TAU) / 4;
    beam(blade, cedar, [0, 0.088, 0], [0, 1.628, 0], 0.097, 0.106);
    // A loose sail is cut on the bias. The leading edge stays taut
    // against the arm while the trailing corner curls into the wind.
    const sail = (u, v) => {
      return [
        -0.442 * u * (1 - 0.54 * v) - 0.012,
        1.533 - v * 1.067 + 0.098 * u + 0.067 * v * u - 0.027 * Math.sin(u * Math.PI),
        0.035 + 0.132 * u + 0.053 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) - 0.055 * v * u,
        1 - 0.108 * u - 0.098 * v,
      ];
    };
    for (const [a, b, c] of [
      [0, 0.108, saffron],
      [0.108, 1, cream],
    ]) {
      cloth(blade, c, 5, b === 1 ? 5 : 1, (u, v) => sail(u, a + (b - a) * v), 0.045, CANVAS, true);
    }
    for (const v of [0, 1]) {
      const [x, y, z] = sail(1, v);
      rod(blade, honey, [0, y - 0.101, -0.014], [x - 0.047, y, z - 0.031], 0.033, WOOD, 0.037, 7);
    }
  }
  drum(rotor, deep, 0, 0, 0.08, 0.268, 0.184, 0.253, 0, 12).rotation.x = Math.PI / 2;
  drum(rotor, butter, 0, 0, 0.183, 0.179, 0.119, 0.15, GOLD, 12).rotation.x = Math.PI / 2;
  return rotor;
}

function grinding(root) {
  const bed = group(root, 1.285, 0, -0.098);
  drum(bed, leather, 0, 0.295, 0, 0.589, 0.654, 0.5, WOOD, 12);
  band(bed, honey, 0, 0.341, 0, 0.571, 0.089, 0.091, WOOD);
  drum(bed, flagstone, 0, 0.627, 0, 0.656, 0.206, 0.648, STONE, 14);
  drum(bed, 0xeed8a0, 0, 0.731, 0, 0.535, 0.064, 0.535, 0, 14);
  band(bed, cedar, 0, 0.75, 0, 0.661, 0.168, 0.099, WOOD, 14);
  rod(bed, leather, [0, 0.72, 0], [0, 1.317, 0], 0.076, WOOD);
  const orbit = joint(bed);
  orbit.name = 'Runner stone';
  const wheel = joint(orbit, 0, 1.027, 0.36875);
  wheel.name = 'Grinding wheel';
  drum(wheel, 0x937b70, 0, 0, 0, 0.295, 0.275, 0.295, STONE, 12);
  drum(wheel, 0xb59d8c, 0, 0.145, 0, 0.23, 0.037, 0.23, STONE, 12);
  rod(orbit, cedar, [0, 1.022, -0.234], [0, 1.022, 0.597], 0.069, WOOD);
  ball(orbit, butter, 0, 1.036, 0.591, 0.084, 0.092, 0.069, GOLD);
  slab(bed, honey, 0, 0.771, 0.727, 0.293, 0.088, 0.426, 0.051, WOOD).rotation.x = 0.203;
  const bag = joint(root, 1.291, 0.023, 1.217, 0.524);
  bag.name = 'Flour bag';
  sack(bag, 0, 0, 0, 1.061, 0, true);
  return (phase) => {
    orbit.rotation.y = phase * TAU;
    // 0.36875 / 0.295 = 1.25. The wheel rolls without sliding.
    wheel.rotation.set(Math.PI / 2, -phase * TAU * 1.25, 0);
    bag.scale.y = 0.542 + 0.434 * smooth(0.016, 0.829, phase) - 0.434 * smooth(0.924, 1, phase);
  };
}

export function mill(root) {
  const shell = group(root, -0.434, 0, -0.387);
  cut(
    shell,
    flagstone,
    [
      [0, 1.174, 1.229, 0.695],
      [0.262, 1.161, 1.191, 0.686],
      [0.356, 1.082, 1.127, 0.619],
    ],
    STONE,
    4,
  );
  cut(
    shell,
    blue,
    [
      [0.288, 1.12, 1.177, 0.643, 0, 0, 0.784],
      [0.434, 1.107, 1.144, 0.644],
      [1.3, 0.968, 1.016, 0.511],
      [1.49, 0.936, 1, 0.555],
    ],
    CANVAS,
    4,
  );
  cut(
    shell,
    plaster,
    [
      [1.356, 0.964, 0.997, 0.585],
      [1.686, 0.893, 0.91, 0.574],
      [2.66, 0.801, 0.844, 0.446, -0.032, -0.035],
    ],
    STONE,
    4,
  );
  slab(shell, deep, 0, 1.383, 0, 2.075, 0.18, 2.179, 0.597, WOOD);
  slab(shell, cedar, 0, 1.477, 0, 2.106, 0.124, 2.21, 0.595, WOOD);
  slab(shell, honey, 0, 1.536, 0, 2.1, 0.066, 2.189, 0.582, WOOD);
  slit(shell, 0.833, 2.031, -0.088, 0.265, 0.591, honey, Math.PI / 2);
  door(shell, -0.138, 0.166, 1.114, 0.784, 1.095, 0xb86432);
  // A shallow rolled brim and an off-centre crown, like Flint's work cap.
  const top = group(shell, -0.032, 0, -0.037);
  slab(top, leather, 0, 2.582, 0, 2.071, 0.197, 2.103, 0.731, WOOD);
  cut(
    top,
    saffron,
    [
      [2.59, 1.021, 1.041, 0.684],
      [2.65, 1.139, 1.144, 0.792],
      [2.736, 1.157, 1.162, 0.8],
      [2.816, 1.127, 1.138, 0.804],
      [2.845, 1.051, 1.097, 0.814],
    ],
    CANVAS,
    5,
  );
  rings(
    top,
    copper,
    [
      [2.749, 1.094, 1.121],
      [2.922, 1.036, 1.077, 1.1, -0.014],
      [3.147, 0.932, 0.913, 1.021, -0.058],
      [3.411, 0.633, 0.557, 0.779, -0.148],
      [3.498, 0.346, 0.233, 0.48, -0.172],
      [3.524, 0.00003, -0.121, 0.12106, -0.191],
    ],
    CANVAS,
    {
      shape: 0.736,
      segments: 32,
      steps: 2,
      adjust: (p, a, t) => {
        const seam = Math.pow(0.5 + 0.5 * Math.cos(8 * a), 3);
        const bump = Math.sin(t * Math.PI) * seam;
        p[0] *= 1 - 0.023 * bump;
        p[2] *= 1 - 0.023 * bump;
        p[1] += 0.031 * Math.sin(a * 2 + t) * (1 - t) - 0.024 * bump;
        p[3] = tone(0.918 + 0.114 * t - 0.123 * bump);
        return p;
      },
    },
  );
  const rotor = sails(root);
  const spin = grinding(root);
  const bundle = group(root, -1.313, 0.034, 0.977, 0.984);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.42;
    const ear = wheat(bundle, 0.083 * Math.sin(a), 0, 0.073 * Math.cos(a), 0.929 + 0.095 * Math.sin(a * 3));
    ear.rotation.z = 0.291 * Math.sin(a);
    ear.rotation.x = 0.248 * Math.cos(a);
  }
  drum(bundle, cedar, 0, 0.17, 0, 0.273, 0.336, 0.324, WOOD, 11);
  band(bundle, honey, 0, 0.342, 0, 0.34, 0.081, 0.058, WOOD, 11);
  stone(root, -0.538, 1.373, 0.877, 0.53, 0.061);
  stone(root, 0.174, 1.647, 0.389, 0.313, -0.251);
  return (_t, { phase }) => {
    rotor.rotation.z = 0.521 - phase * TAU;
    spin(phase);
  };
}
