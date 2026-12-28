// The corners of plaster, a folded hem, a door cut from the same pattern.
// Each horizontal section is [y, half width, half depth, radius, x, z, shade].
import { Shape, TAU, vec } from '../../scenery/core.js';
import { ball, CANVAS, drum, GOLD, group, LEAF, piece, STONE, WOOD } from '../../game/objects/kit.js';
import { rings, sweep, tone } from '../../game/objects/sculpt.js';

export const plaster = 0xffe9be,
  cream = 0xffedca,
  butter = 0xffbd39,
  brick = 0xc44830,
  leather = 0x663632,
  cedar = 0x995632,
  honey = 0xc78048,
  ink = 0x291f2d,
  flagstone = 0xb39a89,
  lilac = 0x746371;

export function cut(p, color, sections, finish = 0, corners = 3) {
  const g = new Shape();
  const n = 4 * (corners + 1);
  const first = sections[0],
    last = sections[sections.length - 1];
  function loop([y, w, d, radius, x = 0, z = 0, light = 1]) {
    const r = Math.min(w * 0.998, d * 0.998, radius);
    for (let j = 0; j < 4; j++) {
      const dx = (w - r) * (j < 2 ? 1 : -1);
      const dz = (d - r) * (j === 0 || j === 3 ? 1 : -1);
      for (let k = 0; k <= corners; k++) {
        const a = ((j + k / corners) * TAU) / 4;
        g.point(x + dx + r * Math.sin(a), y, z + dz + r * Math.cos(a), tone(light));
      }
    }
  }
  for (const row of sections) loop(row);
  for (let j = 1; j < sections.length; j++) {
    const base = (j - 1) * n;
    for (let i = 0; i < n; i++) {
      const a = base + i,
        b = base + ((i + 1) % n);
      g.quad(a, b, b + n, a + n);
    }
  }
  // Duplicate flat cap vertices so the curve stops cleanly at its tangency.
  for (const row of [first, last]) {
    const k = g.point(row[4] || 0, row[0], row[5] || 0, tone(row[6] ?? 1));
    loop(row);
    for (let j = 0; j < n; j++) {
      const a = k + 1 + j,
        b = k + 1 + ((j + 1) % n);
      if (row === first) g.tri(k, b, a);
      else g.tri(k, a, b);
    }
  }
  return piece(p, g.geometry(), color, 0, 0, 0, finish);
}

export function slab(p, c, x, y, z, w, h, d, r = 0.13, finish = 0, bevel = 0.035) {
  const a = w / 2,
    b = d / 2,
    half = h / 2,
    e = Math.min(bevel, half * 0.75, a * 0.4, b * 0.4, r * 0.8);
  const node = cut(
    p,
    c,
    [
      [-half, a - e, b - e, r - e, 0, 0, 0.81],
      [-half + 0.36 * e, a - 0.23 * e, b - 0.23 * e, r - 0.23 * e, 0, 0, 0.91],
      [-half + e, a, b, r],
      [half - e, a, b, r],
      [half - 0.28 * e, a - 0.29 * e, b - 0.29 * e, r - 0.29 * e],
      [half, a - e, b - e, r - e],
    ],
    finish,
    r < 0.115 ? 2 : 3,
  );
  node.position.set(x, y, z);
  return node;
}

export function mark(p, c, x, y, z, w, h, d, r = 0.13, finish = 0, e = 0.026) {
  const node = slab(p, c, x, y, z, w, d, h, r, finish, e);
  node.rotation.x = Math.PI / 2;
  return node;
}

// Front-facing cut openings have one empty dark field. One bright stroke
// belongs to the occupant – a shutter, a sill, or a little brass latch.
export function slit(p, x, y, z, w, h, color = honey, turn = 0) {
  const frame = group(p, x, y, z, turn);
  const r = w * 0.43;
  mark(frame, leather, 0, 0, -0.031, w + 0.117, h + 0.122, 0.154, r + 0.055, WOOD);
  mark(frame, ink, 0, 0.002, 0.054, w, h, 0.039, r);
  slab(frame, color, 0, -h * 0.5 - 0.043, 0.078, w + 0.218, 0.098, 0.22, 0.047, WOOD);
  return frame;
}

export function door(p, x, y, z, w, h, color, turn = 0) {
  const frame = group(p, x, y, z, turn);
  const r = w * 0.33;
  mark(frame, leather, 0, h / 2, 0, w + 0.176, h + 0.176, 0.24, r + 0.088, WOOD, 0.045);
  mark(frame, ink, 0, h / 2, 0.113, w + 0.065, h + 0.067, 0.067, r + 0.038);
  mark(frame, color, -0.02, h / 2, 0.149, w - 0.04, h, 0.059, r, WOOD);
  mark(frame, ink, -w * 0.04, h * 0.724, 0.185, w * 0.187, w * 0.294, 0.026, w * 0.09);
  mark(frame, leather, w * 0.229, h * 0.401, 0.184, 0.124, 0.194, 0.042, 0.046);
  ball(frame, butter, w * 0.229, h * 0.421, 0.244, 0.073, 0.069, 0.071, GOLD);
  slab(frame, flagstone, 0, -0.02, 0.113, w + 0.274, 0.21, 0.525, 0.123, STONE, 0.055);
  return frame;
}

// Model both surfaces of a sheet. u travels across the fold, v travels
// down it. Keep the hem substantial even as the surface turns vertical.
export function cloth(p, color, cols, rows, at, thickness = 0.055, finish = CANVAS, flip = false) {
  const g = new Shape();
  const grid = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const [x, y, z, shade = 1] = at(i / cols, j / rows);
      grid.push({ v: vec(x, y, z), shade });
    }
  }
  const step = cols + 1,
    len = grid.length;
  for (let k = 0; k < len; k++) {
    const i = k % step;
    const dx = grid[i === cols ? k : k + 1].v.clone().sub(grid[i === 0 ? k : k - 1].v);
    const dv = grid[k + step >= len ? k : k + step].v.clone().sub(grid[k < step ? k : k - step].v);
    const n = dv
      .cross(dx)
      .normalize()
      .multiplyScalar(flip ? -1 : 1);
    grid[k].n = n;
  }
  for (const side of [1, -1]) {
    for (const { v, n, shade } of grid) {
      const q = v.clone().addScaledVector(n, thickness * side * 0.5);
      g.point(q.x, q.y, q.z, tone(shade * (side > 0 ? 1 : 0.68)));
    }
  }
  function face(a, b, c, d) {
    if (flip) g.quad(a, d, c, b);
    else g.quad(a, b, c, d);
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * step + i;
      face(a, a + step, a + step + 1, a + 1);
      face(a + len, a + len + 1, a + len + step + 1, a + len + step);
    }
  }
  function edge(a, b) {
    const k = g.p.length / 3;
    for (const i of [b, a, a + len, b + len]) {
      g.point(...g.p.slice(i * 3, i * 3 + 3), tone(i < len ? 0.89 : 0.69));
    }
    face(k, k + 1, k + 2, k + 3);
  }
  for (let j = 0; j < rows; j++) {
    edge(j * step, (j + 1) * step);
    edge((j + 1) * step + cols, j * step + cols);
  }
  for (let i = 0; i < cols; i++) {
    edge(i + 1, i);
    edge(rows * step + i, rows * step + i + 1);
  }
  return piece(p, g.geometry(), color, 0, 0, 0, finish);
}

// Each plant is a rosette with folded, tapered leaves like the tree crowns.
export function sprig(p, x, y, z, s, angle = 0, count = 6) {
  const plant = group(p, x, y, z, angle);
  plant.scale.setScalar(s);
  for (let i = 0; i < count; i++) {
    const leaf = group(plant, 0, 0, 0, i * 2.4);
    const roll = 0.36 * Math.cos(2.11 * i);
    const reach = 0.73 + 0.21 * Math.sin(1.2 * i);
    const rise = 0.64 - 0.27 * roll + 0.24 * Math.cos(2.21 * i);
    const c = [0x5a9a30, 0x387439, 0x7baa32, 0x609334][i % 4];
    sweep(
      leaf,
      c,
      [
        [0, 0, 0, 0.025, 0.025, 0.55],
        [0, rise * 0.65, 0.35 * reach, 0.233, 0.126, 0.77],
        [roll * 0.3, rise, reach * 0.73, 0.37, 0.144],
        [roll * 0.6, rise * 0.85, reach, 0.235, 0.094],
        [roll * 0.71, rise * 0.56, reach * 1.16, 0.011, 0.01],
      ],
      LEAF,
      { normal: [0, 1, 0], steps: 1, sides: 6 },
    );
  }
  return plant;
}

export function pot(p, x, z, s = 1, angle = 0) {
  const jar = group(p, x, 0.016, z, angle);
  jar.scale.setScalar(s);
  rings(
    jar,
    0xdb7046,
    [
      [0, 0.182, 0.18],
      [0.076, 0.246, 0.229],
      [0.33, 0.299, 0.285],
      [0.409, 0.261, 0.25],
      [0.429, 0.284, 0.276],
      [0.481, 0.279, 0.26],
      [0.482, 0.234, 0.237],
      [0.35, 0.213, 0.22],
    ],
    0,
    { segments: 12, steps: 1, shape: 0.96 },
  );
  drum(jar, leather, 0, 0.4, 0, 0.219, 0.07, 0.214, 0, 10);
  sprig(jar, 0, 0.41, 0, 0.43, 0.74);
  return jar;
}

export function stone(p, x, z, w, d, angle = 0, c = flagstone, h = 0.118) {
  const a = slab(p, c, x, h * 0.37, z, w, h, d, 0.28 * Math.min(w, d), STONE, 0.042);
  a.rotation.y = angle;
  return a;
}
