import { HAIR, TEXTILE } from '../objects/kit.js';
import { both, spot, power, blend, spline } from './surface.js';
import { smooth } from '../../scenery/core.js';

// Broad locks with a flattened underside, a light ridge and a tucked root.
// Leave the ends tapered so that the hairline reads at village scale.
function lock(face, head, colour, path, axis = [0, 0.27, 1]) {
  face.brush(
    head,
    colour,
    HAIR,
    path,
    axis,
    (q, u, v, t) => {
      const ridge = spot(u - 0.24, t - 0.45, 0.51, 0.45) * Math.max(0, v);
      q[3] *= 0.79 + 0.184 * v + 0.148 * ridge + 0.051 * Math.sin(Math.PI * t);
      return face.frame(q);
    },
    12,
    3,
    0.806,
  );
}

export function temples(face, b, colour, length, sweep = 0) {
  for (const s of both) {
    const point = length + s * sweep;
    lock(
      face,
      b,
      colour,
      [
        [s * 84, 85, 32, 12, 9],
        [s * 112, 69, 69, 39, 33],
        [s * 116, 33, 84, 37, 28],
        [s * 118, 5 - point * 0.35, 83, 29, 22],
        [s * 111, -point * 0.76, 86, 18, 14],
        [s * 99, -point, 95, 1, 2],
      ],
      [s * 0.72, 0.14, 0.71],
    );
  }
}

// Compress the hair underneath the sloping brim. Use the same head
// space as the cloth, so the two surfaces stay nested as the head turns.
export function underBrim(face, width, height, slope, rise) {
  return {
    ...face,
    frame(p) {
      const [x, y, z] = p;
      const dx = x / width,
        dz = (z + 6) / width;
      const depth = y - height - slope * dx - rise * dz;
      const radius = (Math.abs(dx) ** 2.3 + Math.abs(dz) ** 2.3) ** (1 / 2.3);
      if (radius > 1) {
        const scale = 1 - (1 - 1 / radius) * smooth(-48, -8, depth) * (1 - smooth(31, 84, depth));
        p[0] *= scale;
        p[2] = (z + 6) * scale - 6;
      }
      return face.frame(p);
    },
  };
}

export function miller(r, who, head, model) {
  const { frame } = model;
  const face = underBrim(model, 134, 63, 14, 27);
  crop(r, head, face, who.hair, { width: 134, depth: 124, front: 58, nape: -84, peak: 130, part: 7 });
  temples(face, head, 0x573224, 52, 6);
  for (const s of both) {
    lock(
      face,
      head,
      0x452620,
      [
        [s * 101, 40, -50, 7, 5],
        [s * 121, 14, -38, 37, 22],
        [s * 120, -33, -41, 28, 22],
        [s * 140, -66, -46, 2, 2],
      ],
      [s, 0.06, -0.35],
    );
  }
  lock(face, head, 0x673421, [
    [-98, 61, 52, 5, 6],
    [-89, 64, 87, 27, 20],
    [-87, 44, 110, 21, 18],
    [-102, 10, 133, 2, 2],
  ]);
  lock(face, head, 0x603427, [
    [22, 83, 74, 7, 7],
    [7, 73, 111, 33, 26],
    [-29, 61, 126, 32, 23],
    [-63, 45, 130, 17, 14],
    [-90, 35, 128, 1, 1],
  ]);
  lock(face, head, 0x713b25, [
    [76, 88, 67, 7, 8],
    [59, 78, 98, 32, 27],
    [38, 68, 121, 33, 23],
    [20, 51, 135, 23, 19],
    [-13, 25, 145, 2, 2],
  ]);
  lock(face, head, 0x5e3120, [
    [104, 63, 49, 6, 8],
    [84, 69, 83, 40, 27],
    [77, 58, 115, 23, 21],
    [62, 39, 135, 2, 2],
  ]);
  // A folded, off-centre watch cap. Separate edge loops make the thick
  // turned brim read distinctly above the darker underside.
  const fold = (p, u, v, t, a) => {
    const f = 1.4 * a + t * 0.74;
    p[0] += 4 * Math.sin(f) * t * (1 - t);
    p[1] += (14 * u + 27 * v + 2.9 * Math.sin(3 * a + t)) * Math.min(1, Math.max(0, (170 - p[1]) / 45)) + 9;
    p[2] -= 5;
    return frame(p);
  };
  r.loft(
    head,
    0xd36d16,
    TEXTILE,
    [
      [59, 102, 117, 8, 0, 0.86, 0.61],
      [63, 134, 138, 2, -3, 0.85, 0.86],
      [86, 141, 141, -1, -4, 0.86, 1],
      [111, 138, 134, -4, -5, 0.84, 0.96],
      [124, 133, 126, -11, -13, 0.84, 0.903],
      [141, 127, 123, -14, -22, 0.72, 1],
      [162, 108, 108, -19, -27, 0.736, 0.938],
      [178, 79, 81, -20, -34, 0.656, 1.032],
      [184, 50, 56, -23, -37, 0.604, 1.04],
      [184, 0.1, 0.1, -23, -37, 0.67, 1.031],
    ],
    (p, u, v, t, a) => {
      p[1] += t * t * ((p[0] + 34) * 0.161 - 17 * spot(p[0] + 14, p[2] + 47, 108, 18));
      p[3] -= 0.172 * t * t * spot(p[0] + 14, p[2] + 47, 108, 21);
      p[0] -= 7 * Math.sin(2 * a - 0.33) * t * (1 - t);
      const hollow = spot(u + 0.47, t - 0.564, 0.16, 0.207) * Math.max(0, v) * (1 - t * t);
      p[3] -= 0.136 * hollow;
      p[2] -= 13 * hollow;
      return fold(p, u, v, t, a);
    },
    32,
    2,
  );
  r.loft(
    head,
    0xf89b1c,
    TEXTILE,
    [
      [43, 121, 123, 6, 0, 0.89, 0.63],
      [44, 137, 141, 7, 0, 0.89, 0.86],
      [51, 148, 147, 6, 0, 0.88, 0.98],
      [78, 147, 145, 4, -1, 0.88, 1.01],
      [87, 143, 144, 2, -2, 0.88, 1.04],
      [90, 135, 131, 0, -2, 0.87, 0.898],
    ],
    fold,
    34,
    2,
  );
}

// A single shaped hairline wraps from the temple behind each ear. The
// variation in hem height comes from the angle on the head, not the world.
export function crop(
  r,
  b,
  { frame },
  colour,
  { width = 144, depth = 155, front = 72, nape = -100, part = 0, peak = 173, bulk = 0 } = {},
) {
  r.patch(
    b,
    colour,
    HAIR,
    36,
    14,
    (u, t) => {
      const a = u * Math.PI * 2;
      const x = Math.sin(a),
        z = Math.cos(a);
      const back = 1 - smooth(-0.5, 0.56, z);
      const edge = front + (nape - front) * back + part * x + 7 * Math.sin(3 * a + 0.56);
      // Only the first few sections follow the hairline. The lambdoid
      // ridge needs its full volume even where the nape drops to the neck.
      const [y, d] = spline(
        [
          [edge + 4, 0.784],
          [edge - 3, 0.957],
          [edge + 9, 1.014],
          [Math.max(79, edge + 25), 1.013],
          [Math.max(109, edge + 33), 0.939],
          [peak - 30, 0.779],
          [peak - 8, 0.477],
          [peak, 0.003],
        ],
        t * 7,
      );
      const k = 1 + 0.021 * Math.cos(5 * a + 0.66 + 1.21 * t) * d;
      const h = y - 9 * x * d * t + 7 * back * Math.sin(2 * a) * d;
      return frame([
        width * power(x, 0.896) * k * d + bulk * (1 - d),
        h,
        -10 + depth * power(z, 0.91) * d * k - 9 * d * back,
        0.788 + 0.24 * smooth(0, 0.29, t) + 0.032 * Math.sin(4 * a + t * 2) * d,
      ]);
    },
    true,
  );
}
// The part runs back across the crown. Its two sides land at different
// heights and split into a shorter forelock and a longer cheek-framing sweep.
function parted(face, b, base, light, direction, length) {
  const sweep = (colour, path) =>
    lock(
      face,
      b,
      colour,
      path.map(([x, ...p]) => [direction * x, ...p]),
      [0, 0.54, 1],
    );
  temples(face, b, base, length, -direction * 12);
  sweep(base, [
    [27, 118, -44, 5, 7],
    [52, 138, 23, 52, 34],
    [93, 111, 73, 46, 38],
    [119, 65, 85, 34, 34],
    [137, 21, 79, 28, 26],
    [142, -6, 66, 15, 18],
    [152, -22, 62, 2, 3],
  ]);
  sweep(light, [
    [37, 118, 35, 8, 7],
    [48, 128, 75, 31, 27],
    [67, 103, 106, 35, 34],
    [81, 65, 121, 26, 29],
    [98, 29, 129, 14, 16],
    [123, 6, 127, 1, 2],
  ]);
  sweep(base, [
    [41, 112, -37, 7, 13],
    [2, 138, 36, 67, 46],
    [-57, 119, 81, 57, 52],
    [-94, 80, 107, 46, 43],
    [-121, 37, 112, 29, 27],
    [-148, 15, 94, 12, 16],
    [-169, 14, 83, 1, 1],
  ]);
  sweep(light, [
    [19, 129, 3, 7, 8],
    [21, 135, 68, 45, 40],
    [1, 113, 113, 47, 40],
    [-34, 82, 143, 37, 29],
    [-69, 56, 143, 23, 20],
    [-97, 41, 134, 2, 2],
  ]);
}
function clothBand(r, b, face, colour, h, slant, scale, tail = 26) {
  r.loft(
    b,
    colour,
    TEXTILE,
    [
      [-23, 117, 109, -11, 0, 0.86, 0.79],
      [-18, 151, 157, -8, 0, 0.845, 0.931],
      [4, 155, 159, -9, 0, 0.828, 1.044],
      [18, 151, 155, -8, 0, 0.832, 1.011],
      [21, 119, 105, -9, 0, 0.886, 0.9],
    ],
    (p, u, v) => {
      p[0] *= scale;
      p[1] += h + slant * u + 32 * v - 5 * Math.sin(3 * v);
      p[2] *= scale;
      p[2] += Math.min(v, 0) * tail;
      p[1] += Math.min(v, 0) * (tail - 26);
      return face.frame(p);
    },
    34,
    2,
  );
}

export function runner(r, who, b, model) {
  const face = underBrim(model, 145, 49, -12, 32);
  const hair = who.hair;
  crop(r, b, face, hair, { width: 135, front: 67, nape: -85, peak: 158, part: -14 });
  temples(face, b, hair, 31, -7);
  lock(face, b, 0x482138, [
    [-115, 61, 21, 3, 4],
    [-103, 56, 78, 19, 24],
    [-90, 57, 114, 21, 16],
    [-106, 18, 130, 3, 2],
  ]);
  lock(face, b, 0x391d31, [
    [72, 69, 60, 8, 4],
    [62, 69, 101, 29, 21],
    [32, 47, 130, 23, 19],
    [-2, 22, 143, 2, 2],
  ]);
  lock(face, b, 0x462236, [
    [105, 47, 56, 8, 5],
    [94, 59, 81, 24, 23],
    [85, 46, 111, 21, 17],
    [98, 1, 136, 2, 1],
  ]);
  const crest = (c, pts) => face.brush(b, c, HAIR, pts, [0, 0.93, 0.33], face.frame, 13, 4, 0.745);
  // Swept up in front, with one kicked-out tip. Read as a single dark
  // sail behind a bright yellow band when the runner is only 30 px high.
  crest(0x462233, [
    [113, 73, 7, 12, 8],
    [82, 109, 65, 68, 43],
    [7, 137, 63, 86, 59],
    [-57, 150, 34, 74, 58],
    [-116, 154, -14, 41, 42],
    [-145, 190, -75, 2, 2],
  ]);
  crest(0x542637, [
    [116, 46, 39, 5, 5],
    [111, 93, 66, 32, 23],
    [63, 114, 109, 44, 38],
    [-16, 118, 118, 47, 39],
    [-87, 126, 96, 42, 43],
    [-153, 144, 42, 4, 4],
  ]);
  crest(0x391826, [
    [97, 38, -58, 11, 13],
    [119, 92, -21, 42, 49],
    [65, 126, -26, 68, 38],
    [15, 166, -56, 49, 42],
    [-6, 199, -108, 2, 2],
  ]);
  clothBand(r, b, model, 0xffc020, 49, -12, 1.031);
  const tie = r.bone('Knot', b, 120 * who.head, who.eyeY + 25 * who.head, who.faceZ - 97 * who.head);
  for (const i of [-1, 1]) {
    face.brush(
      tie,
      i > 0 ? 0xfabc15 : 0xf6920f,
      TEXTILE,
      [
        [102, 7, -96, 6, 5],
        [137, 20, -121, 22, 17],
        [169, 18 + i * 17, -147, 25, 9],
        [186, 11 + i * 35, -180, 18, 7],
        [205, 19 + i * 63, -213, 2, 2],
      ],
      [0, 0, 1],
      model.frame,
      10,
      2,
      0.736,
    );
  }
}
export function orchard(r, who, b, face) {
  crop(r, b, face, who.hair, { front: 73, part: 19, nape: -104, peak: 169 });
  parted(face, b, 0xca381c, 0xe35422, 1, 67);
  // Tie a narrow ribbon over the crown, leaving the fringe out in front.
  face.brush(
    b,
    0xffbb24,
    TEXTILE,
    [
      [126, -16, -33, 9, 6],
      [144, 61, -23, 14, 22],
      [115, 140, -17, 13, 23],
      [28, 171, -11, 13, 24],
      [-57, 165, -23, 13, 23],
      [-131, 116, -42, 11, 23],
      [-145, 8, -33, 12, 22],
      [-115, -52, -43, 5, 1],
    ],
    [0, 0, 1],
    face.frame,
    11,
    3,
    0.641,
  );
  const s = who.head,
    y0 = who.eyeY,
    z0 = who.faceZ;
  const mid = r.bone('Plait', b, 9 * s, y0 - 38 * s, z0 - 141 * s);
  const tip = r.bone('Ribbon', mid, 19 * s, y0 - 218 * s, z0 - 165 * s);
  const hanging = (q) => {
    const y = q[1];
    q[4] = y < -163 ? blend(mid, tip, smooth(-166, -258, y)) : blend(b, mid, smooth(-8, -86, y));
    return face.frame(q);
  };
  // Flatten the inside of the braid and overlap alternating ribbons of
  // hair. Two weighted joints let the tip lag behind turns.
  for (let i = 0; i < 5; i++) {
    const d = i % 2 ? 1 : -1,
      y = -32 - i * 54,
      w = 77 - 5.6 * i;
    face.brush(
      mid,
      i % 2 ? 0xc03416 : 0xd94521,
      HAIR,
      [
        [-18 * d, y + 44, -130, 9, 6],
        [26 * d, y, -154, w * 0.74, w * 0.69],
        [31 * d, y - 34, -172, w * 0.748, w * 0.633],
        [-4 * d, y - 71, -172, w * 0.567, w * 0.483],
        [-23 * d, y - 96, -157, 3, 3],
      ],
      [0, 0, -1],
      hanging,
      12,
      2,
      0.817,
    );
  }
  face.brush(
    tip,
    who.hair,
    HAIR,
    [
      [0, -262, -173, 31],
      [-6, -303, -165, 31],
      [-7, -339, -172, 44],
      [8, -365, -190, 35],
      [31, -384, -199, 1],
    ],
    [0, 0, -1],
    hanging,
    11,
    3,
    0.784,
  );
  r.loft(
    tip,
    0xffbd17,
    TEXTILE,
    [
      [-328, 27, 26, -171, 0],
      [-321, 44, 42, -171, -3],
      [-295, 45, 46, -168, -2],
      [-291, 28, 29, -171, 0],
    ],
    hanging,
    15,
    2,
  );
}

export function baker(r, who, b, face) {
  crop(r, b, face, who.hair, { front: 76, nape: -98, peak: 152, width: 149 });
  // A folded linen baker's kerchief with one gathered corner. The back
  // knot is a broad bow above the dark gathered hair at the nape.
  const wrap = 0xffeed3;
  for (const s of both) {
    lock(
      face,
      b,
      who.hair,
      [
        [s * 90, 69, 30, 6, 6],
        [s * 122, 41, 63, 44, 33],
        [s * 127, 9, 66, 34, 27],
        [s * 114, -13, 86, 21, 19],
        [s * 112, -34, 91, 13, 14],
        [s * 127, -46, 89, 1, 2],
      ],
      [s * 0.79, 0.26, 0.61],
    );
    lock(face, b, 0x462434, [
      [s * 116, 41, 38, 3, 2],
      [s * 113, 45, 85, 35, 29],
      [s * 86, 39, 113, 24, 26],
      [s * 72, 49, 114, 8, 13],
      [s * 65, 51, 109, 1, 1],
    ]);
  }
  lock(face, b, 0x532838, [
    [-58, 75, 82, 7, 8],
    [-47, 62, 108, 26, 19],
    [-13, 51, 134, 23, 17],
    [17, 56, 142, 14, 13],
    [31, 65, 137, 3, 2],
  ]);
  r.loft(
    b,
    wrap,
    TEXTILE,
    [
      [4, 117, 110, -22, 0, 0.819, 0.681],
      [26, 156, 159, -14, 0, 0.791, 0.852],
      [56, 164, 177, -14, 0, 0.798, 0.957],
      [101, 165, 168, -18, 4, 0.847, 0.99],
      [134, 149, 151, -29, 8, 0.851, 1],
      [161, 108, 108, -39, 21, 0.81, 1.02],
      [177, 39, 61, -63, 36, 0.822, 0.982],
      [180, 0.1, 0.1, -68, 47, 0.94, 0.98],
    ],
    (p, u, v, t, a) => {
      const fold = spot(u + 0.51, t - 0.589, 0.153, 0.342) * Math.max(0, v);
      const k = 1 - t ** 3;
      p[1] += k * (59 * v - 17 * u - 0.026 * p[1] * v + 6 * Math.cos(4 * a + 2.3 * t));
      p[2] -= fold * 16 + (1 - v) * 12 * k;
      p[3] -= 0.126 * fold;
      return face.frame(p);
    },
    32,
    3,
  );
  clothBand(r, b, face, 0xd92c20, 56, -9, 1.123, 52);
  r.loft(
    b,
    who.hair,
    HAIR,
    [
      [-144, 2, 3, -138],
      [-136, 64, 49, -139],
      [-104, 105, 88, -138],
      [-72, 108, 94, -127],
      [-37, 84, 67, -114],
      [-11, 21, 11, -116],
    ],
    (q, u, v, t, a) => {
      q[2] += 6 * Math.sin(8 * a + 0.71 * t) * v;
      return face.frame(q);
    },
    23,
    2,
  );
  face.brush(
    b,
    wrap,
    TEXTILE,
    [
      [23, -42, -216, 6, 8],
      [27, -33, -231, 22, 23],
      [33, -9, -237, 24, 24],
      [41, 9, -228, 21, 19],
      [44, 14, -207, 3, 3],
    ],
    [0, 0, -1],
    face.frame,
    12,
    3,
    0.75,
  );
  for (const s of both) {
    face.brush(
      b,
      wrap,
      TEXTILE,
      [
        [31, -12, -215, 7, 9],
        [35 + 30 * s, -19 + s * 16, -230, 24, 29],
        [36 + 72 * s, -19 + s * 30, -226, 39, 28],
        [44 + 90 * s, -18 + s * 23, -212, 32, 14],
        [36 + 92 * s, -26 + s * 3, -191, 3, 3],
      ],
      [0, 0, -1],
      face.frame,
      12,
      3,
      0.677,
    );
  }
}

export function keeper(r, who, b, face) {
  crop(r, b, face, who.hair, { front: 96, nape: -90, width: 143, depth: 147, peak: 149 });
  for (const s of both) {
    face.brush(
      b,
      0xd7c2a2,
      HAIR,
      [
        [s * 92, 68, 53, 8, 6],
        [s * 124, 52, 64, 39, 23],
        [s * 128, 2, 62, 31, 21],
        [s * 126, -37, 63, 21, 17],
        [s * 136, -63, 68, 1, 1],
      ],
      [s, 0, 0.5],
    );
  }
  lock(face, b, 0xe3cb9e, [
    [49, 62, 69, 2, 2],
    [79, 59, 97, 32, 26],
    [90, 34, 119, 27, 24],
    [123, 9, 134, 2, 2],
  ]);
  lock(
    face,
    b,
    0xead2ad,
    [
      [-97, 43, 44, 6, 6],
      [-86, 63, 89, 29, 21],
      [-42, 73, 120, 33, 25],
      [14, 62, 131, 20, 20],
      [44, 43, 133, 7, 11],
      [61, 37, 129, 1, 1],
    ],
    [0, 0.36, 1],
  );
  const cap = r.bone('Cap', b, 0, who.eyeY + 39 * who.head, who.faceZ - 89 * who.head);
  r.loft(
    cap,
    0x167174,
    TEXTILE,
    [
      [17, 133, 145, -7, 1, 0.853, 0.523],
      [29, 164, 181, -6, -4, 0.8, 0.649],
      [36, 168, 186, -2, -7, 0.825, 0.69],
      [59, 167, 187, -2, -9, 0.804, 0.74],
      [62, 181, 196, 6, -13, 0.826, 0.9],
      [97, 187, 203, 9, -23, 0.834, 1.017],
      [139, 166, 181, 3, -24, 0.812, 0.99],
      [175, 118, 128, 4, -33, 0.801, 1.02],
      [185, 58, 66, 0, -32, 0.862, 0.995],
      [189, 0.1, 0.1, -2, -32, 0.852, 0.977],
    ],
    (p, u, v, t, a) => {
      p[1] += (1 - t) * (-22 * u + 62 * v);
      p[3] -= Math.pow(0.5 + 0.5 * Math.cos(6 * a), 9) * 0.1 * (1 - smooth(0.8, 1, t));
      return face.frame(p);
    },
    36,
    2,
  );
  r.patch(cap, 0x0d4a51, TEXTILE, 20, 8, (u, v) => {
    const x = 2 * u - 1;
    const edge = Math.sqrt(1 - x * x);
    return face.frame([
      x * 139,
      108 - 28 * x * x - 13 * x - 16 * v,
      31 + edge * (81 + 85 * v),
      0.609 + 0.42 * v,
    ]);
  });
}

export function ponytail(r, who, b, face) {
  crop(r, b, face, who.hair, { front: 88, nape: -94, part: -4, width: 140, depth: 152, peak: 168 });
  parted(face, b, 0x562138, 0x732c43, -1, 80);
  // A long loose lock escapes the side swept toward June's ponytail.
  lock(
    face,
    b,
    0x662439,
    [
      [-56, 121, 32, 6, 5],
      [-98, 91, 87, 33, 23],
      [-112, 48, 116, 27, 22],
      [-103, 0, 118, 21, 16],
      [-111, -51, 101, 16, 12],
      [-115, -87, 96, 11, 9],
      [-107, -112, 107, 1, 1],
    ],
    [-0.32, 0.22, 1],
  );
  const s = who.head;
  const tail = r.bone('Ponytail', b, 0, who.eyeY + s * 125, who.faceZ - 91 * s);
  face.brush(
    b,
    0xffbf26,
    TEXTILE,
    [
      [0, 81, -70, 32],
      [0, 112, -93, 71],
      [0, 136, -115, 73],
      [0, 149, -131, 48],
    ],
    [0, 0, 1],
    face.frame,
    15,
    3,
    0.948,
  );
  face.brush(
    tail,
    0x5d2038,
    HAIR,
    [
      [0, 113, -93, 33, 40],
      [0, 151, -150, 61, 66],
      [-4, 143, -192, 74, 73],
      [-11, 71, -232, 72, 76],
      [-8, -32, -235, 64, 58],
      [28, -108, -240, 51, 48],
      [75, -134, -251, 29, 32],
      [118, -115, -260, 1, 1],
    ],
    [1, 0.081, 0.058],
    face.frame,
    18,
    3,
    0.857,
  );
}

// Kit has a cropped nape and windswept fringe. Behind the part a pair
// of folded kerchief loops gives the top view a small splash of teal.
export function pixie(r, who, b, face) {
  crop(r, b, face, who.hair, { front: 75, nape: -85, part: 3, width: 141, depth: 151, peak: 167, bulk: 23 });
  temples(face, b, 0xd86a1d, 54, -18);
  const wave = (tint, curve, normal) => face.brush(b, tint, HAIR, curve, normal, face.frame, 14, 4, 0.823);
  wave(
    0xf28a26,
    [
      [71, 74, 41, 18, 11],
      [86, 124, 67, 41, 32],
      [38, 137, 99, 57, 47],
      [-31, 108, 131, 35, 35],
      [-76, 81, 116, 29, 27],
      [-119, 64, 96, 18, 17],
      [-146, 72, 96, 1, 1],
    ],
    [0.04, 0.541, 1],
  );
  wave(
    0xffa837,
    [
      [97, 77, 38, 7, 12],
      [79, 124, 91, 37, 31],
      [44, 132, 129, 44, 37],
      [9, 98, 149, 30, 29],
      [-30, 71, 154, 14, 17],
      [-55, 66, 153, 1, 1],
    ],
    [0.25, 0.25, 1],
  );
  wave(
    0xea771d,
    [
      [67, 91, 34, 11, 11],
      [109, 81, 68, 32, 29],
      [124, 54, 66, 29, 27],
      [109, 23, 88, 21, 20],
      [99, -3, 101, 11, 9],
      [96, -22, 106, 1, 1],
    ],
    [0.92, 0.16, 0.55],
  );
  for (const s of both) {
    wave(
      0xe67a19,
      [
        [49 * s, 105, 1, 19, 18],
        [119 * s, 66, -11, 41, 31],
        [141 * s, 18, -21, 32, 25],
        [154 * s, -18, -28, 17, 17],
        [179 * s, -37, -29, 1, 1],
      ],
      [s, 0.14, 0.31],
    );
    wave(
      0xca5819,
      [
        [86 * s, 108, -46, 17, 15],
        [124 * s, 33, -71, 37, 28],
        [133 * s, -30, -72, 30, 24],
        [157 * s, -86, -71, 1, 1],
      ],
      [s, 0.24, 0.28],
    );
  }
  const tie = r.bone('Ribbon', b, -67 * who.head, who.eyeY + 151 * who.head, who.faceZ - 89 * who.head);
  for (const s of both) {
    const arc = s < 0 ? 29 : 53;
    face.brush(
      tie,
      0x188882,
      TEXTILE,
      [
        [-66, 141, -87, 7, 8],
        [-64 + 46 * s, 153 + arc * 0.42, -101, 26, 18],
        [-66 + 75 * s, 167 + arc * 0.7, -115, 36, 18],
        [-66 + 86 * s, 165 + arc * 0.8, -137, 29, 12],
        [-68 + 76 * s, 146 + arc * 0.6, -152, 19, 8],
        [-68 + 28 * s, 144, -126, 10, 6],
        [-64, 149, -86, 3, 3],
      ],
      [0, 0.75, 1],
      face.frame,
      12,
      3,
      0.781,
    );
  }
  face.brush(
    b,
    0x31ad95,
    TEXTILE,
    [
      [-62, 116, -82, 8],
      [-68, 143, -94, 28],
      [-67, 164, -103, 28],
      [-69, 175, -110, 13],
      [-69, 177, -111, 0.1],
    ],
    [0, 0, 1],
    face.frame,
    11,
    3,
    0.752,
  );
}
