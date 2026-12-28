import { Shape } from '../../scenery/core.js';
import { tone } from './sculpt.js';
import { dressed } from './planes.js';
import { foldedRoof } from './roof.js';
import { slab, ware } from './courtyard.js';
import { piece, box, group, STONE } from './kit.js';
import { ash, dusk, sun, LIT, FOLDED, WOODGRAIN } from './timberline.js';

// A common bay width sets the rhythm of the hall, shed and bakehouse.
export const boardWidth = 0.177;

// The wide cheeks of a corner take most of the turn. Shallow joints
// leave the centre of each board in one light, even at village scale.
// Each face takes openings [from, to, sill, head] in local units, from
// bottom to top. In a gable, head can vary along the cut for an arch.
export function workshop(
  p,
  { left, right, back, front, floor, radius, wood, roof, ridge, eaves, bays, entry = [], east = [], west = [] },
) {
  const { height, thickness } = foldedRoof(
    p,
    roof,
    [left, eaves[0]],
    ridge,
    [right, eaves[1]],
    back,
    front,
    bays,
  );
  const wall = new Shape();
  // Run the timber just into the soffit, even along the recessed seams.
  const ceiling = (x, z) => height(x, z) - thickness + 0.043;

  // Turn the foot under the body and let reflected light reach the heel.
  function course(columns, low, high) {
    for (const [i, [x, z, nx, nz, tint]] of columns.entries()) {
      const top = ceiling(x, z);
      const y0 = typeof low === 'function' ? low(x) : low;
      const y1 = high ?? top;
      const foot = y0 === floor;
      const rows = [[y0, foot ? -0.081 : 0, foot ? 0.76 : 0.96]];
      if (foot) rows.push([floor + 0.034, -0.024, 0.88], [floor + 0.111, 0, 0.97]);
      if (high === undefined) rows.push([Math.max(y0 + 0.018, top - 0.15), 0, 0.965]);
      rows.push(high === undefined ? [y1, -0.015, 0.76] : [y1, 0, 1]);
      for (const [j, [y, offset, value]] of rows.entries()) {
        const k = wall.point(x + nx * offset, y, z + nz * offset, tone(value * tint));
        if (i && j) wall.quad(k - rows.length - 1, k - 1, k, k - rows.length);
      }
    }
  }

  // Inset the joints a little, with wider boards between openings.
  const levels = [1, 0.965, 1.022, 0.98, 1.016, 0.99];
  let count = 0;
  function run(from, to, nx, nz, edge, cuts) {
    const along = nz || -nx;
    const stops = [...new Set([from, to, ...cuts.flatMap(([a, b]) => [a, b])])].sort((a, b) => (a - b) * along);
    for (let j = 1; j < stops.length; j++) {
      const a = stops[j - 1],
        b = stops[j];
      const holes = cuts.filter(([l, r]) => l < (a + b) / 2 && r > (a + b) / 2);
      const n = Math.max(1, Math.round(Math.abs(b - a) / 0.295));
      const step = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const light = levels[count++ % levels.length];
        const columns = [
          [0, -0.004, 0.84],
          [0.079, 0, light],
          [0.5, 0.003, light * 1.016],
          [0.921, 0, light],
          [1, -0.004, 0.84],
        ].map(([t, out, tint]) => {
          const u = a + (i + t) * step;
          return [nz ? u : edge + nx * out, nx ? u : edge + nz * out, nx, nz, tint];
        });
        let start = floor;
        for (const [, , bottom, head] of holes) {
          if (start !== bottom) course(columns, start, bottom);
          start = head;
        }
        course(columns, start);
      }
    }
  }
  run(left + radius, right - radius, 0, 1, front, entry);
  run(front - radius, back + radius, 1, 0, right, east);
  run(right - radius, left + radius, 0, -1, back, []);
  run(back + radius, front - radius, -1, 0, left, west);
  for (const [cx, cz, turn] of [
    [right - radius, front - radius, 0],
    [right - radius, back + radius, 1],
    [left + radius, back + radius, 2],
    [left + radius, front - radius, 3],
  ]) {
    const segments = 8;
    const columns = Array.from({ length: segments + 1 }, (_, i) => {
      const t = i / segments;
      const a = ((turn + t) * Math.PI) / 2;
      const nx = Math.sin(a),
        nz = Math.cos(a);
      const seam = i === 0 || i === segments;
      const r = radius - (seam ? 0.004 : 0);
      return [cx + r * nx, cz + r * nz, nx, nz, seam ? 0.84 : 1];
    });
    course(columns, floor);
  }
  piece(p, wall.geometry(), wood, 0, 0, 0, WOODGRAIN);
  return height;
}

// Section through the rounded lip of a cut-out. Width and height refer
// to the carpenter's opening. A small return covers its square corners.
export function reveal(p, c, x, y, z, w, h, r, depth, finish = WOODGRAIN) {
  const lip = Math.min(0.061, 0.089 * h);
  const outside = Math.max(lip, 0.31 * r);
  const profile = [
    [-0.032, outside, 0.79],
    [0.014, outside, 0.96],
    [0.037, outside - 0.014, 1.055],
    [0.044, 0, 1.056],
    [0.033, -lip * 0.62, 0.987],
    [0.007, -lip * 0.78, 0.91],
    [-depth, -lip * 0.78, 0.74],
  ];
  const rows = profile.map(([at, d, value]) => [at, w + 2 * d, h + 2 * d, r + d, 0, 0, value]);
  ware(p, c, x, y, z, rows, finish).rotation.x = Math.PI / 2;
}

// Set the glass a little behind the rim. A sliver of dark wood between
// it and the light makes the opening readable from across the village.
export function slot(p, x, y, z, length, h, angle) {
  const light = group(p, x, y, z, angle);
  reveal(light, 0x4e3935, 0, 0, 0, length, h, h * 0.291, 0.056, FOLDED);
  box(light, dusk, 0, 0, -0.138, length, h, 0.054, 0.017, WOODGRAIN);
  panel(light, sun, 0, 0, -0.049, length - 0.094, h - 0.07, 0.028, h * 0.21, LIT);
  panel(light, ash, 0.166 * length, 0, -0.007, 0.048, h - 0.02, 0.062, 0.019, FOLDED);
}

export function panel(p, c, x, y, z, w, h, d, r, finish = WOODGRAIN) {
  const board = slab(p, c, x, y, z - d / 2, w, d, h, r, finish, 0.025);
  board.rotation.x = Math.PI / 2;
  board.userData.axis = w > h ? 0 : 2;
  return board;
}

// Rough-cut flags are bedded independently. A few subtle planes in the
// edge catch the same light as the surrounding worn stones.
export function flagstone(p, c, h, points) {
  const field = new Shape();
  // Ease the corners in plan while retaining the irregular long cuts.
  const rim = points.flatMap(([x, z], i) => {
    function tangent(j) {
      const [u, v] = points[(i + j + points.length) % points.length];
      const t = Math.min(0.39, 0.119 / Math.hypot(u - x, v - z));
      return [(u - x) * t, (v - z) * t];
    }
    const [ax, az] = tangent(-1),
      [bx, bz] = tangent(1);
    return [0, 1 / 3, 2 / 3, 1].map((t) => [
      x + ax * (1 - t) ** 2 + bx * t * t,
      z + az * (1 - t) ** 2 + bz * t * t,
    ]);
  });
  const n = rim.length;
  const centre = (axis) => rim.reduce((a, b) => a + b[axis], 0) / n;
  const cx = centre(0),
    cz = centre(1);
  for (const [j, [y, cut, value]] of [
    [-0.022, 0.009, 0.72],
    [h - 0.041, 0, 0.92],
    [h - 0.012, 0.012, 0.981],
    [h, 0.046, 1],
  ].entries()) {
    for (const [k, [x, z]] of rim.entries()) {
      const dx = cx - x,
        dz = cz - z,
        r = cut / Math.hypot(dx, dz);
      const m = field.point(x + r * dx, y, z + r * dz, tone(value));
      const next = k === n - 1 ? m + 1 - n : m + 1;
      if (j) field.quad(m - n, m, next, next - n);
    }
  }
  const top = field.point(cx, h + 0.004, cz);
  for (let k = 0; k < n; k++) field.tri(top, 3 * n + ((k + 1) % n), 3 * n + k);
  dressed(p, c, field, 0.566, STONE);
}
