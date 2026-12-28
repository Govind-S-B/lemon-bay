import { smooth, TAU } from '../../scenery/core.js';
import { group, rod, timber, drum, ball, WOOD, CANVAS, STONE } from '../../game/objects/kit.js';
import { medallion } from '../../game/objects/craft.js';
import { sack } from '../../game/objects/produce.js';
import {
  panels,
  mantle,
  portal,
  move,
  entry,
  pot,
  lightwell,
  paving,
  rust,
  lime,
  date,
  bark,
  honey,
  brass,
  marl,
} from '../../game/objects/kiln.js';

// Each sail is a tensioned sheet that cups the wind between its spars.
// The russet band follows the same curved surface as the canvas.
function blade(hub, angle) {
  const arm = group(hub);
  arm.rotation.z = angle;
  const profiles = [
    [0.39, -0.064, 0.12, 0.02, 0.68],
    [0.573, -0.048, 0.257, 0.068, 0.914],
    [0.884, -0.038, 0.361, 0.117, 1],
    [1.287, -0.017, 0.447, 0.139, 1],
    [1.436, -0.009, 0.472, 0.119, 1],
    [1.524, -0.007, 0.486, 0.084, 0.974],
    [1.635, 0, 0.508, 0.052, 0.961],
    [1.702, 0.024, 0.494, 0.031, 1],
  ];
  const cloth = profiles.map(([y, a, b, c, v]) =>
    Array.from({ length: 7 }, (_, j) => {
      const u = j / 6,
        t = Math.sin(Math.PI * u);
      return [a * (1 - u) + b * u - 0.022 * t, y + 0.027 * t, c * t - 0.127 * u, v * (0.946 + 0.063 * t)];
    }),
  );
  panels(arm, 0xffebc8, cloth.slice(0, 5), CANVAS, 0.91, false);
  panels(arm, 0xc3472b, cloth.slice(4, 6), CANVAS, 0.91, false);
  panels(arm, 0xffe9bb, cloth.slice(5), CANVAS, 0.91, false);
  rod(arm, bark, [-0.038, 0.08, 0.02], [-0.038, 1.702, 0.029], 0.075, WOOD, 0.042, 8);
  rod(arm, honey, [-0.042, 1.674, 0.019], [0.476, 1.69, -0.108], 0.041, WOOD, 0.028, 8);
  rod(arm, brass, [-0.039, 0.266, 0.019], [-0.039, 0.363, 0.023], 0.083, 0, 0.081, 8);
}

export function mill(root) {
  const tower = group(root, -0.227, 0, -0.414, 0.337);
  mantle(tower, 0x98624c, [
    [-0.01, 1.286, 1.239, 1.082, 0, 0, 0.68],
    [0.09, 1.437, 1.339, 1.133],
    [0.371, 1.368, 1.29, 1.123],
    [0.468, 1.301, 1.232, 1.04],
  ]);
  mantle(
    tower,
    lime,
    [
      [0.371, 1.299, 1.227, 1.015, 0, 0, 0.77],
      [0.536, 1.354, 1.228, 1.028],
      [0.787, 1.31, 1.18, 0.998],
      [1.409, 1.159, 1.042, 0.929, -0.054, 0],
      [2.015, 1.034, 0.953, 0.857, -0.111, 0],
      [2.473, 1, 0.965, 0.833, -0.114, 0, 0.85],
      [2.77, 0.939, 0.964, 0.809, -0.113, 0, 0.78],
    ],
    { roll: 0.632 },
  );
  const crown = group(tower, -0.114, 0, 0);
  mantle(
    crown,
    date,
    [
      [2.337, 1.016, 0.961, 0.816],
      [2.397, 1.104, 1.064, 0.914],
      [2.699, 1.122, 1.074, 0.986],
      [2.775, 1.087, 1.047, 0.951],
    ],
    { finish: WOOD },
  );
  mantle(
    crown,
    0x2f6b62,
    [
      [2.67, 1.063, 1.023, 0.867, 0, 0, 0.63],
      [2.739, 1.28, 1.194, 0.926, 0, 0, 0.84],
      [2.845, 1.285, 1.224, 0.978],
      [3.088, 1.056, 1.021, 0.821, 0.016, -0.012],
      [3.35, 0.732, 0.709, 0.597, 0.061, -0.037],
      [3.582, 0.396, 0.398, 0.351, 0.116, -0.058],
      [3.678, 0.124, 0.134, 0.115, 0.164, -0.087],
    ],
    {
      bend: ([x, y, z, l], i, u, v) => [x, y + (0.074 * u - 0.062 * v) * (1 - i * 0.151), z, l],
      roll: 0.597,
      flutes: [0, 0.014, 0.036, 0.042, 0.029, 0.011, 0],
    },
  );
  const pin = group(crown, 0.163, 3.652, -0.086);
  mantle(
    pin,
    0x21524e,
    [
      [-0.072, 0.346, 0.313, 0.301],
      [0.047, 0.281, 0.28, 0.264],
      [0.104, 0.157, 0.159, 0.144],
    ],
    { steps: 2 },
  );
  drum(pin, brass, 0, 0.137, 0, 0.11, 0.143, 0.089, 0, 10);
  const entrance = group(tower, 0, 0, 0, 1.284);
  const door = entry(entrance, 0, 0.104, 1.449, 0.823, 1.374, 0xb85832);
  door.rotation.x = -0.227;
  paving(entrance, 0, 1.531, 1.207, 0.501, 0.15, -0.049);
  const window = lightwell(entrance, 0, 1.721, 1.136, 0.397, 0.471, 0);
  window.rotation.x = -0.182;
  const axis = group(crown, 0, 2.684, 1.573, 0.055);
  axis.rotation.x = -0.355;
  rod(axis, date, [0, 0, -0.651], [0, 0, 0], 0.184, WOOD, 0.153);
  const rotor = move(axis, 'Wind sails');
  rotor.scale.setScalar(0.954);
  for (let j = 0; j < 4; j++) blade(rotor, (TAU * j) / 4);
  medallion(rotor, date, 0, 0, 0.018, 0.286, 0.225, WOOD);
  medallion(rotor, rust, 0, 0, 0.144, 0.231, 0.126);
  medallion(rotor, brass, 0, 0, 0.223, 0.142, 0.112);
  ball(rotor, 0xfddd80, 0, 0, 0.296, 0.064, 0.059, 0.046);

  // Small mill race outside the wall, with the driving arm turning a
  // runner over the bedstone in the opposite direction.
  const race = group(root, 0.683, 0, 1.172);
  race.scale.y = 0.948;
  drum(race, date, 0, 0.219, 0, 0.65, 0.44, 0.577, WOOD, 12);
  drum(race, marl, 0, 0.477, 0, 0.678, 0.17, 0.67, STONE, 14);
  const wheel = move(race, 'Grinding wheel', 0, 0.616, 0);
  drum(wheel, 0x8f7970, 0, 0, 0, 0.536, 0.173, 0.496, STONE, 12);
  for (let i = 0; i < 3; ++i) {
    const g = group(wheel, 0, 0, 0, (TAU * i) / 3);
    timber(g, 0x705748, 0, 0.087, 0.302, 0.067, 0.024, 0.263, 0.012);
  }
  const runner = move(race, 'Runner stone', 0, 0.736, 0);
  drum(runner, date, 0, 0.057, 0, 0.101, 0.289, 0.092, WOOD, 9);
  timber(runner, honey, 0, 0.123, -0.018, 0.156, 0.097, 0.591, 0.023);
  rod(runner, 0xb99c84, [0, 0.14, 0.205], [0, 0.14, 0.412], 0.163, STONE, 0.163, 11);
  const bag = move(root, 'Flour bag', -0.633, 0.021, 1.167, 0.736);
  sack(bag, 0, 0.018, 0, 0.971, 0, true);
  pot(root, 1.093, 0, -1.178, 0.511, 782, 0xffc243);
  const chute = group(tower, -0.773, 1.271, 0.923, -0.377);
  chute.rotation.x = -0.211;
  portal(
    chute,
    date,
    [
      [-0.154, 0.619, 0.361, 0.164, 0, 0.62],
      [0.112, 0.612, 0.354, 0.163],
      [0.147, 0.518, 0.286, 0.117, 0.03],
      [0.147, 0.411, 0.209, 0.071, 0.056],
      [0.104, 0.411, 0.209, 0.071, 0.055, 0.4],
    ],
    WOOD,
  );
  portal(
    chute,
    0x35272a,
    [
      [0.112, 0.411, 0.209, 0.071, 0.056],
      [0.113, 0.016, 0.012, 0.004, 0.132],
    ],
    0,
  );
  const slide = group(chute, 0, 0.025, 0.226);
  slide.rotation.x = 0.634;
  timber(slide, honey, 0, 0, 0, 0.558, 0.086, 0.538, 0.037);
  for (const s of [-1, 1]) timber(slide, bark, s * 0.234, 0.083, 0, 0.089, 0.139, 0.562, 0.031);
  const flour = move(root, 'Flour', -0.663, 1.092, 1.218);
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    ball(
      flour,
      0xffe7b7,
      0.024 * Math.sin(i * 2.36),
      -0.526 * u,
      -0.024 * u,
      0.061 - 0.023 * u,
      0.098,
      0.053,
      0,
      0,
    );
  }
  const vent = group(tower, 0, 0, 0, 0.628);
  const inlet = lightwell(vent, 0, 1.207, 1.18, 0.211, 0.454);
  inlet.rotation.x = -0.281;
  return (t, { phase, portrait }) => {
    rotor.rotation.z = portrait ? 0.64 : 0.621 - 0.473 * t;
    runner.rotation.y = 0.93 * t;
    wheel.rotation.y = -1.109 * t;
    bag.scale.y = 0.651 + 0.513 * smooth(0.046, 0.923, phase);
    flour.scale.y = (1.061 - 0.818 * bag.scale.y) * 1.901;
    flour.position.x = -0.663 + 0.019 * Math.sin(7.634 * t);
  };
}
