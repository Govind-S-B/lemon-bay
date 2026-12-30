import { noise, smooth } from '../../scenery/core.js';

// Scallop the outer pasture in the plane of the map. The upper edges
// touch the short grass. Ground and crowns rise into view on the two
// lower edges, so the roots along those banks stand a little farther back.
function join(a, b, width) {
  const overlap = Math.max(0, width - Math.abs(a - b));
  return Math.max(a, b) + (overlap * overlap) / (4 * width);
}
function hollow(t) {
  return Math.abs(t) >= 1 ? 0 : (1 - t * t) ** 2;
}

// Keep this planting plan stable so changing a clearing does not reshuffle
// the seeded trees on the other sides of the village.
export function stands(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= 26.5) return 0;
  if (edge >= 67 || Math.max(Math.abs(x), -z) >= 47) return 1;

  // Each hollow either gathers a small stand on a promontory or leaves
  // an opening for the flowers. The wood follows the old road uphill.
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
  // Keep the ridge with the tall wild oats in the sun, between two
  // spurs of woodland in the lower left of the frame.
  const south =
    z -
    34 -
    16.2 * smooth(-33, -19, x) * smooth(27, 9, x) -
    5.1 * hollow((x - 6) / 12.7) +
    7.2 * hollow((x + 9.8) / 6.4) -
    10.25 * hollow((x + 18.4) / 8.5);
  const bank = join(join(west, east, 4.3), join(north, south, 4.3), 8.7);
  const ragged = 3.3 * (noise(0.183 * x + 2.7, 0.152 * z) - 0.5) + 1.49 * (noise(0.534 * x, 0.487 * z) - 0.5);
  return smooth(-2.82, 2.28, bank + ragged) * smooth(26.5, 27.9, edge);
}

// Slide stands down the two lower hillsides in the village projection.
// Both axes advance together, so each stand stays on the same bearing.
// The ramps fix the inner clearing and the far edge of the terrain.
export function setback(x, z, inverse = false) {
  if (z <= 17 || x <= -25) return 0;
  const u = (x - z) * Math.SQRT1_2;
  const distance =
    3.7 * hollow((u + 31.5) / 12.7) + 5.1 * hollow((u + 16.2) / 15.8) + 11 * hollow((u - 0.7) / 16.45);
  if (!distance) return 0;
  // In the reverse direction the inner ramp has stretched by the full
  // distance and the outer one has shortened by the same amount.
  const shift = inverse ? distance : 0;
  const inner = Math.min(x + 25, z - 17) / (13 + shift);
  const outer = (84 - Math.max(x, z)) / (29 - shift);
  return distance * Math.max(0, Math.min(1, inner, outer));
}

// Sample at the original root on the way back so the ground cover
// and the tree line follow the same curve.
export function woodland(x, z) {
  const shift = setback(x, z, true);
  return stands(x - shift, z - shift);
}

// Short spruce groups punctuate long stretches of softly rounded oak.
// Firs collect on the highest northern ridge and behind the meadow.
export function conifers(x, z, wood) {
  const patch = 0.81 * noise(0.077 * x + 9.12, 0.096 * z - 7.1) + 0.19 * noise(0.246 * x, 0.191 * z + 0.64);
  const shadow = smooth(0.451, 0.726, patch);
  const ridge = Math.max(smooth(-25, -45, z), 0.71 * smooth(44, 58, z));
  return (0.036 + 0.76 * shadow + 0.101 * ridge) * (0.24 + 0.76 * wood);
}

// Reserve these groups on the fringe before filling the surrounding woods.
// x, z, width, crown shape, bearing, optional height scale and fir flag.
export const edgeTrees = [
  [-27.25, -17.6, 0.93, 6, 0.65],
  [-26.7, -15, 0.61, 1, 3.57],
  [-27.4, 6.85, 0.73, 1, 0.64],
  [-29.3, 9, 0.93, 0, 3.31, 1.08, true],
  [-27.8, 18.7, 0.93, 6, 4.21],
  [-28.7, 21.4, 0.68, 3, 1.09],
  [-20.6, -27.1, 0.97, 7, 3.64],
  [-17.7, -27, 0.6, 0, 3.11, 1.06, true],
  [-4.3, -26.8, 1.12, 6, 0.76],
  [-1.7, -26.9, 0.68, 1, 2.85],
  [1.85, -27.1, 0.88, 7, 3.6],
  [13.9, -27.4, 0.68, 0, 0.87],
  [17.7, -27.25, 1.09, 1, 3.88],
  [25.8, -28.3, 0.97, 2, 0.54, 1.08, true],
  [30.34, -21.3, 0.79, 3, 3.05],
  [29.6, -13.7, 0.93, 6, 0.56],
  [29.2, -11.2, 0.53, 1, 4.9],
  [31.28, 6.5, 0.86, 7, 3.64],
  [29.5, 8.04, 0.59, 3, 3.89],
  [29.5, 17.7, 0.97, 1, 0.81],
  [30.8, 20.6, 0.63, 6, 3.15],
  [31.1, 26.1, 0.73, 7, 0.7],
  [-24.3, 32.4, 0.91, 1, 0.52],
  [-26.4, 32.7, 0.59, 7, 3.94],
  [-12.7, 41.6, 0.92, 1, 2.2, 1.05, true],
  [-11.9, 39.1, 0.52, 7, 0.43],
  [-10.4, 43.12, 0.84, 0, 1.2],
  [-11.9, 44.4, 0.51, 2, 1.4, 0.96, true],
  [-23.61, 45.1, 0.88, 6, 0.71],
  [-24.94, 47.1, 0.48, 7, 0.241],
  [17.6, 36.35, 1.04, 1, 3.74],
  [19.9, 35.25, 0.71, 7, 0.6],
  [23.8, 32.6, 0.68, 1, 4.9, 1, true],
];

// Colour neighbouring crowns in broad patches of light and shade before
// instanceSheet packs them. Leaf tips share the parent crown's colours.
export function tintCanopy(model) {
  for (const mesh of model.children) {
    const fir = mesh.name === 'Firs • layered sprays';
    if (!fir && mesh.name !== 'Grove • broad crowns') continue;
    const { rootPos, hue } = mesh.userData.instances;
    for (let i = 0; i < hue.count; i++) {
      const x = rootPos.getX(i) / 2048,
        z = rootPos.getZ(i) / 2048;
      const d = Math.max(Math.abs(x), Math.abs(z));
      const flank = smooth(30, 58, d);
      const mass = noise(0.061 * x + 4.41, 0.059 * z + 1.37) - 0.52;
      const gap = noise(0.11 * x + 2, 0.086 * z - 6.4) - 0.5;
      const deep = 0.114 * flank + 0.022 - 0.171 * mass - 0.035 * gap;
      if (fir) {
        hue.setXYZ(
          i,
          hue.getX(i) * (1 - 1.39 * deep),
          hue.getY(i) * (1 - 0.72 * deep),
          hue.getZ(i) * (1 + 0.23 * deep),
        );
      } else {
        hue.setXYZ(
          i,
          0.648 + (hue.getX(i) - 0.648) * 0.81 - 1.36 * deep,
          0.742 + (hue.getY(i) - 0.742) * 0.81 - deep,
          hue.getZ(i),
        );
      }
    }
  }
}
