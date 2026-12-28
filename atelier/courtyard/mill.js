import { TAU } from '../../scenery/core.js';
import { group, joint, box, beam, rod, drum, band, GOLD } from '../../game/objects/kit.js';
import { surface, tone, rings } from '../../game/objects/sculpt.js';
import { sack, wheat } from '../../game/objects/produce.js';
import { lime, clay, stain, linen, glaze } from '../../game/objects/fresco.js';
import {
  step,
  slab,
  ware,
  arch,
  casement,
  milk,
  night,
  cedar,
  tile,
  ink,
} from '../../game/objects/courtyard.js';

function sails(root) {
  const axis = group(root, -0.517, 2.461, 0.877, 0.259);
  axis.rotation.x = -0.396;
  rod(axis, cedar, [0, 0, -0.948], [0, 0, 0.271], 0.172, stain, 0.118, 12);
  const wing = joint(axis, 0, 0, 0.212);
  for (let j = 0; j < 4; j++) {
    const arm = group(wing);
    arm.rotation.z = (j * TAU) / 4;
    beam(arm, 0x643425, [0, 0.088, 0], [0, 1.189, 0], 0.071, 0.073, stain, 0.01);
    for (let k of [0.45, 1.129]) {
      const a = 0.073 + k * 0.241;
      rod(arm, 0x9c5535, [-0.046, k, 0], [a, k - 0.049, -0.068 * k], 0.026, stain, 0.019, 6);
    }
    // The cloth is laced along one edge of the spar and twists under load.
    const point = (u, v) => {
      const flap = Math.sin(Math.PI * u);
      const b = 0.129 + 0.233 * v;
      return [
        0.011 + u * b,
        0.278 + v * 0.853 - 0.051 * u + 0.059 * flap * v,
        0.026 + flap * 0.092 - 0.134 * u * v + 0.027 * Math.sin(Math.PI * v),
        tone(0.854 + 0.172 * flap + 0.043 * u),
      ];
    };
    surface(arm, 0xfff1ce, 6, 9, point, linen);
    surface(
      arm,
      0xb55133,
      6,
      1,
      (u, v) => {
        const a = point(u, 0.831 + 0.063 * v);
        a[2] += 0.009;
        return a;
      },
      linen,
    );
  }
  drum(wing, 0x893f2b, 0, 0, 0.025, 0.21, 0.181, 0.203, stain, 12).rotation.x = Math.PI / 2;
  drum(wing, 0xdf8832, 0, 0, 0.128, 0.133, 0.108, 0.111, GOLD, 11).rotation.x = Math.PI / 2;
  return (phase) => {
    wing.rotation.z = 0.479 - phase * TAU;
  };
}

function tower(root) {
  const p = group(root, -0.731, 0, -0.56, 0.417);
  rings(
    p,
    0x975134,
    [
      [0, 1.053, 0.983],
      [0.186, 1.071, 1.04],
      [0.346, 1.017, 0.985],
      [0.414, 0.966, 0.956],
    ],
    clay,
    { segments: 15, steps: 1, shape: 0.861 },
  );
  rings(
    p,
    milk,
    [
      [0.261, 1.019, 1.007],
      [0.444, 1.006, 0.989],
      [0.888, 0.927, 0.948],
      [1.899, 0.841, 0.818],
      [2.678, 0.729, 0.72],
      [2.932, 0.732, 0.714],
    ],
    lime,
    {
      segments: 15,
      steps: 2,
      shape: 0.861,
      adjust: (a, t, u) => {
        a[0] += 0.051 * u + 0.012 * Math.sin(3 * t);
        a[2] += 0.027 * Math.sin(t * 4);
        return a;
      },
    },
  );
  const entry = group(p, -0.246, 0.132, 0.967, -0.209);
  arch(entry, cedar, 0, 0.008, 0, 0.768, 1.22, 0.149, 0.394);
  arch(entry, night, 0, 0.036, 0.088, 0.683, 1.135, 0.077, 0.389);
  arch(entry, 0xb95131, -0.085, 0.046, 0.132, 0.477, 1.067, 0.042, 0.391);
  box(entry, 0xf9b05c, 0.069, 0.516, 0.177, 0.061, 0.074, 0.051, 0.016, clay);
  slab(entry, 0xcfa679, 0, -0.092, 0.108, 0.963, 0.149, 0.369, 0.118, lime);
  drum(p, ink, 0.038, 2.774, 0.01, 0.857, 0.118, 0.826, stain, 15);
  drum(p, tile, 0.038, 2.88, 0.01, 0.884, 0.12, 0.861, clay, 15);
  // A low hand-set copper cap, gently pinched to one side.
  rings(
    group(p, 0.038, 2.898, 0.01),
    0x337977,
    [
      [-0.041, 0.853, 0.834],
      [0.025, 1.035, 1.019],
      [0.123, 0.99, 0.986],
      [0.249, 0.812, 0.838],
      [0.605, 0.46, 0.494, undefined, 0.036],
      [0.758, 0.179, 0.162, undefined, 0.085],
      [0.789, 0.034, 0.024, undefined, 0.091],
    ],
    glaze,
    {
      segments: 14,
      steps: 2,
      shape: 0.876,
      adjust: (a, t, u) => {
        const band = 0.017 * Math.cos(t * 7);
        a[1] += 0.041 * Math.sin(t + 0.23) * (1 - u) + band;
        a[3] = tone(0.742 + 0.356 * u + band * 3.8);
        return a;
      },
    },
  );
  drum(p, 0xb65f3d, 0.119, 3.715, 0.01, 0.111, 0.207, 0.093, clay, 10);
  drum(p, 0xe18c46, 0.119, 3.819, 0.01, 0.155, 0.09, 0.128, clay, 10);
}

// A powered edge runner. The stone's local axle sits along its vertical
// axis before it is tipped onto the race. Its turn follows distance rolled.
function millstone(root) {
  const p = group(root, 0.809, 0.016, 0.794, 0.116);
  drum(p, 0xb08d79, 0, 0.153, 0, 0.791, 0.291, 0.753, lime, 13, 0.056);
  drum(p, 0xe2c697, 0, 0.314, 0, 0.831, 0.151, 0.825, lime, 14, 0.047);
  band(p, 0xcba67c, 0, 0.429, 0, 0.846, 0.186, 0.108, lime, 14);
  drum(p, 0xa57553, 0, 0.391, 0, 0.732, 0.051, 0.731, clay, 14);
  drum(p, 0xf5d38d, 0, 0.424, 0, 0.699, 0.073, 0.699, lime, 14);
  const stage = joint(p, 0, 0.459, 0);
  stage.name = 'Runner stone';
  drum(stage, cedar, 0, 0.271, 0, 0.079, 0.549, 0.081, stain, 9);
  // Equal orbit and wheel radii close the seam at the end of the cycle.
  const radius = 0.376;
  const arm = group(stage, radius, radius, 0);
  arm.rotation.z = -Math.PI / 2;
  const roller = joint(arm);
  roller.name = 'Grinding wheel';
  drum(roller, 0x836962, 0, 0, 0, radius, 0.309, radius, lime, 12, 0.037);
  for (const sign of [-1, 1]) {
    drum(roller, 0xb99a75, 0, sign * 0.154, 0, 0.263, 0.041, 0.265, lime, 10);
    drum(roller, ink, 0, sign * 0.178, 0, 0.126, 0.054, 0.131, stain, 9);
    box(roller, 0x614339, 0.182, sign * 0.172, 0, 0.173, 0.041, 0.057, 0.012, stain);
  }
  rod(stage, cedar, [-0.651, radius, 0], [0.682, radius, 0], 0.045, stain, 0.053, 9);
  rod(stage, 0x713824, [-0.512, radius, 0], [-0.528, 0.043, 0], 0.041, stain, 0.042, 8);
  box(stage, 0xc87942, -0.512, 0.056, 0, 0.289, 0.082, 0.047, 0.016, stain);
  return (phase) => {
    stage.rotation.y = phase * TAU + 0.371;
    roller.rotation.y = -phase * TAU;
  };
}

function granary(root) {
  const p = group(root, 0.769, 0, -0.887, -0.073);
  ware(
    p,
    0xebc59a,
    0,
    0.002,
    0,
    [
      [0, 1.618, 1.39, 0.196],
      [0.219, 1.616, 1.392, 0.187],
      [1.314, 1.534, 1.343, 0.216],
      [1.857, 1.491, 1.325, 0.237],
    ],
    lime,
    (v, x, z, r) => {
      v[1] -= 0.389 * x * r * r;
      return v;
    },
  );
  const roof = group(p, 0.041, 1.892, -0.019);
  roof.rotation.z = -0.374;
  slab(roof, 0x873727, 0, -0.041, 0, 1.971, 0.174, 1.698, 0.13, stain);
  // Broad overlapping courses of sun-baked clay.
  for (let j = 0; j < 4; j++) {
    const x = 0.757 - 0.496 * j;
    const course = group(roof, x, 0.144, 0);
    course.rotation.z = 0.097;
    slab(course, [0xcb593c, 0xd2623a, 0xb95035, 0xc05938][j], 0, 0, 0, 0.584, 0.104, 1.739, 0.087, clay, 0.029);
    for (let i = 0; i < 4; i++) {
      const z = 0.302 * (i * 1.669 - 2.527);
      rod(course, 0xd17045, [-0.297, 0.098, z], [0.288, 0.098, z], 0.033, clay, 0.059, 9);
    }
  }
  const side = group(p, 0.777, 0.008, -0.15, Math.PI / 2);
  casement(side, 0.047, 0.762, 0, 0.614, 0.521, 0, 0, true);
  const outlet = group(p, 0.509, 0, 0.632, 0.898);
  arch(p, night, 0.436, 0.692, 0.674, 0.495, 0.612, 0.103, 0.22);
  slab(outlet, 0x8f542b, 0, 0.793, 0.282, 0.368, 0.102, 0.528, 0.061, stain);
  for (const sign of [-1, 1]) {
    box(outlet, 0xc68543, 0.174 * sign, 0.874, 0.279, 0.052, 0.112, 0.543, 0.017, stain);
  }
  slab(outlet, 0xf6d493, 0, 0.887, 0.28, 0.308, 0.042, 0.504, 0.042, lime, 0.011);
  const flour = joint(root, 1.596, 0.887, 0.132);
  rings(
    flour,
    0xffe7b8,
    [
      [-1, 0.063, 0.053],
      [-0.57, 0.05, 0.049],
      [-0.211, 0.057, 0.058],
      [-0.078, 0.089, 0.087],
      [0.011, 0.127, 0.081],
    ],
    lime,
    { steps: 1, segments: 8 },
  );
  const bag = joint(root, 1.651, 0.038, 0.046, 0.691);
  bag.name = 'Flour bag';
  sack(bag, 0, 0, 0, 0.703, 0, true);
  sack(root, -0.544, 0.026, 1.273, 0.763, 0.946);
  const bin = group(root, -1.42, 0.049, 0.782, 0.085);
  drum(bin, 0x98614b, 0, 0.202, 0, 0.247, 0.392, 0.297, stain, 10);
  band(bin, 0x64524b, 0, 0.309, 0, 0.307, 0.074, 0.049, stain, 11);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    const stalk = wheat(bin, 0.127 * Math.sin(a), 0.334, 0.137 * Math.cos(a), 0.772 + 0.081 * (i % 3));
    stalk.rotation.z = -0.237 * Math.sin(a);
    stalk.rotation.x = 0.183 * Math.cos(a);
    stalk.rotation.y = 0.449;
  }
  return (phase) => {
    bag.scale.y = 0.428 + 0.608 * phase;
    flour.scale.y = 0.928 - 0.55 * bag.scale.y;
    flour.scale.x = 0.885 + 0.107 * Math.sin(phase * TAU * 7);
    flour.visible = phase > 0.013 && phase < 0.988;
  };
}

export function mill(root) {
  step(root, 0xd2ac7c, -0.762, 0.671, 1.288, 1.079, 0.083, 0.378);
  step(root, 0xe1bf8c, -0.827, 1.279, 0.826, 0.438, 0.042, 0.38);
  tower(root);
  const turn = sails(root),
    spin = millstone(root),
    fill = granary(root);

  return (t, { phase }) => {
    turn(phase);
    spin(phase);
    fill(phase);
  };
}
