import { TAU } from '../../scenery/core.js';
import { group, joint, drum, WOOD, STONE, GOLD } from '../../game/objects/kit.js';
import { bead } from '../../game/objects/sculpt.js';
import { gleam } from '../../game/objects/effects.js';
import {
  courses,
  slab,
  panel,
  cottage,
  slit,
  spruce,
  wood,
  honey,
  blue,
  lime,
  night,
  pale,
  pot,
  red,
} from '../../game/objects/terrace.js';

// A tall civic clock and the low sloping roof of the public gallery.
function tower(root) {
  const p = group(root, -0.684, 0, 0.121);
  courses(p, lime, [
    [0.117, 1.986, 2.027, 0.387, 0.85],
    [0.439, 1.867, 1.975, 0.355, 0.982],
    [1.77, 1.745, 1.828, 0.319, 1],
    [2.788, 1.773, 1.824, 0.32, 1.018],
    [2.96, 1.82, 1.849, 0.32, 0.88],
  ]);
  slab(p, 0xc79369, 0, 0.161, 0, 2.014, 0.333, 2.096, 0.328, 0.051, STONE);
  slab(p, 0xb0754d, 0, 2.924, 0, 1.927, 0.129, 1.948, 0.299, 0.038, WOOD);
  courses(p, 0x246887, [
    [2.991, 0.002, 0.002, 0.001, 0.623],
    [2.998, 2.073, 2.098, 0.359, 0.746],
    [3.05, 2.158, 2.146, 0.38, 0.947],
    [3.125, 2.165, 2.152, 0.392, 1.04],
    [3.212, 1.967, 1.971, 0.393, 0.955],
    [3.474, 1.497, 1.513, 0.369, 1.012],
    [3.771, 1.118, 1.129, 0.298, 1.044],
    [3.892, 0.961, 0.976, 0.309, 1.023],
    [3.956, 0.71, 0.736, 0.302, 1.084],
    [3.99, 0.001, 0.001, 0.001, 1.091],
  ]);
  drum(p, 0xc47c29, 0, 3.986, 0, 0.181, 0.118, 0.113, GOLD, 10);
  bead(p, 0xffb72b, 0, 4.116, 0, 0.133, 0.142, 0.133, GOLD, 10);
  const hall = group(p, 0, 0.332, 0.974);
  hall.scale.y = 0.948;
  panel(hall, wood, 0, 0.576, 0.007, 1.131, 1.404, 0.211, 0.392, WOOD);
  panel(hall, night, 0, 0.531, 0.129, 0.996, 1.36, 0.077, 0.336);
  panel(hall, spruce, 0, 0.53, 0.175, 0.908, 1.26, 0.076, 0.283);
  panel(hall, night, 0, 0.55, 0.214, 0.032, 1.214, 0.024, 0.011);
  for (const j of [-1, 1]) {
    bead(hall, 0xffc13e, j * 0.102, 0.531, 0.247, 0.05, 0.063, 0.063, GOLD);
    slit(hall, j * 0.206, 0.884, 0.214, 0.168, 0.341);
  }
  slab(p, 0xc9aa89, 0, 0.083, 1.442, 1.659, 0.161, 0.735, 0.182, 0.02, STONE);
  slab(p, 0xe1c69e, 0, 0.216, 1.313, 1.465, 0.182, 0.564, 0.126, 0.029, STONE);
  // A narrow vent on the opposite face of the clock chamber.
  const vent = group(p, 0.873, 0, 0.29, Math.PI / 2);
  slit(vent, 0, 2.45, 0, 0.158, 0.361);
  const clock = group(p, 0, 2.355, 0.966);
  clock.rotation.x = -0.081;
  clock.scale.setScalar(0.873);
  for (const [z, r, d, color] of [
    [0.008, 0.644, 0.181, wood],
    [0.091, 0.605, 0.114, 0xc98835],
    [0.172, 0.531, 0.078, pale],
  ]) {
    drum(clock, color, 0, 0, z, r, d, r, 0, 22, 0.031).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 4; i++) {
    const tick = group(clock);
    tick.rotation.z = (i * TAU) / 4;
    panel(tick, night, 0, 0.422, 0.217, 0.054, 0.126, 0.052, 0.021);
  }
  const long = joint(clock, 0, 0, 0.236),
    short = joint(clock, 0, 0, 0.228);
  panel(long, 0x32364a, 0, 0.147, 0, 0.062, 0.389, 0.052, 0.031);
  panel(short, 0x32364a, 0, 0.104, 0, 0.079, 0.327, 0.053, 0.038);
  bead(clock, red, 0, 0, 0.284, 0.084, 0.083, 0.05, 0);
  return (t) => {
    long.rotation.z = -0.843 - t * 0.173;
    short.rotation.z = 1.057 - (t * 0.173) / 12;
  };
}

function gallery(root) {
  const p = group(root, 0.567, 0, -0.733, Math.PI / 2);
  cottage(p, {
    width: 2.06,
    depth: 1.891,
    eave: 1.643,
    rise: 0.724,
    tiles: blue,
    overhang: 0.176,
    pitch: 0.417,
  });
  const shop = group(p, 0, 0, 0.93);
  panel(shop, wood, 0.036, 0.925, 0.021, 1.644, 1.282, 0.122, 0.355, WOOD);
  panel(shop, night, 0.036, 0.901, 0.091, 1.489, 1.223, 0.042, 0.326);
  for (const x of [-0.406, 0.025, 0.456]) panel(shop, 0xe6aa5b, x, 0.971, 0.108, 0.373, 0.973, 0.042, 0.093);
  for (const x of [-0.214, 0.25]) panel(shop, honey, x, 0.916, 0.127, 0.069, 1.217, 0.078, 0.03, WOOD);
  panel(shop, honey, 0.033, 0.906, 0.121, 1.486, 0.069, 0.077, 0.034, WOOD);
  slab(shop, wood, 0.033, 0.463, 0.102, 1.609, 0.118, 0.211, 0.059, 0.016, WOOD);
  slit(shop, 0.034, 1.817, 0.012, 0.137, 0.291);
  const face = group(root, 0.941, 0, 0.663);
  slab(face, 0xc8a682, 0, 0.129, 0, 1.348, 0.241, 1.151, 0.227, 0.038, STONE);
  slab(face, 0xc66944, 0, 0.462, 0, 1.217, 0.551, 1.036, 0.18, 0.024);
  slab(face, 0xf1d299, 0, 0.732, 0, 1.376, 0.163, 1.227, 0.225, 0.027, STONE);
  const stacks = joint(face, 0, 0.81, 0.019);
  stacks.name = 'Treasury';
  for (const [x, z, n] of [
    [-0.251, -0.206, 8],
    [0.235, -0.182, 5],
    [-0.216, 0.242, 3],
    [0.241, 0.214, 2],
  ]) {
    for (let j = 0; j < n; j++)
      drum(stacks, 0xffbb2e, x, 0.044 + j * 0.089, z, 0.196, 0.099, 0.196, GOLD, 10, 0.018);
  }
  const shine = gleam(stacks, -0.129, 0.704, -0.097, 0.547, 0.12);
  return (t, stock) => {
    stacks.visible = stock > 0;
    stacks.scale.y = 0.145 + stock * 0.86;
    shine(t);
  };
}

export function hall(root) {
  const tick = tower(root),
    ledger = gallery(root);
  pot(root, -1.54, 0.023, 1.137, 0.882, 0x3e8f86, 0xff8244);
  pot(root, 1.507, 0.021, 1.431, 0.674, 0xce5237, 0xffcc39);
  return (t, { stock }) => {
    tick(t);
    ledger(t, stock);
  };
}
