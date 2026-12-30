import { smooth, mix } from '../../scenery/core.js';
import { TEXTILE, LEATHER, SKIN, GOLD, GLOVE } from '../objects/kit.js';
import { blend } from './surface.js';

// The folds around the knee hide the change from thigh to shin. The
// trousers taper inside the turned cuff so it keeps a clean silhouette.
export function leg(r, who, hips, s) {
  const { hip, boot, stance, trouser, leg: f } = who;
  const x = s * stance,
    knee = (hip + boot) * 0.5;
  const thigh = r.bone('Thigh', hips, x, hip, 0);
  const shin = r.bone('Knee', thigh, x, knee, 0);
  const foot = r.bone('Boot', shin, x, boot, 0);
  const tall = who.role !== 'tower' && (who.id === 'june' || who.id === 'drill' || who.dress === 'raincoat');
  const top = knee - (tall ? 28 : who.id === 'mine' ? 63 : 48);
  const pants = [
    [top - 42, 42, 46, 1, 0.56],
    [top - 4, 59, 60, -1, 0.68],
    [top + 8, 66, 66, -2, 0.82],
    [mix(top, knee, 0.61), 72, 71, 1, 0.97],
    [knee + 1, 66, 65, 6, 0.92],
    [knee + 21, 70, 71, 6, 1],
    [hip - 64, 82, 85, 0, 0.98],
    [hip - 11, 87, 102, -4, 0.79],
    [hip + 37, 65, 79, -5, 0.55],
  ];
  r.loft(
    thigh,
    trouser,
    TEXTILE,
    pants.map(([y, w, d, z, k]) => [y, w * f, d * f, z, x, 0.742, k]),
    (p, u, v) => {
      const y = p[1];
      const up = smooth(knee + 31, hip - 11, y);
      p[4] = up > 0 ? blend(thigh, hips, up) : blend(shin, thigh, smooth(knee - 41, knee + 47, y));
      p[1] += s * u * 5 * Math.sin(0.038 * y) + 4 * v;
      p[0] -= s * up * 20;
      return p;
    },
    16,
    2,
  );
  const k = who.sole;
  const workBoot = who.role === 'factory' || (!who.role && (who.id === 'mine' || who.id === 'moss'));
  function boots(c, rows, fold = false) {
    r.loft(
      foot,
      c,
      LEATHER,
      rows.map(([y, w, d, z, l, n = 0.675]) => [y, w * k, d * k, k * z, x, n, l]),
      (p, u, v) => {
        const h = p[1];
        p[0] += s * (p[2] * 0.107 + u * v * k * 4.5);
        p[1] += fold ? 6.5 * s * u + 3 * v : Math.max(0, v) ** 3 * 9 * Math.max(0, 1 - h / 108);
        p[4] = blend(foot, shin, smooth(boot - 16, boot + 38, h));
        p[3] *= 0.96 + 0.066 * v;
        return p;
      },
      16,
      2,
    );
  }
  // Two-piece welt, curved toe box and a snug heel. The forefoot stays
  // on its own bone when the shin flexes over the toe.
  boots(0x351e22, [
    [1, 12, 22, 22, 0.58],
    [2, 54, 92, 32, 0.68],
    [6, 62, 101, 32, 0.86],
    [17, 62, 102, 32, 1],
    [20, 59, 99, 32, 0.84],
  ]);
  boots(who.shoe, [
    [16, 58, 97, 31, 0.79],
    [22, 61, 101, 33, 1.036],
    [36, 61, 100, 33, 1],
    [49, 59, 96, 32, 1.04],
    [60, 52, 79, 20, 1.075],
    [71, 49, 59, 5, 0.968, 0.78],
    [81, 49, 53, 0, 0.858, 0.8],
    [93, 52, 53, 0, 0.951, 0.79],
    [top - 27, 54, 55, -1, 0.948, 0.79],
    [top - 8, 56, 57, -1, 0.721, 0.8],
  ]);
  if (workBoot) {
    boots(
      who.hide,
      [
        [76, 46, 51, 2, 0.71],
        [79, 54, 58, 1, 0.903],
        [93, 56, 58, 0, 0.989],
        [96, 51, 53, 0, 0.771],
      ],
      true,
    );
  }
  boots(
    tall || who.id === 'kit' ? who.hide : who.shoe,
    [
      [top - 35, 53, 53, 0, 0.64],
      [top - 32, 63, 62, 0, 0.821],
      [top - 25, 64, 64, 0, 0.975],
      [top - 5, 67, 66, 0, 1.103],
      [top, 66, 65, 0, 1.116],
      [top + 1, 55, 55, 0, 0.742],
      [top - 5, 45, 46, 0, 0.536],
    ],
    true,
  );
  if (tall || who.id === 'moss') {
    // Little brass fastening on the outside of each boot.
    r.loft(
      shin,
      0xd88f3d,
      GOLD,
      [
        [-10, 1, 1],
        [-6, 7, 7],
        [4, 8, 8],
        [9, 1, 1],
      ],
      ([a, b, c]) => [x + s * (55 * k) + a, b + top - 13, 38 * k + c],
      8,
      1,
    );
  }
  return { thigh: r.bones[thigh], shin: r.bones[shin], foot: r.bones[foot], s };
}

export function arm(r, who, chest, s) {
  const { shoulder: y, spread, arm: length, reach, weight: f, skin, hand } = who;
  const x = s * spread,
    elbow = y - length,
    joint = elbow - reach;
  const upper = r.bone('Shoulder', chest, x, y, 0);
  const fore = r.bone('Elbow', upper, x, elbow, 0);
  const wrist = r.bone('Wrist', fore, x, joint, 0);
  const shape = (rows, m = f) =>
    rows.map(([height, w, h, across, z, n, shade]) => [
      height,
      m * w,
      m * h,
      m * z,
      x + s * m * across,
      n,
      shade,
    ]);
  const bridge = (p, u, v) => {
    const h = p[1];
    if (h < elbow - length * 0.38) p[4] = blend(wrist, fore, smooth(joint - 23 * f, joint + 48 * f, h));
    else if (h < y - 65 * f) p[4] = blend(fore, upper, smooth(elbow - 58 * f, elbow + 56 * f, h));
    else
      p[4] = blend(upper, chest, smooth(y - 44 * f, y + 73 * f, h) * smooth(64 * f, -52 * f, (p[0] - x) * s));
    p[3] *= 0.984 + 0.05 * s * u + 0.051 * v;
    return p;
  };
  const long = who.role === 'tower' || who.dress === 'raincoat' || who.dress === 'tweed';
  const bare = who.bare || who.dress;
  const handFinish = bare ? SKIN : GLOVE;
  const handColour = bare ? skin : who.glove;
  const low = elbow + length * (who.id === 'mine' || who.id === 'works' ? 0.062 : 0.138);
  if (long) {
    // The jacket closes over the elbow. A shirt cuff still shows between
    // the last sleeve fold and the wrist, even when the arm bends.
    r.loft(
      upper,
      who.coat,
      TEXTILE,
      shape([
        [joint + 18 * f, 61, 63, 0, 1, 0.78, 0.73],
        [joint + 21 * f, 74, 76, 0, 1, 0.76, 0.86],
        [joint + 43 * f, 76, 77, 0, 1, 0.76, 0.994],
        [joint + 87 * f, 72, 74, 0, 1, 0.77, 0.957],
        [elbow - 15 * f, 82, 83, 0, -7, 0.79, 0.93],
        [elbow + 13 * f, 84, 84, 0, -3, 0.8, 0.982],
        [low + 51 * f, 76, 78, 0, 0, 0.82, 0.78],
      ]),
      bridge,
      16,
      2,
    );
    r.loft(
      upper,
      who.role === 'tower' ? 0xfff4d9 : who.cuff,
      TEXTILE,
      shape([
        [joint - 3 * f, 48, 48, 0, 0, 0.77, 0.7],
        [joint, 62, 64, 0, 0, 0.78, 0.98],
        [joint + 29 * f, 64, 65, 0, 0, 0.79, 1],
        [joint + 31 * f, 51, 52, 0, 0, 0.78, 0.88],
      ]),
      bridge,
      16,
      2,
    );
  } else
    r.loft(
      upper,
      skin,
      SKIN,
      shape([
        [joint, 45, 49, 0, 1, 0.85, 0.78],
        [joint + 38 * f, 53, 56, 1, 1, 0.85, 0.945],
        [mix(joint, elbow, 0.64), 62, 66, 2, 0, 0.886, 1.013],
        [elbow - 17 * f, 62, 65, 1, -5, 0.856, 0.965],
        [elbow + 10 * f, 61, 63, 0, -2, 0.857, 0.93],
        [low + 10 * f, 65, 68, 0, 2, 0.84, 0.694],
        [low + 59 * f, 64, 65, 1, 1, 0.85, 0.653],
      ]),
      bridge,
      14,
      2,
    );
  r.loft(
    upper,
    long ? who.coat : who.shirt,
    TEXTILE,
    shape([
      [low + 6 * f, 78, 80, 0, 0, 0.809, 0.74],
      [low + 37 * f, 79, 81, 1, 0, 0.791, 0.845],
      [low + 65 * f, 89, 92, 1, 1, 0.787, 0.967],
      [y - 13 * f, 93, 96, -2, 1, 0.751, 1],
      [y + 32 * f, 86, 92, -6, 1, 0.764, 1],
      [y + 65 * f, 63, 76, -22, 2, 0.79, 1.048],
      [y + 79 * f, 35, 51, -31, 3, 0.847, 1.031],
      [y + 83 * f, 1, 1, -37, 3, 0.87, 0.961],
    ]),
    (p, u, v, t) => {
      p[1] += s * u * f * (15 - 35 * t) * (1 - t * t);
      return bridge(p, u, v);
    },
    16,
    2,
  );
  if (!long)
    r.loft(
      upper,
      who.cuff,
      TEXTILE,
      shape([
        [low - 5 * f, 61, 62, 0, 1, 0.76, 0.61],
        [low - 4 * f, 78, 80, 0, 1, 0.76, 0.787],
        [low + 3 * f, 86, 88, 0, 1, 0.748, 0.954],
        [low + 41 * f, 94, 96, 1, 1, 0.73, 1.04],
        [low + 49 * f, 90, 92, 1, 1, 0.749, 1.056],
        [low + 51 * f, 76, 78, 0, 1, 0.75, 0.83],
      ]),
      (p, u, v) => {
        p[1] += s * u * f * 7 - v * 4 * f;
        return bridge(p, u, v);
      },
      16,
      2,
    );

  // The bind pose is an open hand. The overlapping fingers
  // curl as a group. Stagger their tips to break up the silhouette.
  const fingers = r.bone('Fingers', wrist, x + s * hand * 15, joint - hand * 61, 0);
  const tips = r.bone('Finger tips', fingers, x + s * hand * 17, joint - hand * 96, 0);
  const thumb = r.bone('Thumb', wrist, x, joint - 19 * hand, hand * 32);
  const local = (rows) =>
    shape(
      rows.map(([h, ...rest]) => [joint + h * hand, ...rest]),
      hand,
    );
  r.loft(
    wrist,
    handColour,
    handFinish,
    local([
      [-78, 3, 3, 7, 2, 0.76, 0.85],
      [-74, 21, 43, 6, 2, 0.74, 0.94],
      [-58, 34, 55, 6, 3, 0.715, 1],
      [-32, 41, 55, 3, 2, 0.722, 1.039],
      [-6, 44, 49, 0, 1, 0.728, 0.94],
      [19, 47, 53, 0, 1, 0.756, 0.92],
      [bare ? 26 : 42, 49, 54, 0, 1, 0.782, 0.97],
    ]),
    bridge,
    16,
    2,
  );
  const turn = who.id === 'works' ? 1.53 : 1;
  // June and Kit wear narrow woven wristbands. Their cuffs reuse
  // the same index layout as the five gloved originals.
  if (!bare || (!who.role && !who.dress))
    r.loft(
      wrist,
      bare ? who.scarf : who.hide,
      bare ? TEXTILE : GLOVE,
      local([
        [9, 43, 50, 0, 1, 0.744, 0.687],
        [12, 53, 58, 0, 1, 0.751, 0.95],
        [31 * turn, 58 * turn ** 0.131, 62 * turn ** 0.131, 0, 1, 0.757, 1.052],
        [36 * turn, 56 * turn ** 0.131, 62 * turn ** 0.131, 0, 1, 0.76, 1.099],
        [37 * turn, 39, 46, 0, 1, 0.763, 0.66],
      ]),
      bridge,
      14,
      2,
    );
  const glove = (rows) =>
    rows.map(([a, b, c, w, h = w]) => [x + s * hand * a, joint + hand * b, c * hand, w * hand, h * hand]);
  for (let i = 0; i < 4; i++) {
    const z = 38 - 24 * i;
    const tip = [-129, -136, -131, -118][i];
    const width = i === 3 ? 12.7 : 14;
    const rows = [
      [tip, 2, 1, 17, z * 1.053, 0.861, 0.966],
      [tip + 4, 13, width * 0.763, 17, z * 1.051, 0.853, 1.078],
      [tip + 11, 16, width, 18, z * 1.043, 0.807, 1.069],
      [-95, 18, width, 19, z, 0.801, 1.015],
      [-80, 19, width * 1.037, 21, z, 0.811, 1.093],
      [-64, 21, width * 1.108, 20, z, 0.813, 1.051],
      [-49, 19, width, 16, z * 0.951, 0.801, 0.97],
      [-37, 7, 6, 13, z * 0.801, 0.832, 0.926],
    ];
    r.loft(
      wrist,
      handColour,
      handFinish,
      local(rows),
      (p, u, v) => {
        const h = (joint - p[1]) / hand;
        p[4] = h < 79 ? blend(wrist, fingers, smooth(43, 76, h)) : blend(fingers, tips, smooth(79, 108, h));
        p[3] *= 1 - 0.21 * v * v;
        return p;
      },
      10,
      2,
    );
  }
  r.stroke(
    wrist,
    handColour,
    handFinish,
    glove([
      [8, -5, 25, 14],
      [-5, -25, 45, 24],
      [-16, -45, 51, 23],
      [-23, -64, 42, 19],
      [-24, -72, 35, 12],
      [-23, -76, 30, 0.2],
    ]),
    [1, 0, 0],
    (p, u, v, t) => {
      p[4] = blend(wrist, thumb, smooth(0.087, 0.441, t));
      p[3] = 1.053 - 0.12 * t;
      return p;
    },
    10,
    2,
    0.787,
  );
  return {
    arm: r.bones[upper],
    elbow: r.bones[fore],
    wrist: r.bones[wrist],
    fingers: r.bones[fingers],
    tips: r.bones[tips],
    thumb: r.bones[thumb],
    s,
    hand: hand * 0.061,
  };
}
