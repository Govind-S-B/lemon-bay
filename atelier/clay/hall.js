import { TAU } from '../../scenery/core.js';
import { group, timber, drum, WOOD, GOLD } from '../../game/objects/kit.js';
import { medallion } from '../../game/objects/craft.js';
import { move, mantle, panels, pot, paving, entry, lightwell, lime, rust, date, brass } from '../../game/objects/kiln.js';

// Clock face tipped up in its clay surround. Only the two hands,
// a brass pin and the quarter hours need to survive at village scale.
function timepiece(p) {
  const q = group(p, -0.094, 2.903, 1.206);
  q.rotation.x = -0.39;
  medallion(q, date, 0, 0, 0, 0.781, 0.338, WOOD);
  medallion(q, 0xcc8b39, 0, 0, 0.166, 0.719, 0.129);
  medallion(q, 0x4e3933, 0, 0, 0.201, 0.637, 0.071);
  medallion(q, 0xffeab4, 0, 0, 0.232, 0.594, 0.053);
  for (let j = 0; j < 4; j++) {
    const side = group(q);
    side.rotation.z = (j * TAU) / 4;
    timber(side, date, 0, 0.493, 0.266, 0.076, 0.113, 0.028, 0.009);
  }
  const minute = move(q, 'Minute hand', 0, 0, 0.29);
  const hour = move(q, 'Hour hand', 0, 0, 0.317);
  timber(minute, 0x392b35, 0, 0.166, 0, 0.063, 0.513, 0.052, 0.017);
  timber(hour, 0x392b35, 0, 0.123, 0, 0.084, 0.362, 0.048, 0.02);
  medallion(q, rust, 0, 0, 0.354, 0.096, 0.057);
  return (t) => {
    minute.rotation.z = -0.593 - t * 0.188;
    hour.rotation.z = 1.027 - (t * 0.188) / 12;
  };
}

function counter(p) {
  const surface = group(p, 1.412, 0, 0.684, 0.028);
  mantle(surface, 0xb76c42, [
    [0.014, 0.501, 0.811, 0.356],
    [0.581, 0.473, 0.78, 0.358],
  ]);
  mantle(surface, 0xf5cd92, [
    [0.571, 0.523, 0.821, 0.347],
    [0.71, 0.529, 0.816, 0.343],
    [0.766, 0.49, 0.797, 0.34],
  ]);
  const pile = move(surface, 'Treasury', 0, 0.77, 0);
  for (const [x, z, n] of [
    [0.019, 0.384, 4],
    [0.179, -0.025, 7],
    [0.113, -0.442, 3],
  ]) {
    for (let j = 0; j < n; j++)
      drum(
        pile,
        j % 2 ? 0xfab230 : 0xffc635,
        x + 0.01 * Math.cos(j * 2.43),
        0.057 + 0.103 * j,
        z,
        0.212,
        0.107,
        0.211,
        GOLD,
        12,
        0.019,
      );
  }
  return pile;
}

export function hall(root) {
  const p = group(root, -0.041, 0, -0.318, 0.211);
  const wall = group(p, -0.088, 0, 0);
  mantle(wall, 0xb17b5a, [
    [0, 1.599, 1.38, 0.611, 0, 0, 0.626],
    [0.374, 1.567, 1.365, 0.582],
    [0.496, 1.489, 1.329, 0.546],
  ]);
  mantle(wall, lime, [
    [0.417, 1.477, 1.311, 0.575],
    [0.63, 1.526, 1.29, 0.639],
    [1.304, 1.475, 1.251, 0.536],
    [1.734, 1.413, 1.195, 0.499],
    [1.949, 1.298, 1.156, 0.511],
    [2.298, 1.119, 1.023, 0.457],
    [2.853, 0.981, 0.958, 0.422, -0.053],
    [3.247, 0.82, 0.857, 0.358, -0.076],
    [3.547, 0.581, 0.802, 0.291, -0.104],
    [3.846, 0.287, 0.747, 0.184, -0.11],
  ]);
  const wing = group(wall, 0.012, 0, -0.057);
  const hip = ([x, y, z, l], _, u, v) => [x, y + 0.091 * u * u + 0.067 * v + 0.085 * u, z + 0.063 * u * u, l];
  mantle(
    wing,
    0x375873,
    [
      [1.617, 1.379, 1.099, 0.564, 0, 0, 0.66],
      [1.693, 1.649, 1.308, 0.567, 0, 0, 0.808],
      [1.804, 1.684, 1.341, 0.572],
      [2.011, 1.501, 1.235, 0.539],
      [2.286, 1.173, 1.065, 0.481],
      [2.554, 0.987, 0.974, 0.46, -0.031],
      [2.644, 0.941, 0.898, 0.451, -0.036],
    ],
    { bend: hip, roll: 0.579, flutes: [0, 0.011, 0.042, 0.025, 0.006] },
  );
  const ridge = group(wall, -0.097, 0, 0);
  const crossSection = [
    [-1.144, 2.951, 0.088, 0.711],
    [-1.16, 3.098, 0.099, 0.903],
    [-1.043, 3.328, 0.097, 1],
    [-0.791, 3.627, 0.104, 1],
    [-0.492, 3.911, 0.139, 1],
    [-0.268, 4.089, 0.142, 1],
    [0, 4.12, 0.173, 1],
    [0.251, 4.033, 0.175, 1],
    [0.507, 3.822, 0.141, 1],
    [0.787, 3.496, 0.13, 1],
    [1.123, 3.145, 0.089, 1],
    [1.253, 3.052, 0.074, 1],
    [1.25, 2.941, 0.079, 0.76],
  ];
  const crown = [
    [-1.037, 0.871, 0.03, 0.819],
    [-0.973, 0.97, 0.091, 1],
    [-0.705, 1, 0.058, 1],
    [0.102, 1, -0.032, 1],
    [0.832, 1, 0, 1],
    [0.96, 1.022, 0.067, 1.068],
    [1.038, 1.018, 0.036, 1],
    [1.082, 0.963, -0.111, 0.9],
    [1.025, 0.917, -0.217, 0.584],
    [0.86, 0.922, -0.22, 0.727],
    [-0.897, 0.92, -0.198, 0.763],
    [-1.033, 0.872, -0.171, 0.684],
    [-1.037, 0.871, 0.03, 0.819],
  ];
  const surface = ([z, scale, h, l], bulge = 0) =>
    crossSection.map(([x, y, d, v]) => [-x * scale, y + h + 0.058 * z * x + bulge, z * (1 + d), v * l]);
  const rows = [];
  for (let j = 0; j < crown.length; ++j) {
    rows.push(surface(crown[j]));
    if (j < 1 || j >= 4) continue;
    const a = crown[j],
      b = crown[j + 1],
      n = [0, 1, 3, 3][j];
    for (let k = 1; k < n * 5; k++) {
      const t = k / (n * 5);
      const rib = 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / 5);
      const q = a.map((x, i) => x + t * (b[i] - x));
      q[3] *= 0.961 + 0.054 * rib;
      q[1] += 0.029 * rib;
      rows.push(surface(q, 0.041 * rib));
    }
  }
  panels(ridge, 0x2f526a, rows, 0, 0.716, false);
  panels(
    ridge,
    0xce8c3f,
    [
      surface([1.069, 0.972, -0.069, 0.89]),
      surface([1.089, 0.959, -0.112, 1]),
      surface([1.065, 0.935, -0.159, 1]),
    ],
    0,
    0.75,
    false,
  );
  const beam = group(ridge, 0, 4.132, 0);
  beam.rotation.x = Math.PI / 2;
  mantle(
    beam,
    0x2d4d66,
    [
      [-1.217, 0.103, 0.071, 0.067],
      [-1.157, 0.138, 0.123, 0.091],
      [-0.668, 0.123, 0.102, 0.086],
      [0.027, 0.141, 0.087, 0.078],
      [0.953, 0.136, 0.106, 0.086],
      [1.192, 0.154, 0.112, 0.096],
      [1.227, 0.113, 0.068, 0.056],
    ],
    { steps: 2 },
  );
  medallion(ridge, brass, 0, 4.132, 1.228, 0.071, 0.047, GOLD, 10);
  const tick = timepiece(wall);
  const doorway = entry(wall, -0.115, 0.367, 1.342, 1.145, 1.481, 0xb84531);
  doorway.rotation.x = -0.06;
  for (let j = 0; j < 3; j++)
    paving(wall, -0.114, 1.438 + 0.237 * j, 1.672 + 0.086 * j, 0.393, 0.417 - 0.137 * j, 0, 0xdcb891);
  for (const s of [-1, 1]) lightwell(wall, s * 0.997, 0.824, 1.301, 0.257, 0.579, 0.206 * s, true);
  pot(wall, -1.421, 0.011, 1.618, 0.611, 279, 0xffb243).rotation.y = 0.78;
  lightwell(wall, 1.51, 0.823, -0.545, 0.673, 0.659, Math.PI * 0.5);
  const pile = counter(root);
  return (t, { stock }) => {
    tick(t);
    pile.visible = stock > 0;
    pile.scale.y = 0.31 + 1.163 * stock;
  };
}
