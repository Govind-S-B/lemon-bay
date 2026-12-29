import { surface, tone, sat } from './sculpt.js';
import { lime } from './fresco.js';

export const milk = 0xffebc7,
  sand = 0xe6c492,
  tile = 0xc05534,
  teal = 0x438278,
  night = 0x332232,
  ink = 0x382630,
  cedar = 0x86402d,
  apricot = 0xf8ab53;
export const ease = (a, b, t) => {
  const k = sat((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// Section through a moulded plaster wall, planter or kiln. Each ring gives
// height, width, depth and corner radius, with an optional shift and value.
export function ware(p, color, x, y, z, rows, finish = lime, deform) {
  const sides = 5;
  const node = surface(
    p,
    color,
    4 * sides,
    rows.length - 1,
    (u, v) => {
      const [h, w, d, r, dx = 0, dz = 0, value = 1] = rows[Math.round(v * (rows.length - 1))];
      const i = Math.round(u * 4 * sides),
        corner = Math.floor(i / sides);
      const a = (corner + (i % sides) / (sides - 1)) * Math.PI * 0.5;
      const radius = Math.min(r, 0.499 * w, 0.499 * d);
      const s = (corner < 2 ? 1 : -1) * (w * 0.5 - radius) + radius * Math.sin(a);
      const t = (corner === 0 || corner === 3 ? 1 : -1) * (d * 0.5 - radius) + radius * Math.cos(a);
      const point = [s + dx, h, t + dz, tone(value)];
      return deform ? deform(point, s, t, v) : point;
    },
    finish,
    true,
  );
  node.position.set(x, y, z);
  return node;
}

// y is the underside. A tight roll on a broader corner keeps the edge
// bright without blowing the whole plane up like a cushion.
export function slab(p, color, x, y, z, w, h, d, r = 0.14, finish = lime, edge = 0.031) {
  const e = Math.min(h * 0.31, r * 0.71, edge, w * 0.22, d * 0.22);
  return ware(
    p,
    color,
    x,
    y,
    z,
    [
      [0, 0.001, 0.001, 0.001],
      [0, w - 2 * e, d - 2 * e, r - e, 0, 0, 0.89],
      [e, w, d, r, 0, 0, 0.94],
      [h - e, w, d, r],
      [h, w - 2 * e, d - 2 * e, r - e, 0, 0, 1.039],
      [h, 0.001, 0.001, 0.001],
    ],
    finish,
  );
}

export function step(p, color, x, z, w, d, h = 0.105, angle = 0, finish = lime) {
  slab(p, color, x, 0.003, z, w, h, d, 0.22, finish, 0.027).rotation.y = angle;
}
