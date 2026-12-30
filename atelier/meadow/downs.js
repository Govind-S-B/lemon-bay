import { mix, noise, smooth } from '../../scenery/core.js';

// Set out long, curving shoulders in the fixed village view. Each has
// a shorter sunward face, a lee slope and a pair of tapering spurs.
// Lengths follow the ground projection, heights are real world units.
const shoulders = [
  // u, v, half length, height, rise, fall, slant, curve, twist
  [-40, 7, 29, 4.9, 6.9, 10.5, 6, -1, -2],
  [-26, 27, 27, 7.7, 6.1, 11.3, -4, 7, -2],
  [-4, 40, 25, 6.6, 9.1, 10.2, -9, -3, 5],
  [23, 30, 23, 7.3, 6.8, 14.5, -7, 1, 5],
  [35, 20, 22, 5.7, 6.5, 9.8, 5, -2, -5],
  [49, 1, 21, 6.5, 8.5, 10.7, -6, 6, 3],
  [47, 36, 29, 6.8, 8.7, 13.6, -6, 7, -6],
  [-27, 48, 30, 6.2, 6.8, 15.2, -4, 6, 3],
  [17, 52, 38, 7.5, 7.4, 16.1, -7, 9, 3],
  [-17, 59, 31, 6.4, 8.4, 14.2, 9, 3, 1],
  [3, 73, 38, 7.6, 10.7, 18.6, -7, 8, -5],
  // The high pastures sweep in behind the head of the lake.
  [6, -36, 24, 4.2, 10.7, 12.5, -4, 4, 1],
  [33, -41, 29, 7.8, 9.7, 11.1, 4, 6, -3],
  [4, -57, 44, 6.1, 13.1, 16.4, 8, 8, -4],
  [58, -24, 21, 5.9, 9.2, 14.3, -8, 3, 1],
  [72, 20, 32, 7.7, 8.9, 17.2, -9, 2, -4],
  [-67, -5, 31, 4.7, 10.2, 17.1, 8, 5, 1],
];

function mass(x, z) {
  const u = (x - z) * Math.SQRT1_2;
  const v = (x + z) * 0.53041 + 1.96 * (noise(0.072 * x, 0.081 * z) - 0.5);
  let h = 0.46 + 0.98 * noise(x * 0.044 + 3.7, z * 0.041) + 0.42 * noise(x * 0.1, z * 0.07);
  for (let i = 0; i < shoulders.length; i++) {
    const s = shoulders[i],
      k = (u - s[0]) / s[2];
    if (Math.abs(k) >= 1) continue;
    const d = v - (s[1] + k * (s[6] + k * (s[7] + k * s[8])));
    const t = d / (d < 0 ? s[4] : s[5]);
    if (Math.abs(t) >= 1) continue;
    const arm = 1 - k * k - t * t + 0.49 * k * k * t * t;
    if (arm <= 0) continue;
    h += s[3] * arm * arm;
  }
  // Compensate for the square verge fade in land.ground at the south
  // corner, so its two slopes meet in a saddle with a rounded profile.
  if (x > 21 && z > 21 && x < 41 && z < 41) {
    const edge = Math.max(x, z),
      top = 34.9 + 3.6 * noise(0.16 * x, 0.16 * z);
    const shoulder = edge + 2.8 * Math.max(0, 1 - Math.abs(x - z) / 11.2) ** 2;
    const lift = smooth(24.6, top, shoulder) / Math.max(0.05, smooth(24.6, top, edge));
    h *= mix(1, lift, smooth(25, 31, Math.min(x, z)));
  }
  return h > 8 ? 8 + (h - 8) / (1 + 0.42 * (h - 8)) : h;
}

// Bake the broad profiles at half-cell intervals. The soil and every
// grass root use the same interpolated height plus fine surface noise.
const steps = 2,
  side = 168 * steps + 1;
const heights = new Float32Array(side * side),
  light = new Float32Array(side * side);
for (let j = 0; j < side; j++)
  for (let i = 0; i < side; i++) {
    heights[j * side + i] = mass(i / steps - 84, j / steps - 84);
  }

function lookup(grid, x, z) {
  const a = Math.max(0, Math.min(side - 1, (x + 84) * steps));
  const b = Math.max(0, Math.min(side - 1, (z + 84) * steps));
  const i = Math.min(side - 2, Math.floor(a)),
    j = Math.min(side - 2, Math.floor(b)),
    n = j * side + i;
  return mix(mix(grid[n], grid[n + 1], a - i), mix(grid[n + side], grid[n + side + 1], a - i), b - j);
}

// A local slope lights each shoulder. Two samples toward the sun give
// the hollows a longer shadow from the next hill, even on the far map.
for (let j = 0; j < side; j++)
  for (let i = 0; i < side; i++) {
    const x = i / steps - 84,
      z = j / steps - 84;
    const slope = lookup(heights, x + 0.31, z + 1.27) - lookup(heights, x - 0.31, z - 1.27);
    const y = heights[j * side + i];
    const rim = smooth(1.2, 6.9, y);
    const ridge = Math.max(
      (lookup(heights, x - 0.88, z - 3.62) - y) / 3.72,
      (lookup(heights, x - 1.8, z - 7.4) - y) / 7.62,
    );
    const shadow = smooth(0.09, 0.75, ridge);
    light[j * side + i] = 0.982 + 0.094 * rim + 0.119 * Math.tanh(slope) - 0.227 * shadow;
  }

export function downs(x, z) {
  return lookup(heights, x, z) + 0.095 * noise(x * 0.42, z * 0.42) + 0.029 * noise(x * 1.47, z * 1.47);
}
export function glaze(x, z) {
  return mix(1, lookup(light, x, z), smooth(25, 34, Math.max(Math.abs(x), Math.abs(z))));
}
