import { TAU, smooth, random } from '../../scenery/core.js';
import { group, joint, box, ball, drum, rod, timber, beam, relief, WOOD, GLASS, METAL } from './kit.js';
import {
  milk,
  espresso,
  cedar,
  caramel,
  flax,
  foundation,
  pitchedRoof,
  pane,
  fence,
  leafSpray,
  flowerBox,
  steps,
} from './craft.js';
import { berry, basket } from './produce.js';

const barnRed = 0x9f5137;
function barn(parent) {
  const p = group(parent, -0.673, 0, -0.631);
  foundation(p, 2.022, 2.27);
  box(p, barnRed, 0, 1.068, 0, 1.993, 1.791, 2.191, 0.042);
  relief(
    p,
    barnRed,
    0,
    1.86,
    0,
    [
      [-0.999, -0.13],
      [1, -0.13],
      [1, 0.167],
      [0.61, 0.939],
      [0, 1.243],
      [-0.61, 0.939],
      [-1, 0.167],
    ],
    2.089,
    0.042,
    WOOD,
  );
  const wall = group(p, 0.998, 1.174, 0, Math.PI * 0.5);
  for (let j = -4; j <= 4; j++) {
    timber(wall, j % 2 ? 0xb36949 : 0xab5e3f, j * 0.241, -0.126, 0.002, 0.237, 1.449, 0.095, 0.016);
    timber(p, j % 2 ? 0xa5563c : 0xae5f41, j * 0.216, 1.02, 1.104, 0.209, 1.469, 0.078, 0.019);
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      timber(p, milk, a * 0.942, 1.034, b * 1.034, 0.143, 1.638, 0.181, 0.028);
    }
  timber(p, milk, 0, 1.662, 1.115, 2.056, 0.168, 0.172, 0.025);
  for (const x of [-0.664, 0.664]) timber(p, milk, x, 0.942, 1.162, 0.112, 1.304, 0.145, 0.026);
  for (const side of [-1, 1]) {
    const gate = group(p, side * 0.319, 0.955, 1.21);
    timber(gate, 0x83412f, 0, 0, 0, 0.635, 1.292, 0.116, 0.021);
    for (let i = 0; i < 3; i++)
      timber(gate, barnRed, (i - 1) * 0.201, 0.019, 0.067, 0.194, 1.157, 0.059, 0.014);
    timber(gate, milk, -side * 0.284, 0, 0.108, 0.063, 1.29, 0.063, 0.017);
    for (const dir of [-1, 1])
      beam(gate, milk, [-0.278, dir * 0.562, 0.11], [0.278, -dir * 0.562, 0.11], 0.082, 0.073);
    box(gate, espresso, -side * 0.18, 0.202, 0.139, 0.071, 0.167, 0.072, 0.024);
  }
  steps(p, 0, 1.311, 1.318, 0.313, 2);

  pane(wall, 0, 0.023, 0.071, 0.654, 0.617, milk);
  flowerBox(wall, 0, -0.456, 0.163, 0.833);
  pitchedRoof(
    p,
    [
      [0, 3.168],
      [0.397, 3.005],
      [0.719, 2.786],
      [0.974, 2.31],
      [1.186, 1.736],
    ],
    2.558,
    [0x6a745f, 0x666f5c, 0x667564, 0x74816a, 0x697768],
    71,
    cedar,
  );
  // Open hayloft. The fruit belongs in the beds and the wicker basket.
  timber(p, cedar, 0, 2.265, 1.084, 0.843, 0.867, 0.105);
  box(p, 0x4c3026, 0, 2.267, 1.142, 0.717, 0.761, 0.042, 0.029);
  timber(p, caramel, 0, 1.894, 1.184, 0.964, 0.123, 0.268);
  for (const side of [-1, 1]) {
    const door = group(p, side * 0.509, 2.261, 1.188, -side * 0.275);
    timber(door, 0xbb8056, 0, 0, 0, 0.285, 0.725, 0.085, 0.019);
    for (const h of [-0.24, 0.24]) timber(door, cedar, 0, h, 0.036, 0.307, 0.096, 0.069, 0.014);
  }
  const bale = group(p, 0, 2.065, 1.231, 0.092);
  box(bale, 0xd19a40, 0, 0, 0, 0.588, 0.261, 0.364, 0.058);
  for (const x of [-0.167, 0.139]) box(bale, 0x916334, x, 0, 0, 0.033, 0.278, 0.377, 0.009);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.066;
    rod(
      bale,
      i % 3 ? 0xf0c66b : 0xc7883e,
      [x, 0.077, 0.078],
      [x * 1.21, 0.168 + 0.065 * Math.sin(4 * i), 0.157],
      0.024,
      0,
      0.007,
      6,
    );
  }
}

// Two shallow beds ripen in a wave, with a staggered harvest and regrowth.
function beds(root) {
  const r = random(536);
  const fruit = [];
  for (let i = 0; i < 2; i++) {
    const p = group(root, 0.877 + i * 0.702, 0, -0.063);
    box(p, 0x7d442c, 0, 0.084, 0, 0.696, 0.194, 3.161, 0.092);
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * 0.755;
      const a = group(p, r(-0.061, 0.061), 0.177, z);
      leafSpray(a, 0, 0, 0, 0.483, 701 + i * 4 + j, j === 1 ? milk : false);
      const crop = joint(a, -0.031, 0.416, 0.076, r(-0.83, 0.77));
      fruit.push(crop);
      berry(crop, 0.008, 0, 0, 0.424).rotation.z = r(-0.651, 0.568);
      berry(crop, 0.205, -0.128, 0.19, 0.271).rotation.z = -0.627;
    }
  }
  return (phase) =>
    fruit.forEach((p, i) => {
      const t = (phase + 0.049 * i) % 1;
      const size = 0.397 + 0.626 * (smooth(0.01, 0.636, t) - smooth(0.874, 0.988, t));
      p.scale.setScalar(size);
      p.position.y = 0.227 + 0.112 * size;
      p.rotation.z = 0.106 * Math.sin(t * TAU * 2 + 0.8 * i);
    });
}
function sprinkler(parent) {
  const mount = group(parent, 1.203, 0, -1.608);
  drum(mount, 0x465747, 0, 0.631, 0, 0.093, 1.295, 0.083, METAL, 10);
  const nozzle = joint(mount, 0, 1.267, 0);
  nozzle.name = 'Watering head';
  box(nozzle, 0x62796d, 0, 0, 0.111, 0.201, 0.188, 0.436, 0.052);
  for (let i = 0; i < 2; i++)
    drum(nozzle, i === 1 ? flax : 0x9b6838, 0, 0, 0.293 + i * 0.092, 0.131, 0.14, 0.151, 0, 10).rotation.x =
      Math.PI / 2;
  const drops = [];
  for (let i = 0; i < 12; i++) {
    const p = joint(nozzle);
    ball(p, i % 3 ? 0x81d2e7 : 0xe3faff, 0, 0, 0, 0.033, 0.043, 0.063, GLASS, 0);
    drops.push(p);
  }
  return (t, phase) => {
    const sweep = TAU * t * 0.29;
    nozzle.rotation.y = 0.252 * Math.sin(sweep);
    drops.forEach((p, i) => {
      const f = (t * 1.437 + i / 12) % 1;
      const span = 1.55 + 0.82 * Math.sin(sweep - f * 1.202) + 0.148 * Math.sin(i * 2.41);
      const fade = smooth(0.03, 0.13, phase) * (1 - smooth(0.48, 0.559, phase));
      p.visible = fade > 0.005;
      if (!p.visible) return;
      p.scale.setScalar(0.01 + fade * (1 - f * f * f));
      p.rotation.x = Math.atan2(3.2 * f - 0.824, span);
      p.position.set(0.112 * Math.sin(i * 5.217) * f, 0.887 * f - 1.62 * f * f, 0.478 + span * f);
    });
  };
}
function butterfly(parent) {
  const b = joint(parent);
  const wings = [];
  for (const side of [-1, 1]) {
    const hinge = joint(b);
    wings.push(hinge);
    ball(hinge, 0xffc01e, side * 0.118, 0, 0, 0.117, 0.038, 0.147, 0, 1).rotation.y = side * 0.434;
    ball(hinge, 0xff6b29, side * 0.094, 0, 0.139, 0.096, 0.034, 0.073);
  }
  ball(b, espresso, 0, 0, 0.047, 0.031, 0.034, 0.117);
  return (t) => {
    b.position.set(
      1.027 + 0.713 * Math.sin(t * 1.17),
      1.139 + 0.257 * Math.sin(t * 2.12) + 0.124 * Math.sin(t * 4),
      0.4 + 0.882 * Math.sin(t * 0.79),
    );
    b.rotation.y = 0.316 + 0.639 * Math.sin(t * 0.74);
    wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.411 + 0.792 * Math.cos(27 * t))));
  };
}
export function farm(root) {
  barn(root);
  const grow = beds(root);
  const spray = sprinkler(root);
  const flutter = butterfly(root);
  fence(root, 0.071, -1.891, 3.618, 0, 0.678);
  fence(root, 1.277, 1.734, 1.402, 0, 0.599);
  const bin = basket(root, -1.423, 0.014, 1.419, 1.115, 0.328, true);
  const harvest = joint(bin, 0, 0.34, 0);
  harvest.name = 'Strawberry harvest';
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i,
      d = 0.115 * Math.sqrt(i);
    berry(harvest, d * Math.cos(a), 0.36 - 0.037 * i, d * Math.sin(a), 0.37).rotation.z = 1.033 * Math.sin(a);
  }
  leafSpray(root, 0.362, 0.081, 1.613, 0.35, 4538, true);
  leafSpray(root, -1.736, 0.041, 0.883, 0.331, 155, true);
  return (t, { phase, stock }) => {
    grow(phase);
    spray(t, phase);
    flutter(t);
    harvest.scale.y = 0.246 + 0.912 * stock;
    harvest.position.y = 0.271 + 0.104 * stock;
  };
}
