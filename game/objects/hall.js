import { TAU, smooth } from '../../scenery/core.js';
import { group, joint, box, timber, beam, drum, rod, relief, WOOD, METAL, GOLD } from './kit.js';
import { block, post, boards, portal, bolt, thatch, flue, heart, umber, sides } from './joinery.js';
import { crown } from './produce.js';

// A deep, timber-framed counting room. The front is the sunny (+X)
// elevation. Deposits arrive at two open hatches in its cooler side.
const elm = [0xbb8350, 0xcb975e, 0xc48e53, 0xb67c4c, 0xd79d61];
const honey = [0xef9133, 0xeb8f31, 0xf39534, 0xf89d34, 0xef9231, 0xf19933];
function entrance(p) {
  const a = group(p, 0, 0, 1.458);
  for (const s of sides) {
    const x = 0.986 * s;
    block(a, 0x968981, x, 0.264, -0.094, 0.727, 0.546, 0.368, s + 14);
    boards(a, x, 1.094, -0.062, 0.749, 1.258, 0.232, elm, 6);
    post(a, 1.379 * s, -0.087, 1.903, 0.404, 0x986638, -0.047 * s);
    post(a, 0.778 * s, 0.127, 1.761, 0.288, 0x9e6939, -0.018 * s);
    box(a, 0x625456, 1.373 * s, 0.511, -0.067, 0.472, 0.145, 0.458, 0.028, METAL);
    bolt(a, 1.377 * s, 0.523, 0.18, 0.05, 0x968577);
    block(a, 0xaa998b, 1.382 * s, 0.236, -0.064, 0.53, 0.501, 0.505, s + 22);
    beam(a, 0x6d4228, [s * 0.78, 1.275, 0.117], [s * 1.331, 1.699, 0.109], 0.141, 0.147);
  }
  portal(a, 0, 0.113, 1.139, 1.429, { wood: 0xac7440, frame: 0xba8146, recess: 0.796, bottom: 0.017 });
  block(a, 0xc4aa91, 0, 0.067, 0.489, 1.364, 0.142, 0.364, 977);
  boards(a, 0, 1.601, -0.031, 1.273, 0.386, 0.262, elm, 2);
  timber(a, umber, 0, 1.739, 0.026, 3.117, 0.207, 0.256, 0.041);
  relief(
    a,
    heart,
    0,
    1.818,
    -0.038,
    [
      [-1.604, -0.189],
      [1.604, -0.189],
      [1.507, 0.115],
      [0.158, 0.465],
      [-0.24, 0.451],
      [-1.54, 0.102],
    ],
    0.303,
    0.021,
    WOOD,
  );
  for (const s of sides) beam(a, 0x694129, [1.539 * s, 1.79, 0.152], [0, 2.23, 0.152], 0.133, 0.113);
  // Brass counterweight suspended from the lintel. Its small pair of
  // scales swings in response to a deposit.
  const out = group(a, 0.015, 1.848, 0.177);
  timber(out, umber, 0, 0, 0, 0.691, 0.369, 0.118, 0.035);
  box(out, 0x533834, 0, 0, 0.073, 0.579, 0.274, 0.062, 0.025);
  const scales = joint(out, 0, -0.006, 0.145);
  scales.name = 'Hall scales';
  beam(scales, 0xffbd39, [-0.247, 0.059, 0], [0.247, 0.059, 0], 0.034, 0.026, GOLD, 0.005);
  rod(scales, 0xffd050, [0, -0.089, 0], [0, 0.136, 0], 0.026, GOLD, 0.026, 8);
  for (const s of sides) {
    const x = s * 0.161;
    rod(scales, 0xffc54a, [x, 0.072, 0], [x, -0.058, 0.018], 0.014, GOLD);
    drum(scales, 0xffc039, x, -0.051, 0.018, 0.065, 0.051, 0.107, GOLD, 9);
  }
  return (chime) => (scales.rotation.z = Math.sin(chime * 12.1) * 0.397 * Math.exp(-chime * 1.951));
}

function teller(p) {
  const a = group(p, -1.479, 0, 0, -Math.PI / 2);
  // The teller's ledge juts out just enough to show the first coins.
  for (let i = -1; i <= 1; i++) {
    post(a, i * 1.37, 0, 1.948, i ? 0.399 : 0.344, 0x95693e, -i * 0.019);
    block(a, 0xa8968c, i * 1.369, 0.223, -0.027, 0.463, 0.469, 0.461, 177 + i);
    timber(a, 0x754227, i * 1.343, 1.698, 0, 0.373, 0.199, 0.532, 0.028);
  }
  const tray = joint(a, 0, 0.68, 0.171);
  tray.name = 'Treasury';
  for (const s of sides) {
    const x = 0.672 * s;
    block(a, 0xa09595, x, 0.261, -0.029, 1.056, 0.513, 0.292, s + 334);
    timber(a, heart, x, 0.561, 0.04, 1.091, 0.21, 0.303, 0.028);
    timber(a, 0xa8724b, x, 0.687, 0.126, 1.091, 0.099, 0.527, 0.029);
    box(a, 0x201d24, x, 1.095, -0.347, 1.066, 0.959, 0.107, 0.019);
    for (const k of sides) timber(a, 0x513120, x + k * 0.443, 1.069, -0.247, 0.159, 0.781, 0.496, 0.023);
    timber(a, umber, x, 1.491, -0.025, 1.013, 0.163, 0.321, 0.021);
    for (let j = 0; j < 3; j++) {
      const n = [3, 6, 4, 5, 4, 2][j + (s === 1 ? 3 : 0)];
      const u = x + (j - 1) * 0.274;
      for (let k = 0; k < n; k++) {
        const drift = 0.017 * Math.cos(17.1 * k + j);
        const disk = drum(
          tray,
          k % 2 ? 0xffc427 : 0xffdf4d,
          u + drift,
          0.056 + 0.088 * k,
          0.037 * Math.sin(5 * j),
          0.15,
          0.089,
          0.15,
          GOLD,
          12,
          0.023,
        );
        disk.rotation.z = drift * 1.67;
      }
    }
    timber(a, 0x6e4737, x, 0.789, 0.351, 1.021, 0.158, 0.092, 0.021);
    for (const u of [-0.422, 0.422]) bolt(a, x + u, 0.782, 0.401, 0.042);
  }
  const coin = joint(a, 0.716, 1.223, 0.351);
  crown(coin, 0, 0, 0, 0.337);
  let balance,
    prior,
    last,
    chime = -10;
  return (t, f, portrait) => {
    if (!portrait && f > balance) chime = t;
    balance = f;
    prior = portrait ? f : (prior ?? f);
    prior += (f - prior) * (1 - Math.exp(-6.5 * Math.max(0, t - (last ?? t))));
    last = t;
    tray.visible = prior > 0.0001;
    tray.scale.y = 0.207 + prior * 1.174;
    const u = (t - chime) / 0.724;
    coin.visible = u >= 0 && u < 1;
    if (coin.visible) {
      coin.position.set(
        0.368 + 0.296 * u,
        0.857 + Math.sin(Math.PI * u) * 0.782 + 0.417 * u,
        0.692 - 0.491 * u,
      );
      coin.rotation.x = u * TAU;
      coin.scale.setScalar(0.001 + smooth(0, 0.19, u) * (1 - smooth(0.823, 1, u)));
    }
    if (portrait) prior = balance = last = undefined;
    return Math.max(0, t - chime);
  };
}

function upperFloor(p) {
  // A setback masonry lantern spreads the weight of the roof. There is
  // space under the lip for light to fall on the sloping stone bevel.
  const a = group(p, 0, 0, -0.233);
  block(a, 0x726b78, 0, 2.415, 0, 2.598, 0.379, 2.27, 32);
  block(a, 0xc4b5ae, 0, 2.579, 0, 2.66, 0.233, 2.313, 117);
  block(a, 0x877c7d, 0, 2.774, 0, 2.416, 0.298, 2.134, 112);
  for (const s of sides) {
    for (const x of [-0.726, 0, 0.726]) {
      const slit = group(a, x, 2.774, 1.074 * s, s === 1 ? 0 : Math.PI);
      box(slit, 0x493d43, 0, 0, 0, 0.227, 0.186, 0.023, 0.011);
      box(slit, 0x27212c, 0, 0.012, 0.012, 0.191, 0.158, 0.027, 0.012);
      box(slit, 0xc3aba4, 0, -0.096, 0.023, 0.219, 0.027, 0.049, 0.006);
    }
  }
  timber(a, 0x573524, 0, 2.954, 0, 2.6, 0.161, 2.163);
  thatch(a, { rx: 1.376, depth: 2.313, level: 3.051, rise: 0.123, colors: [0xe9871e], n: 1, thick: 0.115 });
  timber(a, 0x573524, 0, 3.161, 0, 2.487, 0.223, 2.042);
  for (let j = -2; j <= 2; j++) timber(a, 0x5a3522, 0, 3.143, 0.483 * j, 2.749, 0.136, 0.157, 0.016);
  thatch(a, {
    rx: 1.411,
    depth: 2.311,
    level: 3.332,
    rise: 0.199,
    colors: [0xf59a38, 0xf89d34, 0xf69d36, 0xffa436, 0xf9a334],
    thick: 0.206,
    n: 5,
    seed: 502,
  });
  return flue(a, 0.573, 3.405, -0.318, 0.657, 0.373, 0.576);
}

export function hall(root) {
  const p = group(root, 0, 0, 0, Math.PI / 2);
  p.scale.setScalar(0.975);
  boards(p, 1.414, 1.067, 0, 0.333, 1.538, 2.92, elm, 6);
  boards(p, 0, 1.061, -1.387, 2.984, 1.424, 0.289, elm, 6);
  box(p, 0x2f2526, 0, 1.029, -0.663, 2.577, 1.94, 1.033, 0.021);
  block(p, 0x605050, 0.44, 0.013, 0, 2.033, 0.124, 2.543, 771);
  for (const s of sides) timber(p, umber, 1.427 * s, 1.667, 0, 0.312, 0.216, 3.383, 0.043);
  const deposit = teller(p);
  const signal = entrance(p);
  thatch(p, {
    rx: 1.852,
    depth: 3.629,
    level: 2.031,
    rise: 0.437,
    colors: honey,
    seed: 446,
    thick: 0.268,
    n: 6,
  });
  const smoke = upperFloor(p);
  return (t, { stock, portrait }) => {
    signal(deposit(t, stock, portrait));
    smoke(t * 0.89);
  };
}
