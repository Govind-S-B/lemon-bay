import { knots } from '../rendering/knots.js';
import { smooth, mix } from '../rendering/meshes.js';
import { TEXTILE, LEATHER, SKIN, GOLD, GLOVE } from '../rendering/geometry.js';
import { blend, jointAt, byHeight, hinge, rings } from './surface.js';

// Hide the knee joint in a fold and taper the trousers into the cuff.
export function leg(r, who, hips, s) {
  const { hip, boot, stance, trouser, leg: f, sole: k, id, role, shoe, hide } = who;
  const x = s * stance,
    knee = (hip + boot) * 0.5;
  const thigh = r.bone('Thigh', hips, x, hip, 0);
  const shin = r.bone('Knee', thigh, x, knee, 0);
  const foot = r.bone('Boot', shin, x, boot, 0);
  const tall = role !== 'tower' && (id === 'june' || id === 'drill' || who.dress === 'raincoat');
  const top = knee - (tall ? 28 : id === 'mine' ? 63 : 48);
  const anchors = [top, mix(top, knee, 0.61), knee, hip];
  const kneeFold = byHeight((y) => {
    const up = smooth(knee + 31, hip - 11, y);
    const joint = up > 0 ? blend(thigh, hips, up) : jointAt(shin, thigh, knee - 41, knee + 47, y);
    return [joint, s * up * 20, Math.sin(0.038 * y)];
  });
  const pants = knots`
    -42 42 46 1 .56 0, -4 59 60 -1 .68 0, 8 66 66 -2 .82 0,
    0 72 71 1 .97 1, 1 66 65 6 .92 2, 21 70 71 6 1 2,
    -64 82 85 0 .98 3, -11 87 102 -4 .79 3, 37 65 79 -5 .55 3
  `.map(([y, w, d, z, gain, i]) => [anchors[i] + y, w * f, d * f, z, x, 0.742, gain]);
  r.loft(thigh, trouser, TEXTILE, pants, (p, u, v) => {
    const [joint, shift, wave] = kneeFold(p[1]);
    p[4] = joint;
    p[1] += s * u * 5 * wave + 4 * v;
    p[0] -= shift;
    return p;
  }, 16);

  const workBoot = role === 'factory' || (!role && (id === 'mine' || id === 'moss'));
  const ankle = hinge(foot, shin, boot - 16, boot + 38);
  // Negative heights hang below the boot top.
  function boots(c, rows, fold = false, base = 0) {
    const profile = rows.map(([y, w, d, z, l, n = 0.675]) => [
      (y < 0 ? top : base) + y, w * k, d * k, k * z, x, n, l,
    ]);
    r.loft(foot, c, LEATHER, profile, (p, u, v) => {
      const h = p[1];
      p[0] += s * (p[2] * 0.107 + u * v * k * 4.5);
      p[1] += fold ? 6.5 * s * u + 3 * v : Math.max(0, v) ** 3 * 9 * Math.max(0, 1 - h / 108);
      p[4] = ankle(h);
      p[3] *= 0.96 + 0.066 * v;
      return p;
    }, 16);
  }
  boots(0x351e22, knots`
    1 12 22 22 .58, 2 54 92 32 .68, 6 62 101 32 .86,
    17 62 102 32 1, 20 59 99 32 .84
  `);
  boots(shoe, knots`
    16 58 97 31 .79 .675, 22 61 101 33 1.036 .675, 36 61 100 33 1 .675,
    49 59 96 32 1.04 .675, 60 52 79 20 1.075 .675, 71 49 59 5 .968 .78,
    81 49 53 0 .858 .8, 93 52 53 0 .951 .79,
    -27 54 55 -1 .948 .79, -8 56 57 -1 .721 .8
  `);
  if (workBoot)
    boots(hide, knots`76 46 51 2 .71, 79 54 58 1 .903, 93 56 58 0 .989, 96 51 53 0 .771`, true);
  boots(tall || id === 'kit' ? hide : shoe, knots`
    -35 53 53 0 .64, -32 63 62 0 .821, -25 64 64 0 .975,
    -5 67 66 0 1.103, 0 66 65 0 1.116, 1 55 55 0 .742, -5 45 46 0 .536
  `, true, top);
  if (tall || id === 'moss') {
    const stud = rings(knots`-10 1, -6 7, 4 8, 9 1`, x + s * (55 * k), top - 13, 38 * k);
    r.loft(shin, 0xd88f3d, GOLD, stud, null, 8, 1);
  }
  return { thigh: r.bones[thigh], shin: r.bones[shin], foot: r.bones[foot], s };
}

// The first three rings follow each fingertip. All hands share the same
// taper and spacing, then scale the four profiles to the wrist.
const finger = knots`
  0 2 1 17 1.053 .861 .966, 4 13 .763 17 1.051 .853 1.078, 11 16 1 18 1.043 .807 1.069,
  -95 18 1 19 1 .801 1.015, -80 19 1.037 21 1 .811 1.093, -64 21 1.108 20 1 .813 1.051,
  -49 19 1 16 .951 .801 .97, -37 7 6 13 .801 .832 .926
`;
const digits = [-129, -136, -131, -118].map((tip, i) => {
  const z = 38 - 24 * i, width = i === 3 ? 12.7 : 14;
  return finger.map(([y, w, d, x, f, n, k], j) => [
    j < 3 ? tip + y : y, w, j && j < 7 ? width * d : d, x, z * f, n, k,
  ]);
});

const sleeve = knots`
  18 61 63 0 1 .78 .73 0, 21 74 76 0 1 .76 .86 0,
  43 76 77 0 1 .76 .994 0, 87 72 74 0 1 .77 .957 0,
  -15 82 83 0 -7 .79 .93 1, 13 84 84 0 -3 .8 .982 1,
  51 76 78 0 0 .82 .78 2
`;
const lining = knots`
  -3 48 48 0 0 .77 .7, 0 62 64 0 0 .78 .98,
  29 64 65 0 0 .79 1, 31 51 52 0 0 .78 .88
`;
const forearm = knots`
  0 45 49 0 1 .85 .78 0, 38 53 56 1 1 .85 .945 0,
  0 62 66 2 0 .886 1.013 4, -17 62 65 1 -5 .856 .965 1,
  10 61 63 0 -2 .857 .93 1, 10 65 68 0 2 .84 .694 2,
  59 64 65 1 1 .85 .653 2
`;
const shoulderCap = knots`
  6 78 80 0 0 .809 .74 2, 37 79 81 1 0 .791 .845 2,
  65 89 92 1 1 .787 .967 2, -13 93 96 -2 1 .751 1 3,
  32 86 92 -6 1 .764 1 3, 65 63 76 -22 2 .79 1.048 3,
  79 35 51 -31 3 .847 1.031 3, 83 1 1 -37 3 .87 .961 3
`;
const roll = knots`
  -5 61 62 0 1 .76 .61 2, -4 78 80 0 1 .76 .787 2,
  3 86 88 0 1 .748 .954 2, 41 94 96 1 1 .73 1.04 2,
  49 90 92 1 1 .749 1.056 2, 51 76 78 0 1 .75 .83 2
`;
const palm = knots`
  -78 3 3 7 2 .76 .85, -74 21 43 6 2 .74 .94,
  -58 34 55 6 3 .715 1, -32 41 55 3 2 .722 1.039,
  -6 44 49 0 1 .728 .94, 19 47 53 0 1 .756 .92
`;

export function arm(r, who, chest, s) {
  const { shoulder: y, spread, arm: length, reach, weight: f, skin, hand, role, dress, id } = who;
  const x = s * spread,
    elbow = y - length,
    joint = elbow - reach;
  const upper = r.bone('Shoulder', chest, x, y, 0);
  const fore = r.bone('Elbow', upper, x, elbow, 0);
  const wrist = r.bone('Wrist', fore, x, joint, 0);
  const low = elbow + length * (id === 'mine' || id === 'works' ? 0.062 : 0.138);
  // Sleeve offsets follow the wrist, elbow, hem or shoulder. The last
  // column selects the anchor, with one extra ring on the bare forearm.
  const anchors = [joint, elbow, low, y, mix(joint, elbow, 0.64)];
  const cuff = hinge(wrist, fore, joint - 23 * f, joint + 48 * f);
  const fold = hinge(fore, upper, elbow - 58 * f, elbow + 56 * f);
  const bridge = (p, u, v) => {
    const h = p[1];
    if (h < elbow - length * 0.38) p[4] = cuff(h);
    else if (h < y - 65 * f) p[4] = fold(h);
    else
      p[4] = jointAt(upper, chest, y - 44 * f, y + 73 * f, h, smooth(64 * f, -52 * f, (p[0] - x) * s));
    p[3] *= 0.984 + 0.05 * s * u + 0.051 * v;
    return p;
  };
  function cover(bone, color, finish, rows, bend = bridge, sides = 16) {
    const m = bone === wrist ? hand : f;
    const shape = rows.map(([offset, w, h, across, z, n, shade, anchor = 0]) => [
      anchors[anchor] + offset * m, m * w, m * h, m * z, x + s * m * across, n, shade,
    ]);
    r.loft(bone, color, finish, shape, bend, sides);
  }
  const long = role === 'tower' || dress === 'raincoat' || dress === 'tweed';
  const bare = who.bare || dress;
  const handFinish = bare ? SKIN : GLOVE;
  const handColour = bare ? skin : who.glove;
  if (long) {
    // Show a sliver of cuff below the bent sleeve.
    cover(upper, who.coat, TEXTILE, sleeve);
    cover(upper, role === 'tower' ? 0xfff4d9 : who.cuff, TEXTILE, lining);
  } else {
    cover(upper, skin, SKIN, forearm, bridge, 14);
  }
  cover(upper, long ? who.coat : who.shirt, TEXTILE, shoulderCap, (p, u, v, t) => {
    p[1] += s * u * f * (15 - 35 * t) * (1 - t * t);
    return bridge(p, u, v);
  });
  if (!long) {
    cover(upper, who.cuff, TEXTILE, roll, (p, u, v) => {
      p[1] += s * u * f * 7 - v * 4 * f;
      return bridge(p, u, v);
    });
  }

  // Bind open hands with staggered fingertips that curl together.
  const fingers = r.bone('Fingers', wrist, x + s * hand * 15, joint - hand * 61, 0);
  const tips = r.bone('Finger tips', fingers, x + s * hand * 17, joint - hand * 96, 0);
  const thumb = r.bone('Thumb', wrist, x, joint - 19 * hand, hand * 32);
  cover(wrist, handColour, handFinish, [...palm, [bare ? 26 : 42, 49, 54, 0, 1, 0.782, 0.97]]);
  // Wristbands share the glove cuffs' index layout.
  if (!bare || (!role && !dress)) {
    const turn = id === 'works' ? 1.53 : 1;
    const width = turn ** 0.131;
    cover(wrist, bare ? who.scarf : who.hide, bare ? TEXTILE : GLOVE, [
      [9, 43, 50, 0, 1, 0.744, 0.687],
      [12, 53, 58, 0, 1, 0.751, 0.95],
      [31 * turn, 58 * width, 62 * width, 0, 1, 0.757, 1.052],
      [36 * turn, 56 * width, 62 * width, 0, 1, 0.76, 1.099],
      [37 * turn, 39, 46, 0, 1, 0.763, 0.66],
    ], bridge, 14);
  }
  const knuckle = hinge(wrist, fingers, 43, 76);
  const bend = hinge(fingers, tips, 79, 108);
  function curl(p, u, v) {
    const h = (joint - p[1]) / hand;
    p[4] = h < 79 ? knuckle(h) : bend(h);
    p[3] *= 1 - 0.21 * v * v;
    return p;
  }
  for (const digit of digits) cover(wrist, handColour, handFinish, digit, curl, 10);
  const grip = hinge(wrist, thumb, 0.087, 0.441);
  const pad = knots`
    8 -5 25 14, -5 -25 45 24, -16 -45 51 23,
    -23 -64 42 19, -24 -72 35 12, -23 -76 30 .2
  `.map(([a, b, c, w]) => [x + s * hand * a, joint + hand * b, c * hand, w * hand]);
  r.stroke(wrist, handColour, handFinish, pad, [1, 0, 0], (p, u, v, t) => {
    p[4] = grip(t);
    p[3] = 1.053 - 0.12 * t;
    return p;
  }, 10, 2, 0.787);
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
