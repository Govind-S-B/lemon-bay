import { smooth, mix, TAU } from '../../scenery/core.js';
import { TEXTILE, LEATHER, SKIN, GOLD } from '../objects/kit.js';
import { both, blend, power, section, spot } from './surface.js';

// A fitted outer layer uses the very same sections as the garment below.
// This keeps a leather strap attached all the way over a curved shoulder.
function fitted(rows) {
  return (x, y, face = 1) => {
    const [, w, h, z, ox, e] = section(rows, y);
    return z + face * h * Math.pow(Math.max(0.001, 1 - Math.abs((x - ox) / w) ** (2 / e)), e * 0.5);
  };
}
function stud(r, b, c, x, y, z, w = 10) {
  r.loft(
    b,
    c,
    GOLD,
    [
      [-1, 0.1, 0.1],
      [-0.8, 0.76, 0.71],
      [-0.36, 1, 1],
      [0.34, 1, 1],
      [0.83, 0.782, 0.731],
      [1, 0.1, 0.1],
    ],
    ([u, v, l]) => [x + w * u, y + w * v, z + w * l * 0.48],
    10,
    1,
  );
}
function buckle(r, b, x, y, z, w, h) {
  const rows = [
    [-1, 0.43],
    [-1, 0.9],
    [-0.91, 1],
    [-0.5, 1],
    [0.47, 1],
    [0.91, 1],
    [1, 0.89],
    [1, -0.12],
    [1, -0.89],
    [0.87, -1],
    [0.39, -1],
    [-0.54, -1],
    [-0.88, -1],
    [-1, -0.89],
    [-1, -0.2],
    [-1, 0.5],
  ];
  r.stroke(
    b,
    0xffac30,
    GOLD,
    rows.map(([u, v]) => [x + u * w, y + v * h, z - 3 * u * u, 8, 7]),
    [0, 0, 1],
    undefined,
    8,
    3,
    0.559,
  );
  r.stroke(
    b,
    0xffc445,
    GOLD,
    [
      [x - w, y, z - 1, 6],
      [x - w * 0.5, y, z + 3, 6],
      [x + 4, y, z + 3, 5.7],
      [x + 9, y, z + 2, 2],
    ],
    [0, 0, 1],
    undefined,
    8,
    2,
    0.608,
  );
}
export function millerShirt(r, who, { hips, chest, head, flap, drape }) {
  const { shirt, skin, hip } = who;
  const bib = 0x9b4724,
    strap = 0x8b391c;
  const shirtRows = [
    [380, 116, 101, -4, 0, 0.862, 0.764],
    [449, 157, 128, 0, 0, 0.806, 0.814],
    [478, 173, 139, 3, 0, 0.806, 0.931],
    [509, 197, 157, 7, 0, 0.811, 0.963],
    [542, 187, 151, 10, 0, 0.813, 0.961],
    [594, 206, 153, 9, 0, 0.801, 1.028],
    [655, 229, 152, 4, 0, 0.818, 1.01],
    [702, 236, 142, -4, 0, 0.807, 0.953],
    [739, 227, 127, -7, 0, 0.792, 1.012],
    [765, 185, 104, -6, 0, 0.873, 1.04],
    [782, 125, 85, 1, 0, 0.931, 1.061],
    [790, 73, 58, 2, 0, 0.9, 0.812],
  ];
  const sh = fitted(shirtRows);
  r.loft(
    chest,
    shirt,
    TEXTILE,
    shirtRows,
    (p, u, v, t) => {
      p[4] = blend(hips, chest, smooth(hip, hip + 83, p[1]));
      p[1] += 11 * Math.sin(2 * u + 0.021 * p[1]) * (1 - t);
      return p;
    },
    36,
    3,
  );
  r.loft(
    chest,
    skin,
    SKIN,
    [
      [671, 82, 88, 21, 0, 0.9, 0.686],
      [735, 134, 107, 13, 0, 0.911, 0.91],
      [785, 114, 101, 13, 0, 0.896, 0.977],
      [856, 103, 91, 14, 0, 0.9, 0.711],
    ],
    (p) => {
      p[4] = blend(chest, head, 0.61 * smooth(764, 846, p[1]));
      return p;
    },
    23,
    2,
  );
  r.patch(chest, skin, SKIN, 16, 12, (u, v) => {
    const y = 635 + v * 137,
      x = (2 * u - 1) * (1 + v * 111);
    const cleft = spot(x, y - 678, 20, 56);
    return [
      x,
      y,
      sh(x, y) + 5 - 3 * cleft,
      [0.97 - 0.073 * cleft, 0.91 - 0.149 * cleft, 0.941 - 0.172 * cleft],
    ];
  });
  // Two open collar points, with the underside in shade.
  for (const s of both) {
    r.patch(
      chest,
      who.cuff,
      TEXTILE,
      7,
      13,
      (u, v) => {
        const w = 1 - v;
        const y = 627 + v * 160 + u * (14 - 45 * v * v);
        const x = s * (8 + w * 8 + v * 78 + u * (5 + v * 78));
        return [x, y, sh(x, y) + 9 + u * v * 15 + Math.sin(Math.PI * u) * 6, 0.702 + 0.292 * u + 0.055 * v];
      },
      false,
      s < 0,
    );
  }

  const apronRows = [
    [266, 216, 188, 24, 0, 0.701, 0.875],
    [279, 213, 183, 22, 0, 0.719, 0.978],
    [342, 206, 173, 17, 0, 0.715, 1.011],
    [373, 195, 162, 14, 0, 0.672, 0.949],
    [416, 164, 139, 9, 0, 0.68, 0.882],
    [445, 163, 134, 8, 0, 0.751, 0.794],
    [471, 177, 146, 7, 0, 0.769, 0.826],
    [511, 206, 172, 10, 0, 0.786, 1.052],
    [552, 210, 169, 10, 0, 0.776, 0.996],
    [600, 214, 171, 8, 0, 0.782, 0.988],
    [609, 200, 166, 7, 0, 0.796, 1.076],
  ];
  const width = (y) => 1.051 - 0.388 * smooth(383, 615, y);
  r.patch(chest, bib, LEATHER, 32, 24, (u, v) => {
    const y = mix(263, 609, v);
    const [, w, d, z, , e] = section(apronRows, y);
    const a = (u * 2 - 1) * width(y);
    const t = power(Math.sin(a), e);
    const fold = 6 * spot(t + 0.31, y - 421, 0.41, 37) - 5 * spot(t - 0.45, y - 391, 0.49, 21);
    const q = spot(t - 0.33, y - 283, 0.33, 36);
    const light =
      0.935 + 0.158 * v - 0.15 * spot(t, y - 409, 0.82, 33) - 0.073 * Math.cos(a * 7) * Math.max(0, 1 - 2 * v);
    return [
      w * t,
      y + 19 * t * t - 6 * Math.cos(3 * a) + 8 * t * (1 - v),
      z + d * power(Math.cos(a), e) + fold,
      [light, light + 0.179 * q, light + 0.491 * q],
      y < hip
        ? [hips, flap, smooth(hip + 8, 353, y), drape[t > 0 ? 1 : 0], smooth(0, 0.35, Math.abs(t))]
        : blend(hips, chest, smooth(448, 520, y)),
    ];
  });
  r.loft(
    hips,
    0x613128,
    LEATHER,
    [
      [395, 152, 134, 6, 0, 0.8, 0.724],
      [402, 178, 163, 10, 0, 0.774, 0.849],
      [419, 181, 164, 10, 0, 0.779, 0.967],
      [462, 189, 173, 7, 0, 0.775, 1.046],
      [476, 193, 179, 7, 0, 0.776, 1.033],
      [481, 161, 134, 8, 0, 0.782, 0.847],
    ],
    (p) => {
      p[1] += p[0] * 0.043;
      return p;
    },
    30,
    2,
  );
  buckle(r, hips, 6, 436, 195, 44, 27);
  for (const s of both) {
    r.stroke(
      chest,
      strap,
      LEATHER,
      [
        [s * 121, 578, 149, 14, 3],
        [s * 120, 594, 169, 21, 8],
        [s * 126, 646, 150, 19, 7],
        [s * 136, 718, 124, 19, 8],
        [s * 137, 758, 83, 20, 8],
        [s * 136, 778, 17, 20, 8],
        [s * 129, 775, -64, 21, 8],
        [s * 115, 763, -98, 21, 8],
        [s * 105, 748, -131, 21, 8],
        [s * 91, 701, -151, 21, 8],
        [s * 20, 626, -156, 20, 8],
        [s * -55, 556, -155, 19, 7],
        [s * -117, 495, -116, 20, 8],
        [s * -131, 463, -81, 16, 5],
      ].map(([x, y, z, w, d]) => [x, y, z, d, w]),
      [1, 0, 0],
      undefined,
      12,
      3,
      0.572,
    );
    stud(r, chest, 0xffbf4b, s * 121, 601, 177, 12);
  }
  // Stamp pressed into the hide. Leave the folds around it uninterrupted.
  r.stroke(chest, 0xe79039, TEXTILE, [
    [-30, 503, 179, 2],
    [-4, 538, 183, 4],
    [14, 559, 181, 2],
  ]);
  for (const s of both)
    for (let i = 0; i < 3; i++) {
      const x = -16 + i * 12,
        y = 524 + i * 15;
      r.stroke(
        chest,
        0xef9a41,
        TEXTILE,
        [
          [x, y, 181, 1],
          [x + 8 + s * 9, y + 10 - 7 * s, 183, 5, 3],
          [x + 17 + 14 * s, y + 17 - 12 * s, 180, 1, 1],
        ].map(([a, b, d, w, h]) => [a, b, d, w, h || 1]),
      );
    }
}

function neck(r, who, { chest, head }, size) {
  const y = who.shoulder;
  const end = who.eyeY - 49;
  r.loft(
    chest,
    who.skin,
    SKIN,
    [
      [y - 57, size * 1.27, size * 1.19, 9, 0, 0.848, 0.91],
      [y + 27, size * 1.31, size * 1.29, 7, 0, 0.907, 0.949],
      [y + 93, size, size * 0.932, 12, 0, 0.873, 1],
      [end - 31, size * 1.16, size * 1.13, who.faceZ * 0.63, 0, 0.936, 0.943],
      [end, size * 1.126, size * 1.17, who.faceZ * 0.84, 0, 0.873, 0.683],
    ],
    (p) => {
      p[4] = blend(chest, head, 0.76 * smooth(who.neck - 56, end, p[1]));
      return p;
    },
    20,
    2,
  );
}

// Join the two upper trouser legs under the belt. The hem of a shirt
// sits in the waistband and is free to turn with the shoulders.
export function breeches(r, who, hips) {
  const { leg: f, stance, hip: h } = who;
  const w = stance + 64 * f;
  r.loft(
    hips,
    who.trouser,
    TEXTILE,
    [
      [h - 69, 14 * f, 37 * f, -14, 0, 0.779, 0.71],
      [h - 61, w * 0.562, 74 * f, -14, 0, 0.767, 0.841],
      [h - 42, w * 0.91, 106 * f, -9, 0, 0.764, 0.938],
      [h + 2, w * 1.031, 127 * f, -7, 0, 0.795, 1],
      [h + 31, w, 119 * f, -3, 0, 0.795, 0.962],
      [h + 57, w * 0.85, 107 * f, -1, 0, 0.81, 0.871],
    ],
    (p, u, v) => {
      p[1] += u * u * 22 + 4 * v;
      return p;
    },
    24,
    2,
  );
}

export function runnerShirt(r, who, parts) {
  const { chest, hips } = parts;
  const vest = 0x107e60;
  neck(r, who, parts, 61);
  const tunic = [
    [411, 103, 85, -3, 0, 0.812, 0.726],
    [432, 126, 102, 0, 0, 0.784, 0.873],
    [456, 132, 104, 0, 0, 0.812, 0.911],
    [481, 140, 113, 0, 0, 0.819, 0.981],
    [517, 131, 105, 0, 0, 0.808, 0.971],
    [567, 148, 117, 3, 0, 0.8, 1.01],
    [647, 161, 118, 2, 0, 0.807, 1.02],
    [688, 153, 105, 1, 0, 0.833, 0.98],
    [714, 133, 95, 0, 0, 0.853, 0.966],
    [736, 79, 74, 3, 0, 0.807, 0.99],
    [747, 49, 49, 0, 0, 0.902, 0.83],
  ];
  function shirt(p) {
    p[4] = blend(hips, chest, smooth(408, 508, p[1]));
    p[1] += p[0] * 0.121 * (1 - smooth(453, 517, p[1]));
    return p;
  }
  r.loft(chest, who.shirt, TEXTILE, tunic, shirt, 24, 3);
  // The edging and the split front share the same curve over the chest.
  function panel(u, v, lift = 1) {
    const y = mix(439, 736, v);
    const [, w, d, z, , e] = section(tunic, y);
    const gap = 0.311 + 0.348 * v - 0.057 * Math.sin(4.74 * v);
    const a = gap + (TAU - 2 * gap) * u;
    const k = 1.074 + 0.032 * Math.cos(a * 2) - 0.106 * smooth(0, 0.13, 0.13 - v);
    const trim = 0.089 * (1 - smooth(0.016, 0.093, Math.min(u, 1 - u)));
    return shirt([
      (w + 4) * k * power(Math.sin(a), e),
      y,
      z + (d + 5) * k * power(Math.cos(a), e) + lift,
      0.912 + 0.092 * v + trim,
      chest,
    ]);
  }
  r.patch(chest, vest, TEXTILE, 36, 26, (u, v) => panel(u, v));
  for (const side of both)
    r.patch(
      chest,
      0x48b58b,
      TEXTILE,
      4,
      26,
      (u, v) => panel(side > 0 ? u * 0.017 : 1 - u * 0.017, v, 3.7),
      false,
      side < 0,
    );

  const belt = 0x6d3324;
  r.loft(
    hips,
    belt,
    LEATHER,
    [
      [397, 119, 98, 0, 0, 0.771, 0.713],
      [404, 145, 121, 0, 0, 0.774, 0.92],
      [449, 151, 128, 0, 0, 0.788, 1.061],
      [463, 139, 116, 1, 0, 0.843, 0.92],
    ],
    (p) => {
      p[1] += p[0] * 0.117;
      return p;
    },
  );
  buckle(r, hips, -11, 429, 133, 31, 18);

  // Two wide folds of cloth gather below the ear. The forked ends lie
  // across the vest instead of standing upright like a medal.
  const silk = 0xffcb2d;
  r.loft(
    chest,
    silk,
    TEXTILE,
    [
      [672, 89, 99, 4, 0, 0.892, 0.681],
      [681, 121, 124, 6, 0, 0.861, 0.902],
      [711, 136, 125, 2, 0, 0.815, 1],
      [727, 123, 107, 4, 0, 0.826, 0.973],
      [759, 99, 91, 7, 0, 0.832, 1.037],
      [768, 71, 73, 6, 0, 0.823, 0.871],
    ],
    (p, u, v, t) => {
      p[1] -= (1 - t) * (Math.pow(Math.max(0, v), 3) * (41 + u * 38) + u * 22);
      p[2] += Math.max(0, v) ** 3 * (t - 0.61) ** 2 * 73;
      return p;
    },
    31,
  );
  r.stroke(
    chest,
    0xf69316,
    TEXTILE,
    [
      [61, 674, 107, 5, 3],
      [92, 647, 123, 21, 15],
      [105, 605, 117, 27, 12],
      [117, 561, 101, 19, 7],
      [111, 549, 96, 1, 1],
    ],
    [0, 0, 1],
    undefined,
    12,
    3,
    0.71,
  );
  r.stroke(
    chest,
    0xffc11a,
    TEXTILE,
    [
      [71, 676, 119, 9, 8],
      [69, 636, 141, 24, 16],
      [54, 593, 143, 19, 10],
      [43, 567, 139, 4, 2],
      [38, 559, 130, 1, 1],
    ],
    [0, 0, 1],
    undefined,
    12,
    3,
    0.76,
  );
  r.stroke(
    chest,
    0xffac17,
    TEXTILE,
    [
      [53, 646, 119, 7, 8],
      [61, 652, 137, 21, 16],
      [83, 661, 133, 23, 19],
      [101, 671, 108, 11, 9],
      [103, 676, 93, 4, 3],
    ],
    [0, 0, 1],
    undefined,
    12,
    3,
    0.764,
  );
}

export function keeperShirt(r, who, parts) {
  const { chest, hips } = parts;
  neck(r, who, parts, 86);
  r.loft(
    chest,
    who.shirt,
    TEXTILE,
    [
      [397, 119, 106, 1, 0, 0.834, 0.73],
      [411, 147, 131, 5, 0, 0.813, 0.896],
      [436, 152, 133, 7, 0, 0.817, 0.911],
      [451, 156, 143, 14, 0, 0.823, 0.96],
      [496, 172, 153, 14, 0, 0.837, 1.025],
      [565, 173, 146, 13, 0, 0.9, 0.976],
      [641, 179, 141, 11, 0, 0.863, 1],
      [692, 168, 116, 5, 0, 0.878, 1.022],
      [717, 111, 92, 8, 0, 0.8, 1.036],
      [724, 83, 74, 11, 0, 0.838, 0.86],
    ],
    (p) => {
      p[4] = blend(hips, chest, smooth(389, 477, p[1]));
      return p;
    },
    27,
    2,
  );
  r.loft(
    hips,
    0x73412b,
    LEATHER,
    [
      [386, 136, 113, -1, 0, 0.756, 0.716],
      [391, 161, 135, 2, 0, 0.769, 0.899],
      [436, 165, 146, 6, 0, 0.776, 1.017],
      [445, 151, 122, 5, 0, 0.771, 0.846],
    ],
    (p) => {
      p[1] += 0.083 * p[0];
      return p;
    },
  );
  buckle(r, hips, 27, 420, 152, 29, 15);
  r.loft(
    chest,
    0x1d666a,
    TEXTILE,
    [
      [596, 124, 126, 15, 0, 0.821, 0.733],
      [627, 164, 143, 15, 0, 0.82, 0.903],
      [686, 185, 152, 17, 0, 0.861, 1],
      [705, 164, 129, 16, 0, 0.799, 1.08],
      [745, 131, 115, 11, 0, 0.828, 0.972],
      [759, 85, 84, 13, 0, 0.849, 0.812],
    ],
    (p, u, v, t) => {
      p[1] += 39 * u * (1 - t) - 43 * Math.max(0, v) ** 4 * (1 - t);
      return p;
    },
    26,
    2,
  );
  const strap = 0x633421;
  r.stroke(
    chest,
    strap,
    LEATHER,
    [
      [-171, 383, 51, 13, 4],
      [-143, 437, 105, 21, 8],
      [-92, 471, 153, 21, 8],
      [-39, 532, 177, 21, 8],
      [11, 584, 177, 21, 8],
      [61, 639, 180, 21, 8],
      [107, 686, 163, 21, 8],
      [132, 726, 91, 21, 9],
      [139, 736, 22, 21, 9],
      [125, 722, -86, 21, 9],
      [98, 690, -130, 21, 8],
      [37, 634, -149, 21, 8],
      [-47, 541, -147, 21, 8],
      [-118, 460, -97, 21, 8],
      [-151, 382, -69, 19, 6],
    ],
    [0, 0, 1],
    undefined,
    10,
    3,
    0.563,
  );
  stud(r, chest, 0xffae35, 19, 593, 188, 14);
  const pack = r.bone('Satchel', hips, -143, 431, -64);
  r.loft(pack, 0x99471f, LEATHER, [
    [262, 44, 76, -37, -139, 0.601, 0.683],
    [281, 66, 109, -41, -143, 0.61, 0.951],
    [391, 62, 112, -41, -156, 0.603, 1],
    [410, 48, 104, -41, -156, 0.71, 0.805],
    [411, 8, 6, -36, -153, 0.712, 0.731],
  ]);
  r.loft(pack, 0xbf662c, LEATHER, [
    [337, 43, 83, -41, -172, 0.61, 0.642],
    [344, 61, 118, -43, -172, 0.577, 0.947],
    [405, 61, 118, -47, -151, 0.613, 1.017],
    [414, 37, 79, -41, -149, 0.643, 0.947],
    [419, 1, 1, -35, -153, 0.673, 0.89],
  ]);
  stud(r, pack, 0xffae35, -232, 358, -42, 13);
}

// Cross sections for the four dresses. Poppy's carries the weight low in
// the hips, Viola's is split by a waist sash, June's flows down to the
// boots, Kit's is shorter with an asymmetric flared hem.
const cuts = {
  drill: {
    waist: 493,
    radius: 100,
    shoulders: 142,
    ease: 114,
    skirt: 201,
    hem: 194,
    shade: 0x11666c,
    trim: 0xffc24b,
  },
  works: {
    waist: 463,
    radius: 145,
    shoulders: 169,
    ease: 153,
    skirt: 231,
    hem: 173,
    shade: 0x21324b,
    trim: 0xcd3925,
  },
  june: {
    waist: 511,
    radius: 92,
    shoulders: 132,
    ease: 102,
    skirt: 207,
    hem: 137,
    shade: 0x314586,
    trim: 0xfcc661,
  },
  kit: {
    waist: 478,
    radius: 111,
    shoulders: 133,
    ease: 113,
    skirt: 181,
    hem: 228,
    shade: 0x9c2923,
    trim: 0xffeab9,
  },
};
export function dress(r, who, parts) {
  const { chest, hips, flap, drape } = parts;
  const { id, shoulder: y, hip, sash } = who;
  const { waist: w, radius: h, shoulders: b, ease: d, skirt: a, hem, shade, trim } = cuts[id];
  const baker = id === 'works',
    long = id === 'june',
    farm = id === 'drill';
  const bodice = baker ? who.shirt : who.skirt;
  neck(r, who, parts, baker ? 66 : 51);
  const top = [
    [w - 32, h * 0.91, h * 0.791, 3, 0, 0.846, 0.714],
    [w - 4, h, h * 0.901, 1, 0, 0.84, 0.913],
    [w + 28, h * 0.984, h * 0.879, 2, 0, 0.858, 0.991],
    [w + 64, h * 1.061, h * 0.933, 6, 0, 0.864, 1],
    [y - 79, b * 0.945, d, 11, 0, 0.929, 1],
    [y - 41, b, d, 11, 0, 0.919, 1.02],
    [y - 8, b * 0.957, d * 0.863, 3, 0, 0.91, 0.977],
    [y + 31, b * 0.883, d * 0.76, 0, 0, 0.873, 1],
    [y + 52, b * 0.541, d * 0.592, 0, 0, 0.817, 0.957],
    [y + 58, b * 0.387, d * 0.42, 0, 0, 0.922, 0.823],
  ];
  r.loft(
    chest,
    bodice,
    TEXTILE,
    top,
    (p) => {
      p[4] = blend(hips, chest, smooth(w - 56, w + 37, p[1]));
      return p;
    },
    27,
    2,
  );
  const panel = fitted(top);
  if (long) {
    // A wrap dress with a diagonal lapel and a clasp high on the left.
    r.patch(chest, 0x2a4b97, TEXTILE, 19, 25, (u, v) => {
      const x = mix(-65, 78, v) + u * mix(118, 56, v) * (1 - 0.5 * v);
      const m = mix(w + 14, y + 45, v) - u * v * 37;
      return [x, m, panel(x, m) + 6, 0.91 + 0.12 * v];
    });
    for (const s of both) {
      const start = s === 1 ? w + 8 : w + 93;
      const seam = Array.from({ length: 9 }, (_, j) => {
        const v = j / 8;
        const m = mix(start, y + 42, v);
        const x = s * (mix(s === 1 ? -61 : 6, 64, v) + 14 * Math.sin(v * Math.PI));
        return [x, m, panel(x, m) + 7, v * 6 + 4, 4];
      });
      r.stroke(chest, s > 0 ? 0xf6b534 : 0x417cce, TEXTILE, seam);
    }
    stud(r, chest, 0xffce56, 53, y - 38, panel(53, y - 38) + 14, 16);
    stud(r, chest, 0x23b6c1, 53, y - 38, panel(53, y - 38) + 21, 9);
  } else if (id === 'kit') {
    // Soft cream sailor collar, buttoned to the red tunic.
    for (const s of both) {
      r.patch(
        chest,
        who.shirt,
        TEXTILE,
        10,
        17,
        (u, v) => {
          const x = s * (v * (49 + 51 * u) - 8 + u * 32);
          const m = y - 62 + v * 99 + u * (27 - v * 63);
          return [x, m, panel(x, m) + 8 + 5 * Math.sin(u * Math.PI), 1 - 0.17 * u * u];
        },
        false,
        s < 0,
      );
    }
    for (const m of [y - 82, y - 124]) stud(r, chest, 0xffbe26, 0, m, panel(0, m) + 6, 10);
  } else if (farm) {
    // Underblouse showing between the two shaped lapels.
    r.patch(chest, who.shirt, TEXTILE, 18, 14, (u, v) => {
      const x = (2 * u - 1) * (2 + v * 77);
      const offset = 111;
      const m = y - offset + v * (offset + 54) - u * (1 - u) * v ** 4 * 77;
      return [x, m, panel(x, m) + 6 + 0.7 * Math.cos(24 * u), 0.836 + 0.15 * v + 0.044 * Math.cos(19 * u)];
    });
    for (const s of both) {
      const path = Array.from({ length: 8 }, (_, i) => {
        const v = i / 7;
        const x = s * (3 + v * 80);
        const m = y - 119 + v * 163;
        return [x, m, panel(x, m) + 6, v * 9 + 4, v * 5 + 3];
      });
      r.stroke(chest, 0x1ba097, TEXTILE, path);
    }
    stud(r, chest, 0xffbd29, 0, y - 106, d + 17, 10);
  } else {
    for (const s of both) {
      r.stroke(
        chest,
        0xffecbf,
        TEXTILE,
        [
          [s * 91, 592, 147, 11, 7],
          [s * 97, 637, 152, 19, 8],
          [s * 93, 686, 116, 19, 9],
          [s * 81, 709, 87, 18, 9],
          [s * 72, 724, 34, 16, 8],
          [s * 72, 724, -19, 16, 7],
          [s * 81, 715, -74, 18, 8],
          [s * 94, 677, -126, 19, 8],
          [s * 81, 592, -149, 19, 7],
          [s * 68, 523, -141, 19, 9],
          [s * 69, 468, -122, 19, 8],
        ].map(([x, m, z, w, h]) => [x, m, z, h, w]),
        [1, 0, 0],
        undefined,
        12,
        3,
        0.639,
      );
    }
    r.patch(chest, 0xffe7bb, TEXTILE, 22, 16, (u, v) => {
      const x = (2 * u - 1) * (128 - v * 18),
        m = mix(w - 6, y - 36, v) - 11 * Math.cos(7 * u) * v;
      return [x, m, panel(x, m) + 11, 1, blend(hips, chest, smooth(w - 56, w + 37, m))];
    });
    for (const s of both) stud(r, chest, 0xffaa25, s * 91, y - 57, 155, 12);
  }
  const skirt = [
    [hem - 4, a * 0.88, 182, 7],
    [hem + 3, a * 0.984, 197, 7],
    [hem + 13, a, 205, 7],
    [hem + 68, a * 0.942, 189, 7],
    [(hem + w) * 0.5, a * 0.849, 164, 0],
    [w - 68, h * 1.219, h * 1.107 + 14, -7],
    [w - 31, h * 1.097, h * 0.957 + 8, 0],
    [w + 4, h * 0.98, h * 0.84, 0],
  ];
  function cloth(angle, v, thickness = 0) {
    const [y, w, h, z] = section(skirt, mix(hem - 4, skirt.at(-1)[0], v));
    const q = Math.sin(angle),
      front = Math.cos(angle);
    const roll = angle * 8 + 0.57 * v;
    const fade = (1 - v) ** 1.66;
    const flounce = fade * (Math.cos(roll) * 0.044 + 0.011 * Math.sin(3 * roll + 0.37));
    const radius = 1 + flounce;
    const x = (w * radius + thickness) * power(q, 0.931);
    const depth = (h * radius + thickness) * power(front, 0.878) + 9 * fade * front;
    const e = spot(v - 0.018, 0, 0.021, 2);
    const light = 0.959 + flounce * 1.921 - 0.217 * e - 0.176 * smooth(0.798, 0.99, v);
    const rise = (long ? 16 : 11) * Math.sin(angle * 4 + 0.86) + 11 * front + q * (farm ? 17 : 6);
    const f = smooth(hip + 14, hip - 101, y);
    const tug = (0.35 + 0.65 * smooth(-0.26, 0.71, front)) * smooth(0, 0.49, Math.abs(q));
    const driver = drape[q >= 0 ? 1 : 0];
    // Keep the centre seam attached to the hem bone on both sides.
    const join = y > hip ? blend(hips, chest, smooth(hip + 8, w + 51, y)) : [hips, flap, f, driver, tug];
    return [x, y + fade * rise, z + depth, light, join];
  }
  r.patch(hips, who.skirt, TEXTILE, 36, 24, (u, v) => cloth(TAU * u, v), true);
  for (const [v, color, height] of [
    [0.032, shade, 0.038],
    [0.072, trim, 0.024],
  ]) {
    r.patch(hips, color, TEXTILE, 36, 3, (u, t) => cloth(u * TAU, v + t * height, 3.44), true);
  }
  if (baker) {
    r.patch(hips, 0xffebc9, TEXTILE, 24, 22, (u, t) => {
      const v = mix(0.139 + 0.077 * (2 * u - 1) ** 4, 1, t);
      return cloth((2 * u - 1) * mix(1.227, 0.969, t), v, 13);
    });
  }
  const beltSize = baker ? 28 : 21;
  const beltWidth = h * 1.127,
    beltDepth = h * 1.031;
  r.loft(
    hips,
    baker ? 0xf7ce9f : sash,
    TEXTILE,
    [
      [w - beltSize - 2, h, h * 0.9, 0, 0, 0.857, 0.671],
      [w - beltSize, beltWidth, beltDepth, 0, 0, 0.837, 0.894],
      [w + 1, beltWidth * 1.023, beltDepth * 1.023, 2, 0, 0.898, 1.02],
      [w + beltSize, beltWidth, beltDepth, 3, 0, 0.894, 1],
      [w + beltSize + 3, h * 0.93, h * 0.83, 3, 0, 0.876, 0.843],
    ],
    (p, u) => {
      p[1] += u * (long ? 17 : -11);
      p[4] = blend(hips, chest, smooth(hip + 12, w + 63, p[1]));
      return p;
    },
    24,
    2,
  );
  if (farm || long) {
    const k = r.bone('Sash', hips, -h, w, 42);
    for (const s of both) {
      r.stroke(
        k,
        sash,
        TEXTILE,
        [
          [-h + 15, w + 7, 45, 9, 6],
          [-h - 8, w - 18, 36, 24, 18],
          [-h - 27, w - 59, 36 + s * 18, 23, 14],
          [-h - 51, w - 108, 24 + s * 52, 26, 13],
          [-h - 68, w - 146 + s * 26, 30 + s * 65, 16, 8],
          [-h - 69, w - 148 + s * 26, 30 + s * 65, 0.4, 0.4],
        ],
        [1, 0, 0],
        undefined,
        10,
        2,
        0.676,
      );
    }
  }
}
