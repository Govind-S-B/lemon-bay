import { TAU, mix, smooth } from '../../scenery/core.js';
import { HAIR, LEATHER, TEXTILE, GOLD, cream, trim } from '../objects/kit.js';
import { rig, both, blend, section, spline, power } from './surface.js';
import { actorDetail } from './movement.js';

const coat = 0xc66435,
  mane = 0x44202a,
  ink = 0x24131c;
const stride = 1.05;
const hip = 824,
  ankle = 120;

// Clasp centres in the same thousandths of a tile as the skin. The coach
// uses the exposed side of each clasp for the shaft pin and the rein.
export const collar = [354, 852, 344],
  girth = [341, 968, 11];

// Like the residents, the horse faces +Z. Sections run along the back
// from the dock to the breast, with the taller rump just behind the saddle.
const barrel = [
  [-680, 0.1, 0.1, 843, 0, 0.66, 0.79],
  [-673, 121, 129, 843, 0, 0.6, 0.85],
  [-641, 222, 207, 850, 0, 0.57, 0.91],
  [-611, 258, 240, 851, 0, 0.56, 0.95],
  [-568, 284, 265, 851, 0, 0.56, 0.99],
  [-506, 299, 280, 852, 0, 0.56, 1.02],
  [-430, 305, 285, 853, 0, 0.57, 1.03],
  [-253, 292, 264, 849, 0, 0.58, 0.99],
  [-100, 283, 270, 824, 0, 0.59, 0.96],
  [131, 295, 292, 822, 0, 0.56, 1],
  [238, 304, 294, 834, 0, 0.58, 1],
];

function trunk(r, body, neck) {
  // Tip the rings upwards over the shoulder. Their upper edges run
  // along the crest and their lower edges turn under the throat.
  const rows = barrel.slice(0, -1).map(([z, w, h, y, , n, k]) => [w, z, y + h, z, y - h, n, k]);
  rows.push(
    [304, 172, 1126, 350, 529, 0.57, 1],
    [309, 188, 1139, 523, 575, 0.57, 1.02],
    [301, 203, 1164, 624, 679, 0.56, 1.03],
    [283, 226, 1195, 661, 808, 0.54, 1.03],
    [254, 256, 1231, 676, 954, 0.53, 1.025],
    [219, 291, 1287, 682, 1089, 0.54, 1.02],
    [178, 353, 1381, 692, 1214, 0.555, 1.025],
    [157, 422, 1475, 723, 1327, 0.57, 0.995],
    [132, 487, 1530, 755, 1427, 0.62, 0.87],
    [78, 547, 1554, 702, 1493, 0.63, 0.76],
    [1, 632, 1540, 634, 1538, 0.65, 0.71],
  );
  r.patch(
    body,
    coat,
    0,
    32,
    rows.length - 1,
    (u, _v, _i, j) => {
      const [w, top, high, bottom, low, n, k] = rows[j];
      const up = power(Math.cos(TAU * u), n),
        across = power(Math.sin(TAU * u), n);
      const f = 0.5 + 0.5 * up;
      const y = mix(low, high, f);
      const z = mix(bottom, top, f);
      const shade = k * (0.941 + 0.101 * up * Math.min(w / 168, 1));
      return [w * across, y, z, shade, blend(body, neck, smooth(916, 1217, y) * smooth(150, 296, z))];
    },
    true,
    true,
  );
}

// One skin spans the knee and the pastern. The front knee folds
// forwards and the hock folds back, with more weight over the haunches.
function leg(r, body, side, front) {
  const fore = front === 1,
    x = side * 172,
    z = fore ? 388 : -410;
  const knee = fore ? 458 : 444;
  const thigh = r.bone(fore ? 'Shoulder' : 'Haunch', body, x, hip, z);
  const shin = r.bone(fore ? 'Knee' : 'Hock', thigh, x, knee, z);
  const foot = r.bone('Hoof', shin, x, ankle, z);
  const top = fore ? 145 : 180;
  const rows = [
    [74, 66, 68, 2, 0.69],
    [124, 83, 85, 0, 0.85],
    [162, 82, 81, -3, 1],
    [222, 71, 71, -3, 1.04],
    [259, 68, 66, -2, 1.03],
    [266, 68, 66, -2, 1.03],
    [361, 72, 71, fore ? 0 : -16, 0.94],
    [knee - 23, 81, 84, fore ? 3 : -26, 0.95],
    [knee + 18, 87, 90, fore ? 4 : -27, 0.99],
    [538, 93, 104, fore ? -4 : 1, 1],
    [635, fore ? 110 : 130, top - 6, fore ? -12 : 18, 0.99],
    [744, fore ? 117 : 137, top - 10, 0, 0.97],
    [867, fore ? 102 : 103, top - 50, -8, 0.97],
    [932, 70, 95, 0, 0.9],
    [981, 1, 2, 0, 0.85],
  ];
  const sock = fore ? 0 : -16;
  r.loft(
    thigh,
    coat,
    0,
    rows.map(([y, w, d, o, k]) => [y, w, d, z + o, x, 0.57, k]),
    (p, u, v) => {
      const h = p[1];
      if (h < 242) p[4] = blend(foot, shin, smooth(84, 178, h));
      else if (h < 555) p[4] = blend(shin, thigh, smooth(knee - 71, knee + 67, h));
      else p[4] = blend(thigh, body, smooth(604, 830, h));
      // Roll the top of the leg in beneath the barrel.
      p[0] -= side * (fore ? 43 : 58) * smooth(490, 724, h);
      if (h < 350) p[1] += smooth(150, 230, h) * (sock + v * 6 + u * side * 4);
      if (h < 263) p[3] = [1.23 * p[3], 2.26 * p[3], 3.44 * p[3]];
      else p[3] *= 0.71 + 0.29 * smooth(272, 610, h);
      return p;
    },
    16,
    1,
  );
  r.loft(
    foot,
    0x392330,
    LEATHER,
    [
      [0, 0.1, 0.1, 23, 0.55],
      [1, 91, 106, 23, 0.67],
      [11, 103, 120, 23, 0.81],
      [32, 103, 120, 22, 0.97],
      [104, 91, 97, 9, 1.14],
      [126, 85, 89, 3, 1],
      [132, 66, 69, 1, 0.77],
    ].map(([y, w, d, o, k]) => [y, w, d, z + o, x, 0.5, k]),
    undefined,
    16,
    1,
  );
  // Solve for the centre of the pastern. A planted hoof travels back
  // exactly one unit per unit of road, then comes forward in a lifted arc.
  const a = (hip - knee) / 1000,
    b = (knee - ankle) / 1000;
  return (phase, moving, y) => {
    const u = (phase + (side === front ? 0.5 : 0)) % 1;
    const lift = Math.max(0, Math.sin(TAU * (u - 0.5)));
    const sweep = u < 0.5 ? 0.25 - u : 0.5 * smooth(0.5, 1, u) - 0.25;
    const dz = mix(side * 0.052 + front * 0.008, stride * sweep, moving);
    const dy = y - ankle / 1000 - 0.146 * lift * moving;
    // Stop just shy of full extension to keep acos defined.
    const d = Math.min(a + b - 0.00001, Math.hypot(dz, dy));
    const bend = Math.acos((a * a + d * d - b * b) / (2 * a * d));
    const angle = -Math.atan2(dz, dy) - front * bend;
    const fold = front * (bend + Math.asin((a / b) * Math.sin(bend)));
    r.bones[thigh].rotation.x = angle;
    r.bones[shin].rotation.x = fold;
    r.bones[foot].rotation.x = -angle - fold + moving * lift * 0.36;
  };
}

// In head space, d is distance down the face and h is height above its
// centre line. The forehead and muzzle are two colours on one skin.
const brow = [
  [-196, 2, 2, -3, 0, 0.6, 0.83],
  [-182, 132, 121, -4, 0, 0.58, 0.88],
  [-126, 209, 210, -9, 0, 0.57, 0.98],
  [-48, 239, 238, -11, 0, 0.55, 1],
  [63, 245, 241, -16, 0, 0.56, 1.05],
  [166, 234, 229, -15, 0, 0.54, 1.06],
  [238, 205, 193, -3, 0, 0.54, 1.03],
  [336, 175, 158, 11, 0, 0.55, 1.02],
  [409, 174, 145, 14, 0, 0.56, 0.97],
  [414, 175, 146, 14, 0, 0.56, 0.99],
  [454, 187, 155, 12, 0, 0.57, 1.04],
  [538, 188, 152, 8, 0, 0.56, 1.01],
  [591, 169, 135, 9, 0, 0.55, 0.97],
  [614, 126, 99, 12, 0, 0.59, 0.95],
  [622, 0.1, 0.1, 10, 0, 0.64, 0.94],
];
const slope = 0.51,
  sn = Math.sin(slope),
  cs = Math.cos(slope);
function face([x, d, h, k, b]) {
  return [x, 1450 + cs * h - sn * d, 705 + sn * h + cs * d, k, b];
}
function bridge(x, d) {
  const [, w, a, c, , n] = section(brow, d);
  return c + a * Math.max(0, 1 - Math.abs(x / w) ** (2 / n)) ** (n / 2);
}
function cheek(d, h) {
  const [, w, a, c, , n] = section(brow, d);
  return w * Math.max(0, 1 - Math.abs((h - c) / a) ** (2 / n)) ** (n / 2);
}
function headShape(r, head) {
  r.loft(
    head,
    coat,
    0,
    brow,
    (p) => {
      const k = p[3] * (0.95 + (0.095 * p[2]) / 211);
      p[3] = p[1] > 412 ? [k * 1.28, k * 2.1, k * 2.62] : k;
      return face(p);
    },
    32,
    2,
    true,
  );
  // A flat blaze tapers down the bridge and meets the cream muzzle.
  const blaze = [
    [17, 2],
    [77, 63],
    [143, 72],
    [214, 56],
    [302, 37],
    [368, 35],
    [420, 51],
  ];
  r.patch(
    head,
    cream,
    0,
    4,
    12,
    (u, v) => {
      const [d, w] = spline(blaze, v * (blaze.length - 1));
      const x = (2 * u - 1) * w + 7 * Math.sin(6 * v);
      return face([x, d, bridge(x, d) + 3, 1, head]);
    },
    false,
    true,
  );
  // The villagers' vertical ink marks sit on the two angled cheeks.
  // Squashing them about eye level closes both lids with one bone.
  const [, eyeY, eyeZ] = face([0, 220, 94]);
  const eyes = r.bone('Blink', head, 0, eyeY, eyeZ);
  const ears = [];
  for (const s of both) {
    const ear = r.bone('Ear', head, s * 152, 1610, 626);
    ears.push(r.bones[ear]);
    r.loft(
      ear,
      coat,
      0,
      [
        [1561, 36, 52, 632, s * 140, 0.62, 0.68],
        [1617, 62, 63, 626, s * 156, 0.61, 0.87],
        [1706, 63, 49, 619, s * 181, 0.57, 1.09],
        [1784, 39, 30, 623, s * 203, 0.6, 1.09],
        [1811, 21, 18, 631, s * 210, 0.64, 1],
        [1820, 1, 1, 634, s * 211, 0.64, 0.93],
      ],
      (p, u, v, t) => {
        if (v > 0.6 && t > 0.26 && t < 0.77) {
          p[3] = [0.62, 0.47, 0.6];
          p[2] -= 19 * v;
        }
        p[2] += s * 10 * u * smooth(0.97, 0.6, t);
        return p;
      },
      16,
      2,
    );
    r.loft(
      eyes,
      ink,
      0,
      [
        [-61, 0.1, 0.1],
        [-56, 15, 6],
        [-46, 23, 9],
        [-36, 25, 10],
        [36, 25, 10],
        [46, 23, 9],
        [56, 15, 6],
        [61, 0.1, 0.1],
      ],
      ([u, y, v]) => {
        const offset = u * (0.932 - 0.001 * y);
        const d = 220 - sn * y + cs * offset;
        const h = 94 + cs * y + sn * offset;
        const x = cheek(d, h);
        return face([s * (x + v + 3), d, h, 0.81, eyes]);
      },
      12,
      2,
      s > 0,
    );
    r.loft(
      head,
      0x50242a,
      0,
      [
        [-26, 0.1, 0.1],
        [-19, 19, 6],
        [0, 26, 9],
        [19, 19, 6],
        [26, 0.1, 0.1],
      ],
      ([u, y, v]) => {
        const x = s * 121 + u + s * y * 0.22,
          d = 575 + y;
        return face([x, d, bridge(x, d) + 5 + v, 1, head]);
      },
      10,
      2,
      true,
    );
  }
  return (t) => {
    const shut = smooth(0.991, 1, Math.cos(t * 1.46 - 2.89));
    r.bones[eyes].scale.y = 1 - 0.87 * shut;
    r.bones[eyes].scale.z = 1 + 0.23 * shut;
    for (let i = 0; i < ears.length; i++) {
      const ear = ears[i];
      const flick = smooth(0.82, 1, Math.cos(t * 2.5 - i * 3));
      ear.rotation.x = 0.08 - 0.24 * flick + 0.063 * Math.sin(t * 3.9 + i);
      ear.rotation.y = both[i] * (0.38 + 0.29 * flick);
      ear.rotation.z = both[i] * (0.062 - 0.136 * flick);
    }
  };
}

function hair(r, body, neck, head, tail) {
  r.stroke(
    tail,
    mane,
    HAIR,
    [
      [0, 971, -578, 26, 27],
      [0, 985, -675, 91, 87],
      [0, 924, -785, 112, 99],
      [0, 775, -842, 122, 107],
      [10, 582, -852, 122, 95],
      [32, 416, -882, 106, 80],
      [51, 333, -928, 65, 44],
      [73, 298, -966, 2, 2],
    ],
    [0, 0, -1],
    undefined,
    16,
    2,
    0.52,
  );
  r.stroke(
    tail,
    0x552530,
    HAIR,
    [
      [-18, 974, -676, 4, 4],
      [-29, 941, -796, 63, 86],
      [-49, 794, -891, 74, 78],
      [-54, 654, -911, 77, 74],
      [-83, 520, -928, 69, 55],
      [-106, 429, -970, 26, 32],
      [-107, 409, -990, 1, 1],
    ],
    [0, 0, -1],
    undefined,
    12,
    2,
    0.6,
  );
  const crest = (p) => {
    p[4] =
      p[1] < 1210 ? blend(body, neck, smooth(882, 1190, p[1])) : blend(neck, head, smooth(1370, 1608, p[1]));
    return p;
  };
  r.stroke(
    neck,
    mane,
    HAIR,
    [
      [0, 1038, 263, 41, 43],
      [0, 1140, 279, 105, 88],
      [0, 1330, 337, 132, 107],
      [0, 1511, 431, 135, 119],
      [0, 1613, 543, 121, 95],
      [0, 1642, 683, 76, 69],
      [0, 1632, 738, 2, 2],
    ],
    [1, 0, 0],
    crest,
    16,
    2,
    0.54,
  );
  // Broad locks combed to one side. The tips lift clear of the withers.
  r.stroke(
    neck,
    0x562630,
    HAIR,
    [
      [6, 1520, 471, 31, 47],
      [26, 1461, 322, 99, 82],
      [46, 1353, 243, 97, 79],
      [64, 1220, 195, 75, 67],
      [90, 1105, 115, 5, 6],
    ],
    [1, 0, 0],
    crest,
    14,
    2,
    0.57,
  );
  r.stroke(
    neck,
    mane,
    HAIR,
    [
      [0, 1621, 598, 51, 64],
      [21, 1624, 473, 111, 97],
      [47, 1549, 347, 112, 92],
      [79, 1440, 288, 84, 87],
      [125, 1342, 225, 14, 16],
      [132, 1335, 214, 1, 1],
    ],
    [1, 0, 0],
    crest,
    14,
    2,
    0.56,
  );
  r.stroke(
    head,
    mane,
    HAIR,
    [
      [-51, 1607, 612, 48, 42],
      [-54, 1686, 726, 103, 72],
      [12, 1673, 830, 97, 66],
      [96, 1624, 903, 65, 50],
      [164, 1558, 929, 2, 2],
    ],
    [0, 1, 1],
    undefined,
    16,
    3,
    0.57,
  );
  r.stroke(
    head,
    0x552530,
    HAIR,
    [
      [-48, 1641, 677, 17, 15],
      [-97, 1660, 766, 71, 57],
      [-114, 1632, 848, 65, 45],
      [-104, 1581, 915, 39, 29],
      [-72, 1543, 944, 2, 2],
    ],
    [0, 1, 1],
    undefined,
    12,
    3,
    0.59,
  );
}
// A band copies the cross sections beneath it. Roll both edges in
// to keep the leather snug even as the width changes along the bridge.
const leather = 0x50272a,
  spruce = 0x17796c;
function band(r, b, rows, frame, mid, width, lift) {
  const edge = [
    [-1, -6, 0.72],
    [-1, 5, 0.85],
    [-0.79, 11, 1],
    [0.79, 11, 1],
    [1, 5, 0.85],
    [1, -6, 0.72],
  ];
  r.loft(
    b,
    leather,
    LEATHER,
    edge.map(([f, k, shade]) => {
      const z = mid + (f * width) / 2;
      const [, w, h, y, , n] = section(rows, z);
      return [z, w + lift + k, h + 0.61 * lift + k, y + 0.45 * lift, 0, n, shade];
    }),
    frame,
    32,
    1,
    true,
  );
}
// Eight corners survive on the map even after the renderer skips
// two samples in three. Four would turn the buckles into diamonds.
function clasp(r, b, side, x, y, z, size) {
  r.loft(
    b,
    trim,
    GOLD,
    [
      [-0.45, 0.94, 1, 0.81],
      [0.2, 0.94, 1, 1],
      [0.37, 0.73, 0.77, 1.08],
      [0.37, 0, 0, 1.06],
    ].map(([t, w, h, k]) => [t * size, w * size, h * size, 0, 0, 0.54, k]),
    ([u, v, l, k]) => [side * (x + v), y + u, z + l, k, b],
    24,
    1,
    side > 0,
  );
}

function bridle(r, head) {
  band(r, head, brow, face, 388, 54, 4);
  for (const s of both) {
    r.stroke(
      head,
      leather,
      LEATHER,
      [
        [0, -124, 162, 17, 8],
        [0, -102, 110, 19, 9],
        [0, -59, 43, 22, 10],
        [0, -19, -49, 22, 10],
        [0, 32, -75, 23, 10],
        [0, 166, -58, 22, 10],
        [0, 260, -45, 20, 10],
        [0, 390, -24, 20, 10],
      ],
      [1, 0, 0],
      ([u, d, h]) => {
        const x = cheek(d, h);
        return face([s * (x + 7 - 16 * smooth(99, 154, h)) - u, d, h, 1, head]);
      },
      10,
      2,
      0.49,
    );
    const [, y, z] = face([0, 32, -75]);
    clasp(r, head, s, 260, y, z, 38);
  }
}

function harness(r, body) {
  // A folded saddle cloth with a wide gold binding.
  function blanket(c, pad, border) {
    r.loft(
      body,
      c,
      TEXTILE,
      [
        [-0.411 + border, 0.82, 0.82, 0.68],
        [-0.376 + border, 1.016, 0.97, 0.81],
        [-0.324 + border, 1.058, 1, 0.95],
        [0.064, 1.061, 1, 1],
        [0.51, 1.014, 1, 1.03],
        [0.83, 0.87, 1, 0.98],
        [1.02, 0.572, 0.99, 1.04],
        [1.09, 0.312, 0.976, 1],
        [1.11, 0.001, 0.84, 1],
      ].map(([f, a, d, k]) => [f, 303 * a, (216 - border * 249) * d, -124, 0, 0.37, k]),
      ([x, f, z, k]) => {
        const [, w, h, y] = section(barrel, z);
        return [Math.abs(x) < 1 ? 0 : (x * (w + pad)) / 303, y + f * (h + pad), z, k, body];
      },
      32,
      1,
    );
  }
  blanket(0xfbb345, 5, 0);
  blanket(spruce, 16, 0.097);
  band(
    r,
    body,
    barrel,
    ([x, z, y, k, b]) => [x * (1 - 0.1 * smooth(828, 670, y) - 0.014 * smooth(992, 1087, y)), y, z, k, b],
    11,
    94,
    39,
  );
  r.stroke(
    body,
    leather,
    LEATHER,
    [
      [-1, 1102, 138, 18, 26],
      [-215, 1066, 173, 25, 45],
      [-292, 952, 266, 29, 52],
      [-310, 865, 366, 31, 56],
      [-289, 819, 503, 31, 57],
      [-212, 796, 612, 31, 59],
      [0, 781, 668, 34, 62],
      [212, 796, 612, 31, 59],
      [289, 819, 503, 31, 57],
      [310, 865, 366, 31, 56],
      [292, 952, 266, 29, 52],
      [215, 1066, 173, 25, 45],
      [1, 1102, 138, 18, 26],
    ],
    [0, 1, 0],
    undefined,
    24,
    2,
    0.54,
  );
  for (const s of both) {
    r.stroke(
      body,
      leather,
      LEATHER,
      [
        [s * 316, 833, 11, 8, 24],
        [s * 332, 833, 60, 12, 29],
        [s * 322, 839, 177, 12, 29],
        [s * 330, 852, 344, 14, 29],
      ],
      [0, 1, 0],
      undefined,
      8,
      2,
      0.45,
    );
    clasp(r, body, s, ...collar, 63);
    clasp(r, body, s, ...girth, 43);
  }
}

export function horse(root, material) {
  const r = rig(root, material);
  const body = r.bone('Barrel', null, 0, hip, 0);
  const neck = r.bone('Withers', body, 0, 974, 360);
  const head = r.bone('Poll', neck, 0, 1450, 705);
  const tail = r.bone('Dock', body, 0, 968, -600);
  trunk(r, body, neck);
  const legs = both.flatMap((s) => both.map((f) => leg(r, body, s, f)));
  const look = headShape(r, head);
  hair(r, body, neck, head, tail);
  harness(r, body);
  bridle(r, head);
  const skin = r.finish('Chestnut');
  // Use the visitors' unbaked lighting. The bounds include the nose
  // when lowered and the tail at the far end of its swing.
  skin.geometry.userData.skySlot = 16;
  skin.onBeforeRender = actorDetail;
  skin.boundingSphere.center.set(0, 0.91, 0.16);
  skin.boundingSphere.radius = 1.62;
  return (t, distance, moving, turn = 0) => {
    const phase = distance / stride,
      beat = TAU * phase;
    const breath = Math.sin(t * 2.514);
    const y = mix(0.814 + breath * 0.003, 0.788 - 0.02 * Math.cos(2 * beat), moving);
    r.bones[body].position.y = y;
    r.bones[neck].rotation.x = mix(
      0.044 * breath + 0.39 * smooth(0.68, 0.99, Math.sin(t * 0.76)),
      0.051 * Math.sin(beat * 2),
      moving,
    );
    r.bones[neck].rotation.y = 0.186 * Math.sin(t * 1.374) * (1 - moving) + turn * 0.62;
    r.bones[head].rotation.y = 0.38 * turn;
    r.bones[head].rotation.x = 0.047 * Math.sin(t * 3.14) + 0.028 * moving * Math.cos(beat);
    r.bones[tail].rotation.z = 0.112 * Math.sin(4.14 * t) + 0.228 * Math.sin(1.68 * t);
    r.bones[tail].rotation.x = -0.05 + moving * (0.112 + 0.079 * Math.sin(beat));
    for (const step of legs) step(phase, moving, y);
    look(t);
    return y - hip / 1000;
  };
}
