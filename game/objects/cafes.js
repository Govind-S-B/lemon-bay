import {
  smooth, knots, both, group, joint, part, hidden, scaled, carry, fromPart, jet,
  rod, drum, ring, ball, pipe, vessel, tier, motif,
  boardWidth as board, workshop, slot, flagstone, counter,
  slab,
  roofColors, iron, bark, teal, GOLD, LEAF, WOODGRAIN, FOLDED, WHITEWASH,
} from './cladding.js';
import { bakery } from './bakery.js';
import { patio } from './press.js';
import { smoke } from './effects.js';

function pie(parent, size) {
  const q = scaled(parent, size);
  tier(q, 0xc26b29, 0.045, 0.683, 0.117, 0.754, WHITEWASH);
  ring(q, 0xf29c39, 0.111, 0.682, 0.091, WHITEWASH);
  tier(q, 0xbc3922, 0.126, 0.65, 0.049, 0.65, WHITEWASH);
  tier(q, 0xffc53d, 0.148, 0.624, 0.034, 0.618, WHITEWASH);
  for (const [x, z, r] of knots`
    -.364 -.279 .132, .083 -.406 .142, .436 -.104 .127,
    .302 .308 .151, -.171 .426 .123, -.434 .052 .119,
    -.064 .016 .142
  `) {
    drum(q, 0xb63220, x, 0.178, z, r, 0.04, r * 0.95, WHITEWASH, 10, 0.011);
    drum(q, 0xe34b25, x - 0.012, 0.199, z - 0.006, r * 0.74, 0.011, r * 0.721, WHITEWASH, 10);
  }
  for (const [x, z, a] of knots`-.233 .242 .48, .239 -.105 1.324, -.138 -.248 -.67`) {
    const herb = group(q, x, 0.187, z, a);
    for (const side of both)
      ball(herb, side > 0 ? 0x5a9a29 : 0x377832, 0.054 * side, 0, 0, 0.092, 0.029, 0.044, LEAF).rotation.y =
        side * -0.55;
  }
}

export function pizza(root) {
  // A finished order waits on the same small table used by the stand.
  const bake = bakery(root, (p) => pie(p, 0.404));
  const table = patio(root, [1.434, 0, 1.156, 0.253]);
  tier(table, 0xf8e6c2, 0.633, 0.424, 0.037, 0.418, WHITEWASH);
  pie(group(table, 0, 0.651), 0.462);
  return bake;
}

const porcelain = 0xfff3d6,
  roast = 0x662d1a;
function teacup(p, y, size, art) {
  const q = scaled(p, size, 0, y, 0, Math.PI / 4);
  vessel(q, porcelain, WHITEWASH, 14, knots`
    0 0, .331 .003, .385 .058,
    .395 .107, .518 .182, .636 .365,
    .696 .583, .717 .798, .688 .839,
    .624 .839, .609 .79, .564 .447,
    0 .294
  `);
  pipe(
    q,
    porcelain,
    knots`.619 .684 0, .938 .686 0, 1.034 .569 0, .981 .379 0, .727 .217 0, .485 .217 0`,
    0.083,
    WHITEWASH,
    14,
  );
  tier(q, 0xbc7441, 0.739, 0.645, 0.065, 0.644, WOODGRAIN);
  tier(q, roast, 0.774, 0.57, 0.023, 0.563, WOODGRAIN);
  if (art) {
    const heart = part(q, 'Milk heart', -0.019, 0.795, 0, 0, -Math.PI / 2);
    motif(heart, 0xffde98, 0, 0.013, 0.023, WHITEWASH, knots`
      0 -.368, -.298 -.063, -.373 .111,
      -.319 .254, -.201 .308, -.093 .295,
      0 .191, .093 .295, .201 .308,
      .319 .254, .373 .111, .298 -.063
    `);
    return heart;
  }
}

function terrace(p) {
  const table = patio(p, [1.183, 0, 1.218, 0.08]);
  tier(table, porcelain, 0.638, 0.327, 0.042, 0.336, WHITEWASH);
  const heart = teacup(table, 0.662, 0.322, true);
  for (const s of both) {
    const stool = group(table, s * 0.513, 0, -s * 0.483);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      const x = 0.146 * Math.sin(a),
        z = 0.146 * Math.cos(a);
      rod(stool, bark, [x, 0.014, z], [x * 0.712, 0.367, z * 0.712], 0.036, WOODGRAIN, 7, 0.045);
    }
    tier(stool, teal, 0.373, 0.214, 0.105, 0.217, WOODGRAIN, 12);
  }
  return heart;
}

function espresso(p) {
  // A brass boiler, group head and spout under the serving window.
  const brass = 0xc47b39;
  slab(p, iron, -0.431, 0, -0.028, 0.614, 0.061, 0.46, 0.121, FOLDED);
  drum(p, brass, -0.466, 0.319, -0.044, 0.216, 0.532, 0.222, FOLDED);
  drum(p, 0xd8954b, -0.466, 0.568, -0.044, 0.242, 0.086, 0.239, FOLDED);
  ball(p, brass, -0.466, 0.578, -0.044, 0.214, 0.128, 0.211, FOLDED);
  ball(p, iron, -0.466, 0.699, -0.044, 0.056, 0.047, 0.056, FOLDED);
  const x = -0.01, z = 0.103;
  const wand = part(p, 'Steam wand');
  rod(wand, brass, [-0.41, 0.507, 0.034], [-0.003, 0.507, z], 0.064, FOLDED);
  drum(wand, iron, x, 0.484, z, 0.111, 0.115, 0.117, FOLDED, 12);
  drum(wand, 0xe3b257, x, 0.409, z, 0.052, 0.071, 0.053, GOLD, 10);
  const cup = part(p, 'Coffee to go', x, 0, z);
  teacup(cup, 0, 0.228);
  const stream = joint(p, x, 0.273, z);
  tier(stream, roast, 0, 0.018, 0.229, 0.018, 0, 7);
  const haze = joint(p);
  const steam = smoke(haze, -0.136, 0.345, 0.254, 0.183);
  return (t, { phase, service }) => {
    steam(t);
    // Lift the group before the tray moves, clearing the curved spout.
    wand.position.y = service ? service.wand * 0.175 : 0;
    haze.visible = !service || service.brew * (service.working ?? 1) > 0.03;
    stream.visible = !service && phase > 0.103 && phase < 0.461;
    const slide = smooth(0.483, 0.748, phase);
    cup.position.x = x + 0.553 * slide;
    cup.position.z = z + 0.14 * slide;
    cup.visible = !service && phase < 0.963;
  };
}

// A gooseneck on the little pot lets its two low grips stay comfortably
// below the cup's rim. The milk runs vertically from its actual lip.
function milkBar(root, heart) {
  const bar = hidden(root);
  const brass = 0xe2a347,
    foam = 0xffe6a6;
  // A raised plank walk between the group head and the terrace.
  slab(bar, bark, 1.175, 0.105, -0.238, 0.742, 0.129, 1.288, 0.085);
  slab(bar, bark, 1.112, 0.105, 0.543, 0.618, 0.129, 0.391, 0.067);
  for (let i = 0; i < 6; i++) {
    const width = i === 5 ? 0.62 : 0.765;
    const z = -0.75 + i * 0.275;
    const color = i % 2 ? 0xc9854b : 0xc07d43;
    slab(bar, color, 0.795 + 0.5 * width, 0.226, z, width, 0.031, 0.269, 0.043);
    for (const edge of [0.862, 0.721 + width])
      drum(bar, bark, edge, 0.257, z, 0.016, 0.006, 0.016, WOODGRAIN, 7);
  }
  rod(bar, brass, [0.57, 0.87, -0.223], [0.876, 0.87, -0.223], 0.029, GOLD);
  drum(bar, iron, 0.876, 0.869, -0.223, 0.042, 0.08, 0.042, FOLDED, 10);
  const valve = part(bar, 'Steam valve', 0.876, 0.945, -0.223);
  tier(valve, brass, -0.047, 0.022, 0.093, 0.022, GOLD, 10);
  tier(valve, 0xbe3d1d, 0, 0.061, 0.041, 0.064, FOLDED, 12);
  const shelf = part(bar, 'Milk tray', 0.516, 0.861, -0.477);
  slab(shelf, iron, -0.086, -0.013, 0, 0.466, 0.026, 0.354, 0.074, FOLDED);
  const steam = joint(bar, 0.516, 1.222, -0.477);
  tier(steam, foam, -0.103, 0.02, 0.206, 0.015, FOLDED, 8);
  const pot = part(bar, 'Enamel milk pot');
  vessel(pot, teal, FOLDED, 12, knots`
    0 -.064, .081 -.064, .109 -.046,
    .119 -.014, .121 .052, .109 .094,
    .09 .124, .091 .136, .078 .136,
    .074 .101, .094 .02, .074 -.034,
    0 -.034
  `);
  ring(pot, brass, 0.136, 0.087, 0.012, GOLD);
  ring(pot, brass, -0.029, 0.112, 0.009, GOLD);
  for (const sign of both)
    pipe(
      pot,
      bark,
      [
        [0.072 * sign, 0.067, -0.079],
        [0.139 * sign, 0.044, -0.108],
        [0.132 * sign, -0.033, -0.106],
        [0.077 * sign, -0.023, -0.073],
      ],
      0.02,
      WOODGRAIN,
      10,
    );
  const milk = joint(pot);
  tier(milk, foam, 0, 0.077, 0.012, 0.077, FOLDED, 12);
  const tip = [0, 0.316, 0.311];
  pipe(
    pot,
    brass,
    [...knots`0 -.008 .09, 0 .042 .133, 0 .221 .154, 0 .321 .254`, tip],
    0.025,
    GOLD,
    16,
  );
  const pour = part(bar, 'Pouring milk');
  tier(pour, foam, -0.5, 0.022, 1, 0.025, FOLDED, 8);
  return (service) => {
    bar.visible = !!service;
    heart.scale.setScalar(service ? service.heart : 1);
    heart.visible = !service || service.heart > 0.01;
    if (!service) return;
    const p = service.pot;
    valve.position.y = 0.938 - service.press * 0.04;
    shelf.position.x = service.trayX;
    const pace = service.working ?? 1;
    jet(steam, service.brew * pace);
    carry(pot, p);
    // The surface stays level as the pot tips and its spout fills.
    milk.rotation.x = -p.pitch;
    milk.position.y = -0.021 + (0.134 - 0.047 * p.pitch) * service.milk;
    fromPart(pot, pour.position.set(...tip));
    jet(pour, service.pour * pace, pour.position.y - 0.903);
  };
}

export function coffee(root) {
  // The public side faces east. Bend one slope down over the little
  // street window and keep the opposite eave high above the boiler.
  const p = group(root, -0.649, 0, -0.487, Math.PI / 2);
  const half = 7 * board,
    front = 6 * board,
    floor = 0.133;
  const hatch = [-5 * board, 5 * board, 0.741, 1.802];
  const glass = 3.35 * board;
  slab(p, 0xae9884, 0, -0.02, 0, 2 * half - 0.041, floor + 0.054, 2 * front - 0.052, 0.204, WHITEWASH);
  workshop(p, 0xc48252, roofColors.oxide, {
    right: half,
    front,
    floor,
    radius: 0.254,
    gable: [2.836, 1.819, 0.338, 2.099],
    entry: [hatch],
    west: [[-glass, glass, 0.927, 1.374]],
  });
  slot(p, -half, 1.15, 0, glass * 2, 0.447, -Math.PI / 2);
  flagstone(p, 0xb9ac9b, floor, knots`-.932 1.055, .099 1.041, .04 1.979, -.761 1.925, -.957 1.69`);
  flagstone(p, 0xc9b8a5, 0.116, knots`.119 1.038, 1.032 1.051, 1.018 1.639, .95 1.818, .067 1.925`);
  flagstone(p, 0xafa296, 0.097, knots`.098 1.957, .917 1.849, .859 2.194, .178 2.24`);
  const serve = milkBar(root, terrace(root));
  const brew = espresso(counter(p, front, hatch, 0x603a2f));
  return (t, props) => {
    brew(t, props);
    serve(props.service);
  };
}
