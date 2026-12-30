import { knots } from '../rendering/knots.js';
import { both, HAIR, TEXTILE, GOLD, LEATHER } from '../rendering/geometry.js';
import { TAU, smooth, mix, power } from '../rendering/meshes.js';
import { forward, spline, rings } from './surface.js';

// Every cap has 36 meridians. Sample each angle once for the whole cast.
export const meridians = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * TAU;
  const z = Math.cos(a);
  return [a, Math.sin(a), z, 1 - smooth(-0.54, 0.57, z)];
});

const ovalProfile = Array.from({ length: 8 }, (_, i) => {
  const a = Math.PI * (i / 7 - 0.5);
  return [Math.sin(a), Math.max(0.02, Math.cos(a))];
});

// Reflect a half profile across its first coordinate, keeping the centre once.
export function mirror(half, centre) {
  return [...half, ...(centre ? [centre] : []), ...half.slice().reverse().map(([x, ...row]) => [-x, ...row])];
}

// Place a fresh stroke in local coordinates. Reflect across the anchor
// for paired ribbons, curls and other mirrored details.
export function placed(rows, side, x = 0, y = 0, z = 0) {
  for (const point of rows) {
    point[0] = x + point[0] * side;
    point[1] += y;
    point[2] += z;
  }
  return rows;
}

// The last columns control displacement on each axis, with a separate
// vertical lift for the raised crest. Width and depth stay constant.
export function varied(rows, x, y = x, z = x, lift = 0) {
  return rows.map(([a, b, c, w, d, dx, dy, dz = 0, rise = 0]) =>
    [a + dx * x, b + dy * y + rise * lift, c + dz * z, w, d]);
}

// Small sculpting tools in head coordinates, shared by skin details,
// locks, glasses and the trim of a hat. Every piece moves with the head.
function details(r, b, frame, profile = ovalProfile, material = HAIR) {
  function lock(c, rows, axis = [0, 0.25, 1], finish = HAIR, sides = 10) {
    r.stroke(b, c, finish, rows, axis, frame, sides, 3, 0.85);
  }
  function oval(c, x, y, z, w, h, d, finish = material, n = 12) {
    r.loft(b, c, finish, rings(profile, x, y, z, w, h, d), frame, n, 1);
  }
  return { lock, oval };
}

const buttonProfile = knots`-1 .1, -.72 .76, 0 1, .72 .76, 1 .1`;

// Height is a linear combination of the hairline and the peak. All cuts
// share the same spline weights, thickness, wave strength and root shade.
const hairProfile = knots`
  8 1 0 -.5, 0 1 0 .48, 9 1 0 .91,
  42.78 .54 0 1, 66.96 .28 0 1, 93 0 0 1,
  44.64 0 .52 1, -9 0 1 .94, 0 0 1 .02
`;
const hairRings = Array.from({ length: 17 }, (_, j) => {
  const t = j / 16;
  return [...spline(hairProfile, j / 2), 2.4 * smooth(0.15, 0.36, t), 0.74 + 0.246 * smooth(0, 0.22, t)];
});

// Build the hair directly over the cross-sections of the actual head.
// Each vertex near the band is fitted in the tilted plane of the hat.
// The back of the cut tapers back into the skull at the nape.
export function hairstyle(r, b, face, who, tilt, brim, open) {
  const { hair, style, part, scarf, lean, role } = who;
  const covered = brim && !open;
  const top = !covered;
  const fade = style === 'fade', knot = style === 'knot', twists = style === 'twists';
  const puffs = style === 'puffs', buns = style === 'buns';
  const round = puffs || style === 'coils' || fade;
  const smoothCut = fade || style === 'crop';
  const short = smoothCut || ['quiff', 'wave', 'part', 'pixie'].includes(style);
  const bob = style === 'bob';
  const length = bob ? 111 : short ? 58 : 84;
  const fringe = smoothCut ? 60 : 56;
  const bulk = smoothCut ? 6 : round ? 18 : 12;
  const peak = smoothCut ? 152 : round ? 173 : 167;
  const slope = (x, z) => (lean * x) / 155 + (tilt * (z + 10)) / 157;
  const fit = (p) => {
    if (brim) {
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
  r.patch(b, hair, HAIR, meridians.length, hairRings.length - 1, (u, t, i, j) => {
    const [a, x, z, nape] = meridians[i];
    const [base, weight, rise, thickness, strength, shade] = hairRings[j];
    const edge = weight && (mix(fringe, -length, nape) + 4 * x * part + 3 * Math.sin(a * 4 + t));
    const y = base + weight * edge + rise * peak;
    const height = y <= 68 ? y : mix(68, 144, (y - 68) / (peak - 68));
    // The top rings have a constant height all the way round.
    const [w, d, center, e] = face.sectionAt(height);
    const wave = strength * Math.sin(7 * a + t * 4);
    const extra = (bulk + wave) * thickness;
    const cut = covered ? 1 - 0.79 * smooth(47, 102, y - slope(w * x, d * z)) : 1;
    return fit([
      power(x, e) * (w + extra) * cut,
      covered ? Math.min(106, y) : y,
      center + power(z, e) * (d + extra * 1.11) * cut,
      shade + 0.021 * wave,
    ]);
  }, true);
  // The roots run under the hat. Keep all loose curls and ties below
  // the brim, including the low rear edge of a wide sunhat.
  const lower = (p) => {
    if (brim) {
      const limit = brim - 4 + slope(p[0], p[2]);
      const above = p[1] - limit;
      if (above > -7 && (Math.abs(p[0]) > 115 || p[2] < -70)) p[1] = limit + Math.min(0, above);
    }
    return fit(p);
  };
  const fringeTools = details(r, b, lower);
  const { lock, oval } = fringeTools;
  const crown = details(r, b, face.frame);
  function cluster(x, y, z, w, count, tools = fringeTools) {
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
    const end = smoothCut ? 0 : bob ? -101 : style === 'pixie' ? -53 : -35;
    const w = bob ? 42 : smoothCut ? 17 : 28;
    lock(hair, placed([
      [87, 66, 76, 6, 5], [112, 48, 76, w, 20],
      [121, 17 + end * 0.39, 70, w * 1.06, 22], [bob ? 122 : 117, end, 74, w * 0.61, 16],
      [109, end - 14, 77, 1, 1],
    ], s), [s * 0.76, 0.2, 0.66]);
  }
  if (bob || twists || style === 'coils') {
    const count = bob ? 10 : 8;
    const start = bob ? 1.32 : 1.15;
    const path = bob
      ? knots`
        0 60 0 18 21 104 0 102, 0 12 -6 35 19 126 0 131, 0 -49 -4 37 25 135 0 142,
        0 9 10 29 19 132 1 135, 0 0 14 5 3 110 1 120
      `
      : twists && knots`
        0 53 0 4 5 115 0 114, 0 -4 0 24 20 135 0 139, 0 -43 -8 22 25 145 0 147,
        0 0 -11 21 19 143 1 143, 0 -7 -15 8 8 136 1 136
      `;
    for (let i = 0; i <= count; i++) {
      const a = mix(start, TAU - start, i / count);
      const x = Math.sin(a), z = Math.cos(a);
      if (path) {
        const y = bob ? -109 + 8 * Math.sin(a * 4) : -84 + 12 * Math.sin(i * 4);
        lock(hair, varied(path, x, y, z), [x, bob ? 0.05 : 0.1, z]);
      } else cluster(130 * x, -50 + 9 * Math.sin(2 * i), 131 * z - 9, 38, 4);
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
    lock(hair, placed(knots`0 -3 0 16 14, 3 -21 0 22 21, 15 -40 -8 2 2`, s, ax, y, az));
  }
  if (style === 'braids') for (const s of both) braid(s, true);
  if (style === 'plait') braid(part, false);
  if (puffs || buns) {
    const tools = top ? crown : fringeTools;
    for (const s of both) {
      const x = s * 139,
        y = top ? 138 : -52,
        z = top ? -75 : -93;
      tools.oval(scarf, x * 0.833, y * 0.73, z * 0.83, 43, 42, 44, TEXTILE);
      if (puffs) cluster(x, y, z, top ? 72 : 56, 8, tools);
      else {
        tools.oval(hair, x, y, z, 55, 51, 51);
        tools.lock(hair, placed(knots`
          18 -40 7 8 10, 39 -12 21 19 14, 17 28 30 23 16,
          -17 34 23 16 12, -39 9 5 3 2
        `, s, x, y, z));
      }
    }
  }
  if (knot || style === 'ponytail') {
    const high = top && knot;
    const bun = high ? crown : fringeTools;
    const y = high ? 168 : -41,
      z = high ? -90 : -177;
    bun.oval(scarf, 0, high ? 130 : y, z + 29, 45, high ? 19 : 38, high ? 50 : 24, TEXTILE);
    if (knot) {
      bun.oval(hair, 0, y, z, high ? 65 : 56, high ? 61 : 47, 51);
      bun.lock(hair, placed(knots`
        -39 -29 19 7 8, -53 2 8 19 17, -17 47 18 20 20,
        31 39 21 16 15, 58 5 0 4 4
      `, 1, 0, y, z));
    } else {
      lock(hair, knots`
        0 -42 -156 20 25, 0 -47 -196 58 42, -13 -104 -221 51 45,
        -27 -160 -240 29 27, -7 -197 -261 1 1
      `, [0, 0, -1]);
      oval(scarf, 0, y, z + 14, 46, 41, 11, TEXTILE);
    }
  }
  if (round || twists) {
    const n = fade ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const a = mix(-1.25, 1.25, i / (n - 1)),
        w = fade ? 20 : 29;
      oval(hair, 119 * Math.sin(a), 50 - 8 * Math.cos(3 * a + part), 133 * Math.cos(a), w + 4, w * 0.88, w * 0.84);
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
    const strand = (rows, x, y, z, lift) => lock(hair, placed(varied(rows, x, y, z, lift), part));
    const centerPart = style === 'braids' || style === 'plait' || knot;
    if (bob || buns) {
      const fringe = knots`
        0 89 78 5 7 .77 0 0, 0 65 130 29 17 1 0 -6,
        5 42 137 25 16 1 0 -7, 7 36 125 6 5 1 2 -6
      `;
      for (let i = -2; i <= 2; i++) strand(fringe, i * 42 * part, i * i, i * i);
    } else if (centerPart) {
      // Part over the nose and sweep the side panels back to the roots
      // of the braid. A tight topknot leaves more forehead showing.
      const split = knots`
        0 93 90 7 4 0 0, 0 75 117 20 14 14 1, 0 56 126 26 18 47 1,
        0 50 101 24 19 89 1, 0 65 43 16 15 116 0, 0 69 -20 3 2 100 0
      `;
      for (const s of both) lock(hair, varied(split, s, knot ? 13 : 0), [s * 0.46, 0.3, 1]);
    } else if (style === 'pixie') {
      const fringe = knots`
        0 102 78 6 8 .63 0 0, -8 83 109 27 19 1 0 -.003,
        0 61 130 23 18 1 0 -.003, 25 0 136 3 2 1 1 -.004
      `;
      for (const [x, y] of knots`-74 44, -34 30, 4 45, 38 37, 73 48`) strand(fringe, x, y, x * x);
    } else {
      const lift = style === 'quiff' ? 30 : 0;
      const wave = knots`
        22 90 64 8 9 1 0 0 0, 12 74 113 27 20 1 0 0 0,
        -29 52 135 27 18 1 10 -3 .33, -68 35 136 17 11 1 11 -7 .22,
        -91 32 121 2 2 1 11 -11 .35
      `;
      for (let i = 0; i < 3; i++) strand(wave, 66 - i * 33, i, i, lift);
    }
    if (top && centerPart) {
      for (const s of both) {
        crown.lock(hair, placed(knots`
          9 78 107 9 6, 22 130 79 28 17, 32 153 22 36 17,
          52 140 -58 37 15, 71 99 -99 22 12, 74 67 -98 7 6
        `, s), [0, 1, 0]);
      }
    } else if (top && style === 'quiff') {
      const quiff = knots`
        0 78 0 8 9 -102 0 .66, 0 -30 0 37 38 -80 1 1, 0 13 5 37 42 -32 1 1,
        0 23 4 49 46 35 1 1, 0 -14 0 39 33 88 1 1, 0 84 0 14 7 93 0 .61
      `;
      for (let i = 0; i < 3; i++)
        crown.lock(hair, varied(quiff, part, 144 - i * i * 15, 88 - i * 54), [0, 0.6, 1]);
    } else if (top && !bob && !buns) {
      // Sweep the front into a raised crest and taper it at the back.
      const crest = style === 'wave' ? 22 : 5;
      const path = knots`
        18 84 83 14 7 1 0 0 0, 3 129 84 37 29 1 -14 -8 1,
        -13 158 22 39 24 1 -13 0 .67, -18 144 -53 36 20 1 -8 0 0,
        4 95 -115 30 14 1 -5 8 0, 7 68 -109 2 2 1 0 9 0
      `;
      for (let i = -2; i <= 2; i++) {
        const rows = varied(path, i * 44, i * i, i * i, crest);
        crown.lock(hair, placed(rows, part), [0, 1, 0.13]);
      }
    }
  }
  // All trim uses the same slant as the hair under the brim.
  function frame(p) {
    p[1] += slope(p[0], p[2]);
    return face.frame(p);
  }
  function cloth(c, rows, n = 32, edit = frame, finish = TEXTILE) {
    r.loft(b, c, finish, rows, edit, n);
  }
  function headband(c, y) {
    cloth(c, rings(knots`
      6 106 109, 1 140 152, 1 151 166, 6 155 169,
      27 155 169, 32 151 166, 32 139 152, 25 103 110
    `, 0, y, -10));
  }
  // Leisure hats have a wider binding and asymmetric rolled edges.
  function stripe(c, y, h, w, d, z = -9) {
    const [a, b, e, f] = role ? [4, 2, 2, 4] : [6, 3, 4, 5];
    cloth(c, [[y, w - a, d - a, z], [y + b, w, d, z], [y + h - e, w, d, z], [y + h, w - f, d - f, z]]);
  }
  const trim = role ? details(r, b, frame, buttonProfile, TEXTILE) : details(r, b, frame);
  return { frame, cloth, headband, stripe, ...trim };
}

// Fit frames and facial hair to the same cheek surface as the eye marks.
// No separate plane or image follows the head.
export function features(r, b, face, who) {
  const { hair, beard, eyeSpan, eyeHeight, variant = 0 } = who;
  const { lock, oval } = details(r, b, face.frame);
  for (const s of both) {
    // Shape a brow or beard against the cheek. The width at the root is fixed.
    function tuft(rows, rise = 0, scale = 1) {
      lock(hair, rows.map(([x, v, w, h = w, lift = 5], i) => {
        const y = v + rise;
        return [s * x, y, face.cheek(x, y) + lift, i ? w * scale : w, h];
      }));
    }
    if (who.studs && face.ears)
      oval(0xffcb65, s * 143, -47, 14, 9, 11, 10, GOLD);
    if (who.freckles) {
      for (const [x, y, w] of [[65, -59, 3.6], [79, -51, 4.2], [88, -63, 3.3]])
        oval(0x87402b, s * x, y, face.cheek(x, y) + 0.7, w, w, 2.4, LEATHER, 7);
    }
    if (who.brows)
      tuft(knots`26 0 2, 47 6 7, 67 4 6, 76 -2 1`, 14 + eyeHeight * 17);
    if (beard === 'full' || beard === 'short')
      tuft(knots`
        107 6 8 5 0, 108 -43 15 11 0, 92 -79 22 13 5,
        58 -99 23 15 7, 19 -106 23 16 7, -9 -106 20 14 7
      `, 0, beard === 'full' ? 1 : 0.72);
    if (beard && beard !== 'short') {
      const long = beard === 'curl' || beard === 'whiskers';
      tuft([
        [0, -70, 4, 4], [13, -69, long ? 14 : 10, 10], [34, -74, long ? 15 : 10, 14],
        [long ? 58 : 45, -78, long ? 12 : 7, 11],
        [long ? 73 : 58, beard === 'curl' ? -59 : long ? -80 : -88, 1.2, 1.2],
      ]);
    }
  }
  const glasses =
    who.glasses ||
    (who.role === 'tower' && variant % 2 === 0 && (variant % 4 === 0 ? 'square' : 'round'));
  if (!glasses) return;
  // Keep a thin frame legible against the cheek in a small Crew portrait.
  const finishes =
    who.skin >>> 16 < 150
      ? [0xe2aa62, 0xffcb8a, 0xefad77, 0xb2d7cf]
      : [0x4c2931, 0x222134, 0x75452a, 0x333645];
  const rim = finishes[variant % finishes.length];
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
    lock(rim, loop, forward, LEATHER, 7);
    lock(rim, [
      curve(s * (center + width - 1), -5),
      ...placed(knots`113 -4 111 6 5, 131 1 54 6 5, 132 0 0 5 5`, s),
    ], [0, 1, 0], LEATHER, 7);
  }
  lock(rim, [curve(-11, -8), curve(0, -4), curve(11, -8)], forward, LEATHER);
}
