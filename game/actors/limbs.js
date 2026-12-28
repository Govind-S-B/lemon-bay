import { smooth, mix } from '../../scenery/core.js';
import { TEXTILE, LEATHER, SKIN } from '../objects/kit.js';
import { blend } from './surface.js';

// The leg is one continuous surface. The shin progressively takes over in
// the folds at the knee. A boot is built over the ankle, with a low welt,
// a turned-up toe and a raised back quarter.
export function leg(r, who, hips, s) {
  const { hip, boot, stance, trouser, shoe, skirt } = who;
  const x = s * stance;
  const knee = (hip + boot) * 0.5;
  const thigh = r.bone('Thigh', hips, x, hip, 0);
  const shin = r.bone('Knee', thigh, x, knee, 0);
  const foot = r.bone('Boot', shin, x, boot, 0);
  const f = who.leg;
  const tint = skirt ? who.skin : trouser;
  const cols = skirt
    ? [
        [boot - 6, 27, 26, 1, 0.55],
        [boot + 46, 33, 36, -3, 0.87],
        [knee - 48, 39, 44, -6, 0.93],
        [knee - 5, 38, 40, 6, 0.96],
        [knee + 17, 41, 44, 5, 0.93],
        [hip - 40, 55, 56, 0, 0.76],
        [hip + 3, 57, 58, 0, 0.62],
      ]
    : [
        [boot + 2, 38, 41, 2, 0.59],
        [boot + 48, 46, 46, 2, 0.78],
        [boot + 56, 55, 56, 2, 0.87],
        [boot + 69, 53, 55, 0, 0.95],
        [knee - 43, 63, 65, -1, 1],
        [knee - 17, 73, 69, 5, 1],
        [knee + 4, 63, 64, 5, 0.94],
        [knee + 18, 69, 68, 4, 1],
        [hip - 58, 78, 82, -4, 0.89],
        [hip - 5, 91, 108, 0, 0.71],
        [hip + 51, 68, 79, -4, 0.61],
      ];
  r.loft(
    thigh,
    tint,
    skirt ? SKIN : TEXTILE,
    cols.map(([y, w, h, z, k]) => [y, w * f, h * f, z, x, 0.852, k]),
    (p, u) => {
      const t = smooth(knee - 61, knee + 61, p[1]);
      const up = smooth(knee + 27, hip + 13, p[1]);
      p[4] = up > 0 ? blend(thigh, hips, up) : blend(shin, thigh, t);
      if (!skirt) {
        p[1] += u * s * 8 * Math.sin(0.043 * p[1]);
        p[0] -= s * up * 28;
        p[2] -= 12 * up;
      }
      return p;
    },
    15,
    2,
  );
  const k = who.sole;
  function boots(c, rows) {
    r.loft(
      foot,
      c,
      LEATHER,
      rows.map(([y, w, d, z, l, n = 0.734]) => [y, w * k, d * k, k * z, x, n, l]),
      (p, u, v) => {
        const h = p[1];
        p[0] += s * (p[2] * 0.123 + u * v * k * 6);
        p[1] += Math.max(0, v) ** 3 * 8 * Math.max(0, 1 - h / 116);
        p[4] = blend(foot, shin, smooth(boot - 13, boot + 51, h) * 0.94);
        p[3] *= 0.94 + 0.087 * v;
        return p;
      },
      17,
      2,
    );
  }
  boots(0x391e20, [
    [2, 40, 79, 27, 0.629],
    [3, 55, 90, 27, 0.76],
    [14, 56, 93, 27, 0.982],
    [20, 53, 91, 28, 0.89],
  ]);
  boots(shoe, [
    [15, 53, 90, 26, 0.83],
    [24, 56, 90, 27, 0.965],
    [43, 54, 86, 25, 1],
    [56, 51, 76, 17, 1.04],
    [66, 45, 61, 7, 1],
    [78, 43, 49, 1, 0.862, 0.85],
    [93, 46, 48, 0, 0.968, 0.83],
    [110, 44, 45, 0, 0.88, 0.83],
    [117, 37, 42, 0, 0.6],
  ]);
  boots(who.trimLeather || shoe, [
    [91, 43, 43, 0, 0.71],
    [95, 49, 52, -1, 0.931],
    [117, 54, 53, 1, 1.082],
    [125, 52, 50, 2, 1],
    [126, 39, 38, 2, 0.676],
  ]);
  return { thigh: r.bones[thigh], shin: r.bones[shin], foot: r.bones[foot], s };
}

// The radius grows out of the sleeve, is pinched just above the elbow,
// swells into the forearm and turns through the wrist into the knuckles.
// The little finger is lower and farther back than the index finger.
export function arm(r, who, chest, s) {
  const { shoulder: y, spread, arm: length, reach, weight: f, skin } = who;
  const x = spread * s;
  const upper = r.bone('Shoulder', chest, x, y, 0);
  const fore = r.bone('Elbow', upper, x, y - length, 0);
  const wrist = r.bone('Wrist', fore, x, y - length - reach, 0);
  const hand = who.hand;
  const elbow = y - length,
    joint = elbow - reach;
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
    if (h < elbow - length * 0.38) p[4] = blend(wrist, fore, smooth(joint - 23 * f, joint + 57 * f, h));
    else if (h < y - 63 * f) p[4] = blend(fore, upper, smooth(elbow - 72 * f, elbow + 68 * f, h));
    else
      p[4] = blend(upper, chest, smooth(y - 46 * f, y + 86 * f, h) * smooth(65 * f, -52 * f, (p[0] - x) * s));
    p[3] *= 1 + 0.047 * s * u + 0.028 * v;
    return p;
  };
  r.loft(
    upper,
    skin,
    SKIN,
    shape([
      [joint - 33 * f, 44, 52, -1, 7, 0.883, 0.974],
      [joint, 44, 47, 0, 2, 0.884, 1],
      [joint + 44 * f, 53, 59, 1, -3, 0.885, 1],
      [mix(joint, elbow, 0.56), 66, 71, 4, -2, 0.9, 1],
      [elbow - 37 * f, 72, 74, 7, -2, 0.92, 0.979],
      [elbow - 8 * f, 67, 66, 6, -7, 0.907, 0.97],
      [elbow + 26 * f, 66, 68, 1, -1, 0.92, 0.975],
      [mix(elbow, y, 0.47), 75, 77, -2, 4, 0.88, 0.949],
      [y - 47 * f, 79, 84, 1, 3, 0.91, who.sleeve ? 0.72 : 0.98],
      [y + 6 * f, 79, 84, -4, 1, 0.921, who.sleeve ? 0.69 : 0.98],
      [y + 55 * f, 64, 59, -16, 1, 0.9, 0.986],
      [y + (who.sleeve ? 62 : 76) * f, 24, 31, -39, 3, 0.92, 0.913],
      [y + 51 * f, 1, 1, -51, 3, 0.92, 0.904],
    ]),
    bridge,
    18,
    2,
  );
  if (who.sleeve) {
    const rolls = who.sleeve === 'rolled';
    const cap = rolls ? 0 : 8;
    const low = y - length * (rolls ? 0.61 : 0.51);
    r.loft(
      upper,
      who.shirt,
      TEXTILE,
      shape([
        [low + 2, 82, 85, 1, 0, 0.9, 0.76],
        [low + 28 * f, 91, 94, 0, -1, 0.885, 0.965],
        [low + 52 * f, 89, 93, -1, 3, 0.88, 0.928],
        [y - 17 * f, 98, 101, -4, 1, 0.887, 1],
        [y + 32 * f, 94, 98, -8, 2, 0.877, 1.02],
        [y + (67 + cap * 0.32) * f, 74, 82, -24, 2, 0.902, 1.023],
        [y + (84 + cap * 0.62) * f, 49, 59, -34, 3, 0.941, 1.026],
        [y + (92 + cap) * f, 27, 35, -39, 2, 0.991, 1.029],
        [y + (96 + cap) * f, 0.1, 0.1, -41, 2, 1, 1.028],
      ]),
      (p, u, v, t) => {
        p[1] += s * u * f * (20 - 34 * t) * (1 - t * t);
        p[0] += f * v * s * 4;
        return bridge(p, u, v);
      },
      18,
      2,
    );
    const hem = rolls ? 1 : 0.573;
    r.loft(
      upper,
      who.cuff,
      TEXTILE,
      shape([
        [low - 6 * f, 70, 68, 0, 2, 0.93, 0.59],
        [low - 5 * f, 84, 85, 1, 1, 0.9, 0.83],
        [low + 3 * f, 93, 93, 1, 1, 0.9, 0.975],
        [low + 18 * f * hem, 96, 97, 1, 2, 0.9, 1],
        [low + 24 * f * hem, 93, 95, 1, 0, 0.9, 0.89],
        [low + 32 * f * hem, 97, 98, 1, 1, 0.9, 1.037],
        [low + 44 * f * hem, 95, 97, 1, 2, 0.9, 1.05],
        [low + 46 * f * hem, 87, 84, 1, 2, 0.9, 0.861],
      ]),
      (p, u, v) => {
        p[1] += s * u * f * 21 - v * f * 7;
        return bridge(p, u, v);
      },
      18,
      2,
    );
  }
  const palm = shape(
    [
      [joint - 97 * hand, 0.1, 0.1, -3, 8, 0.85, 0.946],
      [joint - 94 * hand, 21, 26, 1, 8, 0.85, 0.954],
      [joint - 84 * hand, 33, 48, 1, 5, 0.78, 0.967],
      [joint - 59 * hand, 42, 57, 3, 3, 0.713, 0.99],
      [joint - 31 * hand, 48, 55, 1, 2, 0.807, 1.02],
      [joint - 12 * hand, 42, 49, 0, 3, 0.87, 0.98],
      [joint + 13 * hand, 40, 44, 0, 3, 0.88, 0.961],
    ],
    hand,
  );
  r.loft(wrist, skin, SKIN, palm, bridge, 16, 2);
  const fingers = r.bone('Fingers', wrist, x + s * hand * 32, joint - hand * 68, 0);
  const tips = r.bone('Finger tips', fingers, x + s * hand * 21, joint - hand * 93, 0);
  for (let i = 0; i < 4; i++) {
    const h = hand,
      d = 34 - 22 * i,
      l = 1 - 0.045 * i,
      stagger = i === 0 ? 3 : i === 1 ? 0 : (i - 1) * 7;
    const finger = [
      [27, -39, d, 12],
      [34, -61 + stagger, d, 15],
      [28, -88 + stagger, d + 1, 14],
      [7, -102 + stagger, d + 1, 13],
      [-13, -97 + stagger, d, 12],
      [-25, -86 + stagger, d, 10],
      [-29, -78 + stagger, d, 0.2],
    ].map(([a, b, c, w]) => [x + s * h * a, joint + h * b, c * h, h * w * l, h * w * 1.01]);
    r.stroke(
      wrist,
      skin,
      SKIN,
      finger,
      [0, 0, 1],
      (p, u, v, t) => {
        p[3] = 1 - 0.129 * v * v - 0.13 * t;
        p[4] =
          t < 0.403
            ? blend(wrist, fingers, smooth(0.196, 0.403, t))
            : blend(fingers, tips, smooth(0.407, 0.612, t));
        return p;
      },
      8,
      2,
      0.795,
    );
  }
  const jointThumb = r.bone('Thumb', wrist, x, joint - 19 * hand, hand * 32);
  const thumb = [
    [7, 0, 27, 12],
    [-7, -23, 41, 23],
    [-19, -41, 48, 22],
    [-23, -63, 38, 18],
    [-23, -81, 29, 0.1],
  ].map(([a, b, c, w]) => [x + s * hand * a, joint + hand * b, hand * c, w * hand]);
  r.stroke(
    wrist,
    skin,
    SKIN,
    thumb,
    [1, 0, 0],
    (p, u, v, t) => {
      p[4] = blend(wrist, jointThumb, smooth(0.109, 0.463, t));
      return p;
    },
    11,
    2,
  );
  return {
    arm: r.bones[upper],
    elbow: r.bones[fore],
    wrist: r.bones[wrist],
    fingers: r.bones[fingers],
    tips: r.bones[tips],
    thumb: r.bones[jointThumb],
    s,
    hand: hand * 0.061,
  };
}
