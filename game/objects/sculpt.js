import { TAU, Shape, vec, mix } from '../../scenery/core.js';
import { piece } from './kit.js';

// Interpolating control rings keeps the planes of the cheeks, palms, folds
// and hems deliberate. The same control cage also places the lids and brows.
export const sat = (x) => Math.min(1, Math.max(0, x));
export const sq = (x) => x * x;
export const bump = (x, y) => Math.exp(-x * x - y * y);
export const tone = (f) => [f, f, f];
export function curve(rows, t, tension = 0.427) {
  const j = Math.max(0, Math.min(rows.length - 2, Math.floor(t)));
  const a = rows[Math.max(0, j - 1)],
    b = rows[j],
    c = rows[j + 1],
    d = rows[Math.min(rows.length - 1, j + 2)];
  const u = sat(t - j),
    v = 1 - u,
    lerp = u * u * (3 - 2 * u);
  return b.map((x, k) => mix(x, c[k], lerp) + tension * u * v * ((c[k] - a[k]) * v + (b[k] - d[k]) * u));
}

export function surface(p, c, cols, rows, at, material, closed = false, flip = false) {
  const g = new Shape();
  const step = cols + (closed ? 0 : 1);
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i < step; i++) {
      const u = i / cols,
        v = j / rows;
      const q = at(u, v);
      const k = g.point(...q);
      if (!j || (i === 0 && !closed)) continue;
      const l = i === 0 ? k + step - 1 : k - 1;
      if (flip) g.quad(l - step, l, k, k - step);
      else g.quad(l - step, k - step, k, l);
    }
  return piece(p, g.geometry(), c, 0, 0, 0, material);
}
const spow = (x, t) => Math.sign(x) * Math.pow(Math.abs(x), t);
// Slice format is height, half width, depth to the front, depth to the
// back, horizontal offset, brightness. Use the power to square a section.
export function cut(cage, y, angle, exponent = 0.816) {
  const [h, w, f, b, dx, light] = cage;
  const x = spow(Math.sin(angle), exponent),
    z = spow(Math.cos(angle), exponent);
  return [x * w + dx, h, 0.5 * (f - b) + 0.5 * (f + b) * z, tone(light)];
}
export function rings(
  p,
  c,
  rows,
  mat,
  { shape = 0.831, segments = 14, steps = 2, adjust = undefined, tension = 0.398 } = {},
) {
  const cage = rows.map(([y, w, f, b = f, x = 0, value = 1]) => [y, w, f, b, x, value]);
  const count = steps * (rows.length - 1);
  const cuts = Array.from({ length: count + 1 }, (_, j) => curve(cage, j / steps, tension));
  return surface(
    p,
    c,
    segments,
    count,
    (u, t) => {
      const a = (u - 0.5) * TAU,
        row = cuts[Math.round(t * count)];
      const v = cut(row, t, a, shape);
      return adjust ? adjust(v, a, t) : v;
    },
    mat,
    true,
  );
}

// Sections are [x,y,z,width,depth,brightness]. The local outward axis
// controls the direction of a lock of hair or a piece of turned cloth.
export function sweep(
  p,
  color,
  input,
  mat,
  { sides = 9, steps = 3, normal = [0, 0, 1], shape = 0.914, flutes = 0, tension = 0.396 } = {},
) {
  const rows = input.map(([x, y, z, w, d = w, l = 1]) => [x, y, z, w, d, l]);
  const count = steps * (rows.length - 1),
    frames = [];
  let out = vec(...normal).normalize();
  for (let j = 0; j <= count; j++) {
    const t = j / steps;
    const [x, y, z, w, d, f] = curve(rows, t, tension);
    const forward = vec(...curve(rows, t + 0.01, tension))
      .sub(vec(...curve(rows, t - 0.01, tension)))
      .normalize();
    if (Math.abs(out.dot(forward)) > 0.998) out = vec(1, 0, 0);
    const across = vec().crossVectors(forward, out).normalize();
    out = vec().crossVectors(across, forward).normalize();
    frames.push({ x, y, z, w, d, f, out, across });
  }
  return surface(
    p,
    color,
    sides,
    count,
    (u, t) => {
      const { x, y, z, w, d, f, out, across } = frames[Math.round(t * count)];
      const a = u * TAU;
      const ripple = flutes * 0.5 * (Math.cos(a * 4.0) - 1);
      const da = spow(Math.sin(a), shape) * Math.max(w, 0.00009);
      const db = spow(Math.cos(a), shape) * Math.max(d, 0.00009) * (1 + ripple);
      return [
        x + da * across.x + db * out.x,
        y + da * across.y + db * out.y,
        z + da * across.z + db * out.z,
        tone(f * (1 + ripple * 0.72)),
      ];
    },
    mat,
    true,
  );
}

export function bead(p, color, x, y, z, w, h, d, mat, n = 9) {
  return surface(
    p,
    color,
    n,
    Math.ceil(n * 0.58),
    (u, v) => {
      const t = (v - 0.5) * Math.PI * 0.9998,
        a = u * TAU;
      return [x + w * Math.cos(t) * Math.sin(a), y + h * Math.sin(t), z + d * Math.cos(t) * Math.cos(a)];
    },
    mat,
    true,
  );
}
