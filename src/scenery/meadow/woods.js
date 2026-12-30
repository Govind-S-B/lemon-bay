import { noise, smooth } from '../noise.js';

// Smoothly join the pasture edges in the plane of the map.
function join(a, b, width) {
  const overlap = Math.max(0, width - Math.abs(a - b));
  return Math.max(a, b) + (overlap * overlap) / (4 * width);
}
function hollow(t) {
  return Math.abs(t) >= 1 ? 0 : (1 - t * t) ** 2;
}

// This density controls the seeded planting sequence before any setback.
export function stands(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= 26.5) return 0;
  if (edge >= 67 || Math.max(Math.abs(x), -z) >= 47) return 1;

  // Leave openings for the road and wildflowers.
  const west =
    -x - 27.4 - 4.6 * hollow((z + 3) / 12) - 5.2 * hollow((z - 14) / 6.9) - 3.6 * smooth(21, 34, z);
  const north =
    -z -
    27.6 -
    6.2 * hollow((x + 11.4) / 7.9) -
    4.4 * hollow((x - 7.3) / 7.6) -
    3.9 * hollow((x - 22.3) / 7.3);
  const east =
    x -
    30.6 -
    1.65 * smooth(-13, -24, z) -
    10.9 * hollow((z + 0.15) / 9.25) -
    3.81 * hollow((z - 11.7) / 6.82) +
    1.17 * hollow((z - 6.5) / 5);
  // Keep the wild oats in the sun.
  const south =
    z -
    34 -
    16.2 * smooth(-33, -19, x) * smooth(27, 9, x) -
    5.1 * hollow((x - 6) / 12.7) +
    7.2 * hollow((x + 9.8) / 6.4) -
    10.25 * hollow((x + 18.4) / 8.5);
  const bank = join(join(west, east, 4.3), join(north, south, 4.3), 8.7);
  // The two noise bands can move the edge by at most 2.395 units.
  if (bank - 2.395 >= 2.28) return smooth(26.5, 27.9, edge);
  if (bank + 2.395 <= -2.82) return 0;
  const ragged = 3.3 * (noise(0.183 * x + 2.7, 0.152 * z) - 0.5) + 1.49 * (noise(0.534 * x, 0.487 * z) - 0.5);
  return smooth(-2.82, 2.28, bank + ragged) * smooth(26.5, 27.9, edge);
}

// Move both axes equally so foreground trees keep their bearing on screen.
export function setback(x, z, inverse = false) {
  if (z <= 17 || x <= -25) return 0;
  const u = (x - z) * Math.SQRT1_2;
  const distance =
    3.7 * hollow((u + 31.5) / 12.7) + 5.1 * hollow((u + 16.2) / 15.8) + 11 * hollow((u - 0.7) / 16.45);
  if (!distance) return 0;
  // Inverse ramps gain the shift at the inner edge and lose it at the outer edge.
  const shift = inverse ? distance : 0;
  const inner = Math.min(x + 25, z - 17) / (13 + shift);
  const outer = (84 - Math.max(x, z)) / (29 - shift);
  return distance * Math.max(0, Math.min(1, inner, outer));
}

// Sample at the original root to match ground cover to the tree line.
export function woodland(x, z) {
  // Even the maximum setback cannot open a gap beyond these limits.
  if (x <= -47 || z <= -47 || x >= 67 || z >= 84) return 1;
  const shift = setback(x, z, true);
  return stands(x - shift, z - shift);
}
