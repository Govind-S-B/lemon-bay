import { WOODGRAIN } from './timberline.js';
import { shade, grid } from './sculpt.js';
import { stamp } from '../rendering/geometry.js';

export const milk = 0xffebc7,
  teal = 0x438278,
  ink = 0x382630,
  cedar = 0x86402d;

const corners = Array.from({ length: 20 }, (_, i) => {
  const j = Math.floor(i / 5);
  const a = (j + (i % 5) / 4) * Math.PI * 0.5;
  return [j < 2 ? 1 : -1, j === 0 || j === 3 ? 1 : -1, Math.sin(a), Math.cos(a)];
});

// Section through a moulded plaster wall, planter or kiln. Each ring gives
// height, width, depth, corner radius and optional brightness.
function mould(rows) {
  return grid(corners.length, rows.length - 1, (g, j) => {
    const [h, w, d, r, value] = rows[j];
    const radius = Math.min(r, 0.499 * w, 0.499 * d);
    const a = w * 0.5 - radius, b = d * 0.5 - radius;
    for (const [sx, sz, sin, cos] of corners)
      shade(g, sx * a + radius * sin, h, sz * b + radius * cos, value);
  });
}

export function ware(p, color, x, y, z, rows, finish) {
  return stamp(p, color, x, y, z, finish, 'w' + JSON.stringify(rows), () => mould(rows));
}

// y is the underside. A tight roll on a broader corner keeps the edge
// bright without blowing the whole plane up like a cushion.
export function slab(p, color, x, y, z, w, h, d, r, finish = WOODGRAIN, edge = 0.031) {
  const e = Math.min(h * 0.31, r * 0.71, edge, w * 0.22, d * 0.22);
  return stamp(p, color, x, y, z, finish, 'slab' + [w, h, d, r, e], () => mould([
    [0, 0.001, 0.001, 0.001],
    [0, w - 2 * e, d - 2 * e, r - e, 0.89],
    [e, w, d, r, 0.94],
    [h - e, w, d, r],
    [h, w - 2 * e, d - 2 * e, r - e, 1.039],
    [h, 0.001, 0.001, 0.001],
  ]));
}

export function step(p, color, x, z, w, d, h, angle, finish) {
  slab(p, color, x, 0.003, z, w, h, d, 0.22, finish, 0.027).rotation.y = angle;
}
