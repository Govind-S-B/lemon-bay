import { surface } from './sculpt.js';
import { Shape, TAU, random, smooth } from '../../scenery/core.js';
import { group, joint, box, ball, drum, timber, beam, band, ring, WOOD, STONE, METAL, GOLD } from './kit.js';
import { dressed, hew } from './planes.js';
import { sides, fieldstone, bolt, post, heart } from './joinery.js';
import { smoke } from './effects.js';
import { wheat, sack } from './produce.js';

const aged = 0x97502a,
  iron = 0x454052;

// An edge-runner mill. The stone is carried on a transverse axle. Its
// rolling speed comes from the two radii, so it treads the meal without slip.
function carriage(p) {
  // The two pairs of feet are splayed out from the coffer underneath.
  hew(
    p,
    0x38262a,
    [
      [0.086, 0.98, 0.965, 0, 0, 0.672],
      [0.719, 0.944, 0.928],
    ],
    0.12,
    0.064,
    WOOD,
  );
  for (let j = 0; j < 4; j++) {
    const d = group(p, 0, 0, 0, (j * TAU) / 4);
    for (const k of [-1, 0, 1])
      timber(d, k ? 0x77402a : 0x814528, 0.408 * k, 0.458, 0.933, 0.41, 0.633, 0.131, 0.031);
    timber(d, 0x5f3326, 0, 0.263, 0.995, 1.671, 0.196, 0.16, 0.041);
    timber(d, 0x74442d, 0, 0.756, 1.077, 2.489, 0.246, 0.216, 0.041);
    const a = group(d, 0.877, 0, 0.897, 0.024);
    fieldstone(
      a,
      j % 2 ? 0x968683 : 0xb3a399,
      0.064,
      0.008,
      0.046,
      0.793,
      0.392,
      0.731,
      2148 + j * 263,
      j * 0.073,
    );
    const leg = post(a, 0.051, 0.08, 0.974, 0.441, j % 2 ? heart : 0x8f4d2e, -0.061);
    leg.rotation.x = -0.094;
    box(leg, iron, 0.016, 0.356, -0.002, 0.48, 0.141, 0.496, 0.041, METAL);
    box(leg, iron, -0.05, 0.752, -0.008, 0.483, 0.17, 0.488, 0.032, METAL);
    bolt(leg, -0.048, 0.753, 0.249, 0.051, 0xa19686);
    const shoe = group(leg, 0, 0, 0, Math.PI * 0.5);
    bolt(shoe, 0.016, 0.751, 0.184, 0.05, 0xaba08c);
  }
  for (let j = -2; j <= 2; j++) {
    const plank = timber(
      p,
      [0x88472a, 0xa16532, 0x995933, 0x96502a, 0xb56b36][j + 2],
      j * 0.505,
      0.928,
      0.011 * Math.sin(9 * j),
      0.499,
      0.228,
      2.469 + 0.081 * Math.cos(j * 2),
      0.043,
    );
    plank.rotation.z = 0.013 * Math.cos(j);
  }
  for (const s of sides)
    for (const k of sides) drum(p, iron, s * 1.035, 1.039, k * 1.067, 0.06, 0.033, 0.05, METAL, 7);
  fieldstone(p, 0xaf9780, 0.876, 0.014, 1.278, 0.596, 0.191, 0.361, 3127, -0.184, false);
  fieldstone(p, 0x8f8176, 1.305, 0.004, 0.922, 0.371, 0.276, 0.328, 81, 0.527, false);
}

// Stone has a worn track and chipped shoulders. Keep each bevel's large
// planes quiet. A subset of the cuts recedes below its neighbours.
function turning(p, c, profile, count, seed, rough = 0.012) {
  const r = random(seed),
    mesh = new Shape();
  const cuts = Array.from({ length: count }, () => [r(-1, 1), r(0, 1) ** 4, r(0.967, 1.016)]);
  for (const [j, [radius, height, value, distress = 0]] of profile.entries()) {
    for (let i = 0; i < count; i++) {
      const [shift, wear, tint] = cuts[i];
      const a = ((i + 0.13 * shift) * TAU) / count;
      const rad = radius * (1 + rough * shift) - wear * distress;
      const h = height + (rough * shift * 0.52 - wear * distress * 0.368);
      const k = value * tint * (1 - wear * distress * 1.196);
      const index = mesh.point(rad * Math.sin(a), h, rad * Math.cos(a), [k, k, k]);
      const nxt = i === count - 1 ? index - count + 1 : index + 1;
      if (j) mesh.quad(index - count, nxt - count, nxt, index);
    }
  }
  return dressed(p, c, mesh, 0.246, STONE);
}
function pan(p) {
  turning(
    p,
    0xb4a296,
    [
      [0.012, 1, 0.686],
      [1.137, 1, 0.723],
      [1.232, 1.084, 0.849, 0.037],
      [1.25, 1.316, 0.982, 0.018],
      [1.184, 1.396, 1.091, 0.051],
      [1.056, 1.377, 1.014],
      [1.013, 1.25, 0.841],
      [0.014, 1.244, 0.78],
    ],
    21,
    924,
  );
  band(p, iron, 0, 1.15, 0, 1.261, 0.123, 0.082, METAL, 18);
  for (let j = 0; j < 9; j++) {
    const cap = group(p, 0, 0, 0, (j * TAU) / 9);
    bolt(cap, 0, 1.146, 1.261, 0.044, 0x9a887d);
  }
  drum(p, 0xe9b259, 0, 1.215, 0, 1.044, 0.118, 1.014, 0, 18);
  const r = random(19424);
  for (let i = 0; i < 131; i++) {
    const a = i * 2.3999,
      d = i % 3 ? r(0.867, 1.002) : r(0.238, 0.394);
    const oat = ball(
      p,
      i % 4 ? 0xffca57 : 0xffe574,
      d * Math.cos(a),
      1.285,
      d * Math.sin(a),
      r(0.032, 0.067),
      r(0.018, 0.055),
      0.038,
      0,
      0,
    );
    oat.rotation.y = a + r(-0.186, 0.091);
  }
}
function runner(p) {
  const r = 0.701,
    track = 0.642;
  const sweep = joint(p, 0, 1.29 + r, 0);
  sweep.name = 'Runner stone';
  drum(p, 0x63534d, 0, 1.465, 0, 0.267, 0.432, 0.241, METAL, 10);
  drum(p, 0xa66634, 0, 1.812, 0, 0.171, 1.076, 0.15, WOOD, 9);
  drum(sweep, 0x55362b, 0, 0, 0, 0.247, 0.384, 0.251, WOOD, 9);
  for (const s of sides) drum(sweep, iron, 0, s * 0.181, 0, 0.266, 0.091, 0.265, METAL, 10);
  drum(sweep, 0xdc8730, 0, 0.241, 0, 0.179, 0.147, 0.199, GOLD, 9);
  drum(sweep, 0xfdb438, 0, 0.337, 0, 0.195, 0.076, 0.162, GOLD, 9);
  beam(sweep, aged, [-1.212, 0.004, 0], [1.165, 0.002, 0], 0.223, 0.231, WOOD, 0.032);
  for (const x of [-1.177, -0.445, 0.277, 0.978]) {
    box(sweep, iron, x, 0, 0, 0.136, 0.267, 0.256, 0.027, METAL);
    drum(sweep, 0xd3974a, x, 0.137, 0, 0.044, 0.029, 0.04, GOLD, 6);
  }
  // A paddle trails in the grain on the opposite arm.
  const rake = group(sweep, -0.745, 0, 0, 0.066);
  timber(rake, 0xc08046, 0, -0.224, 0, 0.138, 0.788, 0.14, 0.025);
  box(rake, 0x654236, 0, -0.501, 0, 0.214, 0.106, 0.165, 0.026);
  const scoop = group(rake, 0, -0.587, 0.026, 0.423);
  scoop.rotation.x = 0.185;
  timber(scoop, 0xd19448, 0, 0, 0, 0.489, 0.213, 0.12, 0.024);
  timber(rake, heart, 0, 0.017, 0, 0.423, 0.328, 0.319, 0.062);
  // The wheel leaves a shallow, paler ribbon of ground flour. On the
  // return pass the wooden paddle pushes a bank of grain over the furrow.
  surface(
    sweep,
    0xffdc94,
    46,
    16,
    (u, v) => {
      const a = (u - 1) * Math.PI * 1.955;
      const d = 0.279 + 0.698 * v;
      const centre = Math.sin(Math.PI * v);
      const wave = Math.exp(-Math.pow((u - 0.492) * 25, 2));
      const furrow = smooth(0.47, 0.542, u) - smooth(0.968, 1, u);
      const pressed = furrow * centre ** 3;
      const crest = Math.sin(Math.PI * v * 3) ** 4 * furrow;
      const y = -r + centre * (0.018 + 0.034 * crest + 0.079 * wave) - 0.03 * pressed;
      const tone = 0.965 + 0.026 * Math.sin(a * 16 + v * 17) + 0.033 * Math.sin(v * 8) + 0.033 * wave;
      return [
        d * Math.sin(a),
        y,
        d * Math.cos(a),
        [tone, 0.856 * tone + 0.119 * pressed, 0.748 * tone + 0.236 * pressed],
      ];
    },
    0,
    false,
    true,
  ).rotation.y = Math.PI / 2;
  const hoop = group(sweep, track, 0, 0);
  hoop.rotation.z = -Math.PI / 2;
  const wheel = joint(hoop);
  wheel.name = 'Grinding wheel';
  turning(
    wheel,
    0xb8afa3,
    [
      [0.127, -0.245, 0.731],
      [r - 0.128, -0.238, 0.84, 0.045],
      [r - 0.031, -0.181, 0.96, 0.024],
      [r, -0.127, 0.985],
      [r, 0.138, 1.012],
      [r - 0.024, 0.189, 1.016, 0.029],
      [r - 0.113, 0.233, 1.086, 0.056],
      [0.294, 0.227, 0.963],
      [0.192, 0.198, 0.844],
      [0.127, 0.18, 0.751],
    ],
    19,
    7115,
    0.008,
  );
  for (let i = 0; i < 9; i++) {
    const a = group(wheel, 0, 0, 0, (TAU * i) / 9);
    // Shallow chisel strokes stop short of the polished track.
    const gouge = group(a, 0.011, 0.225, 0.433, 0.25);
    box(gouge, 0x87776d, 0, 0, 0, 0.04, 0.011, 0.226, 0.006, STONE);
    box(gouge, 0xd2c4ae, 0.018, -0.001, 0, 0.021, 0.014, 0.199, 0.004, STONE);
  }
  drum(wheel, iron, 0, -0.231, 0, 0.277, 0.097, 0.287, METAL, 10);
  drum(wheel, 0xb4793f, 0, -0.28, 0, 0.181, 0.076, 0.201, GOLD, 8);
  drum(wheel, iron, 0, 0.229, 0, 0.267, 0.106, 0.239, METAL, 10);
  drum(wheel, 0xbd813e, 0, 0.279, 0, 0.181, 0.08, 0.169, GOLD, 8);
  drum(hoop, 0x704334, 0, 0.499, 0, 0.14, 0.138, 0.156, WOOD, 8);
  drum(hoop, iron, 0, 0.586, 0, 0.133, 0.089, 0.132, METAL, 8);
  drum(hoop, 0xb18f65, 0, 0.639, 0, 0.082, 0.048, 0.073, GOLD, 7);
  return (t) => {
    const rotation = -1.826 + 0.836 * t + 0.041 * Math.sin(t * 2);
    sweep.rotation.y = rotation;
    wheel.rotation.y = (-rotation * track) / r;
  };
}

function catchment(p) {
  const sluice = group(p, 0.052, 1.236, 1.112, 0.012);
  sluice.rotation.x = 0.341;
  timber(sluice, 0xb5763f, 0, 0, 0.242, 0.479, 0.077, 0.72, 0.022);
  for (const s of sides) timber(sluice, aged, s * 0.224, 0.054, 0.242, 0.088, 0.174, 0.721, 0.028);
  const flour = joint(p, 0.063, 0, 1.666);
  flour.name = 'Flour bag';
  sack(flour, 0, 0, 0, 0.887, 0.498, true);
  const cloud = smoke(p, 0.055, 0.633, 1.668, 0.244);
  const flow = joint(sluice);
  const sift = joint(p, 0.059, 1.06, 1.679);
  for (let i = -1; i <= 1; i++) {
    const grain = 0xffedb9;
    drum(sift, grain, i * 0.054, -0.19, 0.019 * Math.sin(i * 12), 0.047, 0.509, 0.043, 0, 8);
    box(flow, grain, i * 0.062, 0.068, 0.325, 0.094, 0.054, 0.577, 0.021);
  }
  const scatter = [];
  for (let i = 0; i < 9; i++) {
    const speck = joint(sift);
    ball(speck, 0xffe6a8, 0, 0, 0, 0.022, 0.037, 0.021, 0, 0);
    scatter.push(speck);
  }
  return (t, phase, stock) => {
    const loaded = smooth(0.018, 0.784, phase) - smooth(0.85, 0.992, phase);
    const stream = smooth(0.01, 0.095, phase) - smooth(0.688, 0.806, phase);
    flow.visible = sift.visible = stream > 0.01;
    sift.scale.x = flow.scale.x = stream * (0.931 + 0.088 * Math.cos(t * 17));
    sift.scale.y = 1.212 - loaded * 0.374;
    sift.scale.z = stream;
    for (const [i, q] of scatter.entries()) {
      const f = (3.171 * t + i * 0.618) % 1;
      q.position.set(
        (0.051 + 0.123 * f) * Math.sin(i * 4.35),
        -0.479 * f * f,
        0.084 * Math.cos(i * 6.831) + f * 0.078,
      );
      q.rotation.y = t * 4;
    }
    cloud(t);
    flour.scale.x = flour.scale.z = 0.891 + 0.106 * loaded + 0.034 * stock;
    flour.scale.y = 0.732 + 0.271 * loaded;
  };
}
function sheaf(p, x, z, angle) {
  const b = group(p, x, 0.021, z, angle);
  b.rotation.z = 0.134;
  const r = random(885);
  for (let i = 0; i < 12; i++) {
    const a = 2.39996 * i,
      dist = 0.085 * Math.sqrt(i);
    const ear = wheat(b, dist * Math.sin(a), 0.021, dist * Math.cos(a), r(1.019, 1.344));
    ear.rotation.z = -dist * 0.671 * Math.sin(a);
    ear.rotation.x = dist * 0.786 * Math.cos(a);
    ear.rotation.y = r(-0.713, 0.841);
    ear.scale.y *= 1.221;
  }
  drum(b, 0xc68a30, 0, 0.361, 0, 0.363, 0.721, 0.206, 0, 13);
  for (let i = 0; i < 3; i++) ring(b, 0x8d4b24, 0, 0.572 + i * 0.058, 0, 0.363 - i * 0.006, 0.047, WOOD, 12);
}
export function mill(root) {
  const p = group(root, 0.04, 0.006, -0.274, 0.086);
  p.scale.setScalar(0.978);
  carriage(p);
  pan(p);
  const grind = runner(p);
  const pour = catchment(p);
  sheaf(p, -1.391, 0.241, 0.509);
  sack(p, -1.318, 0.032, 1.221, 1.025, 0.512).rotation.z = 0.118;
  sack(p, -0.788, 0.011, 1.418, 0.698, 0.922).rotation.z = -0.295;
  return (t, { phase, stock }) => {
    grind(t);
    pour(t, phase, stock);
  };
}
