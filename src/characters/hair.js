import { knots } from '../rendering/knots.js';
import { both, HAIR, TEXTILE } from '../rendering/geometry.js';
import { forward, spot, jointAt, spline } from './surface.js';
import { smooth, power, clamp } from '../rendering/meshes.js';
import { meridians, placed, varied } from './styling.js';

function temples(lock, colour, length, sweep) {
  const side = knots`
    0 85 32 12 9 84 0, 0 69 69 39 33 112 0, 0 33 84 37 28 116 0,
    0 5 83 29 22 118 -.35, 0 0 86 18 14 111 -.76, 0 0 95 1 2 99 -1
  `;
  for (const s of both)
    lock(colour, varied(side, s, length + s * sweep), [s * 0.72, 0.14, 0.71]);
}

// Compress the hair underneath the sloping brim. Use the same head
// space as the cloth, so the two surfaces stay nested as the head turns.
function miller(r, who, head, { frame }) {
  function compress(p) {
    const [x, y, z] = p;
    const dx = x / 134,
      dz = (z + 6) / 134;
    const depth = y - 63 - 14 * dx - 27 * dz;
    const radius = (Math.abs(dx) ** 2.3 + Math.abs(dz) ** 2.3) ** (1 / 2.3);
    if (radius > 1) {
      const scale = 1 - (1 - 1 / radius) * smooth(-48, -8, depth) * (1 - smooth(31, 84, depth));
      p[0] *= scale;
      p[2] = (z + 6) * scale - 6;
    }
    return frame(p);
  }
  const { lock } = crop(r, who, head, compress, [134, 124, 130], [58, -84, 7]);
  temples(lock, 0x573224, 52, 6);
  for (const s of both) {
    lock(0x452620, placed(knots`
      101 40 -50 7 5, 121 14 -38 37 22, 120 -33 -41 28 22,
      140 -66 -46 2 2
    `, s), [s, 0.06, -0.35]);
  }
  lock(0x673421, knots`
    -98 61 52 5 6, -89 64 87 27 20, -87 44 110 21 18,
    -102 10 133 2 2
  `);
  lock(0x603427, knots`
    22 83 74 7 7, 7 73 111 33 26, -29 61 126 32 23,
    -63 45 130 17 14, -90 35 128 1 1
  `);
  lock(0x713b25, knots`
    76 88 67 7 8, 59 78 98 32 27, 38 68 121 33 23,
    20 51 135 23 19, -13 25 145 2 2
  `);
  lock(0x5e3120, knots`104 63 49 6 8, 84 69 83 40 27, 77 58 115 23 21, 62 39 135 2 2`);
  // A folded, off-centre watch cap. Separate edge loops make the thick
  // turned brim read distinctly above the darker underside.
  const fold = (p, u, v, t, a) => {
    const f = 1.4 * a + t * 0.74;
    p[0] += 4 * Math.sin(f) * t * (1 - t);
    p[1] += (14 * u + 27 * v + 2.9 * Math.sin(3 * a + t)) * clamp((170 - p[1]) / 45) + 9;
    p[2] -= 5;
    return frame(p);
  };
  r.loft(head, 0xd36d16, TEXTILE, knots`
    59 102 117 8 0 .86 .61, 63 134 138 2 -3 .85 .86, 86 141 141 -1 -4 .86 1,
    111 138 134 -4 -5 .84 .96, 124 133 126 -11 -13 .84 .903, 141 127 123 -14 -22 .72 1,
    162 108 108 -19 -27 .736 .938, 178 79 81 -20 -34 .656 1.032,
    184 50 56 -23 -37 .604 1.04, 184 .1 .1 -23 -37 .67 1.031
  `, (p, u, v, t, a) => {
    p[1] += t * t * ((p[0] + 34) * 0.161 - 17 * spot(p[0] + 14, p[2] + 47, 108, 18));
    p[3] -= 0.172 * t * t * spot(p[0] + 14, p[2] + 47, 108, 21);
    p[0] -= 7 * Math.sin(2 * a - 0.33) * t * (1 - t);
    const hollow = spot(u + 0.47, t - 0.564, 0.16, 0.207) * Math.max(0, v) * (1 - t * t);
    p[3] -= 0.136 * hollow;
    p[2] -= 13 * hollow;
    return fold(p, u, v, t, a);
  }, 32);
  r.loft(head, 0xf89b1c, TEXTILE, knots`
    43 121 123 6 0 .89 .63, 44 137 141 7 0 .89 .86, 51 148 147 6 0 .88 .98,
    78 147 145 4 -1 .88 1.01, 87 143 144 2 -2 .88 1.04, 90 135 131 0 -2 .87 .898
  `, fold, 34);
}

// A single shaped hairline wraps from the temple behind each ear. The
// variation in hem height comes from the angle on the head, not the world.
function crop(r, who, b, frame, [width, depth, peak], [front, nape, part], bulk = 0) {
  // Only the first few sections follow the hairline. The lambdoid ridge
  // keeps its full volume even where the nape drops to the neck.
  const sections = meridians.map(([a, x, z]) => {
    const back = 1 - smooth(-0.5, 0.56, z);
    const edge = front + (nape - front) * back + part * x + 7 * Math.sin(3 * a + 0.56);
    const rows = [
      [edge + 4, 0.784], [edge - 3, 0.957],
      [edge + 9, 1.014], [Math.max(79, edge + 25), 1.013],
      [Math.max(109, edge + 33), 0.939], [peak - 30, 0.779],
      [peak - 8, 0.477], [peak, 0.003],
    ];
    return { back, rows, w: width * power(x, 0.896), d: depth * power(z, 0.91) };
  });
  r.patch(b, who.hair, HAIR, meridians.length, 14, (u, t, i, j) => {
    const [a, x] = meridians[i];
    const { back, rows, w, d: radius } = sections[i];
    const [y, d] = j % 2 ? spline(rows, j / 2) : rows[j / 2];
    const k = 1 + 0.021 * Math.cos(5 * a + 0.66 + 1.21 * t) * d;
    const h = y - 9 * x * d * t + 7 * back * Math.sin(2 * a) * d;
    return frame([
      w * k * d + bulk * (1 - d),
      h,
      -10 + radius * d * k - 9 * d * back,
      0.788 + 0.24 * smooth(0, 0.29, t) + 0.032 * Math.sin(4 * a + t * 2) * d,
    ]);
  }, true);
  // Paint the ridge on each loose lock in the same head space.
  function lock(colour, path, axis = [0, 0.27, 1]) {
    r.stroke(b, colour, HAIR, path, axis, (q, u, v, t) => {
      const ridge = spot(u - 0.24, t - 0.45, 0.51, 0.45) * Math.max(0, v);
      q[3] *= 0.79 + 0.184 * v + 0.148 * ridge + 0.051 * Math.sin(Math.PI * t);
      return frame(q);
    }, 12, 3, 0.806);
  }
  function anchor(name, x, y, z, parent = b) {
    const { head: s, eyeY, faceZ } = who;
    return r.bone(name, parent, x * s, eyeY + y * s, faceZ + z * s);
  }
  return { lock, anchor };
}

// The part runs back across the crown. Its two sides land at different
// heights and split into a shorter forelock and a longer cheek-framing sweep.
function parted(lock, base, light, direction, length) {
  const sweep = (colour, path) => lock(colour, placed(path, direction), [0, 0.54, 1]);
  temples(lock, base, length, -direction * 12);
  sweep(base, knots`
    27 118 -44 5 7, 52 138 23 52 34, 93 111 73 46 38,
    119 65 85 34 34, 137 21 79 28 26, 142 -6 66 15 18,
    152 -22 62 2 3
  `);
  sweep(light, knots`
    37 118 35 8 7, 48 128 75 31 27, 67 103 106 35 34,
    81 65 121 26 29, 98 29 129 14 16, 123 6 127 1 2
  `);
  sweep(base, knots`
    41 112 -37 7 13, 2 138 36 67 46, -57 119 81 57 52,
    -94 80 107 46 43, -121 37 112 29 27, -148 15 94 12 16,
    -169 14 83 1 1
  `);
  sweep(light, knots`
    19 129 3 7 8, 21 135 68 45 40, 1 113 113 47 40,
    -34 82 143 37 29, -69 56 143 23 20, -97 41 134 2 2
  `);
}

function orchard(r, who, b, { frame }) {
  const { lock, anchor } = crop(r, who, b, frame, [144, 155, 169], [73, -104, 19]);
  parted(lock, 0xca381c, 0xe35422, 1, 67);
  // Tie a narrow ribbon over the crown, leaving the fringe out in front.
  r.stroke(b, 0xffbb24, TEXTILE, knots`
    126 -16 -33 9 6, 144 61 -23 14 22, 115 140 -17 13 23,
    28 171 -11 13 24, -57 165 -23 13 23, -131 116 -42 11 23,
    -145 8 -33 12 22, -115 -52 -43 5 1
  `, forward, frame, 11, 3, 0.641);
  const mid = anchor('Plait', 9, -38, -141);
  const tip = anchor('Ribbon', 19, -218, -165, mid);
  const hanging = (q) => {
    const y = q[1];
    q[4] = y < -163 ? jointAt(mid, tip, -166, -258, y) : jointAt(b, mid, -8, -86, y);
    return frame(q);
  };
  // Flatten the inside of the braid and overlap alternating ribbons of
  // hair. Two weighted joints let the tip lag behind turns.
  for (let i = 0; i < 5; i++) {
    const d = i % 2 ? 1 : -1,
      y = -32 - i * 54,
      w = 77 - 5.6 * i;
    r.stroke(mid, i % 2 ? 0xc03416 : 0xd94521, HAIR, [
      [-18 * d, y + 44, -130, 9, 6], [26 * d, y, -154, w * 0.74, w * 0.69],
      [31 * d, y - 34, -172, w * 0.748, w * 0.633], [-4 * d, y - 71, -172, w * 0.567, w * 0.483],
      [-23 * d, y - 96, -157, 3, 3],
    ], [0, 0, -1], hanging, 12, 2, 0.817);
  }
  r.stroke(tip, who.hair, HAIR, knots`
    0 -262 -173 31, -6 -303 -165 31, -7 -339 -172 44,
    8 -365 -190 35, 31 -384 -199 1
  `, [0, 0, -1], hanging, 11, 3, 0.784);
  r.loft(tip, 0xffbd17, TEXTILE, knots`
    -328 27 26 -171 0, -321 44 42 -171 -3, -295 45 46 -168 -2,
    -291 28 29 -171 0
  `, hanging, 15);
}

function keeper(r, who, b, { frame }) {
  const { lock, anchor } = crop(r, who, b, frame, [143, 147, 149], [96, -90, 0]);
  for (const s of both) {
    r.stroke(b, 0xd7c2a2, HAIR, placed(knots`
      92 68 53 8 6, 124 52 64 39 23, 128 2 62 31 21,
      126 -37 63 21 17, 136 -63 68 1 1
    `, s), [s, 0, 0.5], frame, 10, 3, 0.896);
  }
  lock(0xe3cb9e, knots`49 62 69 2 2, 79 59 97 32 26, 90 34 119 27 24, 123 9 134 2 2`);
  lock(0xead2ad, knots`
    -97 43 44 6 6, -86 63 89 29 21, -42 73 120 33 25,
    14 62 131 20 20, 44 43 133 7 11, 61 37 129 1 1
  `, [0, 0.36, 1]);
  const cap = anchor('Cap', 0, 39, -89);
  r.loft(cap, 0x167174, TEXTILE, knots`
    17 133 145 -7 1 .853 .523, 29 164 181 -6 -4 .8 .649, 36 168 186 -2 -7 .825 .69,
    59 167 187 -2 -9 .804 .74, 62 181 196 6 -13 .826 .9, 97 187 203 9 -23 .834 1.017,
    139 166 181 3 -24 .812 .99, 175 118 128 4 -33 .801 1.02, 185 58 66 0 -32 .862 .995,
    189 .1 .1 -2 -32 .852 .977
  `, (p, u, v, t, a) => {
    p[1] += (1 - t) * (-22 * u + 62 * v);
    p[3] -= Math.pow(0.5 + 0.5 * Math.cos(6 * a), 9) * 0.1 * (1 - smooth(0.8, 1, t));
    return frame(p);
  }, 36);
  r.patch(cap, 0x0d4a51, TEXTILE, 20, 8, (u, v) => {
    const x = 2 * u - 1;
    const edge = Math.sqrt(1 - x * x);
    return frame([
      x * 139,
      108 - 28 * x * x - 13 * x - 16 * v,
      31 + edge * (81 + 85 * v),
      0.609 + 0.42 * v,
    ]);
  });
}

function ponytail(r, who, b, { frame }) {
  const { lock, anchor } = crop(r, who, b, frame, [140, 152, 168], [88, -94, -4]);
  parted(lock, 0x562138, 0x732c43, -1, 80);
  // A long loose lock escapes the side swept toward June's ponytail.
  lock(0x662439, knots`
    -56 121 32 6 5, -98 91 87 33 23, -112 48 116 27 22,
    -103 0 118 21 16, -111 -51 101 16 12, -115 -87 96 11 9,
    -107 -112 107 1 1
  `, [-0.32, 0.22, 1]);
  const tail = anchor('Ponytail', 0, 125, -91);
  r.stroke(b, 0xffbf26, TEXTILE, knots`
    0 81 -70 32, 0 112 -93 71, 0 136 -115 73,
    0 149 -131 48
  `, forward, frame, 15, 3, 0.948);
  r.stroke(tail, 0x5d2038, HAIR, knots`
    0 113 -93 33 40, 0 151 -150 61 66, -4 143 -192 74 73,
    -11 71 -232 72 76, -8 -32 -235 64 58, 28 -108 -240 51 48,
    75 -134 -251 29 32, 118 -115 -260 1 1
  `, [1, 0.081, 0.058], frame, 18, 3, 0.857);
}

// Kit has a cropped nape and windswept fringe. Behind the part a pair
// of folded kerchief loops gives the top view a small splash of teal.
function pixie(r, who, b, { frame }) {
  const { lock, anchor } = crop(r, who, b, frame, [141, 151, 167], [75, -85, 3], 23);
  temples(lock, 0xd86a1d, 54, -18);
  const wave = (tint, curve, normal) => r.stroke(b, tint, HAIR, curve, normal, frame, 14, 4, 0.823);
  wave(0xf28a26, knots`
    71 74 41 18 11, 86 124 67 41 32, 38 137 99 57 47,
    -31 108 131 35 35, -76 81 116 29 27, -119 64 96 18 17,
    -146 72 96 1 1
  `, [0.04, 0.541, 1]);
  wave(0xffa837, knots`
    97 77 38 7 12, 79 124 91 37 31, 44 132 129 44 37,
    9 98 149 30 29, -30 71 154 14 17, -55 66 153 1 1
  `, [0.25, 0.25, 1]);
  wave(0xea771d, knots`
    67 91 34 11 11, 109 81 68 32 29, 124 54 66 29 27,
    109 23 88 21 20, 99 -3 101 11 9, 96 -22 106 1 1
  `, [0.92, 0.16, 0.55]);
  for (const s of both) {
    wave(0xe67a19, placed(knots`
      49 105 1 19 18, 119 66 -11 41 31, 141 18 -21 32 25,
      154 -18 -28 17 17, 179 -37 -29 1 1
    `, s), [s, 0.14, 0.31]);
    wave(0xca5819, placed(knots`
      86 108 -46 17 15, 124 33 -71 37 28, 133 -30 -72 30 24,
      157 -86 -71 1 1
    `, s), [s, 0.24, 0.28]);
  }
  const tie = anchor('Ribbon', -67, 151, -89);
  const loop = knots`
    -66 141 -87 7 8 0 0, -64 153 -101 26 18 46 .42, -66 167 -115 36 18 75 .7,
    -66 165 -137 29 12 86 .8, -68 146 -152 19 8 76 .6,
    -68 144 -126 10 6 28 0, -64 149 -86 3 3 0 0
  `;
  for (const s of both) {
    const arc = varied(loop, s, s < 0 ? 29 : 53);
    r.stroke(tie, 0x188882, TEXTILE, arc, [0, 0.75, 1], frame, 12, 3, 0.781);
  }
  r.stroke(b, 0x31ad95, TEXTILE, knots`
    -62 116 -82 8, -68 143 -94 28, -67 164 -103 28,
    -69 175 -110 13, -69 177 -111 .1
  `, forward, frame, 11, 3, 0.752);
}

export const hair = { miller, orchard, keeper, ponytail, pixie };
