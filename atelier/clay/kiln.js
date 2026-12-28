// The same hand-cut shoulder runs round a wall, a door and a pot.
// A section has four short corner arcs with long, deliberately flat sides.
import { Shape, rgb, tint, vec, TAU, random } from '../../scenery/core.js';
import { group, piece, joint, rod, timber, ball, STONE, WOOD, LEAF, LAMP } from '../../game/objects/kit.js';
import { sweep } from '../../game/objects/sculpt.js';

export const lime = 0xf4dfb5,
  terra = 0xc56841,
  rust = 0x9d422b,
  soil = 0x59372e,
  date = 0x714030,
  bark = 0x915130,
  honey = 0xc58647,
  brass = 0xf1ab32,
  marl = 0xc29d7d;

export function move(p, name, ...rest) {
  const g = joint(p, ...rest);
  g.name = name;
  return g;
}

// Average planes, not triangles. Even a panel with a very long diagonal
// gets the same little roll of light at both ends.
export function panels(p, color, lines, finish = STONE, roll = 0.63, closed = true) {
  const base = rgb(color),
    n = lines[0].length,
    count = lines.length;
  const N = lines.map((row) => row.map(() => vec()));
  const faces = [];
  for (let j = 1; j < count; ++j) {
    for (let i = 0; i < n - (closed ? 0 : 1); ++i) {
      const e = (i + 1) % n;
      const corners = [
        [j - 1, i],
        [j - 1, e],
        [j, e],
        [j, i],
      ];
      const [a, b, c, d] = corners.map(([k, l]) => vec(...lines[k][l]));
      const normal = c.sub(a).cross(d.sub(b)).normalize();
      for (const [k, l] of corners) N[k][l].add(normal);
      faces.push([corners, normal]);
    }
  }
  for (const row of N) for (const normal of row) normal.normalize();
  const mesh = new Shape(),
    normals = [];
  for (const [corners, normal] of faces) {
    const ids = corners.map(([k, l]) => {
      const [x, y, z, v = 1] = lines[k][l];
      normals.push(normal.clone().lerp(N[k][l], roll).normalize());
      return mesh.point(x, y, z, tint(base, v));
    });
    mesh.quad(...ids);
  }
  const g = mesh.geometry();
  for (let i = 0; i < normals.length; ++i) {
    const a = normals[i];
    g.attributes.normal.setXYZ(i, a.x, a.y, a.z);
  }
  return piece(p, g, 0xffffff, 0, 0, 0, finish);
}

function corners(w, d, r, low, n) {
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const a = k < 1 || k > 2 ? low : r;
    const [rx, rz] = Array.isArray(a) ? a : [a, a];
    const u = Math.min(w * 0.999, rx),
      v = Math.min(d * 0.999, rz);
    for (let j = 0; j <= n; ++j) {
      const angle = ((k + j / n) * Math.PI) / 2;
      pts.push([
        (k < 2 ? 1 : -1) * (w - u) + u * Math.sin(angle),
        (k === 0 || k === 3 ? 1 : -1) * (d - v) + v * Math.cos(angle),
      ]);
    }
  }
  return pts;
}

// Rows [height, half width, half depth, corner, x, z, value].
// The last loop folds in to close the top unless a hollow lip is wanted.
export function mantle(
  p,
  color,
  rows,
  { finish = STONE, roll = 0.67, steps = 3, open = false, bend, flutes } = {},
) {
  let lines = rows.map(([y, w, d, r, x = 0, z = 0, l = 1], j) =>
    corners(w, d, r, r, steps).map(([dx, dz], i) => {
      const q = [x + dx, y, z + dz, l];
      return bend ? bend(q, j, dx / w, dz / d, i) : q;
    }),
  );
  if (flutes) {
    // Lightly press each hollow into the rim and let the marks dwindle
    // before the roof reaches its crown. Keep the original corner planes.
    const intervals = lines[1].map(([x, , z], i, row) => {
      const [a, , c] = row[(i + 1) % row.length];
      return Math.max(1, Math.round(Math.hypot(a - x, c - z) / 0.39));
    });
    lines = lines.map((row, j) => {
      const [, w, d, , dx = 0, dz = 0] = rows[j];
      const depth = flutes[j] || 0;
      const out = [];
      for (const [i, p] of row.entries()) {
        const q = row[(i + 1) % row.length];
        for (let k = 0; k < intervals[i] * 5; k++) {
          const u = k / (intervals[i] * 5);
          const t = k % 5;
          const [x, y, z, v] = p.map((m, l) => m + (q[l] - m) * u);
          const gain = depth * [0, 0.587, 1, 0.91, 0.498][t];
          const edge = depth * [1, 0.162, 0, 0.023, 0.197][t];
          out.push([
            x + (gain * (x - dx)) / w,
            y + gain * 0.65,
            z + (gain * (z - dz)) / d,
            v * (1 - edge * 1.92),
          ]);
        }
      }
      return out;
    });
  }
  if (!open) {
    const last = lines.at(-1);
    const center = [0, 1, 2, 3].map((k) => last.reduce((s, a) => s + a[k], 0) / last.length);
    lines.push(last.map((q) => q.map((v, k) => center[k] + (v - center[k]) * 0.0001)));
  }
  return panels(p, color, lines, finish, roll);
}

// Rows [forward distance, width, height, upper arch radii, sill, value].
// The section turns back inside the reveal, so a door casts a real shadow.
export function portal(p, color, rows, finish = STONE, roll = 0.68) {
  const lines = rows.map(([z, w, h, r, base = 0, l = 1]) =>
    corners(0.5 * w, 0.5 * h, r, Math.min(0.094, w * 0.16), 4).map(([x, y]) => [x, base + 0.5 * h - y, z, l]),
  );
  return panels(p, color, lines, finish, roll);
}

export function paving(p, x, z, w, d, h = 0.11, angle = 0, color = marl, y = 0) {
  const step = group(p, x, y, z, angle);
  const r = Math.min(d * 0.33, w * 0.25);
  mantle(
    step,
    color,
    [
      [0, w / 2, d / 2, r, 0, 0, 0.73],
      [h * 0.73, w / 2, d / 2, r],
      [h, w / 2 - 0.031, d / 2 - 0.024, r, 0.013, -0.009, 1.05],
    ],
    { steps: 2, roll: 0.41 },
  );
  return step;
}

export function entry(p, x, y, z, w, h, color, turn = 0) {
  const q = group(p, x, y, z, turn);
  const r = w * 0.43;
  portal(
    q,
    date,
    [
      [-0.125, w + 0.15, h + 0.1, r],
      [0.075, w + 0.15, h + 0.1, r],
      [0.116, w + 0.066, h + 0.046, r],
      [0.111, w - 0.065, h - 0.023, r],
      [0.019, w - 0.09, h - 0.031, r, 0, 0.39],
    ],
    WOOD,
  );
  portal(
    q,
    color,
    [
      [0.018, w - 0.09, h - 0.04, r],
      [0.046, w - 0.149, h - 0.07, r],
      [0.046, 0.004, 0.003, 0.001, h * 0.4],
    ],
    WOOD,
    0.3,
  );
  timber(q, soil, 0, h * 0.49, 0.049, 0.019, h * 0.926, 0.023, 0.004);
  for (const s of [-1, 1]) ball(q, brass, s * 0.078, h * 0.433, 0.078, 0.049, 0.069, 0.045);
  return q;
}

export function lightwell(parent, x, y, z, w, h, turn = 0, glow = false) {
  const p = group(parent, x, y, z, turn);
  const r = w * 0.43;
  portal(
    p,
    date,
    [
      [-0.091, w + 0.12, h + 0.11, r, -0.058],
      [0.058, w + 0.12, h + 0.11, r, -0.058],
      [0.1, w + 0.042, h + 0.052, r, -0.021],
      [0.101, w, h, r],
      [0.036, w, h, r, 0, 0.43],
    ],
    WOOD,
  );
  portal(
    p,
    glow ? 0xffb950 : 0x2c3237,
    [
      [0.036, w, h, r],
      [0.036, 0.001, 0.001, 0.001, h * 0.5],
    ],
    glow ? LAMP : 0,
    0.1,
  );
  if (w > 0.37) {
    timber(p, bark, 0.062 * w, h * 0.492, 0.069, 0.045, h, 0.061, 0.01);
    timber(p, bark, 0, h * 0.656, 0.069, w, 0.042, 0.052, 0.01);
  }
  timber(p, honey, 0, -0.051, 0.063, w + 0.221, 0.091, 0.191, 0.031);
  return p;
}

// Broad folded leaves laid over a darker, low mass. Keep each tip simple
// enough to read from above at the scale of the people in the lanes.
export function herb(p, x, y, z, size, seed, flower = 0) {
  const r = random(seed),
    q = group(p, x, y, z, r(0, TAU));
  q.scale.setScalar(size);
  for (let j = 0; j < 8; j++) {
    const l = group(q, 0, 0, 0, j * 2.4);
    const w = r(0.153, 0.267),
      h = r(0.57, 1.22),
      length = r(0.52, 0.89);
    sweep(
      l,
      [0x548537, 0x679b35, 0x316c3e, 0x91ad32][j % 4],
      [
        [0, 0, 0.04, 0.018, 0.014, 0.44],
        [-0.052, h * 0.52, length * 0.31, w * 0.7, 0.06, 0.78],
        [0, h * 0.77, length * 0.746, w, 0.079, 1],
        [0.07, h * 0.67, length, 0.002, 0.002, 1.08],
      ],
      LEAF,
      { sides: 5, steps: 2, normal: [0, 1, 0] },
    );
  }
  if (flower)
    for (let j = 0; j < 3; ++j) {
      const end = [Math.sin(j * 2.4) * 0.446, r(0.75, 1.16), Math.cos(j * 2.4) * 0.446];
      rod(q, 0x749134, [0, 0.11, 0], end, 0.038, LEAF, 0.017, 5);
      ball(q, flower, ...end, 0.205, 0.186, 0.194, 0, 0);
      ball(q, brass, end[0], end[1] + 0.132, end[2], 0.092, 0.077, 0.09, 0, 0);
    }
  return q;
}

export function pot(p, x, y, z, s, seed, flower) {
  const q = group(p, x, y, z);
  q.scale.setScalar(s);
  mantle(
    q,
    terra,
    [
      [0, 0.35, 0.35, 0.33],
      [0.048, 0.44, 0.43, 0.4],
      [0.55, 0.574, 0.575, 0.56],
      [0.576, 0.617, 0.612, 0.61],
      [0.712, 0.618, 0.618, 0.607],
      [0.749, 0.577, 0.585, 0.575],
      [0.746, 0.502, 0.506, 0.489],
      [0.611, 0.486, 0.48, 0.47, 0, 0, 0.47],
    ],
    { open: true, steps: 2 },
  );
  mantle(
    q,
    soil,
    [
      [0.583, 0.501, 0.506, 0.48, 0, 0, 0.669],
      [0.663, 0.499, 0.502, 0.489],
      [0.709, 0.173, 0.171, 0.164],
    ],
    { steps: 2 },
  );
  herb(q, 0, 0.641, 0, 0.779, seed, flower);
  return q;
}
