import { HAIR, TEXTILE, GOLD, LEATHER } from '../objects/kit.js';
import { TAU, smooth, mix } from '../../scenery/core.js';
import { both, power, spline } from './surface.js';

// Small sculpting tools in head coordinates, shared by skin details,
// locks, glasses and the trim of a hat. Every piece moves with the head.
export function details(r, b, frame) {
  function lock(c, rows, axis = [0, 0.25, 1], finish = HAIR, sides = 10) {
    r.stroke(b, c, finish, rows, axis, frame, sides, 3, 0.85);
  }
  function oval(c, x, y, z, w, h, d, finish = HAIR, n = 12) {
    const rows = [];
    for (let i = 0; i <= 7; i++) {
      const a = Math.PI * (i / 7 - 0.5);
      const scale = Math.max(0.02, Math.cos(a));
      rows.push([y + h * Math.sin(a), scale * w, scale * d, z, x]);
    }
    r.loft(b, c, finish, rows, frame, n, 1);
  }
  return { lock, oval };
}

// An open headband needs lining all the way into the hair, including
// the narrow back of a close crop seen from the overhead camera.
export function headband(r, b, frame, color, y) {
  r.loft(
    b,
    color,
    TEXTILE,
    [
      [y + 6, 106, 109, -10],
      [y + 1, 140, 152, -10],
      [y + 1, 151, 166, -10],
      [y + 6, 155, 169, -10],
      [y + 27, 155, 169, -10],
      [y + 32, 151, 166, -10],
      [y + 32, 139, 152, -10],
      [y + 25, 103, 110, -10],
    ],
    frame,
    32,
    2,
  );
}

// Build the hair directly over the cross-sections of the actual head.
// Each vertex near the band is fitted in the tilted plane of the hat.
// The back of the cut tapers back into the skull at the nape.
export function hairstyle(r, b, face, who, hat) {
  const { hair, style, part, scarf } = who;
  const covered = hat && !hat.open;
  const top = !hat || hat.open;
  const round = ['puffs', 'coils', 'fade'].includes(style);
  const short = ['fade', 'crop', 'quiff', 'wave', 'part', 'pixie'].includes(style);
  const smoothCut = style === 'fade' || style === 'crop';
  const length = style === 'bob' ? 111 : short ? 58 : 84;
  const fringe = smoothCut ? 60 : 56;
  const bulk = smoothCut ? 6 : round ? 18 : 12;
  const peak = smoothCut ? 152 : round ? 173 : 167;
  const slope = (x, z) => (hat ? (hat.lean * x) / 155 + (hat.tilt * (z + 10)) / 157 : 0);
  const fit = (p) => {
    if (hat) {
      const y = p[1] - slope(p[0], p[2]);
      const f = smooth(20, 55, y) * (covered ? 1 : 1 - smooth(83, 105, y));
      const radius = Math.hypot(p[0] / 145, (p[2] + 10) / 155);
      if (radius > 1) {
        const k = mix(1, 1 / radius, f);
        p[0] *= k;
        p[2] = (p[2] + 10) * k - 10;
      }
    }
    return face.frame(p);
  };
  r.patch(
    b,
    hair,
    HAIR,
    36,
    16,
    (u, t) => {
      const a = u * TAU;
      const x = Math.sin(a),
        z = Math.cos(a);
      const nape = 1 - smooth(-0.54, 0.57, z);
      const edge = mix(fringe, -length, nape) + 4 * x * part + 3 * Math.sin(a * 4 + t);
      const [y, thickness] = spline(
        [
          [edge + 8, -0.5],
          [edge, 0.48],
          [edge + 9, 0.91],
          [mix(edge, 93, 0.46), 1],
          [mix(edge, 93, 0.72), 1],
          [93, 1],
          [mix(93, peak, 0.52), 1],
          [peak - 9, 0.94],
          [peak, 0.02],
        ],
        t * 8,
      );
      const height = y <= 68 ? y : mix(68, 144, (y - 68) / (peak - 68));
      const [w, d, center, e] = face.sectionAt(height);
      const wave = 2.4 * Math.sin(7 * a + t * 4) * smooth(0.15, 0.36, t);
      const extra = (bulk + wave) * thickness;
      const cut = covered ? 1 - 0.79 * smooth(47, 102, y - slope(w * x, d * z)) : 1;
      return fit([
        power(x, e) * (w + extra) * cut,
        covered ? Math.min(106, y) : y,
        center + power(z, e) * (d + extra * 1.11) * cut,
        0.74 + 0.246 * smooth(0, 0.22, t) + 0.021 * wave,
      ]);
    },
    true,
  );
  // The roots run under the hat. Keep all loose curls and ties below
  // the brim, including the low rear edge of a wide sunhat.
  const lower = (p) => {
    if (hat) {
      const limit = hat.bottom - 4 + slope(p[0], p[2]);
      const above = p[1] - limit;
      if (above > -7 && (Math.abs(p[0]) > 115 || p[2] < -70)) p[1] = limit + Math.min(0, above);
    }
    return fit(p);
  };
  const { lock, oval } = details(r, b, lower);
  const crown = details(r, b, face.frame);
  function strand(rows, axis) {
    lock(
      hair,
      rows.map(([x, ...rest]) => [x * part, ...rest]),
      axis,
    );
  }
  function cluster(x, y, z, w, count = 7, tools = { oval }) {
    tools.oval(hair, x, y, z, w * 0.95, w * 0.94, w);
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count;
      const radius = w * (0.44 + 0.04 * Math.sin(19 * a + 3));
      tools.oval(
        hair,
        x + Math.sin(a) * w * 0.62,
        y + Math.cos(a) * w * 0.61,
        z + Math.sin(3 * a + 0.2) * w * 0.31,
        radius,
        radius * 1.09,
        radius,
      );
    }
  }
  for (const s of both) {
    const end = smoothCut ? 0 : style === 'bob' ? -101 : style === 'pixie' ? -53 : -35;
    const w = style === 'bob' ? 42 : smoothCut ? 17 : 28;
    lock(
      hair,
      [
        [s * 87, 66, 76, 6, 5],
        [s * 112, 48, 76, w, 20],
        [s * 121, 17 + end * 0.39, 70, w * 1.06, 22],
        [s * (style === 'bob' ? 122 : 117), end, 74, w * 0.61, 16],
        [s * 109, end - 14, 77, 1, 1],
      ],
      [s * 0.76, 0.2, 0.66],
    );
  }
  if (style === 'bob') {
    for (let i = 0; i <= 10; i++) {
      const a = mix(1.32, TAU - 1.32, i / 10);
      const x = Math.sin(a),
        z = Math.cos(a),
        y = -109 + 8 * Math.sin(a * 4);
      lock(
        hair,
        [
          [104 * x, 60, 102 * z, 18, 21],
          [126 * x, 12, 131 * z - 6, 35, 19],
          [135 * x, -49, 142 * z - 4, 37, 25],
          [132 * x, y + 9, 135 * z + 10, 29, 19],
          [110 * x, y, 120 * z + 14, 5, 3],
        ],
        [x, 0.05, z],
      );
    }
  }
  function braid(s, side) {
    const x = side ? 134 : 76;
    const z = side ? -18 : -126;
    const end = side ? -151 : -176;
    const at = (t) => [s * (x + 32 * Math.sin(t * 2.18)), mix(-22, end, t), z + (side ? 89 : -62) * t];
    oval(hair, ...at(0), 35, 45, 43);
    for (let i = 0; i < 5; i++) {
      const [ax, y, az] = at(i * 0.189 + 0.071),
        d = 1 - i * 0.076;
      for (const f of both) oval(hair, ax + f * 10 * d, y + f * 5, az - f * 8 * d, 22 * d, 25 * d, 22 * d);
    }
    const [ax, y, az] = at(0.93);
    oval(scarf, ax, y, az, 23, 12, 23, TEXTILE);
    lock(hair, [
      [ax, y - 3, az, 16, 14],
      [ax + s * 3, y - 21, az, 22, 21],
      [ax + s * 15, y - 40, az - 8, 2, 2],
    ]);
  }
  if (style === 'braids') for (const s of both) braid(s, true);
  if (style === 'plait') braid(part, false);
  if (style === 'puffs' || style === 'buns') {
    const up = !covered;
    for (const s of both) {
      const x = s * 139,
        y = up ? 138 : -52,
        z = up ? -75 : -93;
      const tools = up ? crown : { oval, lock };
      tools.oval(scarf, x * 0.833, y * 0.73, z * 0.83, 43, 42, 44, TEXTILE);
      if (style === 'puffs') cluster(x, y, z, up ? 72 : 56, 8, tools);
      else {
        tools.oval(hair, x, y, z, 55, 51, 51);
        tools.lock(hair, [
          [x + s * 18, y - 40, z + 7, 8, 10],
          [x + s * 39, y - 12, z + 21, 19, 14],
          [x + s * 17, y + 28, z + 30, 23, 16],
          [x - s * 17, y + 34, z + 23, 16, 12],
          [x - s * 39, y + 9, z + 5, 3, 2],
        ]);
      }
    }
  }
  if (style === 'knot' || style === 'ponytail') {
    const high = top && style === 'knot';
    const bun = high ? crown : { lock, oval };
    const y = high ? 168 : -41,
      z = high ? -90 : -177;
    bun.oval(scarf, 0, high ? 130 : y, z + 29, 45, high ? 19 : 38, high ? 50 : 24, TEXTILE);
    if (style === 'knot') {
      bun.oval(hair, 0, y, z, high ? 65 : 56, high ? 61 : 47, 51);
      bun.lock(hair, [
        [-39, y - 29, z + 19, 7, 8],
        [-53, y + 2, z + 8, 19, 17],
        [-17, y + 47, z + 18, 20, 20],
        [31, y + 39, z + 21, 16, 15],
        [58, y + 5, z, 4, 4],
      ]);
    } else {
      lock(
        hair,
        [
          [0, -42, -156, 20, 25],
          [0, -47, -196, 58, 42],
          [-13, -104, -221, 51, 45],
          [-27, -160, -240, 29, 27],
          [-7, -197, -261, 1, 1],
        ],
        [0, 0, -1],
      );
      oval(scarf, 0, y, z + 14, 46, 41, 11, TEXTILE);
    }
  }
  if (style === 'twists' || style === 'coils') {
    for (let i = 0; i < 9; i++) {
      const a = mix(1.15, TAU - 1.15, i / 8),
        x = Math.sin(a),
        z = Math.cos(a);
      if (style === 'twists')
        lock(
          hair,
          [
            [115 * x, 53, 114 * z, 4, 5],
            [135 * x, -4, 139 * z, 24, 20],
            [145 * x, -43, 147 * z - 8, 22, 25],
            [143 * x, -84 + 12 * Math.sin(i * 4), 143 * z - 11, 21, 19],
            [136 * x, -91 + 12 * Math.sin(i * 4), 136 * z - 15, 8, 8],
          ],
          [x, 0.1, z],
        );
      else cluster(130 * x, -50 + 9 * Math.sin(2 * i), 131 * z - 9, 38, 4);
    }
  }
  if (round || style === 'twists') {
    const n = style === 'fade' ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const a = mix(-1.25, 1.25, i / (n - 1)),
        w = style === 'fade' ? 20 : 29;
      oval(
        hair,
        119 * Math.sin(a),
        50 - 8 * Math.cos(3 * a + part),
        133 * Math.cos(a),
        w + 4,
        w * 0.88,
        w * 0.84,
      );
    }
    if (top)
      for (let row = 0; row < 3; row++) {
        const n = 12 - row * 4;
        for (let i = 0; i < n; i++) {
          const a = (TAU * (i + 0.2 + row * 0.42)) / n,
            x = Math.sin(a),
            z = Math.cos(a);
          const w = smoothCut ? 33 : 44,
            d = 1 - 0.31 * row;
          crown.oval(
            hair,
            110 * x * d,
            (smoothCut ? 87 : 101) + row * (smoothCut ? 18 : 23) + 7 * Math.cos(a * 3),
            115 * z * d - 8,
            w,
            w * 0.96,
            w,
            HAIR,
            10,
          );
        }
      }
  } else if (style !== 'crop') {
    const centerPart = style === 'braids' || style === 'plait' || style === 'knot';
    if (style === 'bob' || style === 'buns') {
      for (let i = -2; i <= 2; i++) {
        const x = i * 42;
        lock(hair, [
          [x * 0.77, 89, 78, 5, 7],
          [x, 65, 130 - i * i * 6, 29, 17],
          [x + 5 * part, 42, 137 - i * i * 7, 25, 16],
          [x + 7 * part, 36 + 2 * i * i, 125 - i * i * 6, 6, 5],
        ]);
      }
    } else if (centerPart) {
      // Part over the nose and sweep the side panels back to the roots
      // of the braid. A tight topknot leaves more forehead showing.
      for (const s of both) {
        const rise = style === 'knot' ? 13 : 0;
        lock(
          hair,
          [
            [0, 93, 90, 7, 4],
            [s * 14, 75 + rise, 117, 20, 14],
            [s * 47, 56 + rise, 126, 26, 18],
            [s * 89, 50 + rise, 101, 24, 19],
            [s * 116, 65, 43, 16, 15],
            [s * 100, 69, -20, 3, 2],
          ],
          [s * 0.46, 0.3, 1],
        );
      }
    } else if (style === 'pixie') {
      for (const [x, y] of [
        [-74, 44],
        [-34, 30],
        [4, 45],
        [38, 37],
        [73, 48],
      ]) {
        strand([
          [x * 0.63, 102, 78, 6, 8],
          [x - 8, 83, 109 - x * x * 0.003, 27, 19],
          [x, 61, 130 - x * x * 0.003, 23, 18],
          [x + 25, y, 136 - x * x * 0.004, 3, 2],
        ]);
      }
    } else {
      const lift = style === 'quiff' ? 30 : 0;
      for (let i = 0; i < 3; i++) {
        const x = 66 - i * 33;
        strand([
          [x + 22, 90, 64, 8, 9],
          [x + 12, 74, 113, 27, 20],
          [x - 29, 52 + i * 10 + lift * 0.33, 135 - i * 3, 27, 18],
          [x - 68, 35 + i * 11 + lift * 0.22, 136 - i * 7, 17, 11],
          [x - 91, 32 + i * 11 + lift * 0.35, 121 - i * 11, 2, 2],
        ]);
      }
    }
    if (top && centerPart) {
      for (const s of both) {
        crown.lock(
          hair,
          [
            [s * 9, 78, 107, 9, 6],
            [s * 22, 130, 79, 28, 17],
            [s * 32, 153, 22, 36, 17],
            [s * 52, 140, -58, 37, 15],
            [s * 71, 99, -99, 22, 12],
            [s * 74, 67, -98, 7, 6],
          ],
          [0, 1, 0],
        );
      }
    } else if (top && style === 'quiff') {
      for (let i = 0; i < 3; i++) {
        const y = 144 - i * i * 15,
          z = 88 - i * 54;
        crown.lock(
          hair,
          [
            [-102 * part, 78, z * 0.66, 8, 9],
            [-80 * part, y - 30, z, 37, 38],
            [-32 * part, y + 13, z + 5, 37, 42],
            [35 * part, y + 23, z + 4, 49, 46],
            [88 * part, y - 14, z, 39, 33],
            [93 * part, 84, z * 0.61, 14, 7],
          ],
          [0, 0.6, 1],
        );
      }
    } else if (top && style !== 'bob' && style !== 'buns') {
      // Sweep the front into a raised crest and taper it at the back.
      const crest = style === 'wave' ? 22 : 5;
      for (let i = -2; i <= 2; i++) {
        const x = i * 44,
          f = i * i;
        crown.lock(
          hair,
          [
            [(x + 18) * part, 84, 83, 14, 7],
            [(x + 3) * part, 129 + crest - f * 14, 84 - f * 8, 37, 29],
            [(x - 13) * part, 158 + 0.67 * crest - f * 13, 22, 39, 24],
            [(x - 18) * part, 144 - f * 8, -53, 36, 20],
            [(x + 4) * part, 95 - f * 5, -115 + f * 8, 30, 14],
            [(x + 7) * part, 68, -109 + f * 9, 2, 2],
          ],
          [0, 1, 0.13],
        );
      }
    }
  }
}

// Fit frames and facial hair to the same cheek surface as the eye marks.
// No separate plane or image follows the head.
export function features(r, b, face, who) {
  const { hair, beard, eyeSpan, eyeHeight } = who;
  const { lock, oval } = details(r, b, face.frame);
  const point = (x, y, w, h = w, offset = 5) => [x, y, face.cheek(x, y) + offset, w, h];
  for (const s of both) {
    if (who.studs && who.style !== 'bob' && who.style !== 'twists')
      oval(0xffcb65, s * 143, -47, 14, 9, 11, 10, GOLD);
    if (who.freckles) {
      for (const [x, y, w] of [
        [65, -59, 3.6],
        [79, -51, 4.2],
        [88, -63, 3.3],
      ])
        oval(0x87402b, s * x, y, face.cheek(x, y) + 0.7, w, w, 2.4, LEATHER, 7);
    }
    if (who.brows) {
      const high = 14 + eyeHeight * 17;
      lock(hair, [
        point(s * 26, high, 2),
        point(s * 47, high + 6, 7),
        point(s * 67, high + 4, 6),
        point(s * 76, high - 2, 1),
      ]);
    }
    if (beard === 'full' || beard === 'short') {
      const size = beard === 'full' ? 1 : 0.72;
      lock(hair, [
        point(s * 107, 6, 8, 5, 0),
        point(s * 108, -43, 15 * size, 11, 0),
        point(s * 92, -79, 22 * size, 13),
        point(s * 58, -99, 23 * size, 15, 7),
        point(s * 19, -106, 23 * size, 16, 7),
        point(-s * 9, -106, 20 * size, 14, 7),
      ]);
    }
    if (beard && beard !== 'short') {
      const long = beard === 'curl' || beard === 'whiskers';
      lock(hair, [
        point(0, -70, 4),
        point(s * 13, -69, long ? 14 : 10, 10),
        point(s * 34, -74, long ? 15 : 10, 14),
        point(s * (long ? 58 : 45), -78, long ? 12 : 7, 11),
        point(s * (long ? 73 : 58), beard === 'curl' ? -59 : long ? -80 : -88, 1.2, 1.2),
      ]);
    }
  }
  const glasses =
    who.glasses ||
    (who.role === 'tower' && who.variant % 2 === 0 && (who.variant % 4 === 0 ? 'square' : 'round'));
  if (!glasses) return;
  // Keep a thin frame legible against the cheek in a small Crew portrait.
  const finishes =
    who.skin >>> 16 < 150
      ? [0xe2aa62, 0xffcb8a, 0xefad77, 0xb2d7cf]
      : [0x4c2931, 0x222134, 0x75452a, 0x333645];
  const rim = finishes[(who.variant ?? 0) % finishes.length];
  const center = eyeSpan * 50,
    width = center - 10,
    height = eyeHeight * 30 + 15;
  const e = glasses === 'round' ? 1 : 0.61;
  const curve = (x, y) => [x, y, 155 - 0.00265 * x * x, 5.1, 5.1];
  for (const s of both) {
    const loop = [];
    for (let i = 0; i <= 18; i++) {
      const a = (TAU * i) / 18;
      loop.push(curve(s * (center + width * power(Math.sin(a), e)), -13 + height * power(Math.cos(a), e)));
    }
    lock(rim, loop, [0, 0, 1], LEATHER, 7);
    lock(
      rim,
      [
        curve(s * (center + width - 1), -5),
        [s * 113, -4, 111, 6, 5],
        [s * 131, 1, 54, 6, 5],
        [s * 132, 0, 0, 5, 5],
      ],
      [0, 1, 0],
      LEATHER,
      7,
    );
  }
  lock(rim, [curve(-11, -8), curve(0, -4), curve(11, -8)], [0, 0, 1], LEATHER);
}
