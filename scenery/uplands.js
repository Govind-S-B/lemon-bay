import { mix, smooth, noise, random } from './core.js';

// Contour lines are keyed to the four spillways. Each column after U
// gives the downstream offset of a contour as it turns away from the
// cascade. The lower spurs run farther into the woods than the upper lip.
const bends = [
  // u, lower, middle, upper, spring
  [-40, -15, -11, -12, -12],
  [-32, -11, -8, -9, -8],
  [-27, -8, -9, -8, -6],
  [-22, -8.8, -5, -4, -5],
  [-18, -4.2, -4.87, -5.1, -2.6],
  [-14, -2.59, -2.87, 0.52, -0.97],
  [-10.6, -0.24, 0.66, 1.94, 1.89],
  [-8.4, 1.15, 1.05, 0.22, 1.02],
  [-5.2, 0.08, -1.39, 1.04, -0.16],
  [0, 0, 0, 0, 0],
  [5.9, 0.48, 1.13, 0.1, 0.65],
  [9.2, 2.43, 1.52, -0.77, 3.87],
  [12.1, 1.77, 3.28, 2.67, 3.14],
  [16.4, 5.31, 2.51, 3.26, 4.64],
  [19, 4.94, 4.57, 2.12, 4.11],
  [23.6, 1.45, 2.29, 0.28, 1.85],
  [28, 2.15, -2.09, 0.41, -0.91],
  [35, -0.54, -4.34, -3.31, -5.42],
  [42, -3, -7, -6, -8],
];

export function uplands(river, o) {
  const steps = river.steps.slice().reverse();
  const slope = [2.12, 2.31, 2.07, 3.62];
  // Above the highest possible crest each terrace has its full height.
  // Include the widest shoulder and the combined 0.65 cell noise range.
  const crest = steps.map((s, i) => s.v + Math.min(...bends.map((row) => row[i + 1])) - 1.648 * slope[i]);
  const plateau = Math.min(-25.8, ...crest) - 0.66;
  const peak = steps.reduce((sum, s, i) => sum + (s.drop + (i === 3 ? 1.264 : 0)), 0);
  function section(u) {
    let left = 0;
    while (left < bends.length - 2 && u > bends[left + 1][0]) left++;
    return left;
  }
  function ledge(i, u) {
    const left = section(u),
      a = bends[left],
      b = bends[left + 1];
    const turn = mix(a[i + 1], b[i + 1], smooth(a[0], b[0], u));
    return steps[i].v + turn;
  }
  function relief(x, z) {
    const u = river.across(x, z);
    if (u <= -38 || u >= 41) return 0;
    const v = river.downstream(x, z);
    if (v > 10 || v < -65) return 0;
    const edge = Math.max(-z, Math.abs(x));
    const apron =
      smooth(25.76, 35.43, edge) * smooth(-38, -15.8, u) * smooth(41, 16.5, u) * smooth(-65, -36, v);
    if (!apron) return 0;
    const moss = 0.92 * (noise(x * 0.13, z * 0.119) - 0.49);
    if (v < plateau) return Math.max(0, (peak + moss) * (o.height * apron));
    const turn = (noise(x * 0.24 + 1.9, z * 0.24 + 13) - 0.5) * 0.93 + (noise(x * 0.51, z * 0.51) - 0.5) * 0.37;
    const spread = 1 + 0.648 * smooth(14, 32, Math.abs(u));
    // Every terrace follows the same breakpoints along the ridge.
    const left = section(u),
      a = bends[left],
      b = bends[left + 1],
      slide = smooth(a[0], b[0], u);
    let y = 0;
    for (let i = 0; i < steps.length; i++) {
      const d = steps[i].v + mix(a[i + 1], b[i + 1], slide) - v + turn;
      const radius = slope[i] * spread;
      y += (steps[i].drop + (i === 3 ? 1.264 : 0)) * smooth(-radius, radius, d);
    }
    y += moss * smooth(6, 0, v);
    y *= o.height * apron;
    // The channel is cut into the ridgeline. Keep a layer below the
    // stone floor even at the lip, where the water moves out into space.
    if (v > -25.8 && v < 4.6 && Math.abs(u) < 12) {
      const off = Math.abs(u - river.center(v));
      const width = river.width(v);
      const bank = smooth(width + 1.51, width + 4.36, off);
      const under = Math.max(0, river.level(v + 1.43) - 1.48);
      y = mix(y, Math.min(y, under), (1 - bank) * smooth(-25.8, -23.8, v));
    }
    // The grass follows the front rim of the basin, disappearing
    // underneath the water and rolling down the other side.
    if (v > -0.45 && v < 6.6 && Math.abs(u) < 8) {
      const radius = Math.hypot((u - 0.1) / o.width, v - 0.14);
      const toe = smooth(1.465, 2.34, radius) * smooth(6.11, 2.81, radius) * smooth(-0.45, 1.26, v);
      y += toe * (0.58 + 0.211 * turn);
    }
    return Math.max(0, y);
  }
  return { relief, ledge, rocks: [] };
}

// Broken exposures of stone lead the eye up the ridges, sharing height
// and bearing with the corresponding shelf. Neighbouring groups leave
// green saddles where tall trees can stand.
export function escarpments(land, river, o, outcrop, plantLedge, herbs) {
  const { ledge, rocks } = land.hills;
  const r = random(o.seed + 9103);
  const at = (u, v) => land.ground(...river.world(u, v));
  const masses = [
    // terrace, across, size, number of pieces
    [0, -6.45, 1.11, 3],
    [0, 9.41, 0.919, 3],
    [0, 16.81, 1.13, 4],
    [0, 23.42, 0.84, 2],
    [1, -7.31, 1.068, 4],
    [1, -17.29, 0.96, 4],
    [1, 11.4, 1.23, 5],
    [1, 22.34, 0.91, 3],
    [2, -10.63, 1.21, 5],
    [2, -23.46, 0.9, 2],
    [2, 9.33, 0.99, 3],
    [2, 17.97, 0.9, 4],
    [3, -15.74, 0.97, 3],
    [3, 14.04, 1.09, 4],
  ];
  for (const [layer, center, scale, count] of masses) {
    const run = r(0.967, 1.336) * scale;
    for (let i = 0; i < count; i++) {
      const t = i - (count - 1) * 0.5;
      const k = scale * (1 - 0.109 * Math.abs(t));
      const u = center + t * run * 1.429 + r(-0.14, 0.16);
      const v = ledge(layer, u) + r(-0.24, 0.47);
      const w = r(1.537, 2.111) * k,
        d = k * r(0.83, 1.36);
      const base = at(u, v + d * 1.28) - 0.513;
      const y = at(u, v - d * 0.574) + r(0.059, 0.447) * k;
      const rise = Math.max(0.59, y - base);
      if (base < -0.43 && y < 0.67) continue;
      const rock = outcrop(u, v, base, w, rise, d, r(-14, 15), i % 3 !== 2, r(0.944, 1.037));
      const [x, z] = river.world(u, v);
      rocks.push({ x, z, y: base + rise, w, front: base });
      if (i % 4 !== 2) plantLedge(rock, u + r(-0.22, 0.23), v + 0.117, w * 0.944, d * 0.98, r(0.67, 1.482), 5);
      const scatter = i % 2 ? 1 : -1;
      const toe = u + scatter * w * 0.461;
      const step = at(toe, v + d);
      const buttress = outcrop(
        toe,
        v + d * 0.819,
        step - 1.214,
        w * 0.726,
        1.636 + 0.278 * rise,
        d * 0.648,
        r(-30, 30),
        false,
        r(0.952, 1.062),
      );
      if (i % 2 === 1) plantLedge(buttress, toe, v + d * 0.806, w * 0.491, d * 0.54, 0.694, 2);
      for (let j = 0; j < 5; j++) {
        const px = toe + r(-0.51, 0.66) * w,
          pz = v + d * r(1.234, 1.58);
        const size = r(0.19, 0.521) * k,
          py = at(px, pz);
        outcrop(
          px,
          pz,
          py - 0.6 * size,
          size,
          size * r(0.984, 1.317),
          size * r(0.74, 1.23),
          r(-58, 54),
          false,
          1.018,
        );
        if (j % 2 === 1) herbs(px + size, pz + 0.21, at(px + size, pz + 0.21), r(0.22, 0.44), r() < 0.13);
      }
    }
  }
}
