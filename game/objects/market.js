import { mix, smooth, vec, clamp, TAU } from '../../scenery/core.js';
import { rings } from './sculpt.js';
import { group, joint, box, rod, ball, LEAF } from './kit.js';
import { fruitHouse, barrow, pickingBasket } from './farm.js';
import { lemon, berry, breadBasket } from './produce.js';
import { slab, ware, ease } from './plaster.js';
import { spruce, pine, bark, WOODGRAIN, WHITEWASH } from './timberline.js';

// The old berry-shed sells the harvest. A pair of sloping bentwood trays
// along the east wall leave the loading track and the corner cart clear.
function display(root, x, z, y, length, grades) {
  const q = group(root, x, 0, z, Math.PI / 2);
  const w = length,
    d = 0.719;
  for (const sign of [-1, 1]) {
    const a = sign * (w / 2 - 0.149);
    for (const t of [-1, 1]) {
      const bottom = [a, 0.008, 0.218 * t];
      rod(q, bark, bottom, [a, y - 0.045 * t, 0.216 * t], 0.058, WOODGRAIN, 0.054, 8);
    }
    box(q, bark, 0, 0.204, 0.211 * sign, w - 0.241, 0.079, 0.072, 0.013, WOODGRAIN);
  }
  const tray = group(q, 0, y, 0);
  tray.rotation.x = 0.236;
  slab(tray, 0x9d613a, 0, -0.063, 0, w, 0.102, d, 0.097, WOODGRAIN);
  ware(
    tray,
    pine,
    0,
    0,
    0,
    [
      [0.006, w - 0.024, d - 0.024, 0.091],
      [0.152, w + 0.024, d + 0.025, 0.112],
      [0.172, w + 0.013, d + 0.014, 0.106],
      [0.171, w - 0.067, d - 0.058, 0.079],
      [0.027, w - 0.073, d - 0.076, 0.067],
    ],
    WOODGRAIN,
  );
  const spacing = w / grades.length;
  grades.forEach((type, i) => {
    const mid = (i + 0.5) * spacing - w / 2;
    if (i) box(tray, spruce, mid - spacing / 2, 0.109, 0, 0.043, 0.154, d - 0.049, 0.01, WOODGRAIN);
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
        ball(apple, type, 0, 0, 0, 0.139, 0.127, 0.14, WHITEWASH, 1);
        ball(apple, 0x547e28, 0.044, 0.138, 0, 0.082, 0.029, 0.052, LEAF, 1).rotation.z = 0.52;
      }
    }
  });
}

// A shallow willow scoop sits on a slide-out shelf at the near rail of
// the handcart. The two raised grips share the same axle when it tips.
export const scoopRest = { x: -0.356, y: 0.666, z: 1.157, yaw: -0.851, tilt: 0 };

export const shelfX = (open) => scoopRest.x - 0.174 * (1 - open);

function scoopBasket(parent) {
  const shape = { shape: 0.766, segments: 12, steps: 1 };
  const scoop = joint(parent);
  scoop.name = 'Market scoop';
  rings(
    scoop,
    0xc17a45,
    [
      [-0.078, 0.105, 0.082],
      [-0.067, 0.126, 0.097],
      [0.032, 0.145, 0.118],
      [0.036, 0.126, 0.102],
      [-0.052, 0.104, 0.084],
      [-0.055, 0.001, 0.001],
    ],
    WOODGRAIN,
    shape,
  );
  rings(
    scoop,
    0xf1bc6c,
    [
      [0.011, 0.145, 0.118],
      [0.024, 0.152, 0.126],
      [0.043, 0.147, 0.123],
      [0.042, 0.124, 0.099],
      [0.025, 0.124, 0.099],
    ],
    WOODGRAIN,
    shape,
  );
  for (const side of [-1, 1]) {
    rod(scoop, bark, [side * 0.144, 0, -0.072], [side * 0.144, 0, 0.072], 0.022, WOODGRAIN);
  }
  return scoop;
}

// The slide extends through the loading doors while the keeper is
// carrying the empty scoop back. Only the last few inches are free fall.
function loadingChute(parent) {
  const slide = joint(parent, -0.865, 1.137, 0.546);
  slide.name = 'Market slide';
  slide.rotation.x = 0.324;
  box(slide, pine, 0, -0.024, 0, 0.222, 0.041, 0.853, 0.012, WOODGRAIN);
  for (const side of [-1, 1]) {
    box(slide, bark, side * 0.108, 0.024, 0, 0.038, 0.099, 0.88, 0.011, WOODGRAIN);
  }
  function open(t) {
    const out = smooth(0.528, 1.236, t) * (1 - smooth(2.647, 3.25, t));
    slide.position.z = 0.546 - 0.738 * (1 - out);
    slide.position.y = 1.137 + 0.248 * (1 - out);
    slide.visible = out > 0;
  }
  function deliver(fruit, destination, t) {
    const roll = clamp(t / 0.573);
    const fall = clamp((t - 0.573) / 0.19);
    const advance = 0.317 * roll + 0.683 * roll * roll;
    const p = fruit.position;
    p.set(0, 0.067, mix(-0.46, 0.408, advance))
      .applyQuaternion(slide.quaternion)
      .add(slide.position);
    p.x = mix(p.x, destination.x, fall);
    p.z = mix(p.z, destination.z, fall);
    p.y =
      mix(p.y, destination.y, 0.29 * fall + 0.71 * fall * fall) +
      0.026 * Math.sin(Math.PI * clamp((t - 0.763) / 0.129));
    fruit.rotation.x = 2 * TAU * advance;
    fruit.visible = true;
  }
  return { open, deliver };
}

function stocking(root) {
  const goods = joint(root);
  goods.visible = false;
  const shelf = joint(goods, scoopRest.x, scoopRest.y - 0.079, scoopRest.z);
  shelf.name = 'Cart slide';
  slab(shelf, pine, 0, -0.045, 0, 0.235, 0.045, 0.193, 0.062, WOODGRAIN).rotation.y = scoopRest.yaw;
  for (const s of [-1, 1]) {
    box(goods, bark, -0.563, 0.508, scoopRest.z + s * 0.054, 0.296, 0.058, 0.05, 0.015, WOODGRAIN);
    box(shelf, spruce, -0.081, -0.052, s * 0.054, 0.293, 0.034, 0.047, 0.009, WOODGRAIN);
  }
  const scoop = scoopBasket(goods);
  const pack = root.getObjectByName('Punnet 3');
  const origin = pack.position.clone();
  const packed = pack.getObjectByName('Packed berries');
  const chute = loadingChute(goods);
  // Each piece moves from the cart to the scoop to the hamper. When
  // the previous layer is covered, reuse it for the next delivery.
  const pieces = [
    [-0.064, 0.018, 0.044],
    [0.064, 0.016, 0.041],
    [0.003, 0.032, -0.058],
  ].map(([x, y, z], i) => {
    const size = 0.145 + i * 0.007;
    const at = vec(x, y, z);
    const side = [-1, 1, 0][i];
    const end = vec(1.247 - 0.059 * side, 0.279 + 0.022 * (1 - Math.abs(side)), 1.379 - 0.137 * side);
    const angle = (TAU * i) / 3;
    const start = vec(0.079 * Math.cos(angle), 0.167, 0.079 * Math.sin(angle));
    const source = vec();
    const fresh = joint(goods);
    fresh.name = 'Rolling berry ' + (i + 1);
    const old = joint(goods);
    old.name = 'Replenishing berry ' + (i + 1);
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
      p.applyQuaternion(scoop.quaternion).add(scoop.position);
      if (intake < 1) {
        p.lerp(source, 1 - intake);
        p.y += 0.119 * Math.sin(Math.PI * intake);
      }
      p.y += 0.052 * roll;
      p.x = mix(p.x, end.x, drop);
      p.z = mix(p.z, end.z, drop);
      p.y = mix(p.y, end.y, drop * drop);
      if (time > 0.349) p.y += 0.043 * Math.sin(Math.PI * clamp((time - 0.349) / 0.173));
      fresh.rotation.z = 0.725 * Math.sin(Math.PI * drop) + 0.36 * Math.sin(Math.PI * intake);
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
    pack.position.set(origin.x - 0.049 * stock, origin.y + 0.123 * stock, origin.z);
    if (!service) return;
    chute.open(service.pour);
    shelf.position.x = shelfX(service.rail);
    const { x, y, z, yaw, tilt } = service.scoop;
    scoop.position.set(x, y, z);
    scoop.rotation.set(tilt, yaw, 0, 'YXZ');
    for (const piece of pieces) piece(service);
  };
}

export function market(root) {
  const slide = fruitHouse(root);
  const cart = joint(root);
  const fill = barrow(cart, 3);
  display(root, 0.514, -0.314, 0.736, 2.913, ['berry', 'lemon', 0xbf3826]);
  display(root, 1.359, -0.703, 0.432, 2.018, [0x8eaa3c, 0xed8a22]);
  const bread = group(root, 1.306, 0.008, 0.683, 1.317);
  bread.scale.setScalar(1.217);
  breadBasket(bread);
  const restock = stocking(root);
  const hamper = joint(root, 1.294, 0, 1.356);
  const berries = pickingBasket(group(hamper, -1.294, 0, -1.356));
  return (t, { phase, stock, service }) => {
    const open = ease(0.1, 0.338, phase) * (1 - ease(0.73, 0.935, phase));
    slide(service ? ease(0.052, 0.643, service.pour) * (1 - ease(3.189, 3.721, service.pour)) : open);
    cart.position.x = service ? -0.193 : 0;
    fill(service ? 1 : stock);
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
