import { Shape } from '../../scenery/core.js';
import { tone } from './sculpt.js';
import { dressed } from './planes.js';
import { box, group, relief, STONE } from './kit.js';
import { roofSeam, FOLDED, WOODGRAIN } from './timberline.js';

// A common bay width sets the rhythm of the hall, shed and bakehouse.
export const boardWidth = 0.177;

// The village carpenter cuts each board from sill to roof, including
// the short pieces over a doorway or the curve of the baker's lintel.
export function staves(p, colors, left, right, z, sill, top, count) {
  const pitch = (right - left) / count;
  for (let i = 0; i < count; i++) {
    const x = left + pitch * (i + 0.5);
    const half = pitch / 2 - 0.008;
    const foot =
      typeof sill === 'function'
        ? Array.from({ length: 5 }, (_, j) => {
            const u = half * (j / 2 - 1);
            return [u, sill(x + u)];
          })
        : [
            [-half, sill],
            [half, sill],
          ];
    const head = (u) => (typeof top === 'function' ? top(x + u) : top);
    const color = colors[(count + 5 * i) % colors.length];
    const board = relief(
      p,
      color,
      x,
      0,
      z,
      [...foot, [half, head(half)], [-half, head(-half)]],
      0.039,
      0.005,
      WOODGRAIN,
    );
    board.userData.axis = 1;
  }
}

// A single mitred section keeps the ridge closed even when the two
// pitches differ. Each standing seam runs down both sides of the fold.
export function foldedRoof(p, color, left, ridge, right, back, front, bays) {
  const depth = front - back;
  const mid = (back + front) / 2;
  const section = [left, ridge, right];
  relief(
    p,
    color,
    0,
    0,
    mid,
    [...section, ...[right, ridge, left].map(([x, y]) => [x, y - 0.064])],
    depth,
    0.007,
    FOLDED,
  );
  for (const [[x0, y0], [x1, y1]] of [
    [left, ridge],
    [ridge, right],
  ]) {
    const pitch = group(p, (x0 + x1) / 2, (y0 + y1) / 2, mid);
    pitch.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    const run = Math.hypot(x1 - x0, y1 - y0);
    for (let i = 1; i < bays; i++) {
      const z = depth * (i / bays - 0.5);
      roofSeam(box(pitch, color, 0, 0.012, z, run - 0.006, 0.023, 0.021, 0.004, FOLDED));
    }
  }
}

// Rough-cut flags are bedded independently. A few subtle planes in the
// edge catch the same light as the surrounding worn stones.
export function flagstone(p, c, h, points) {
  const field = new Shape();
  const n = points.length;
  const centre = (axis) => points.reduce((a, b) => a + b[axis], 0) / n;
  const cx = centre(0),
    cz = centre(1);
  for (const [j, [y, cut, value]] of [
    [-0.022, 0.009, 0.72],
    [h - 0.024, 0, 0.957],
    [h, 0.022, 1],
  ].entries()) {
    for (const [k, [x, z]] of points.entries()) {
      const dx = cx - x,
        dz = cz - z,
        r = cut / Math.hypot(dx, dz);
      const m = field.point(x + r * dx, y, z + r * dz, tone(value));
      const next = k === n - 1 ? m + 1 - n : m + 1;
      if (j) field.quad(m - n, m, next, next - n);
    }
  }
  const top = field.point(cx, h + 0.004, cz);
  for (let k = 0; k < n; k++) field.tri(top, 2 * n + ((k + 1) % n), 2 * n + k);
  dressed(p, c, field, 0.126, STONE);
}
