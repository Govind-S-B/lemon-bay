import {
  TAU, vec, mix, clamp, smooth, knots, both, group, joint, part, hidden, scaled, carry, fromPart, fall,
  rod, ball, plank,
  wicker, slab, ware, pine, spruce, bark, LEAF, WOODGRAIN, WHITEWASH,
} from './cladding.js';
import { arc, pulse } from '../characters/steps.js';
import { fruitHouse, barrow, pickingBasket } from './farm.js';
import { lemon, berry, breadBasket } from './produce.js';

// The old berry-shed sells the harvest. A pair of sloping bentwood trays
// along the east wall leave the loading track and the corner cart clear.
function display(root, x, z, y, w, grades) {
  const q = group(root, x, 0, z, TAU / 4);
  const d = 0.719;
  for (const sign of both) {
    const a = sign * (w / 2 - 0.149);
    for (const t of both) {
      rod(q, bark, [a, 0.008, 0.218 * t], [a, y - 0.045 * t, 0.216 * t], 0.058, WOODGRAIN, 8, 0.054);
    }
    plank(q, bark, 0, 0.204, 0.211 * sign, w - 0.241, 0.079, 0.072, 0.013);
  }
  const tray = group(q, 0, y, 0, 0, 0.236);
  slab(tray, 0x9d613a, 0, -0.063, 0, w, 0.102, d, 0.097);
  ware(
    tray,
    pine,
    0,
    0,
    0,
    knots`
      .006 -.024 -.024 .091, .152 .024 .025 .112, .172 .013 .014 .106,
      .171 -.067 -.058 .079, .027 -.073 -.076 .067
    `.map(([h, x, z, r]) => [h, w + x, d + z, r]),
    WOODGRAIN,
  );
  const spacing = w / grades.length;
  grades.forEach((type, i) => {
    const mid = (i + 0.5) * spacing - w / 2;
    if (i) plank(tray, spruce, mid - spacing / 2, 0.109, 0, 0.043, 0.154, d - 0.049, 0.01);
    for (let j = 0; j < 6; j++) {
      const u = mid + ((j % 3) - 1) * 0.263,
        v = j < 3 ? -0.134 : 0.133;
      const angle = Math.sin(j * 1.84 + i);
      if (type === 'lemon') {
        lemon(tray, u, 0.139, v, 0.249).rotation.y = angle * 0.49;
      } else if (type === 'berry') {
        berry(tray, u, 0.166, v, 0.325).rotation.z = angle * 0.42;
      } else {
        const apple = group(tray, u, 0.166, v, angle);
        ball(apple, type, 0, 0, 0, 0.139, 0.127, 0.14, WHITEWASH);
        ball(apple, 0x547e28, 0.044, 0.138, 0, 0.082, 0.029, 0.052, LEAF).rotation.z = 0.52;
      }
    }
  });
}

// A shallow willow scoop sits on a slide-out shelf at the near rail of
// the handcart. The two raised grips share the same axle when it tips.
export const scoopRest = { x: -0.356, y: 0.666, z: 1.157, yaw: -0.851, tilt: 0 };

export const shelfX = (open) => scoopRest.x - 0.174 * (1 - open);

function scoopBasket(parent) {
  const scoop = part(parent, 'Market scoop');
  const weave = wicker(0.766, 12);
  weave(scoop, 0xc17a45, knots`
    -.078 .105 .082, -.067 .126 .097, .032 .145 .118,
    .036 .126 .102, -.052 .104 .084, -.055 .001 .001
  `);
  weave(scoop, 0xf1bc6c, knots`.011 .145 .118, .024 .152 .126, .043 .147 .123, .042 .124 .099, .025 .124 .099`);
  for (const side of both) {
    rod(scoop, bark, [side * 0.144, 0, -0.072], [side * 0.144, 0, 0.072], 0.022, WOODGRAIN);
  }
  return scoop;
}

// The slide extends through the loading doors while the keeper is
// carrying the empty scoop back. Only the last few inches are free fall.
function loadingChute(parent) {
  const slide = part(parent, 'Market slide', -0.865, 1.137, 0.546, 0, 0.324);
  plank(slide, pine, 0, -0.024, 0, 0.222, 0.041, 0.853, 0.012);
  for (const side of both) {
    plank(slide, bark, side * 0.108, 0.024, 0, 0.038, 0.099, 0.88);
  }
  function open(t) {
    const out = pulse(t, 0.528, 1.236, 2.647, 3.25);
    slide.position.z = 0.546 - 0.738 * (1 - out);
    slide.position.y = 1.137 + 0.248 * (1 - out);
    slide.visible = out > 0;
  }
  function deliver(fruit, destination, t) {
    const roll = clamp(t / 0.573);
    const drop = clamp((t - 0.573) / 0.19);
    const advance = 0.317 * roll + 0.683 * roll * roll;
    const p = fruit.position;
    fromPart(slide, p.set(0, 0.067, mix(-0.46, 0.408, advance)));
    fall(p, destination, drop, 0.29 * drop + 0.71 * drop * drop);
    p.y += 0.026 * arc(clamp((t - 0.763) / 0.129));
    fruit.rotation.x = 2 * TAU * advance;
    fruit.visible = true;
  }
  return { open, deliver };
}

function stocking(root, { pack, packed }) {
  const goods = hidden(root);
  const shelf = part(goods, 'Cart slide', scoopRest.x, scoopRest.y - 0.079, scoopRest.z);
  slab(shelf, pine, 0, -0.045, 0, 0.235, 0.045, 0.193, 0.062).rotation.y = scoopRest.yaw;
  for (const s of both) {
    plank(goods, bark, -0.563, 0.508, scoopRest.z + s * 0.054, 0.296, 0.058, 0.05, 0.015);
    plank(shelf, spruce, -0.081, -0.052, s * 0.054, 0.293, 0.034, 0.047, 0.009);
  }
  const scoop = scoopBasket(goods);
  const { x: restX, y: restY, z: restZ } = pack.position;
  const chute = loadingChute(goods);
  // Each piece moves from the cart to the scoop to the hamper. When
  // the previous layer is covered, reuse it for the next delivery.
  const pieces = knots`-.064 .018 .044, .064 .016 .041, .003 .032 -.058`.map(([x, y, z], i) => {
    const size = 0.145 + i * 0.007;
    const at = vec(x, y, z);
    const side = [-1, 1, 0][i];
    const end = vec(1.247 - 0.059 * side, 0.279 + 0.022 * (1 - Math.abs(side)), 1.379 - 0.137 * side);
    const angle = (TAU * i) / 3;
    const start = vec(0.079 * Math.cos(angle), 0.167, 0.079 * Math.sin(angle));
    const source = vec();
    const fresh = part(goods, 'Rolling berry ' + (i + 1));
    const old = part(goods, 'Replenishing berry ' + (i + 1));
    for (const p of [fresh, old]) berry(p, 0, 0, 0, size).rotation.z = (i - 1) * 0.482;
    return ({ fill, pour }) => {
      const intake = smooth(0, 0.36, fill - i * 0.211);
      const refill = pour - 1.262 - i * 0.248;
      if (intake < 1 || refill >= 0) root.worldToLocal(pack.localToWorld(source.copy(start)));
      const time = pour - i * 0.261;
      const roll = smooth(-0.213, 0, time);
      const drop = clamp(time / 0.349);
      const p = fresh.position;
      p.copy(at);
      p.z += roll * (0.104 - at.z);
      p.y += 0.115 * roll;
      fromPart(scoop, p);
      if (intake < 1) {
        p.lerp(source, 1 - intake);
        p.y += 0.119 * arc(intake);
      }
      p.y += 0.052 * roll;
      fall(p, end, drop);
      if (time > 0.349) p.y += 0.043 * arc(clamp((time - 0.349) / 0.173));
      fresh.rotation.z = 0.725 * arc(drop) + 0.36 * arc(intake);
      if (refill < 0) {
        old.rotation.x = 0;
        old.position.copy(end);
        old.position.y -= 0.087 * smooth(0, 0.756, drop);
        old.visible = drop < 1;
      } else chute.deliver(old, source, refill);
    };
  });
  return (service) => {
    goods.visible = !!service;
    packed.visible = !service;
    const stock = service?.stock || 0;
    pack.rotation.z = -0.667 * stock;
    pack.position.set(restX - 0.049 * stock, restY + 0.123 * stock, restZ);
    if (!service) return;
    chute.open(service.pour);
    shelf.position.x = shelfX(service.rail);
    carry(scoop, service.scoop);
    for (const piece of pieces) piece(service);
  };
}

export function market(root) {
  const slide = fruitHouse(root);
  const cart = joint(root);
  const load = barrow(cart);
  display(root, 0.514, -0.314, 0.736, 2.913, ['berry', 'lemon', 0xbf3826]);
  display(root, 1.359, -0.703, 0.432, 2.018, [0x8eaa3c, 0xed8a22]);
  const bread = scaled(root, 1.217, 1.306, 0.008, 0.683, 1.317);
  breadBasket(bread);
  const restock = stocking(root, load);
  const hamper = joint(root, 1.294, 0, 1.356);
  const berries = pickingBasket(group(hamper, -1.294, 0, -1.356));
  return (t, { phase, stock, service }) => {
    const open = pulse(phase, 0.1, 0.338, 0.73, 0.935);
    slide(service ? pulse(service.pour, 0.052, 0.643, 3.189, 3.721) : open);
    cart.position.x = service ? -0.193 : 0;
    load.fill(service ? 1 : stock);
    restock(service);
    hamper.rotation.y = service ? -1.357 : 0;
    if (service) {
      berries.position.y = 0.026;
      berries.scale.y = 0.704;
      return;
    }
    berries.position.y = 0.02 + 0.081 * open;
    berries.scale.y = 0.87 + 0.13 * open;
  };
}
