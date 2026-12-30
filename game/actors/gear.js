import { smooth } from '../../scenery/core.js';
import { LEATHER, GOLD, TEXTILE } from '../objects/kit.js';
import { both } from './surface.js';

const brass = 0xe6a140;
const walnut = 0x5a3022;

// A bag's pattern is cut in its own frame. The same gussets and folded
// lid work on a tiny waist purse and a full-size hiking pack.
function leatherwork(r, b, x, y, z, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const fit = ([u, v, w, dye]) => [x + c * u + s * w, y + v, z - s * u + c * w, dye, b];
  function block(color, finish, dx, dy, dz, w, h, d, bend = 0) {
    const profile = [
      [-1, 0.24, 0.16, 0.628],
      [-0.991, 0.773, 0.678, 0.741],
      [-0.921, 0.934, 0.922, 0.9],
      [-0.76, 0.988, 0.984, 0.997],
      [0.49, 1, 1, 1.014],
      [0.846, 0.959, 0.98, 1.057],
      [0.965, 0.867, 0.896, 1.051],
      [1, 0.681, 0.651, 1],
      [1, 0.05, 0.05, 0.98],
    ];
    r.loft(
      b,
      color,
      finish,
      profile.map(([v, u, k, shade]) => [dy + v * h, w * u, d * k, dz, dx, 0.464, shade]),
      (p, u, v, t) => {
        p[1] += bend * (u * u - 0.57) * (1 - smooth(0.34, 0.83, t));
        p[3] *= 0.951 + 0.059 * v;
        return fit(p);
      },
      16,
      1,
    );
  }
  function pin(a, h, d, size) {
    r.loft(
      b,
      brass,
      GOLD,
      [
        [-1, 0.1, 0.1],
        [-0.76, 0.816, 0.81],
        [0, 1, 1],
        [0.76, 0.816, 0.81],
        [1, 0.1, 0.1],
      ],
      ([u, v, w]) => fit([a + u * size, h + v * size, d + 0.58 * w * size, 1]),
      10,
      1,
    );
  }
  function bag(a, h, d, w, height, deep, body, lid, strap, split = false) {
    block(body, LEATHER, a, h, d, w, height, deep);
    block(
      lid,
      LEATHER,
      a,
      h + height * 0.48,
      d + deep * 0.81,
      w * 1.031,
      0.568 * height,
      deep * 0.433,
      height * 0.381,
    );
    for (const pos of split ? [-0.558, 0.558] : [0]) {
      const peg = a + pos * w;
      block(
        strap,
        LEATHER,
        peg,
        h + height * 0.013,
        d + 1.188 * deep,
        w * (split ? 0.094 : 0.214),
        height * 0.482,
        deep * 0.165,
      );
      pin(peg, h - height * 0.206, d + 1.341 * deep, Math.min(0.163 * height, 0.15 * w));
    }
  }
  return { block, bag };
}

export function beltPouch(r, b, who, side, y, depth, size = 1) {
  const x = who.spread * 0.761 * side;
  const z = depth * 0.824;
  const { bag } = leatherwork(r, b, x, y - 24, z, side * 0.698);
  bag(0, 0, 0, 37 * size, 41 * size, 25 * size, who.shoe, who.hide, walnut);
}

// A blanket rolls across the shoulders. Each end turns back on itself
// around the darker, recessed centre, held by two leather keepers.
function roll(r, b, y, z) {
  const ring = [
    [-134, 2, 0.54],
    [-134, 17, 0.683],
    [-137, 23, 0.82],
    [-134, 29, 1.053],
    [-136, 37, 1.064],
    [-130, 42, 1.014],
    [-105, 43, 1],
    [-84, 39, 0.84],
    [-61, 42, 1],
    [0, 43, 1],
    [61, 42, 1],
    [84, 39, 0.84],
    [105, 43, 1],
    [130, 42, 1.01],
    [136, 37, 1.064],
    [134, 29, 1.053],
    [137, 23, 0.82],
    [134, 17, 0.683],
    [134, 2, 0.54],
  ];
  const rotate = ([u, v, w, light]) => [v, y - u, z + w, light];
  r.loft(
    b,
    0xb7b784,
    TEXTILE,
    ring.map(([x, d, l]) => [x, d, d, 0, 0, 0.862, l]),
    rotate,
    16,
    2,
  );
  for (const side of both) {
    const x = side * 84;
    r.loft(
      b,
      walnut,
      LEATHER,
      [
        [x - 11, 38, 38],
        [x - 9, 44, 44],
        [x + 9, 44, 44],
        [x + 11, 38, 38],
      ],
      rotate,
      16,
      2,
    );
  }
}

const packs = {
  moss: { w: 124, h: 114, d: 72, drop: 29, body: 0x68402c, lid: 0x985730 },
  kit: { w: 98, h: 104, d: 63, drop: 18, body: 0x315461, lid: 0x467980 },
  press: { w: 98, h: 101, d: 62, drop: 18, body: 0x994823, lid: 0xcb762a },
  june: { w: 107, h: 109, d: 62, drop: 18, body: 0x533039, lid: 0x8b4730 },
};

export function backpack(r, chest, who, depth) {
  const { id, hip, shoulder } = who;
  const pack = packs[id];
  if (!pack) return;
  const keeper = id === 'moss',
    little = id === 'kit';
  const { w, h, d, drop, body, lid } = pack;
  const y = (hip + shoulder) * 0.5 - drop;
  const z = -depth - d + 14;
  const b = r.bone('Pack', chest, 0, y + h, -depth);
  const { bag, block } = leatherwork(r, b, 0, y, z, Math.PI);
  // Shoulder loops disappear into the top of the gusset.
  for (const side of both) {
    block(walnut, LEATHER, side * w * 0.686, h * 0.355, -d * 0.742, w * 0.143, h * 0.823, 0.437 * d);
  }
  bag(0, 0, 0, w, h, d, body, lid, little ? who.hide : walnut, keeper || little);
  if (keeper) {
    roll(r, b, y + h + 23, z - 4);
    for (const side of both) bag(side * (w - 2), -h * 0.452, -5, 31, 53, 41, walnut, who.hide, walnut);
  } else if (little) {
    block(who.hide, LEATHER, 0, -h * 0.593, d * 0.922, w * 0.612, h * 0.251, d * 0.313, 7);
    // Kit keeps a stoppered flask in a loop on the free side.
    const x = w + 7;
    const flask = [
      [-63, 5, 5],
      [-61, 21, 19],
      [-48, 25, 24],
      [1, 24, 24],
      [9, 20, 20],
      [15, 13, 13],
      [28, 13, 13],
      [31, 10, 10],
    ];
    const outside = ([a, v, k]) => [x + a, y + v, z - 14 + k, 1];
    r.loft(b, 0x479891, TEXTILE, flask, outside, 12, 2);
    r.loft(
      b,
      0xe6ac59,
      GOLD,
      [
        [18, 13, 13],
        [19, 16, 16],
        [27, 16, 16],
        [28, 13, 13],
      ],
      outside,
      12,
      1,
    );
    r.loft(
      b,
      who.hide,
      LEATHER,
      [
        [26, 9, 9],
        [38, 12, 12],
        [40, 1, 1],
      ],
      outside,
      10,
      1,
    );
    block(walnut, LEATHER, -x, -32, 14, 29, 12, 25);
  } else if (id === 'press') {
    // Pip's citrus clasp is just two silhouettes. Keep the yellow spot
    // clear of the strap even from directly overhead.
    r.loft(
      b,
      0xffb921,
      GOLD,
      [
        [-17, 1, 1],
        [-11, 12, 7],
        [3, 16, 8],
        [11, 11, 7],
        [17, 2, 1],
      ],
      ([a, v, k]) => [a - 0.47 * v, y + 28 + v, z - 1.371 * d + k],
      12,
      2,
    );
    r.stroke(
      b,
      0x72aa37,
      TEXTILE,
      [
        [-3, y + 42, z - 1.379 * d, 1, 1],
        [9, y + 51, z - 1.365 * d, 7, 4],
        [23, y + 50, z - 1.357 * d, 1, 1],
      ],
      [0, 0, -1],
      undefined,
      8,
      2,
    );
  } else {
    const px = -w - 7;
    block(0x793d27, LEATHER, px, -h * 0.217, 21, 36, h * 0.596, 33);
    block(0xab5b2d, LEATHER, px, h * 0.308, 21, 37, 10, 34);
    for (const s of both) {
      const dx = px + 14 * s;
      r.loft(
        b,
        0xf6cd84,
        TEXTILE,
        [
          [0, 14, 14],
          [93, 14, 14],
          [99, 15, 15],
          [102, 12, 12],
          [99, 6, 6],
          [94, 4, 4],
        ],
        ([a, v, k], u, l, t) => [
          -dx + a - s * 0.087 * v,
          y + 12 + v + 10 * s,
          z - 21 + k,
          t > 0.671 ? 0.523 : 1,
        ],
        12,
        1,
      );
    }
  }
}

// The messenger's single strap loops around the far shoulder and both
// ends enter the same satchel. Keep the mail clear of the working hands.
export function satchel(r, who, { chest }, { w, d, y, fit, tilt }) {
  const high = who.shoulder;
  const b = r.bone('Pack', chest, 0, high, -d);
  const { bag, block } = leatherwork(r, b, -w * 0.51, y + 23, -d - 25, Math.PI + 0.28);
  bag(0, 0, 0, w * 0.73, 67, 44, who.shoe, who.hide, walnut, true);
  if (who.role === 'news') {
    block(0xffeac1, TEXTILE, 0, 63, 3, w * 0.58, 32, 17);
    block(0x736151, TEXTILE, 0, 83, 19, w * 0.43, 4, 3);
  }
  for (const side of both) {
    r.patch(
      chest,
      walnut,
      LEATHER,
      6,
      23,
      (u, t) => {
        const x = w * (-0.94 + 1.49 * t) + (u - 0.5) * 32,
          h = y + 9 + (high + 44 - y) * t;
        const tuck = side < 0 ? 18 * (1 - smooth(0.134, 0.39, t)) : 0;
        return [
          x,
          h,
          fit(x, h, side) + side * (9 + 2.4 * Math.sin(Math.PI * u) + tuck),
          0.94 - 0.17 * Math.abs(u * 2 - 1) ** 4,
          tilt(h),
        ];
      },
      false,
      side < 0,
    );
  }
}
