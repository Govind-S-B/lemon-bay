import {
  vec, clamp, smooth, knots, both, group, joint, part, hidden, fromPart, fall,
  box, beam, rod, band, drum, lathe, ball, fleck, motif,
  boardWidth as board, workshop, plank, plate, lining, reveal, panel, flagstone, litBoards,
  slab, ware,
  roofColors, zinc, pine, spruce, bark, shell, dusk,
  WOODGRAIN, FOLDED, LIT, WHITEWASH,
} from './cladding.js';
import { pulse } from '../characters/steps.js';
import { Quaternion } from '../../vendor/three.module.js';
import { flame, glow, smoke } from './effects.js';

// A timber bakehouse with a firebrick oven built into its gable.
const peak = -0.483,
  high = 2.58,
  iron = 0x606371,
  ash = 0x838994,
  oak = 0xad6943;
const left = peak - 5 * board,
  jamb = peak + 5 * board;
const post = jamb + 4 * board,
  right = post + 2 * board;
const short = 0.766,
  long = 0.409;
const pitch = (x) => high - Math.abs(x - peak) * (x < peak ? short : long);
const ovenY = 0.63,
  spring = 0.362;
function vault(u, r) {
  const a = Math.PI * u;
  return [Math.cos(a) * (0.603 + r), spring + (0.416 + r) * Math.sin(a)];
}

const back = -1.185,
  front = 0.438;
function walls(p) {
  const middle = (back + front) / 2;
  // The masonry underneath the timber follows the oven's spring.
  const circle = (x) => ovenY + spring + 0.496 * Math.sqrt(Math.max(0, 1 - ((x - peak) / 0.692) ** 2));
  const height = workshop(p, 0xeed0a9, roofColors.terracotta, {
    left,
    right,
    back,
    front,
    floor: 0.12,
    radius: 0.19,
    gable: [high, pitch(left), peak, pitch(right)],
    entry: [
      [peak - 0.692, peak + 0.692, 0.59, circle],
      [jamb, post, 0.12, 1.607],
    ],
  });
  slab(
    p,
    shell,
    (left + right) / 2,
    -0.024,
    middle,
    right - left - 0.052,
    0.164,
    front - back - 0.052,
    0.179,
    WHITEWASH,
  );
  reveal(p, oak, (jamb + post) / 2, 0.864, front, post - jamb, 1.487, 0.161, 0.123);
  return height;
}

function arch(kiln) {
  const colors = [0xca6646, 0xb94e37, 0xc35939, 0xb9583d, 0xd5744c];
  const blocks = 9;
  // Tapered voussoirs bear on the springers. The return is deep enough
  // to read the thickness of the fireclay at the mouth.
  for (let j = 0; j < blocks; j++) {
    const a = j / blocks + 0.011,
      b = (j + 1) / blocks - 0.011;
    const stone = [vault(a, 0.006), vault(a, 0.151), vault(b, 0.151), vault(b, 0.006)];
    motif(kiln, colors[(j * 3 + 2) % 5], 0.414, 0.184, 0.017, WHITEWASH, stone);
  }
  const liner = Array.from({ length: blocks + 1 }, (_, i) => vault(i / blocks, 0));
  for (let i = blocks; i >= 0; i--) liner.push(vault(i / blocks, 0.088));
  motif(kiln, 0x722e1b, -0.09, 0.822, 0, LIT, liner);
  for (const s of both) {
    const offset = s > 0 ? 2 : 0;
    for (let j = 0; j < 2; j++) {
      const y = 0.146 + j * 0.143;
      box(kiln, colors[j + offset], s * 0.679, y, 0.409, 0.157, 0.1418, 0.201, 0.009, WHITEWASH);
    }
  }
}

function landing(p) {
  flagstone(p, 0xbcae9c, 0.083, knots`
    -1.313 .423, -.536 .406, -.502 1.013, -.587 1.166,
    -1.26 1.144, -1.344 1.054
  `);
  flagstone(p, 0xc9b9a3, 0.102, knots`
    -.519 .418, .312 .424, .278 1.284, .163 1.384,
    -.493 1.326, -.555 1.151, -.475 1.018
  `);
  flagstone(p, 0xbcb2a4, 0.116, knots`.339 .417, 1.309 .411, 1.339 1.121, 1.196 1.267, .306 1.275`);
  flagstone(p, 0xb5a797, 0.067, knots`.374 1.306, 1.17 1.295, 1.233 1.494, 1.129 1.625, .411 1.594, .329 1.547`);
}

function entry(p) {
  const q = group(p, (post + jamb) / 2, 0.118, -0.074);
  const w = 0.712,
    h = 1.469;
  glow(q, 0.042, 0.487, 0.704, 1.17)(0.198);
  // A recessed sliding door leaves a narrow view into the warm room.
  // The iron pull sits on the leading stile with its feet in the oak.
  plank(q, dusk, 0, h / 2, -0.224, w + 0.134, h + 0.036, 0.072, 0.008);
  const glowColors = [0x8b4628, 0xb7642f, 0xe08a40, 0xffb357, 0xffbc69, 0xffbf6a, 0xffb557, 0xf8a857];
  litBoards(q, glowColors, (j) => 0.116 + 0.177 * j, -0.157, w, 0.176, 0.048);
  const sides = [0xffc067, 0xffb35f, 0xf8ab5c, 0xd18444, 0xac5423];
  for (const side of both) {
    for (let i = 0; i < sides.length; i++) {
      lining(q, sides[i], side * 0.335, h / 2, 0.316 - i * 0.105, 0.055, h, 0.104, 0.005);
    }
    plank(q, oak, side * 0.327, h / 2, 0.412, 0.062, h, 0.089, 0.006);
  }
  plank(q, oak, 0, h - 0.041, 0.154, w + 0.011, 0.089, 0.623, 0.007);
  for (let j = 0; j < 5; j++) {
    plank(q, j % 2 ? spruce : pine, 0, 0.017, 0.414 - 0.121 * j, w, 0.038, 0.119, 0.005);
  }
  const slider = group(q, 0.052, 0.039, 0.347);
  panel(slider, 0x9f5837, 0.179, 0.69, 0, 0.368, 1.395, 0.092, 0.076);
  plate(slider, 0xc4894a, 0.072, 0.682, 0.083, 0.026, 0.313, 0.028, 0.004);
  for (const y of [0.538, 0.826]) plate(slider, 0xc4894a, 0.072, y, 0.053, 0.026, 0.023, 0.067, 0.004);
}

function furnace(p, topping, root) {
  const kiln = group(p, peak, ovenY);
  arch(kiln);
  const w = 1.37,
    h = 0.883;
  lining(kiln, 0x5c2316, 0, h / 2, -0.471, w + 0.023, h, 0.059, 0.008);
  box(kiln, 0x3f2923, 0, 0.035, 0, w, 0.073, 0.985, 0.007, WHITEWASH);
  for (const s of both) {
    lining(kiln, 0x582e21, s * 0.659, 0.177, -0.062, 0.115, 0.379, 0.818, 0.006);
  }
  slab(kiln, 0xbc9779, 0, -0.014, 0.562, 1.576, 0.096, 0.767, 0.139, WHITEWASH, 0.028);
  slab(kiln, iron, 0, -0.053, 0.609, 1.512, 0.062, 0.632, 0.115, FOLDED, 0.019);
  // Two shallow iron brackets take the load off the sill. A shorter
  // pair of tongues slides along the guides to receive the bread peel.
  const carriage = joint(kiln);
  for (const s of both) {
    const x = s * 0.454;
    plate(kiln, iron, x, -0.176, 0.479, 0.062, 0.338, 0.068, 0.006);
    beam(kiln, iron, [x, -0.302, 0.488], [x, -0.046, 0.871], 0.053, 0.049, FOLDED, 0.005);
    plate(kiln, iron, x, -0.044, 0.691, 0.069, 0.048, 0.477);
    plate(kiln, iron, s * 0.326, 0.085, 0.669, 0.076, 0.031, 0.544);
    plate(carriage, ash, s * 0.326, 0.1, 0.621, 0.052, 0.035, 0.552, 0.004);
  }
  plate(carriage, iron, 0, 0.077, 0.892, 0.706, 0.068, 0.053);
  const ember = joint(kiln, 0, 0.08, 0.286);
  for (const side of both) {
    for (let j = 0; j < 4; j++) {
      const h = 0.081 + 0.167 * Math.abs(Math.sin(j + side * 1.712));
      flame(ember, side * (0.374 + j * 0.047), j * 0.021, h, side, 0.804 + j * 0.064);
    }
  }
  const light = glow(kiln, 0, 0.379, 0.768, 1.758);
  const peel = part(kiln, 'Pizza peel');
  const paddle = group(peel);
  paddle.rotation.x = -Math.PI / 2;
  motif(paddle, pine, 0, 0.036, 0.008, WOODGRAIN, knots`
    -.346 .197, -.308 .264, .308 .264,
    .346 .197, .346 -.129, .244 -.214,
    .045 -.283, -.045 -.283, -.244 -.214,
    -.346 -.129
  `);
  rod(peel, bark, [0, 0.0, 0.196], [0, 0.022, 0.802], 0.031, WOODGRAIN, 10, 0.025);
  const bread = part(peel, 'Baking pizza', 0, 0.021, 0.012);
  topping(bread);
  // Fit a second grip on the shaft while a cook is on duty.
  const sleeve = hidden(peel);
  rod(sleeve, bark, [0, 0.021, 0.784], [0, 0.03, 1.01], 0.031, WOODGRAIN, 10, 0.034);
  const garnish = seasoning(root, peel);
  return (t, phase, service) => {
    const draw = service ? service.draw : pulse(phase, 0.521, 0.736, 0.883, 0.999);
    sleeve.visible = !!service;
    peel.position.set(0, 0.141, service ? 0.261 + service.extension : 0.089 + draw * 0.941);
    peel.rotation.x = service ? 0.064 * service.grip : 0;
    carriage.position.z = 0.342 * smooth(0.45, 1, draw);
    if (service) bread.scale.setScalar(1);
    else {
      const rise = pulse(phase, 0.024, 0.107, 0.817, 0.877);
      bread.scale.set(0.001 + rise, 0.001 + rise * (0.471 + smooth(0.13, 0.58, phase) * 0.528), 0.001 + rise);
    }
    garnish(service);
    ember.scale.y = 0.875 + Math.cos(t * 9.14) * 0.097 + Math.sin(12.319 * t) * 0.108;
    light(0.456 + 0.052 * Math.cos(t * 8.31));
  };
}

function flue(p, roof) {
  const x = -0.995,
    z = -0.734;
  // Broad limewashed shoulders narrow into a short pottery flue.
  ware(
    p,
    0xffefd5,
    x,
    0,
    z,
    knots`1.97 .401 .35 .1, 2.55 .361 .319 .107, 2.852 .296 .287 .104, 3.048 .296 .287 .104`,
    WHITEWASH,
  );
  const flashing = group(p, x, roof(x, z) + 0.015, z);
  flashing.rotation.z = Math.atan2(roof(x + 0.17, z) - roof(x - 0.17, z), 0.34);
  slab(flashing, 0x7c8189, 0, -0.038, 0, 0.583, 0.067, 0.408, 0.126, FOLDED, 0.02);
  slab(p, zinc, x, 3.007, z, 0.37, 0.074, 0.356, 0.116, FOLDED, 0.025);
  lathe(
    p,
    0xb65737,
    x,
    3.074,
    z,
    knots`.134 0, .134 .032, .108 .077, .102 .204, .119 .213, .115 .243, .077 .243, .077 .008`,
    WHITEWASH,
    14,
  );
  return smoke(p, x, 3.313, z, 0.46);
}

// The cook steps onto a low boardwalk in front of the oven and spoons
// grated cheese from the crock while the peel rests on its guides.
function seasoning(root, peel) {
  const bench = hidden(root);
  slab(bench, bark, -0.017, 0.004, 1.44, 1.202, 0.149, 1.039, 0.106, WOODGRAIN, 0.014);
  for (let i = 0; i < 4; i++) {
    const z = 1.041 + 0.262 * i;
    slab(bench, i % 2 ? 0xc48953 : 0xc99058, -0.017, 0.148, z, 1.244, 0.063, 0.258, 0.045, WOODGRAIN, 0.009);
    for (const side of both)
      drum(bench, 0x7f5c45, -0.017 + side * 0.554, 0.211, z, 0.015, 0.006, 0.015, FOLDED, 7);
  }
  drum(bench, 0x236f61, -0.052, 0.761, 0.783, 0.106, 0.1, 0.134, FOLDED);
  band(bench, 0x459378, -0.052, 0.81, 0.783, 0.141, 0.031, 0.023, FOLDED);
  ball(bench, 0xffedbb, -0.052, 0.81, 0.783, 0.122, 0.032, 0.118, WHITEWASH);
  const spoon = part(bench, 'Parmesan spoon');
  rod(spoon, bark, [-0.033, 0, 0], [0.305, 0, 0], 0.021, WOODGRAIN, 9, 0.015);
  ball(spoon, oak, 0.321, 0, 0, 0.079, 0.026, 0.066, WOODGRAIN);
  const tilt = new Quaternion();
  const onPie = vec();
  const pinches = Array.from({ length: 3 }, (_, i) => {
    const pinch = part(bench, 'Grated parmesan');
    for (let j = 0; j < 4; j++) {
      const a = (j * 3 + i) * 2.4;
      fleck(pinch, 0xfff3cf, 0.034 * Math.sin(a), 0.009 * (j % 2), 0.034 * Math.cos(a), 0.014, 0.011, 0.018);
    }
    return pinch;
  });
  return (service) => {
    bench.visible = !!service;
    if (!service) return;
    const { lift, reach, tap, shake, sprinkle, cheese } = service;
    spoon.position.set(
      -0.199 - 0.009 * lift + 0.334 * reach,
      0.823 + 0.021 * lift - 0.041 * reach + 0.012 * tap,
      1.105 + 0.105 * lift + 0.102 * reach,
    );
    spoon.rotation.set(
      0,
      1.122 - 0.452 * reach + 0.051 * shake,
      0.202 * lift + 0.423 * reach + 0.076 * tap,
      'YXZ',
    );
    // Roll about the shaft after positioning the bowl.
    const halfAngle = -0.901 * shake + 0.153 * tap;
    spoon.quaternion.multiply(tilt.set(Math.sin(halfAngle), 0, 0, Math.cos(halfAngle)));
    // Each pinch rides the spoon, falls, then travels back with the blade
    // until the cheese melts into the crust inside the oven.
    for (let i = 0; i < pinches.length; i++) {
      const piece = pinches[i];
      piece.visible = cheese > 0;
      if (!piece.visible) continue;
      const drop = clamp((sprinkle - i) / 0.619);
      const p = piece.position;
      fromPart(spoon, p.set(0.298 + 0.024 * i, 0.024 + 0.019 * cheese, 0));
      fromPart(peel, onPie.set(0.111 - 0.047 * i, 0.039 + 0.048 * cheese, 0.03 + 0.052 * i));
      // Only the oven assembly is mirrored.
      onPie.x = -peak - onPie.x;
      onPie.y += ovenY;
      fall(p, onPie, drop);
      piece.scale.set(1 + 1.05 * drop, 1, 1 + 1.05 * drop);
    }
  };
}

export function bakery(root, topping) {
  // The oven serves the +Z lane. Mirror the floor plan so the flue
  // breaks the sunlit slope and the peel comes out by the near corner.
  const house = group(root);
  house.scale.x = -1;
  const roof = walls(house);
  landing(house);
  entry(house);
  const bake = furnace(house, topping, root);
  const haze = flue(house, roof);
  return (t, { phase, service }) => {
    bake(t, phase, service);
    haze(t);
  };
}
