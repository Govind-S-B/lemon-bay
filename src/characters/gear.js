import { knots } from '../rendering/knots.js';
import { smooth } from '../rendering/meshes.js';
import { both, LEATHER, GOLD, TEXTILE } from '../rendering/geometry.js';
import { rings } from './surface.js';
import { mirror } from './styling.js';

const brass = 0xe6a140;
const walnut = 0x5a3022;

const leatherProfile = knots`
  -1 .24 .16 .628, -.991 .773 .678 .741, -.921 .934 .922 .9,
  -.76 .988 .984 .997, .49 1 1 1.014, .846 .959 .98 1.057,
  .965 .867 .896 1.051, 1 .681 .651 1, 1 .05 .05 .98
`;

// A bag's pattern is cut in its own frame. The same gussets and folded
// lid work on a tiny waist purse and a full-size hiking pack.
function leatherwork(r, b, x, y, z, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const fit = ([u, v, w, dye]) => [x + c * u + s * w, y + v, z - s * u + c * w, dye];
  function block(color, dx, dy, dz, w, h, d, bend = 0, finish = LEATHER) {
    const rows = rings(leatherProfile, dx, dy, dz, w, h, d, 0.464);
    r.loft(b, color, finish, rows, (p, u, v, t) => {
      p[1] += bend * (u * u - 0.57) * (1 - smooth(0.34, 0.83, t));
      p[3] *= 0.951 + 0.059 * v;
      return fit(p);
    }, 16, 1);
  }
  function pin(a, h, d, size) {
    const shape = rings(knots`
      -1 .1 .1, -.76 .816 .81, 0 1 1, .76 .816 .81, 1 .1 .1
    `, a, h, d, size, size, size * 0.58);
    r.loft(b, brass, GOLD, shape, fit, 10, 1);
  }
  function bag(a, h, d, w, height, deep, body, lid, strap, split = false) {
    block(body, a, h, d, w, height, deep);
    block(lid, a, h + height * 0.48, d + deep * 0.81,
      w * 1.031, 0.568 * height, deep * 0.433, height * 0.381);
    for (const pos of split ? [-0.558, 0.558] : [0]) {
      const peg = a + pos * w;
      block(strap, peg, h + height * 0.013, d + 1.188 * deep,
        w * (split ? 0.094 : 0.214), height * 0.482, deep * 0.165);
      pin(peg, h - height * 0.206, d + 1.341 * deep, Math.min(0.163 * height, 0.15 * w));
    }
  }
  return { block, bag };
}

export function beltPouch(r, b, who, side, y, depth, size) {
  const x = who.spread * 0.761 * side;
  const z = depth * 0.824;
  const { bag } = leatherwork(r, b, x, y - 24, z, side * 0.698);
  bag(0, 0, 0, 37 * size, 41 * size, 25 * size, who.shoe, who.hide, walnut);
}

// A blanket rolls across the shoulders. Each end turns back on itself
// around the darker, recessed centre, held by two leather keepers.
function roll(r, b, y, z) {
  const ring = mirror(knots`
    -134 2 .54, -134 17 .683, -137 23 .82,
    -134 29 1.053, -136 37 1.064, -130 42 1.014,
    -105 43 1, -84 39 .84, -61 42 1
  `, [0, 43, 1]);
  const rotate = ([u, v, w, light]) => [v, y - u, z + w, light];
  r.loft(
    b,
    0xb7b784,
    TEXTILE,
    // The right fold is slightly darker than its mirror.
    ring.map(([x, d, l]) => [x, d, d, 0, 0, 0.862, x === 130 ? 1.01 : l]),
    rotate,
    16,
    2,
  );
  for (const side of both) {
    const x = side * 84;
    r.loft(b, walnut, LEATHER, rings(mirror(knots`-11 38, -9 44`), 0, x, 0), rotate, 16);
  }
}

const packs = {
  moss: [124, 114, 72, 29, 0x68402c, 0x985730],
  kit: [98, 104, 63, 18, 0x315461, 0x467980],
  june: [107, 109, 62, 18, 0x533039, 0x8b4730],
};

export function backpack(r, chest, who, depth) {
  const { id, hip, shoulder } = who;
  const pack = packs[id];
  if (!pack) return;
  const keeper = id === 'moss',
    little = id === 'kit';
  const [w, h, d, drop, body, lid] = pack;
  const y = (hip + shoulder) * 0.5 - drop;
  const z = -depth - d + 14;
  const b = r.bone('Pack', chest, 0, y + h, -depth);
  const { bag, block } = leatherwork(r, b, 0, y, z, Math.PI);
  // Shoulder loops disappear into the top of the gusset.
  for (const side of both) {
    block(walnut, side * w * 0.686, h * 0.355, -d * 0.742, w * 0.143, h * 0.823, 0.437 * d);
  }
  bag(0, 0, 0, w, h, d, body, lid, little ? who.hide : walnut, keeper || little);
  if (keeper) {
    roll(r, b, y + h + 23, z - 4);
    for (const side of both) bag(side * (w - 2), -h * 0.452, -5, 31, 53, 41, walnut, who.hide, walnut);
  } else if (little) {
    block(who.hide, 0, -h * 0.593, d * 0.922, w * 0.612, h * 0.251, d * 0.313, 7);
    // Kit keeps a stoppered flask in a loop on the free side.
    const x = w + 7;
    const flask = (c, finish, rows, n, steps = 1) =>
      r.loft(b, c, finish, rings(rows, x, y, z - 14), null, n, steps);
    flask(0x479891, TEXTILE, knots`
      -63 5 5, -61 21 19, -48 25 24, 1 24 24,
      9 20 20, 15 13 13, 28 13 13, 31 10 10
    `, 12, 2);
    flask(0xe6ac59, GOLD, knots`18 13, 19 16, 27 16, 28 13`, 12);
    flask(who.hide, LEATHER, knots`26 9, 38 12, 40 1`, 10);
    block(walnut, -x, -32, 14, 29, 12, 25);
  } else {
    const px = -w - 7;
    block(0x793d27, px, -h * 0.217, 21, 36, h * 0.596, 33);
    block(0xab5b2d, px, h * 0.308, 21, 37, 10, 34);
    for (const s of both) {
      const dx = px + 14 * s;
      r.loft(
        b,
        0xf6cd84,
        TEXTILE,
        knots`0 14 14, 93 14 14, 99 15 15, 102 12 12, 99 6 6, 94 4 4`,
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
export function satchel(r, chest, who, d, y, strap) {
  const { shoulder: high, spread: w } = who;
  const b = r.bone('Pack', chest, 0, high, -d);
  const { bag, block } = leatherwork(r, b, -w * 0.51, y + 23, -d - 25, Math.PI + 0.28);
  bag(0, 0, 0, w * 0.73, 67, 44, who.shoe, who.hide, walnut, true);
  if (who.role === 'news') {
    block(0xffeac1, 0, 63, 3, w * 0.58, 32, 17, 0, TEXTILE);
    block(0x736151, 0, 83, 19, w * 0.43, 4, 3, 0, TEXTILE);
  }
  for (const side of both) {
    strap(walnut, LEATHER, side, 23, 32, [-0.94, 9, 0.55, 53],
      (u, t) => 9 + 2.4 * Math.sin(Math.PI * u) + (side < 0 ? 18 * (1 - smooth(0.134, 0.39, t)) : 0),
      u => 0.94 - 0.17 * Math.abs(u * 2 - 1) ** 4);
  }
}
