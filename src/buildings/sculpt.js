import { TAU, Shape, vec, mix, clamp, ringProfile } from '../rendering/meshes.js';
import { piece, form, stamp } from '../rendering/geometry.js';

function section(n, shape, shift = 0) {
  return form('section' + [n, shape, shift], () => ringProfile(n, shape, shift));
}

// Most workshop vertices tint their material with a single brightness.
// Use three channels for painted surfaces such as the crust of a loaf.
export function shade(g, x, y, z, red = 1, green = red, blue = red) {
  g.p.push(x, y, z);
  g.c.push(red, green, blue);
  return g.p.length / 3 - 1;
}

function curve(rows, t, tension) {
  const j = clamp(Math.floor(t), 0, rows.length - 2);
  const a = rows[Math.max(0, j - 1)],
    b = rows[j],
    c = rows[j + 1],
    d = rows[Math.min(rows.length - 1, j + 2)];
  const u = clamp(t - j),
    v = 1 - u,
    lerp = u * u * (3 - 2 * u),
    bend = tension * u * v;
  return b.map((x, k) => mix(x, c[k], lerp) + bend * ((c[k] - a[k]) * v + (x - d[k]) * u));
}

// A strip joins two rows of vertices. Its seam closes the profile first,
// preserving the original triangle order along roofs and mouldings.
export function stitch(g, width, rows, closed = true, flip = false) {
  const end = g.p.length / 3;
  for (let j = end - width * rows; j < end; j += width)
    for (let i = closed ? 0 : 1; i < width; i++) {
      const k = j + i, l = i ? k - 1 : j + width - 1;
      if (flip) g.quad(l - width, l, k, k - width);
      else g.quad(l - width, k - width, k, l);
    }
}

export function grid(width, rows, draw, closed = true, flip = false) {
  const g = new Shape(width * (rows + 1));
  for (let j = 0; j <= rows; j++) draw(g, j);
  stitch(g, width, rows, closed, flip);
  return g.geometry();
}

// Emit one vertex per sample. The last argument is the row number.
export function surface(p, c, cols, rows, draw, material, closed = false, flip = false, key) {
  const width = closed ? cols : cols + 1;
  return stamp(p, c, 0, 0, 0, material, key, () => grid(width, rows, (g, j) => {
    for (let i = 0; i < width; i++) draw(g, i / cols, j / rows, j);
  }, closed, flip));
}

// Symmetric slices give height, half width, half depth and optional brightness.
// The exponent squares off the cross section of a basket or a sack.
export function rings(
  p,
  c,
  rows,
  mat,
  { shape = 0.831, segments = 14, steps = 2, draw } = {},
) {
  const key = !draw && 'o' + [shape, segments, steps, rows[0].length, rows];
  return stamp(p, c, 0, 0, 0, mat, key, () => {
    const count = steps * (rows.length - 1), ring = section(segments, shape, 0.5);
    return grid(segments, count, (g, j) => {
      const [h, w, d, value] = curve(rows, j / steps, 0.398);
      for (let i = 0; i < segments; i++) {
        const x = ring[2 * i] * w, z = d * ring[2 * i + 1];
        if (draw) draw(g, x, h, z, value ?? 1, (i / segments - 0.5) * TAU);
        else shade(g, x, h, z, value);
      }
    });
  });
}

// Follow a rail, handle or stream using [x, y, z, width, depth, brightness].
export function sweep(
  p,
  color,
  input,
  mat,
  { sides = 9, steps = 3, normal = [0, 0, 1], shape = 0.914, tension = 0.396 } = {},
) {
  const rows = input.map(([x, y, z, w, d, l]) => [x, y, z, w, d ?? w, l ?? 1]);
  const count = steps * (rows.length - 1);
  const out = vec(...normal).normalize(), across = vec(), forward = vec(), before = vec();
  const ring = section(sides, shape);
  const geometry = grid(sides, count, (g, j) => {
    // Rotate one frame along the path per row.
    const at = j / steps;
    const [x, y, z, w, d, f] = curve(rows, at, tension);
    before.fromArray(curve(rows, at - 0.01, tension));
    forward.fromArray(curve(rows, at + 0.01, tension)).sub(before).normalize();
    if (Math.abs(out.dot(forward)) > 0.998) out.set(1, 0, 0);
    across.crossVectors(forward, out).normalize();
    out.crossVectors(across, forward).normalize();
    const a = Math.max(w, 0.00009), b = Math.max(d, 0.00009);
    for (let i = 0; i < sides; i++) {
      const da = ring[2 * i] * a, db = ring[2 * i + 1] * b;
      shade(
        g,
        x + da * across.x + db * out.x,
        y + da * across.y + db * out.y,
        z + da * across.z + db * out.z,
        f,
      );
    }
  });
  return piece(p, geometry, color, 0, 0, 0, mat);
}

export function bead(p, color, y, w, h, d, mat, n) {
  return surface(
    p,
    color,
    n,
    Math.ceil(n * 0.58),
    (g, u, v) => {
      const t = (v - 0.5) * Math.PI * 0.9998,
        a = u * TAU;
      shade(g, w * Math.cos(t) * Math.sin(a), y + h * Math.sin(t), d * Math.cos(t) * Math.cos(a));
    },
    mat,
    true,
  );
}
