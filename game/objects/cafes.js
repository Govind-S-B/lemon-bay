import { group, joint, ball, ring, drum, rod, lathe, pipe, relief, LEAF, GOLD } from './kit.js';
import { bakery } from './bakery.js';
import { patio } from './press.js';
import { slab, ease, teal } from './plaster.js';
import { boardWidth as board, workshop, flagstone, slot } from './cladding.js';
import { smoke } from './effects.js';
import { bark, iron, roofColors, WOODGRAIN, FOLDED, WHITEWASH } from './timberline.js';
import { counter } from './storefront.js';

export function pie(parent, size) {
  const q = group(parent);
  q.scale.setScalar(size);
  drum(q, 0xc26b29, 0, 0.045, 0, 0.683, 0.117, 0.754, WHITEWASH);
  ring(q, 0xf29c39, 0, 0.111, 0, 0.682, 0.091, WHITEWASH);
  drum(q, 0xbc3922, 0, 0.126, 0, 0.65, 0.049, 0.65, WHITEWASH);
  drum(q, 0xffc53d, 0, 0.148, 0, 0.624, 0.034, 0.618, WHITEWASH);
  for (const [x, z, r] of [
    [-0.364, -0.279, 0.132],
    [0.083, -0.406, 0.142],
    [0.436, -0.104, 0.127],
    [0.302, 0.308, 0.151],
    [-0.171, 0.426, 0.123],
    [-0.434, 0.052, 0.119],
    [-0.064, 0.016, 0.142],
  ]) {
    drum(q, 0xb63220, x, 0.178, z, r, 0.04, r * 0.95, WHITEWASH, 10, 0.011);
    drum(q, 0xe34b25, x - 0.012, 0.199, z - 0.006, r * 0.74, 0.011, r * 0.721, WHITEWASH, 10);
  }
  for (const [x, z, a] of [
    [-0.233, 0.242, 0.48],
    [0.239, -0.105, 1.324],
    [-0.138, -0.248, -0.67],
  ]) {
    const herb = group(q, x, 0.187, z, a);
    for (const side of [-1, 1])
      ball(herb, side > 0 ? 0x5a9a29 : 0x377832, 0.054 * side, 0, 0, 0.092, 0.029, 0.044, LEAF).rotation.y =
        side * -0.55;
  }
}

export function pizza(root) {
  // Keep the bakehouse, flue, oven masonry, fire and moving peel intact.
  // A finished order waits on the same small table used by the stand.
  const bake = bakery(root, (p) => pie(p, 0.404));
  const table = patio(root, [1.434, 0, 1.156, 0.253]);
  drum(table, 0xf8e6c2, 0, 0.633, 0, 0.424, 0.037, 0.418, WHITEWASH, 16);
  pie(group(table, 0, 0.651, 0), 0.462);
  return bake;
}

const porcelain = 0xfff3d6,
  roast = 0x662d1a;
export function teacup(p, x, y, z, size, art = false) {
  const q = group(p, x, y, z, Math.PI / 4);
  q.scale.setScalar(size);
  lathe(
    q,
    porcelain,
    0,
    0,
    0,
    [
      [0, 0],
      [0.331, 0.003],
      [0.385, 0.058],
      [0.395, 0.107],
      [0.518, 0.182],
      [0.636, 0.365],
      [0.696, 0.583],
      [0.717, 0.798],
      [0.688, 0.839],
      [0.624, 0.839],
      [0.609, 0.79],
      [0.564, 0.447],
      [0, 0.294],
    ],
    WHITEWASH,
    14,
  );
  pipe(
    q,
    porcelain,
    [
      [0.619, 0.684, 0],
      [0.938, 0.686, 0],
      [1.034, 0.569, 0],
      [0.981, 0.379, 0],
      [0.727, 0.217, 0],
      [0.485, 0.217, 0],
    ],
    0.083,
    WHITEWASH,
    14,
  );
  drum(q, 0xbc7441, 0, 0.739, 0, 0.645, 0.065, 0.644, WOODGRAIN, 14);
  drum(q, roast, 0, 0.774, 0, 0.57, 0.023, 0.563, WOODGRAIN, 14);
  if (art) {
    const heart = joint(q, -0.019, 0.795, 0);
    heart.rotation.x = -Math.PI / 2;
    relief(
      heart,
      0xffde98,
      0,
      0,
      0,
      [
        [0, -0.368],
        [-0.298, -0.063],
        [-0.373, 0.111],
        [-0.319, 0.254],
        [-0.201, 0.308],
        [-0.093, 0.295],
        [0, 0.191],
        [0.093, 0.295],
        [0.201, 0.308],
        [0.319, 0.254],
        [0.373, 0.111],
        [0.298, -0.063],
      ],
      0.013,
      0.023,
      WHITEWASH,
    );
    return heart;
  }
}

function terrace(p) {
  const table = patio(p, [1.183, 0, 1.218, 0.08]);
  drum(table, porcelain, 0, 0.638, 0, 0.327, 0.042, 0.336, WHITEWASH, 16);
  const heart = teacup(table, 0, 0.662, 0, 0.322, true);
  heart.name = 'Milk heart';
  for (const s of [-1, 1]) {
    const stool = group(table, s * 0.513, 0, -s * 0.483);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      const x = 0.146 * Math.sin(a),
        z = 0.146 * Math.cos(a);
      rod(stool, bark, [x, 0.014, z], [x * 0.712, 0.367, z * 0.712], 0.036, WOODGRAIN, 0.045, 7);
    }
    drum(stool, teal, 0, 0.373, 0, 0.214, 0.105, 0.217, WOODGRAIN, 12);
  }
  return heart;
}

function espresso(p) {
  // A brass boiler, group head and spout under the serving window.
  const brass = 0xc47b39;
  slab(p, iron, -0.431, 0, -0.028, 0.614, 0.061, 0.46, 0.121, FOLDED);
  drum(p, brass, -0.466, 0.319, -0.044, 0.216, 0.532, 0.222, FOLDED, 14);
  drum(p, 0xd8954b, -0.466, 0.568, -0.044, 0.242, 0.086, 0.239, FOLDED, 14);
  ball(p, brass, -0.466, 0.578, -0.044, 0.214, 0.128, 0.211, FOLDED, 1);
  ball(p, iron, -0.466, 0.699, -0.044, 0.056, 0.047, 0.056, FOLDED, 1);
  const wand = joint(p);
  wand.name = 'Steam wand';
  rod(wand, brass, [-0.41, 0.507, 0.034], [-0.003, 0.507, 0.103], 0.064, FOLDED);
  drum(wand, iron, -0.01, 0.484, 0.103, 0.111, 0.115, 0.117, FOLDED, 12);
  drum(wand, 0xe3b257, -0.01, 0.409, 0.103, 0.052, 0.071, 0.053, GOLD, 10);
  const cup = joint(p, -0.01, 0, 0.103);
  cup.name = 'Coffee to go';
  teacup(cup, 0, 0, 0, 0.228);
  const stream = joint(p, -0.01, 0.273, 0.103);
  drum(stream, roast, 0, 0, 0, 0.018, 0.229, 0.018, 0, 7);
  const haze = joint(p);
  const steam = smoke(haze, -0.136, 0.345, 0.254, 0.183);
  return (t, { phase, service }) => {
    steam(t);
    // Lift the group before the tray moves, clearing the curved spout.
    wand.position.y = service ? service.wand * 0.175 : 0;
    haze.visible = !service || service.brew * (service.working ?? 1) > 0.03;
    stream.visible = !service && phase > 0.103 && phase < 0.461;
    const slide = ease(0.483, 0.748, phase);
    cup.position.x = -0.01 + 0.553 * slide;
    cup.position.z = 0.103 + 0.14 * slide;
    cup.visible = !service && phase < 0.963;
  };
}

// A gooseneck on the little pot lets its two low grips stay comfortably
// below the cup's rim. The milk runs vertically from its actual lip.
function milkBar(root, heart) {
  const bar = joint(root);
  bar.visible = false;
  const brass = 0xe2a347,
    foam = 0xffe6a6;
  // A raised plank walk between the group head and the terrace.
  slab(bar, bark, 1.175, 0.105, -0.238, 0.742, 0.129, 1.288, 0.085, WOODGRAIN);
  slab(bar, bark, 1.112, 0.105, 0.543, 0.618, 0.129, 0.391, 0.067, WOODGRAIN);
  for (let i = 0; i < 6; i++) {
    const width = i === 5 ? 0.62 : 0.765;
    const z = -0.75 + i * 0.275;
    slab(
      bar,
      i % 2 ? 0xc9854b : 0xc07d43,
      0.795 + 0.5 * width,
      0.226,
      z,
      width,
      0.031,
      0.269,
      0.043,
      WOODGRAIN,
    );
    for (const edge of [0.862, 0.721 + width])
      drum(bar, bark, edge, 0.257, z, 0.016, 0.006, 0.016, WOODGRAIN, 7);
  }
  rod(bar, brass, [0.57, 0.87, -0.223], [0.876, 0.87, -0.223], 0.029, GOLD);
  drum(bar, iron, 0.876, 0.869, -0.223, 0.042, 0.08, 0.042, FOLDED, 10);
  const valve = joint(bar, 0.876, 0.945, -0.223);
  valve.name = 'Steam valve';
  drum(valve, brass, 0, -0.047, 0, 0.022, 0.093, 0.022, GOLD, 10);
  drum(valve, 0xbe3d1d, 0, 0, 0, 0.061, 0.041, 0.064, FOLDED, 12);
  const shelf = joint(bar, 0.516, 0.861, -0.477);
  shelf.name = 'Milk tray';
  slab(shelf, iron, -0.086, -0.013, 0, 0.466, 0.026, 0.354, 0.074, FOLDED);
  const steam = joint(bar, 0.516, 1.222, -0.477);
  drum(steam, foam, 0, -0.103, 0, 0.02, 0.206, 0.015, FOLDED, 8);
  const pot = joint(bar);
  pot.name = 'Enamel milk pot';
  lathe(
    pot,
    teal,
    0,
    0,
    0,
    [
      [0, -0.064],
      [0.081, -0.064],
      [0.109, -0.046],
      [0.119, -0.014],
      [0.121, 0.052],
      [0.109, 0.094],
      [0.09, 0.124],
      [0.091, 0.136],
      [0.078, 0.136],
      [0.074, 0.101],
      [0.094, 0.02],
      [0.074, -0.034],
      [0, -0.034],
    ],
    FOLDED,
    12,
  );
  ring(pot, brass, 0, 0.136, 0, 0.087, 0.012, GOLD);
  ring(pot, brass, 0, -0.029, 0, 0.112, 0.009, GOLD);
  for (const sign of [-1, 1])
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
  drum(milk, foam, 0, 0, 0, 0.077, 0.012, 0.077, FOLDED, 12);
  const tip = [0, 0.316, 0.311];
  pipe(
    pot,
    brass,
    [[0, -0.008, 0.09], [0, 0.042, 0.133], [0, 0.221, 0.154], [0, 0.321, 0.254], tip],
    0.025,
    GOLD,
    16,
  );
  const pour = joint(bar);
  pour.name = 'Pouring milk';
  drum(pour, foam, 0, -0.5, 0, 0.022, 1, 0.025, FOLDED, 8);
  return (service) => {
    bar.visible = !!service;
    heart.scale.setScalar(service ? service.heart : 1);
    heart.visible = !service || service.heart > 0.01;
    if (!service) return;
    const p = service.pot;
    valve.position.y = 0.938 - service.press * 0.04;
    shelf.position.x = service.trayX;
    const pace = service.working ?? 1;
    const jet = service.brew * pace;
    steam.visible = jet > 0.01;
    steam.scale.set(jet, 1, jet);
    pot.position.set(p.x, p.y, p.z);
    pot.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    // The surface stays level as the pot tips and its spout fills.
    milk.rotation.x = -p.pitch;
    milk.position.y = -0.021 + (0.134 - 0.047 * p.pitch) * service.milk;
    pour.position
      .set(...tip)
      .applyQuaternion(pot.quaternion)
      .add(pot.position);
    const stream = service.pour * pace;
    pour.visible = stream > 0.01;
    pour.scale.set(stream, pour.position.y - 0.903, stream);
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
  workshop(p, {
    left: -half,
    right: half,
    back: -front,
    front,
    floor,
    radius: 0.254,
    wood: 0xc48252,
    roof: roofColors.oxide,
    ridge: [0.338, 2.836],
    eaves: [1.819, 2.099],
    bays: 4,
    entry: [hatch],
    west: [[-glass, glass, 0.927, 1.374]],
  });
  slot(p, -half, 1.15, 0, glass * 2, 0.447, -Math.PI / 2);
  flagstone(p, 0xb9ac9b, floor, [
    [-0.932, 1.055],
    [0.099, 1.041],
    [0.04, 1.979],
    [-0.761, 1.925],
    [-0.957, 1.69],
  ]);
  flagstone(p, 0xc9b8a5, 0.116, [
    [0.119, 1.038],
    [1.032, 1.051],
    [1.018, 1.639],
    [0.95, 1.818],
    [0.067, 1.925],
  ]);
  flagstone(p, 0xafa296, 0.097, [
    [0.098, 1.957],
    [0.917, 1.849],
    [0.859, 2.194],
    [0.178, 2.24],
  ]);
  const serve = milkBar(root, terrace(root));
  const brew = espresso(counter(p, front, hatch, 0x603a2f));
  return (t, props) => {
    brew(t, props);
    serve(props.service);
  };
}
