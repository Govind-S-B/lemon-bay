import { carve } from '../../scenery/stone.js';
import { Shape, random, mix } from '../../scenery/core.js';
import { piece, group, box, timber, drum, relief, WOOD, METAL, CANVAS, STONE } from './kit.js';
import { dressed, hew } from './planes.js';
import { smoke } from './effects.js';

export const umber = 0x613d2c,
  heart = 0x865537,
  sap = 0xb98048,
  soot = 0x362932;
export const granite = 0x988b84,
  chalk = 0xc7b19a,
  slate = 0x585369;
export const sides = [-1, 1];

export function block(p, c, x, y, z, w, h, d, seed = 0) {
  const a = group(p, x, y, z);
  const r = random(seed + 1349);
  const rx = w / 2,
    rz = d / 2,
    b = h / 2;
  const cut = Math.min(0.091, 0.148 * h, 0.165 * w, 0.161 * d),
    k = cut * 0.712;
  const n = (2 * cut) / Math.min(w, d);
  const layer = hew(
    a,
    c,
    [
      [-b, rx - k, rz - k, 0, 0, 0.859, n * 0.61],
      [-b + cut, rx, rz, 0, 0, 0.953, n],
      [b - cut, rx * 0.997, rz, r(-k, k) * 0.46, r(-k, k) * 0.46, 1, n * 1.17, r(-k, k) * 0.18],
      [b, rx - k, rz - k, 0, 0, 1.036, n * 0.776],
    ],
    n,
    0.229,
    STONE,
  );
  const pos = layer.userData.shape.attributes.position;
  // Tool marks change the cut by millimetres, leaving the courses level.
  for (let j = 0; j < pos.count; j++) {
    const a = pos.getX(j),
      b = pos.getY(j),
      c = pos.getZ(j);
    pos.setXYZ(
      j,
      a + 0.147 * k * Math.sin(21 * c + 112 * b + seed),
      b,
      c + 0.193 * k * Math.cos(a * 24 + seed),
    );
  }
  return a;
}

export function post(parent, x, z, height, width, color = heart, lean = 0) {
  const p = group(parent, x, 0, z);
  const a = width * 0.5;
  const piece = hew(
    p,
    color,
    [
      [0.008, a * 1.1, a * 1.1, 0, 0, 0.762],
      [height * 0.09, a * 1.081, a * 1.05, 0, 0, 0.919],
      [height * 0.704, a * 0.939, a * 0.98, lean * 0.66, 0, 1.031],
      [height, a * 0.991, a * 1.012, lean, 0, 0.938],
    ],
    0.192,
    0.115,
    WOOD,
  );
  piece.userData.axis = 1;
  return p;
}

export function bolt(p, x, y, z, r = 0.057, color = 0x514850) {
  const b = drum(p, color, x, y, z, r, 0.47 * r, r * 0.841, METAL, 8, 0.27 * r);
  b.rotation.x = Math.PI * 0.5;
  return b;
}

export function boards(p, x, y, z, width, height, thickness, colors, n, mat = WOOD) {
  const r = random(Math.round(521 + x * 1412 + y * 936));
  const a = group(p, x, y, z);
  for (let j = 0; j < n; j++) {
    const face = box(
      a,
      colors[j % colors.length],
      0,
      ((j + 0.5) * height) / n - height * 0.5,
      r(-0.009, 0.007),
      width,
      height / n + 0.008,
      thickness,
      0.023,
      mat,
    );
    face.rotation.x = r(-0.031, 0.008);
  }
  return a;
}

// A deep passage with an actual opening. Its wall is split into two
// shoulders, a pitched header and an inner reveal. +z looks out.
export function portal(
  p,
  x,
  z,
  w,
  h,
  { wood = heart, frame = sap, recess = 0.629, bottom = 0.024, step = granite } = {},
) {
  const a = group(p, x, bottom, z);
  const r = w * 0.5,
    j = h * 0.724,
    t = 0.116 * w;
  const profile = [
    [-r, 0],
    [-r, j],
    [-0.351 * w, h * 0.913],
    [0, h],
    [0.345 * w, h * 0.926],
    [r, j],
    [r, 0],
  ];
  const cap = profile.slice(1, -1);
  const surround = cap.map(([x, y]) => [x * (1 + t / r), y + t]);
  const deep = group(a, 0, 0, -recess);
  box(deep, 0x201920, 0, h * 0.5, -0.046, w + t, 1.09 * h, 0.104, 0.012);
  for (const s of sides) {
    const x = s * (r + 0.046);
    timber(a, umber, x, j * 0.5, -recess * 0.476, 0.156, j + 0.082, recess + 0.097, 0.021);
    timber(a, wood, s * (r + t * 0.5), j * 0.51, -0.003, t, j + 0.106, 0.298, 0.026);
  }
  const shape = [...cap, [r, h + 0.139], [-r, h + 0.139]];
  relief(a, umber, 0, 0, -recess * 0.498, shape, recess + 0.035, 0.011, WOOD);
  relief(a, frame, 0, 0, 0.039, [...cap, ...surround.reverse()], 0.231, 0.018, WOOD);
  block(a, step, 0, 0.037, -recess * 0.156, w + 0.163, 0.099, recess + 0.645, 19);
  return a;
}

// A ridge is swept through a row of pads. Short cuts along both rims
// catch the skylight. Channels between panels expose the darker backing.
function pad(parent, profile, z0, z1, thickness, c, bevel, material, variation, tone = 1) {
  const g = new Shape(),
    len = profile.length;
  const edge = Math.min(bevel, 0.22 * (z1 - z0));
  const sections = [
    [z0, -edge],
    [z0 + edge, 0],
    [mix(z0, z1, 0.53), variation],
    [z1 - edge, 0],
    [z1, -edge],
  ];
  for (const [j, [z, h]] of sections.entries()) {
    for (const [i, [x, y, shade = 1]] of profile.entries()) {
      const k = tone * shade * (j === 0 || j === 4 ? 0.953 : 1);
      const x1 = x + variation * Math.sin(3 * z + 1.34 * i) * 0.41;
      const v = y + h + variation * 0.753 * Math.sin(x * 2.312 + z * 1.12);
      const q = g.point(x1, v, z, [k, k, k]);
      const u = g.point(x1 * 0.996, v - thickness - h, z, [k * 0.772, k * 0.718, k * 0.683]);
      if (i && j) {
        const prev = q - 2 * len;
        g.quad(prev - 2, q - 2, q, prev);
        g.quad(prev - 1, prev + 1, u, u - 2);
      }
      if (j && (i === 0 || i === len - 1)) {
        if (!i) g.quad(q - 2 * len, u - 2 * len, u, q);
        else g.quad(u - 2 * len, q - 2 * len, q, u);
      }
      if (i && (j === 0 || j === sections.length - 1)) {
        if (j === 0) g.quad(q - 2, q, u, u - 2);
        else g.quad(u - 2, u, q, q - 2);
      }
    }
  }
  const board = dressed(parent, c, g, 0.138, material);
  board.userData.axis = 0;
  return board;
}

export function thatch(
  p,
  { rx, depth, level, rise, colors, n = 6, thick = 0.217, seed = 9183, hide = 0x704226 },
) {
  const r = random(seed);
  const profile = [
    [-1, -0.421, 0.777],
    [-0.991, -0.22, 0.898],
    [-0.951, -0.029, 0.978],
    [-0.861, 0.064],
    [-0.301, 0.866],
    [-0.112, 0.982],
    [0.036, 1],
    [0.188, 0.925],
    [0.893, 0.063],
    [0.949, -0.014],
    [0.99, -0.208, 0.951],
    [1, -0.422, 0.898],
  ].map(([x, y, f]) => [rx * x, y * rise, f]);
  const roof = group(p, 0, level, 0);
  const back = profile.map(([x, y]) => [x * 0.994, y - 0.02]);
  pad(roof, back, -depth / 2 + 0.033, depth / 2 - 0.042, thick, hide, 0.012, WOOD, 0);
  const step = depth / n;
  for (let j = 0; j < n; j++) {
    const z = (j / n - 0.5) * depth;
    const swatch = colors[j % colors.length];
    pad(roof, profile, z + 0.006, z + step - 0.006, thick, swatch, 0.022, CANVAS, r(0.006, 0.017));
    if (!j) continue;
    // Bindings follow the pitch, including the little downturned eaves.
    const slit = profile.map(([x, y]) => [x * 1.006, y + 0.016]);
    pad(roof, slit, z - 0.014, z + 0.014, thick + 0.03, hide, 0.004, WOOD, 0);
  }
  return roof;
}

export function flue(p, x, y, z, w, h, scale = 1) {
  const a = group(p, x, y, z);
  const side = w * 0.49;
  block(a, slate, 0, 0.117, 0, w + 0.121, 0.261, w + 0.119, 917);
  for (let j = 0; j < 4; j++) {
    const wall = group(a, 0, 0, 0, j * Math.PI * 0.5);
    block(wall, 0x94847f, 0, h * 0.498, side * 0.692, w * 0.782, h, 0.334 * w, 22 + j);
    block(wall, chalk, 0, h, side * 0.8, w * 0.821, 0.173, 0.242 * w, 36 + j);
    if (j === 0 || j === 3)
      block(wall, 0xb49b90, w * 0.11, h * 0.458, side * 0.955, 0.477 * w, 0.157, 0.102, 92);
    box(wall, 0x48383b, 0, h * 0.49, side * 0.515, w * 0.52, h * 0.947, 0.048, 0.013);
  }
  for (const sx of sides)
    for (const sz of sides) {
      block(a, 0x8e7b72, sx * side * 0.697, h * 0.489, sz * side * 0.695, w * 0.257, h * 0.933, w * 0.25, 81);
      block(a, chalk, sx * side * 0.775, h, sz * side * 0.775, w * 0.21, 0.161, w * 0.217, 32);
    }
  box(a, 0x201a23, 0, 0.162, 0, w * 0.672, 0.028, w * 0.694, 0.003);
  return smoke(a, 0, h + 0.073, 0, scale);
}

// Cut from the same stock as the shore. Width, height and depth are the
// dimensions of the course it occupies. Blocks have a flatter bearing face.
export function fieldstone(p, c, x, y, z, w, h, d, seed, turn = 0, squared = true) {
  const mesh = piece(p, carve(seed, squared, false).rounded, c, x, y + h * 0.196, z, STONE);
  mesh.scale.set(w * 0.532, h * 0.813, d * 0.534);
  mesh.rotation.y = turn;
  return mesh;
}
