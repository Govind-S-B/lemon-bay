import {
  TAU, knots, both, group, part, scaled,
  box, rod, band, ball, fleck, vessel, disc, spokes, tier, struts, motif,
  surface, shade, rings, oak, GOLD, LEAF, WOOD, TEXTILE,
} from './cladding.js';

const milk = 0xf1e4c9,
  cedar = 0x985f39,
  caramel = 0xbc834d,
  poppy = 0xe25136;

export function lemon(parent, x, y, z, size) {
  const l = scaled(parent, size, x, y, z);
  ball(l, 0xffc41a, 0, 0, 0, 0.524, 0.413, 0.419);
  for (const side of both) ball(l, 0xffbc0c, 0.497 * side, 0, 0, 0.103, 0.109, 0.115);
  for (const side of both) {
    const leaf = ball(
      l,
      side === 1 ? 0x70ad29 : 0x4c9533,
      0.25 * side,
      0.451,
      -0.036,
      0.307,
      0.094,
      0.162,
      LEAF,
    );
    leaf.rotation.z = side * 0.38;
  }
  return l;
}

export function lemonade(parent, x, y, z, size, refillable) {
  const cup = scaled(parent, size, x, y, z);
  tier(cup, 0xffedaf, 0.061, 0.309, 0.118, 0.326);
  const liquid = refillable ? part(cup, 'Lemonade level') : cup;
  if (refillable) {
    tier(cup, 0xf8e4c6, 0.452, 0.304, 0.779, 0.389);
    tier(cup, 0xc29466, 0.844, 0.381, 0.013, 0.381);
  }
  tier(liquid, 0xf69f09, 0.469, 0.313, 0.793, 0.418);
  tier(liquid, 0xffc715, 0.593, 0.352, 0.561, 0.421);
  band(cup, milk, 0, 0.875, 0, 0.451, 0.104, 0.075);
  tier(liquid, 0xffda2a, 0.886, 0.382, 0.051, 0.381);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4;
    box(
      liquid,
      0xffef97,
      0.197 * Math.sin(a),
      0.923,
      0.192 * Math.cos(a),
      0.202,
      0.112,
      0.191,
      0.038,
    ).rotation.y = i;
  }
  const straw = group(cup, refillable ? 0 : 0.199, 0.874, refillable ? 0.193 : -0.135);
  if (refillable) straw.rotation.x = 0.36;
  else straw.rotation.z = -0.312;
  for (let i = 0; i < (refillable ? 6 : 7); i++)
    tier(straw, i % 2 ? milk : poppy, 0.089 * i, 0.048, 0.091, 0.048, 0, 10);
  const wheel = group(cup, -0.302, 0.89, 0.091, 0.425, 0, 0.28);
  disc(wheel, 0xffb617, 0, 0.294, 0.125);
  disc(wheel, 0xfff3c5, 0.069, 0.258, 0.024);
  const wedge = knots`0 .044, .099 .187, .067 .209, 0 .226, -.082 .201, -.096 .178`;
  spokes(wheel, 6, (arm) => motif(arm, 0xffb800, 0.091, 0.013, 0.005, 0, wedge));
  box(cup, 0xffee95, -0.167, 0.48, 0.327, 0.069, 0.44, 0.044, 0.025).rotation.z = 0.061;
  return cup;
}

function wheat(patch) {
  const ear = scaled(patch, 0.243, 0, -0.116, 0.033);
  ear.rotation.z = -0.287;
  rod(ear, 0xe2942a, [0, 0, 0], [0, 0.936, 0], 0.026, 0, 6, 0.024);
  for (let i = 0; i < 6; i++) {
    const k = i % 2 ? 1 : -1;
    fleck(ear, i % 2 ? 0xffd556 : 0xf7b13c,
      0.068 * k, 0.434 + i * 0.086, 0,
      0.061, 0.134, 0.057, 0).rotation.z = -k * 0.58;
  }
  fleck(ear, 0xffdc71, 0, 0.948, 0, 0.065, 0.146, 0.062, 0);
}
export function sack(parent) {
  const p = scaled(parent, 0.654);
  const form = knots`
    -.029 .001 .001 1, -.021 .164 .153 1, .002 .246 .23 1,
    .028 .373 .313 1, .115 .418 .367 1, .302 .411 .391 1,
    .534 .363 .338 1, .661 .328 .312 1, .755 .326 .307 1,
    .804 .347 .339 1, .842 .304 .292 1, .819 .263 .261 1,
    .753 .262 .241 .656, .631 .312 .275 .48
  `;
  rings(p, 0xe6cd9e, form, TEXTILE, {
    segments: 25,
    steps: 2,
    shape: 0.853,
    draw: (g, x, h, z, value, a) => {
      const pinch = Math.exp(-Math.pow((h - 0.764) / 0.142, 2));
      const wrinkle = 0.5 + 0.5 * Math.sin(a * 7 + h * 1.84 + Math.cos(3 * a));
      const fold = Math.cos(a * 4);
      const crease = Math.pow(wrinkle, 3) * (1.12 + 0.57 * fold);
      const flare = 1 - 0.079 * pinch * crease - 0.02 * crease - 0.214 * h ** 5 * Math.sin(a * 5);
      shade(g,
        x * flare + h * h * 0.058,
        h + (0.018 - 0.026 * fold) * 0.5 * h ** 3,
        z * flare + 0.015 * Math.sin(5 * a - 6 * h),
        value * (0.963 - 0.112 * crease * pinch - 0.05 * crease + 0.07 * h),
      );
    },
  });
  rings(p, 0xfff0bc, knots`.562 .311 .29, .744 .29 .268, .779 .107 .093, .782 .001 .001`);
  const patch = group(p, 0, 0.371, 0.362, 0, -0.121);
  disc(patch, 0x914628, 0, 0.149, 0.045);
  wheat(patch);
}

const berryProfile = knots`0 -.476, .184 -.393, .344 -.21, .429 .054, .422 .213, .341 .343, .185 .395, 0 .374`;
export function berry(parent, x, y, z, size) {
  const fruit = scaled(parent, size, x, y, z);
  vessel(fruit, 0xdd3932, 0, 10, berryProfile);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    const whorl = group(fruit, 0, 0.389, 0, a);
    fleck(whorl, i % 2 ? 0x759926 : 0x548029, 0, 0, 0.157, 0.089, 0.053, 0.204, LEAF).rotation.x = 0.17;
  }
  return fruit;
}

const strawberryProfile = knots`
  -1.202 .006 .006 .58, -.573 .548 .545 .89, .126 .876 .795 1,
  .539 .791 .727 1, .754 .46 .434 1, .759 .009 .009 1
`;
const strawberryShape = { shape: 0.94, segments: 8, steps: 1 };

function leaves(g, u, t) {
  const a = TAU * u,
    r = t * (0.453 + 0.246 * Math.cos(5 * a));
  shade(g, r * Math.sin(a), 0.782 - 0.234 * r * r, r * Math.cos(a));
}

export function strawberry(parent, x, y, z, size, twist) {
  const fruit = scaled(parent, size, x, y, z, twist);
  const color = twist > 1 ? 0xa62b24 : twist < 0.09 ? 0xe25331 : 0xca3329;
  rings(fruit, color, strawberryProfile, 0, strawberryShape);
  surface(fruit, 0x6a9036, 15, 1, leaves, LEAF, true, true, 'berry leaves');
  fruit.rotation.z = -0.337 + twist * 0.089;
  fruit.rotation.x = 0.215;
}

// Scoring is cut into the loaf. Each slash pulls open across the crown,
// exposing a little pale crumb below the raised edge of the crust.
function crust(g, u, v) {
  const a = (u - 0.5) * TAU,
    t = 2 * v - 1,
    k = Math.sin(a),
    m = Math.cos(a);
  const w = Math.pow(Math.max(0.00001, 1 - t * t), 0.41);
  const along = t * 0.62;
  const d = 0.322 * k * w * (1 + 0.048 * Math.sin(t * 6.21));
  let slash = 0,
    ridge = 0;
  if (m > 0) {
    const dz = d / 0.247;
    for (let j = -1; j <= 1; j++) {
      const dx = (along - j * 0.259 - d * 0.478) / 0.067;
      const split = dx * dx + dz * dz;
      slash = Math.max(slash, (1 - Math.min(1, Math.pow(split * 0.86, 2))) * w);
      ridge += 0.022 * Math.exp(-Math.pow((split - 1) * 1.772, 2)) * (0.862 + 0.18 * dx);
    }
  }
  const up = 0.151 + 0.251 * w * (m < 0 ? m * 0.603 : m) + 0.012 * k * t;
  const side = 0.871 + 0.186 * Math.max(0, m) + 0.011 * Math.sin(17 * a) * Math.cos(64 * v);
  const base = up < 0.09 ? 0.733 : 1;
  shade(g,
    along, up + ridge - 0.027 * slash, d,
    base * (0.965 * side + 0.143 * slash),
    base * (0.809 * side + 0.548 * slash),
    base * (0.687 * side + 1.661 * slash),
  );
}

export function basket(parent, size, turn) {
  const b = scaled(parent, size, 0, 0, 0, turn);
  tier(b, cedar, 0.199, 0.392, 0.404, 0.498, WOOD, 11);
  for (let j = 0; j < 4; j++)
    band(b, j === 3 ? 0xf0ad59 : caramel, 0, 0.072 + j * 0.102, 0, 0.443 + j * 0.033, 0.073, 0.072, WOOD);
  struts(b, oak, 8, 0.414, 0.04, 0.507, 0.372, 0.026, 0.033, WOOD, 6);
  return b;
}
export function breadBasket(p) {
  const crate = basket(p, 0.548);
  for (let i = -1; i <= 1; i++) {
    const middle = i === 0;
    const loaf = scaled(crate, 0.767, 0.107 + i * 0.243, middle ? 0.624 : 0.598, middle ? -0.127 : 0.084);
    surface(loaf, 0xea9f42, 24, 36, crust, 0, true, false, 'loaf');
    loaf.rotation.z = i * -0.398 + 1.554;
    loaf.rotation.x = middle ? 0.384 : 0.592;
  }
}
export function crown(parent, x, y, z, size) {
  const p = scaled(parent, size, x, y, z);
  disc(p, 0xde841c, -0.046, 0.491, 0.179, GOLD);
  disc(p, 0xffc326, 0.026, 0.486, 0.145, GOLD);
  disc(p, 0xffab0e, 0.107, 0.388, 0.037);
  disc(p, 0xffcc32, 0.122, 0.342, 0.03);
  const emboss = group(p, 0, -0.045, 0.164);
  ball(emboss, 0xffef7a, 0, 0, 0, 0.194, 0.14, 0.061).rotation.z = 0.61;
  ball(emboss, 0xffef7a, 0.027, 0.162, 0, 0.103, 0.051, 0.031).rotation.z = -0.451;
  return p;
}
