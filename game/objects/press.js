import { TAU, smooth, random } from '../../scenery/core.js';
import {
  group,
  joint,
  box,
  ball,
  timber,
  drum,
  ring,
  band,
  rod,
  beam,
  pipe,
  relief,
  lathe,
  ink,
  iron,
  trim,
  brass,
  dark,
  bark,
  oak,
  pine,
  rope,
  cream,
  WOOD,
  GOLD,
  METAL,
  LEAF,
  GLASS,
} from './kit.js';
import { canopy, rivet, wheel } from './details.js';
import { gleam } from './effects.js';

const peel = 0xffca0a,
  lime = 0x74ac21,
  teal = 0x417565,
  red = 0xc7523a,
  melon = 0xffef60;
function fruit(parent, x, y, z, size, turn = 0) {
  const lemon = group(parent, x, y, z, turn);
  ball(lemon, peel, 0, 0, 0, size * 1.21, size * 0.934, size * 0.984, GOLD, 1);
  ball(lemon, 0xffce0d, size * 1.071, 0, 0, size * 0.24, size * 0.249, size * 0.212, GOLD, 0);
  ball(
    lemon,
    lime,
    -size * 0.541,
    size * 0.784,
    0,
    size * 0.59,
    size * 0.132,
    size * 0.27,
    LEAF,
    1,
  ).rotation.z = -0.34;
}

function sign(parent) {
  const sign = joint(parent, -0.497, 3.207, -0.51, 0.69);
  const disc = group(sign);
  disc.rotation.x = -0.52;
  const frame = group(disc);
  frame.rotation.x = Math.PI * 0.5;
  drum(frame, 0xbe6519, 0, 0, 0, 0.768, 0.216, 0.785, GOLD, 30);
  drum(frame, peel, 0, 0.135, 0, 0.788, 0.173, 0.76, 0, 30, 0.055);
  drum(frame, 0xfff3b7, 0, 0.223, 0, 0.668, 0.096, 0.647, 0, 30);
  // Pith divides eight rounded, translucent orange segments.
  for (let i = 0; i < 8; i++) {
    const part = group(disc);
    part.rotation.z = (TAU * (i + 0.5)) / 8;
    relief(
      part,
      i % 2 ? 0xffac00 : 0xffc207,
      0,
      0,
      0.28,
      [
        [-0.014, 0.113],
        [-0.177, 0.491],
        [-0.166, 0.534],
        [-0.056, 0.564],
        [0.112, 0.551],
        [0.165, 0.518],
        [0.158, 0.464],
        [0.019, 0.113],
      ],
      0.043,
      0.015,
      GLASS,
    );
  }
  for (const [x, y, a, s] of [
    [-0.44, 0.819, -0.42, 0.91],
    [0.28, 0.848, 0.81, 0.705],
  ]) {
    const leaf = group(disc, x, y, -0.045);
    leaf.rotation.z = a;
    leaf.scale.setScalar(s);
    relief(
      leaf,
      0x4baf39,
      0,
      0,
      0.038,
      [
        [-0.549, 0.04],
        [-0.31, 0.156],
        [-0.031, 0.239],
        [0.153, 0.181],
        [0.338, 0.085],
        [0.482, -0.08],
        [0.12, -0.211],
        [-0.15, -0.181],
        [-0.378, -0.101],
      ],
      0.098,
      0.043,
      LEAF,
    );
    pipe(
      leaf,
      0x9cd936,
      [
        [-0.49, 0.042, 0.116],
        [0, 0.019, 0.152],
        [0.439, -0.068, 0.115],
      ],
      0.022,
      LEAF,
      11,
    );
  }
  return sign;
}

function juicePress(root) {
  const unit = group(root, 1.396, 0.038, 0.196);
  unit.scale.set(0.899, 0.995, 0.921);
  // One turned iron frame guides both the screw and the wooden piston.
  drum(unit, ink, 0, 0.194, 0, 0.724, 0.366, 0.694, METAL, 12, 0.055);
  drum(unit, brass, 0, 0.374, 0, 0.657, 0.181, 0.62, GOLD, 12);
  for (const z of [-0.425, 0.425]) {
    rod(unit, iron, [0, 0.435, z], [0, 2.061, z], 0.084, METAL);
    for (const y of [0.554, 1.965]) drum(unit, trim, 0, y, z, 0.126, 0.162, 0.126, GOLD, 10);
  }
  drum(unit, teal, 0, 0.658, 0, 0.462, 0.463, 0.525, 0, 14);
  drum(unit, trim, 0, 0.916, 0, 0.569, 0.131, 0.554, GOLD, 14);
  drum(unit, 0x983519, 0, 0.986, 0, 0.404, 0.019, 0.395, 0, 16);
  timber(unit, bark, 0, 2.065, 0, 0.258, 0.232, 1.212);
  box(unit, teal, 0, 2.089, 0, 0.379, 0.284, 0.458, 0.067, METAL);
  const arm = joint(unit, 0, 1.803, 0);
  drum(arm, iron, 0, 0.662, 0, 0.104, 1.308, 0.104, METAL, 10);
  drum(arm, pine, 0, 0.072, 0, 0.361, 0.202, 0.356, WOOD, 16);
  band(arm, brass, 0, 0.057, 0, 0.397, 0.089, 0.057, GOLD, 16);
  const drive = joint(arm, 0, 1.208, 0);
  ring(drive, red, 0, 0, 0, 0.429, 0.076, METAL);
  for (const yaw of [0.02, 1.59]) box(drive, brass, 0, 0, 0, 0.11, 0.115, 0.837, 0.027, GOLD).rotation.y = yaw;
  drum(drive, trim, 0, 0, 0, 0.137, 0.223, 0.126, GOLD, 8);
  drum(drive, oak, 0, 0.141, 0.435, 0.079, 0.26, 0.109, WOOD, 9);
  const slice = joint(unit, 0, 0.955, 0);
  fruit(slice, 0, 0.206, 0, 0.297, 0.65);
  pipe(
    unit,
    trim,
    [
      [0.315, 0.803, 0.19],
      [0.49, 0.853, 0.561],
      [0.18, 0.982, 1.016],
      [0.111, 0.941, 1.018],
    ],
    0.069,
    GOLD,
  );
  const pour = joint(unit, 0.111, 0.945, 1.018);
  drum(pour, melon, 0, -0.5, 0, 0.046, 1.0, 0.06, GLASS, 9);
  lathe(
    unit,
    teal,
    0.109,
    0,
    1.049,
    [
      [0, 0.021],
      [0.259, 0.021],
      [0.277, 0.058],
      [0.366, 0.559],
      [0.315, 0.559],
      [0.24, 0.081],
      [0, 0.078],
    ],
    0,
    14,
  );
  band(unit, rope, 0.109, 0.57, 1.049, 0.385, 0.12, 0.056, GOLD, 16);
  const drink = joint(unit, 0.109, 0, 1.049);
  drum(drink, 0xffa508, 0, 0, 0, 0.322, 0.065, 0.323, GLASS, 16);
  const drops = Array.from({ length: 4 }, (_, i) => {
    const node = joint(drink);
    ball(node, i % 2 ? melon : cream, 0, 0, 0, 0.036, 0.044, 0.036, GLASS, 1);
    return node;
  });
  return (t, phase) => {
    const squeeze = smooth(0.075, 0.433, phase) - smooth(0.588, 0.892, phase);
    arm.position.y = 1.638 - 0.573 * squeeze;
    slice.scale.y = 1 - 0.808 * squeeze;
    drive.rotation.y = squeeze * TAU * 0.947;
    pour.visible = phase > 0.343 && phase < 0.811;
    pour.scale.x = pour.scale.z = 0.155 + Math.sin(smooth(0.342, 0.811, phase) * Math.PI) * 0.828;
    const fill = smooth(0.342, 0.809, phase) - smooth(0.907, 0.996, phase);
    drink.position.y = 0.255 + 0.304 * fill;
    drink.scale.x = drink.scale.z = 0.824 + 0.187 * fill;
    pour.scale.y = 0.948 - drink.position.y;
    drops.forEach((drop, i) => {
      const u = (phase * 7 + i * 0.25) % 1,
        a = i * 2.44;
      drop.visible = pour.visible;
      drop.position.set(0.228 * u * Math.sin(a), 0.034 + 0.59 * u * (1 - u), 0.224 * u * Math.cos(a));
      drop.scale.setScalar(pour.scale.x * (1 - u * u));
    });
  };
}

export function press(root) {
  const p = group(root, -0.527, 0, -0.37);
  const r = random(8154);
  box(p, dark, 0, 0.352, 0, 2.217, 0.26, 2.045, 0.07, WOOD);
  for (let i = 0; i < 8; i++)
    box(p, i % 2 ? teal : 0x457b6f, -0.973 + i * 0.28, 0.789, 0.991, 0.271, 0.861, 0.095, 0.018, WOOD);
  for (let j = 0; j < 7; j++)
    box(p, j % 2 ? teal : 0x497863, 1.08, 0.778, -0.845 + j * 0.269, 0.095, 0.806, 0.261, 0.021, WOOD);
  for (const x of [-1.027, 1.027]) {
    for (const z of [-0.89, 0.883]) {
      timber(p, bark, x, 1.239, z, 0.159, 2.126, 0.166);
      for (const y of [0.37, 1.101, 2.017]) box(p, brass, x, y, z, 0.213, 0.147, 0.218, 0.025, GOLD);
    }
    beam(p, oak, [x, 1.766, 0.889], [x, 2.27, 0.333], 0.111, 0.129);
    const mount = group(p, x * 1.131, 0.448, 0.457);
    mount.rotation.z = -Math.PI / 2;
    const spoke = wheel(mount, 0, 0, 0, 0.482);
    spoke.rotation.y = 0.21;
  }
  for (const y of [0.456, 1.012]) timber(p, pine, 0, y, 1.072, 2.29, 0.133, 0.113);
  for (const x of [-0.98, 0.98]) for (const y of [0.452, 1.01]) rivet(p, x, y, 1.136, 0.051);
  for (let j = 0; j < 5; j++)
    timber(p, j % 2 ? oak : pine, 0, 1.119, -0.602 + 0.403 * j, 2.403, 0.162, 0.395, 0.027);
  // Shaded back shelf with filled bottles.
  for (let j = 0; j < 5; j++) {
    const u = -0.76 + 0.353 * j,
      c = [0xe85427, 0xffcd22, 0xf5ce44, 0x75bd45, 0xff831f][j];
    drum(p, c, u, 1.457, -0.526, 0.136, 0.514, 0.14, GLASS, 10);
    drum(p, c, u, 1.755, -0.526, 0.136, 0.135, 0.075, GLASS, 10);
    drum(p, rope, u, 1.834, -0.526, 0.081, 0.13, 0.077, WOOD, 10);
  }
  for (let i = 0; i < 11; i++) {
    fruit(
      p,
      -0.809 + (i % 4) * 0.287,
      1.325 + Number(i > 7) * 0.159,
      0.663 + (Math.floor(i / 4) % 2) * 0.287,
      0.14,
      r(0, TAU),
    );
  }
  for (const x of [0.51, 0.873]) {
    drum(p, 0xf7be34, x, 1.383, 0.879, 0.134, 0.376, 0.159, GLASS, 14);
    ring(p, cream, x, 1.568, 0.879, 0.149, 0.021);
    rod(p, red, [x, 1.513, 0.918], [x + 0.102, 1.838, 0.887], 0.023);
  }
  for (const z of [-0.9, 0.826]) timber(p, dark, 0, 2.218, z, 2.387, 0.146, 0.153);
  canopy(
    p,
    0,
    2.438,
    0,
    2.678,
    7,
    [red, 0xf2dfb9],
    [
      [-1.23, -0.235],
      [-1.11, 0.045],
      [-0.84, 0.232],
      [-0.54, 0.305],
      [-0.26, 0.308],
      [0.015, 0.24],
      [0.342, 0.114],
      [0.716, -0.004],
      [1.04, -0.128],
      [1.249, -0.179],
    ],
    0.139,
  );
  for (const x of [-1.329, 1.329]) {
    pipe(
      p,
      0xffbe66,
      [
        [x, 2.203, -1.23],
        [x, 2.67, -0.84],
        [x, 2.736, -0.41],
        [x, 2.568, 0.303],
        [x, 2.241, 1.216],
      ],
      0.038,
      GOLD,
    );
    rivet(p, x, 2.24, 1.221, 0.086);
  }
  const badge = sign(root);
  badge.scale.setScalar(0.83);
  rod(p, oak, [0.058, 2.614, -0.209], [0.058, 3.28, -0.209], 0.114, WOOD);
  const basket = group(root, -0.473, 0.039, 1.434, -0.132);
  drum(basket, oak, 0, 0.216, 0, 0.367, 0.436, 0.471, WOOD, 14);
  for (const h of [0.093, 0.326, 0.432])
    band(basket, h === 0.432 ? pine : bark, 0, h, 0, 0.403 + h * 0.216, 0.072, 0.074, WOOD, 14);
  const crop = joint(basket, 0, 0.33, 0);
  for (let i = 0; i < 10; i++) {
    const u = i * 2.4,
      m = 0.339 * Math.sqrt(i / 10);
    fruit(crop, m * Math.sin(u), 0.274 - 0.017 * i, m * Math.cos(u), 0.139, u);
  }
  const action = juicePress(root);
  const shine = gleam(badge, 0.394, 0.34, 0.249, 0.454, 0.52);
  return (t, { phase, stock }) => {
    badge.rotation.z = 0.044 * Math.sin(t * 2.1);
    crop.scale.y = 0.55 + 0.65 * stock;
    action(t, phase);
    shine(t);
  };
}
