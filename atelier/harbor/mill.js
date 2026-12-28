import {
  group,
  joint,
  timber,
  beam,
  rod,
  drum,
  band,
  ring,
  WOOD,
  STONE,
  METAL,
  CANVAS,
  GOLD,
} from '../../game/objects/kit.js';
import { bead, sweep, surface, tone } from '../../game/objects/sculpt.js';
import { TAU, smooth, random, mix } from '../../scenery/core.js';
import {
  form,
  block,
  tiles,
  flags,
  herbs,
  stone,
  lime,
  shell,
  clay,
  iron,
  earth,
  nut,
  ochre,
  sides,
} from '../../game/objects/coast.js';
import { sack, wheat } from '../../game/objects/produce.js';

// Bare ribs at the tips catch a little sunlight through the sails.
function windshaft(p) {
  const axle = group(p, 0, 2.813, 0.942);
  axle.rotation.x = -0.167;
  rod(axle, earth, [0, 0, -0.561], [0, 0, 0.2], 0.184, WOOD, 0.152, 10);
  const rotor = joint(axle);
  rotor.scale.set(0.966, 0.966, 1);
  for (let i = 0; i < 4; i++) {
    const spar = group(rotor);
    spar.rotation.z = (i * Math.PI) / 2;
    timber(spar, nut, 0, 0.754, 0, 0.091, 1.374, 0.093, 0.018);
    for (let j = 0; j < 3; j++) {
      const h = [0.51, 0.931, 1.328][j];
      const w = 0.18 + 0.228 * h;
      beam(spar, ochre, [-w, h, -0.019], [0.065, h, 0.026], 0.048, 0.061, WOOD, 0.009);
    }
    for (const [a, b, c] of [
      [0.348, 1.12, shell],
      [1.12, 1.27, clay],
      [1.27, 1.371, shell],
    ]) {
      surface(
        spar,
        c,
        6,
        5,
        (u, v) => {
          const t = mix(a, b, v);
          const w = 0.144 + 0.226 * t;
          const curl = Math.sin(u * Math.PI);
          const scoop = 0.05 * Math.sin((t - 0.35) * 2 * Math.PI);
          return [
            -u * w,
            t + 0.034 * curl + 0.037 * u * u,
            0.043 + 0.089 * curl + 0.036 * u + scoop * u,
            tone(0.86 + 0.14 * curl + 0.06 * t),
          ];
        },
        CANVAS,
        false,
        true,
      );
    }
  }
  rod(rotor, 0x315f74, [0, 0, 0.031], [0, 0, 0.226], 0.231, 0, 0.224, 12);
  rod(rotor, ochre, [0, 0, 0.213], [0, 0, 0.282], 0.148, GOLD, 0.107, 10);
  return (phase) => {
    rotor.rotation.z = 0.785 + TAU * phase;
  };
}

function body(p) {
  const mount = group(p, -0.407, 0, -0.826, 0.367);
  for (const side of sides) {
    const back = side < 0 ? -0.564 : 0.526;
    for (const s of sides) {
      block(mount, stone, 0.946 * s, 0.258, back, 0.401, 0.564, 0.443, 0.062);
      beam(mount, nut, [0.946 * s, 0.27, back], [0.583 * s, 2.298, 0.374 * side], 0.221, 0.223);
    }
    beam(mount, earth, [-0.83, 0.773, back], [0.752, 1.921, back * 0.84], 0.126);
    beam(mount, earth, [0.831, 0.773, back], [-0.756, 1.946, back * 0.84], 0.119);
    timber(mount, ochre, side * 0.722, 1.603, 0, 0.164, 0.185, 1.423);
    timber(mount, nut, 0, 1.778, 0.55 * side, 1.639, 0.206, 0.216);
  }
  form(
    mount,
    lime,
    0,
    0,
    0,
    [
      [1.769, 0.077, 0.076],
      [1.784, 0.768, 0.615, 0.615, 0, 0.794],
      [1.872, 0.79, 0.656, 0.656, 0, 0.898],
      [2.619, 0.693, 0.53, 0.541, 0.037],
      [3.118, 0.566, 0.431, 0.481, 0.012],
      [3.151, 0.032, 0.033],
    ],
    0.426,
  );
  block(mount, nut, 0.01, 3.121, 0, 1.366, 0.182, 1.134, 0.052, WOOD);
  // Small pitched cap. The sails extend well past either eave.
  for (const side of sides) {
    tiles(mount, 0, 3.67, -0.036, 1.443, 0.956, 0.569, 4, 2, (side * Math.PI) / 2);
  }
  rod(mount, 0x1e4b69, [0, 3.736, -0.796], [0, 3.736, 0.74], 0.117, 0, 0.131, 10);
  const side = group(mount, 0.684, 2.382, -0.034, Math.PI / 2);
  side.rotation.x = -0.16;
  block(side, earth, 0, 0, 0.024, 0.495, 0.63, 0.077, 0.027, WOOD);
  block(side, 0x342732, 0, 0.02, 0.062, 0.394, 0.514, 0.036, 0.01);
  timber(side, ochre, 0, 0.01, 0.086, 0.066, 0.603, 0.072);
  timber(side, clay, 0, -0.307, 0.082, 0.615, 0.104, 0.203);
  return windshaft(mount);
}

// The upright runner rolls on its own radial axle at exactly the speed
// its rim covers on the round bed stone.
function millstones(p) {
  const tray = group(p, -0.131, 0, 0.683);
  drum(tray, 0x9e7860, 0, 0.263, 0, 0.947, 0.554, 0.874, STONE, 16, 0.068);
  drum(tray, 0x624331, 0, 0.454, 0, 0.978, 0.169, 0.959, WOOD, 14, 0.04);
  drum(tray, 0xc7ae88, 0, 0.566, 0, 0.992, 0.162, 0.967, STONE, 14, 0.044);
  band(tray, 0xc7ab88, 0, 0.684, 0, 0.971, 0.153, 0.115, STONE, 14);
  drum(tray, 0xd39940, 0, 0.636, 0, 0.876, 0.046, 0.86, 0, 14, 0.012);
  const r = random(1208);
  for (let i = 0; i < 23; i++) {
    const a = r(0, TAU),
      l = r(0.245, 0.791);
    bead(tray, i % 2 ? 0xfac562 : 0xe8a039, l * Math.sin(a), 0.663, l * Math.cos(a), 0.062, 0.025, 0.028, 0, 6);
  }
  const runner = joint(tray, 0, 0.657, 0);
  runner.name = 'Runner stone';
  rod(runner, earth, [0, -0.089, 0], [0, 0.592, 0], 0.127, WOOD, 0.101, 10);
  timber(runner, nut, -0.043, 0.335, 0, 1.674, 0.151, 0.153);
  drum(runner, iron, 0, 0.491, 0, 0.148, 0.112, 0.141, METAL, 10);
  const axle = group(runner, 0.588, 0.336, 0);
  axle.rotation.z = -Math.PI * 0.5;
  const stone = joint(axle);
  stone.name = 'Grinding wheel';
  drum(stone, 0xa29588, 0, 0, 0, 0.336, 0.362, 0.336, STONE, 12, 0.045);
  for (const s of sides) {
    drum(stone, 0x635444, 0, s * 0.183, 0, 0.136, 0.092, 0.136, WOOD, 9);
    for (let j = 0; j < 4; j++) {
      const q = group(stone, 0, s * 0.182, 0, (j * TAU) / 4);
      timber(q, 0x766e69, 0.221, 0, 0, 0.126, 0.012, 0.046, 0.005).rotation.y = 0.212;
    }
  }
  const rake = group(runner, -0.57, 0.158, 0, 0.311);
  timber(rake, ochre, 0, 0, 0, 0.459, 0.23, 0.099, 0.022);
  return (phase) => {
    const theta = TAU * phase;
    runner.rotation.y = 0.64 + theta;
    // Seven quarter-turns keep the four tool marks continuous at reset.
    stone.rotation.y = (-theta * 0.588) / 0.336;
  };
}

function flour(p) {
  const groupAt = group(p, 1.249, 0.093, 0.529, 0.706);
  const bag = joint(groupAt);
  bag.name = 'Flour bag';
  sack(bag, 0, 0, 0, 1.053, 0, true);
  const chute = group(p, 0.953, 0.809, 0.571, 1.722);
  block(chute, ochre, 0, 0, 0, 0.284, 0.071, 0.625, 0.021, WOOD);
  for (const s of sides) timber(chute, nut, s * 0.124, 0.038, 0, 0.053, 0.126, 0.618, 0.016);
  chute.rotation.x = 0.155;
  // Flour falls from the lip into the open mouth. Pull the stream
  // short while exchanging bags so it never crosses the rim.
  const flour = joint(p, 1.27, 0.815, 0.524);
  block(chute, shell, 0, 0.038, 0.068, 0.144, 0.019, 0.467, 0.009);
  sweep(
    flour,
    shell,
    [
      [-0.039, 0.012, 0, 0.045, 0.07],
      [0.006, -0.036, 0, 0.048, 0.063],
      [0.033, -0.197, 0, 0.027, 0.033],
      [0.038, -0.379, 0, 0.024, 0.024],
    ],
    0,
    { sides: 6, steps: 1 },
  );
  return (phase) => {
    const exchange = 1 - smooth(0.84, 0.98, phase);
    const filling = smooth(0.04, 0.806, phase) * exchange;
    bag.scale.y = 0.506 + 0.275 * filling;
    flour.visible = phase > 0.031 && phase < 0.856;
    flour.scale.y = 1.032 - 0.639 * filling + 0.037 * Math.sin(TAU * phase * 15);
    bag.scale.x = bag.scale.z = 0.923 + 0.123 * exchange * smooth(0.11, 0.769, phase);
    bag.position.z = 0.342 * smooth(0.84, 0.924, phase) * exchange;
  };
}

function straw(p) {
  const bale = group(p, 1.166, 0, -0.679, -0.643);
  form(
    bale,
    0xd68728,
    0,
    0,
    0,
    [
      [0.016, 0.381, 0.38],
      [0.089, 0.37, 0.36],
      [0.486, 0.229, 0.226],
      [0.672, 0.245, 0.24],
      [0.946, 0.338, 0.319],
      [1.18, 0.085, 0.096],
      [1.195, 0.006, 0.005],
    ],
    0.875,
    CANVAS,
    10,
  );
  const rand = random(84);
  for (let j = 0; j < 12; j++) {
    const stalk = group(bale, 0, 0, 0, (j * TAU) / 12);
    const h = rand(0.953, 1.332);
    sweep(
      stalk,
      j % 3 === 0 ? 0xf0ae39 : 0xe79b2a,
      [
        [0, 0.079, 0.334, 0.048, 0.061, 0.71],
        [0, 0.515, 0.197, 0.024, 0.032, 0.77],
        [0, 0.829, 0.269, 0.039, 0.046, 0.92],
        [0, h, 0.415, 0.006, 0.012],
      ],
      CANVAS,
      { steps: 1, sides: 5 },
    );
  }
  for (let i = 0; i < 9; i++) {
    const ear = wheat(bale, 0, 0.474, 0, rand(0.912, 1.229));
    ear.rotation.order = 'YXZ';
    ear.rotation.set(0.387 * (1 - i / 9), i * 2.41, 0.147);
  }
  ring(bale, 0x94562c, 0, 0.507, 0, 0.244, 0.052, WOOD, 11);
  ring(bale, 0xa06231, 0, 0.584, 0, 0.237, 0.047, WOOD, 11);
}

export function mill(root) {
  const turn = body(root);
  const grind = millstones(root);
  const fill = flour(root);
  flags(root, [
    [-0.554, 0.463, 1.859, 1.949, -0.18],
    [1.153, 0.574, 1.137, 1.236, 0.093],
    [0.832, 1.455, 0.973, 0.433, -0.24],
    [-0.038, 1.665, 0.79, 0.35, 0.077],
  ]);
  straw(root);
  herbs(root, -1.329, 0.015, 0.493, 0.447, shell, 2);
  herbs(root, -1.121, 0.033, 0.989, 0.252, 0, 4);
  herbs(root, 1.463, 0.024, -1.133, 0.347, 0, 1);
  return (t, { phase }) => {
    turn(phase);
    grind(phase);
    fill(phase);
  };
}
