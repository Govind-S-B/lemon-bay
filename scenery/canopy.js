import { raster } from './raster.js';
import { rings, woodlandMesh } from './grove.js';
import * as T from 'three';
import { hardwood } from './bark.js';
import { pack, Shape, random, rgb, tint, TAU, smooth, mix, noise, vec } from './core.js';

// A tree is a broad cap and, on some trees, one or two offset boughs.
// Each row sets the centre, three radii, squareness of the footprint,
// fullness of the dome, lean and an offset from the tree's base colour.
// Broad oak, open fork, round lime, spreading elder, upright pear and
// a wind-trained crown. The smaller pads grow from a lower side branch.
const trees = [
  [
    [0.16, 3.69, 0.05, 1.58, 1.297, 1.47, 3.42, 3.04, 0.14, 1],
    [-1.315, 2.96, 0.52, 0.924, 0.784, 0.884, 3.04, 2.79, -0.18, 0.913],
  ],
  [
    [-0.638, 3.563, -0.17, 1.361, 1.401, 1.255, 2.87, 2.93, -0.138, 1],
    [1.081, 2.782, 0.373, 1.114, 0.874, 1.016, 3.3, 2.93, 0.188, 0.957],
  ],
  [[0.232, 3.48, 0.1, 1.587, 1.327, 1.563, 3.25, 2.989, 0.109, 0.986]],
  [
    [0.344, 3.915, 0.074, 1.449, 1.283, 1.387, 3.26, 2.983, 0.16, 1.018],
    [-1.047, 3.208, -0.451, 1.196, 1.139, 1.167, 3.12, 2.87, -0.223, 0.957],
    [-0.96, 2.836, 1.052, 0.884, 0.747, 0.791, 3.28, 2.69, 0.13, 0.919],
  ],
  [
    [-0.094, 3.77, -0.04, 1.342, 1.581, 1.276, 3.16, 2.85, 0.174, 0.994],
    [0.543, 2.864, -1.041, 0.837, 0.852, 0.805, 2.979, 2.75, -0.134, 0.901],
  ],
  [
    [0.231, 2.992, -0.271, 1.695, 1.092, 1.524, 3.24, 2.792, -0.179, 0.944],
    [-0.637, 3.991, 0.438, 1.121, 0.933, 0.972, 3.433, 2.889, -0.13, 1],
  ],
  // An old tree with an open fork, and its smaller two-stemmed relative.
  [
    [0.27, 4.164, -0.32, 1.518, 1.262, 1.294, 3.21, 2.83, 0.13, 1],
    [-1.387, 3.443, -0.056, 1.063, 0.907, 0.962, 3.12, 2.78, -0.176, 0.944],
    [1.538, 3.147, 0.29, 0.935, 0.84, 0.898, 3.14, 2.88, 0.188, 0.921],
  ],
  [
    [0.484, 3.642, -0.073, 1.256, 1.361, 1.226, 3.24, 3.08, 0.09, 1.012],
    [-1.019, 2.817, 0.311, 0.856, 0.774, 0.871, 2.94, 2.691, -0.26, 0.931],
  ],
];

// Low, spreading shapes tuck into the smaller spaces between rocks.
const shrubs = [
  [
    [-0.47, 1.19, -0.21, 1.33, 1.36, 1.441, 2.83, 2.56, -0.115, 0.981],
    [0.84, 0.77, -0.42, 1.097, 0.935, 0.951, 2.54, 2.25, 0.24, 0.94],
    [0.26, 0.746, 0.86, 0.884, 0.863, 0.814, 2.36, 2.52, 0.167, 0.926],
  ],
  [
    [0.29, 1.29, -0.13, 1.49, 1.438, 1.43, 2.95, 2.68, 0.204, 0.975],
    [-1.01, 0.768, 0.272, 1.064, 0.836, 1.18, 2.47, 2.29, -0.192, 0.951],
  ],
  [
    [-0.41, 1.327, 0.358, 1.35, 1.548, 1.2, 2.63, 2.35, 0.116, 0.993],
    [0.71, 0.919, -0.473, 1.245, 1.061, 1.08, 2.79, 2.562, 0.165, 0.947],
    [-0.796, 0.958, -0.829, 0.991, 1.08, 0.834, 2.31, 2.24, -0.124, 0.887],
  ],
];

const absPow = (x, n) => Math.pow(Math.abs(x), n);
const polar = (a, b) => vec(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b));

// Use the same continuous surface to lay out the broad planes, the turned
// edges and each individual leaf. Leaves can lie flush even over a corner.
function makeCap(profile, r, slot, density) {
  const [x, y, z, rx, ry, rz, p, q, lean, tone] = profile;
  const phase = r(-Math.PI, Math.PI),
    phi = r(-Math.PI, Math.PI);
  const ox = r(-15, 15),
    oz = r(-15, 15);
  const scale = Math.sqrt(rx * rz);
  const center = vec(x, y, z);
  function sample(d, point = vec(), n = vec()) {
    const a = Math.atan2(d.z, d.x),
      w = Math.sqrt(d.x * d.x + d.z * d.z),
      u = d.y;
    const px = absPow(d.x, p),
      pz = absPow(d.z, p),
      py = absPow(u, q);
    const base = px + pz;
    const ridge = Math.pow(base, q / p);
    const t = Math.pow(ridge + py, -1 / q);
    // A few broad turns lift the crown and pinch it above the trunk.
    const turn =
      0.053 * Math.cos(3 * a + phase + u) +
      0.048 * Math.cos(5 * a + phi - 1.46 * u) +
      0.021 * Math.sin(8 * a + 1.497 * phi + 2 * u) +
      0.011 * Math.cos(11 * a - phi + 2.94 * u);
    const roll =
      0.046 * Math.sin(5.1 * u + 1.93 * d.x + phase) + 0.024 * Math.cos(7.71 * d.z - 2.39 * d.x + phi);
    const edge = 1 + w * turn + roll + 0.09 * Math.min(0, u);
    const lift =
      0.067 * Math.sin(4 * d.z + 2.668 * d.x + phi) +
      0.052 * Math.cos(5.6 * d.x + phase) +
      0.029 * Math.sin(8.9 * d.z + phase) +
      0.016 * Math.sin(11 * d.x + 3.67 * d.z - phi);
    point.set(
      x + rx * t * (d.x * edge + lean * u),
      y + ry * (u * t + lift - 0.052 * d.x),
      z + rz * t * (d.z * edge - 0.067 * lean * u),
    );
    // Reuse the powers above for the analytic normal. At a pole, the
    // transverse gradients vanish even when q is slightly smaller than p.
    const m = base ? ridge / base : 0;
    const dx = d.x ? (m * px) / d.x : 0,
      dz = d.z ? (m * pz) / d.z : 0;
    n.set(dx / rx, ((u ? py / u : 0) - lean * dx) / ry, dz / rz).normalize();
    n.lerp(d, 0.168).normalize();
    return { point, n };
  }
  function contains(point) {
    const v = (point.y - y) / ry;
    if (Math.abs(v) > 0.91) return false;
    const a = (point.x - x) / rx - lean * v,
      b = (point.z - z) / rz;
    return Math.pow(absPow(a, p) + absPow(b, p), q / p) + absPow(v, q) < 0.66;
  }
  // The accents gather in broken arcs on the upper shoulder. Patches
  // facing the ground are wider and quieter in tone.
  function patch(d) {
    const k = noise(ox + d.x * 1.83 + d.y * 0.684, oz + d.z * 1.96 - d.y * 0.96);
    const b = noise(oz + d.y * 3.61 - d.z * 2.932, ox + d.x * 3.47 - d.z * 1.5);
    return 0.692 * k + 0.308 * b;
  }
  // Cap blade size on sparse trees. Below that density, thin out the
  // accents without making them wider.
  const step = (0.252 * Math.sqrt(scale / 1.54)) / Math.sqrt(Math.max(0.4, density));
  const area = TAU * scale * ry * 1.5;
  const count = Math.ceil(area / (step * step));
  return { sample, contains, center, patch, scale, step, count, tone, slot, marks: [] };
}

// Each cap gets a disc in a generated atlas. A polar projection puts the
// seam under the tree, away from its broad lit face. The UVs come from
// the same directions as the model, including the hem of every leaf.
const columns = 5;
const tileRows = Math.ceil((trees.flat().length + shrubs.flat().length) / columns);
function project(d, slot, uv = []) {
  const b = Math.min(2.32, Math.acos(Math.max(-1, Math.min(1, d.y))));
  const r = (0.204 * b) / Math.max(0.00001, Math.sqrt(d.x * d.x + d.z * d.z));
  uv[0] = ((slot % columns) + 0.5 + d.x * r) / columns;
  uv[1] = (Math.floor(slot / columns) + 0.5 + d.z * r) / tileRows;
  return uv;
}

function leafAtlas(tiles, renderer) {
  const tile = 192,
    size = columns * tile;
  const { mark, texture } = raster(
    renderer,
    size,
    tiles.reduce((sum, list) => sum + 3 * list.length, 0),
  );
  for (const marks of tiles) {
    marks.sort((a, b) => a.order - b.order);
    for (const { contour, amount, tint } of marks) {
      const dx = (contour[4] - contour[0]) * size,
        dy = (contour[5] - contour[1]) * size;
      const u = ((contour[2] - contour[6]) * size + 0.044 * dx) / 1.982;
      const v = ((contour[3] - contour[7]) * size + 0.044 * dy) / 1.982;
      const a = (dx - 0.064 * u) / 1.062,
        b = (dy - 0.064 * v) / 1.062;
      const x = contour[0] * size + 0.51 * a,
        y = contour[1] * size + 0.51 * b;
      mark(x + dx * 0.16, y + dy * 0.16, a, b, u, v, 34, amount * 0.331);
      mark(x + dx * 0.084, y + dy * 0.084, a, b, u, v, 34, amount * 0.859);
      mark(x, y, a, b, u, v, Math.round(121 + 214 * tint), -Math.min(0.98, amount * 1.43));
    }
  }
  return texture();
}

function shell(s, cap) {
  const { sample, tone, patch } = cap;
  const cols = cap.scale > 1.31 ? 28 : 20,
    rows = cap.scale > 1.31 ? 16 : 12;
  function vertex(d) {
    const { point: p, n } = sample(d);
    s.normals.push(n.x, n.y, n.z);
    s.marks.push(...project(d, cap.slot));
    return s.point(p.x, p.y, p.z, [tone, tone, tone], patch(d), d.y);
  }
  const pole = vertex(vec(0, 1, 0));
  for (let row = 1; row < rows; row++) {
    const start = s.p.length / 3;
    for (let i = 0; i < cols; i++) {
      const k = vertex(polar((TAU * i) / cols, (Math.PI * row) / rows));
      const next = start + ((i + 1) % cols);
      if (row === 1) s.tri(pole, next, k);
      else s.quad(k - cols, next - cols, next, k);
    }
  }
  const foot = vertex(vec(0, -1, 0));
  // Keep every turn of the outline. Only the flatter top and the hidden
  // underside can span wider intervals without shading the upper shoulders.
  const bands = rows === 16 ? [0, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16] : [0, 2, 3, 4, 5, 6, 7, 8, 9, 12];
  rings(s, cols, bands.length, (i, j) =>
    !j ? pole : bands[j] === rows ? foot : pole + 1 + (bands[j] - 1) * cols + i,
  );
  for (let i = 0; i < cols; i++) s.tri(foot, foot - cols + i, foot - cols + ((i + 1) % cols));
}

// Shield-shaped blades with a blunt end. The lip comes back down into
// the foliage, leaving only a sliver of its cooler underside in the light.
const outline = [
  [0, -0.51],
  [0.425, -0.424],
  [0.802, -0.271],
  [0.985, -0.091],
  [0.959, 0.109],
  [0.744, 0.29],
  [0.412, 0.456],
  [0.064, 0.552],
  [-0.35, 0.49],
  [-0.71, 0.337],
  [-0.918, 0.163],
  [-0.997, -0.044],
  [-0.871, -0.246],
  [-0.511, -0.41],
];
function leaf(s, r, cap, d, along, across, len, wid, depth, strength, bunch) {
  const { sample, tone } = cap;
  const phase = r(-0.123, 0.123),
    twist = r(-0.236, 0.236);
  const foldTint = r(-0.078, 0.078);
  const pigment = r(-0.047, 0.072);
  const mark = { contour: [], amount: strength, tint: pigment, order: d.y + r(-0.09, 0.09) };
  cap.marks.push(mark);
  const p = vec(),
    n = vec(),
    point = vec(),
    uv = [];
  function vertex(u, v, roll, shade) {
    const x = u + twist * (v + 0.302) * (v + 0.302),
      y = v + u * phase;
    point
      .copy(d)
      .addScaledVector(along, y * len)
      .addScaledVector(across, x * wid)
      .normalize();
    sample(point, p, n);
    const t = smooth(-0.453, 0.409, v);
    const height = (mix(-0.014, depth, t) + 0.014 * (1 - Math.abs(u)) - roll) * cap.scale;
    p.addScaledVector(n, height);
    const i = s.count++,
      k = i * 3;
    p.toArray(s.position, k);
    s.color[i] = tone;
    s.uv[2 * i] = bunch;
    s.uv[2 * i + 1] = point.y;
    project(point, cap.slot, uv);
    n.addScaledVector(across, u * 0.19)
      .addScaledVector(along, (t - 0.52) * 0.168)
      .normalize();
    n.toArray(s.normal, k);
    s.mark[k] = uv[0];
    s.mark[k + 1] = uv[1];
    s.mark[k + 2] = (pigment - 0.031 * (1 - t) + foldTint * Math.sign(u) + shade) * strength;
    return uv;
  }
  // A short central fold splits the blade, tapering into the last edge.
  vertex(-0.017, -0.183, 0, 0.024);
  vertex(0.018, 0.241, 0, 0.039);
  for (let j = 0; j < outline.length; j++) {
    const [u, v] = outline[j],
      uv = vertex(u, v, 0, 0.009 - 0.023 * Math.abs(u));
    // Only the root, shoulders and tip define the texture axes.
    if (!j || j % 4 === 3) mark.contour.push(uv[0], uv[1]);
  }
  // Only the exposed nine vertices turn under. The root sits in the shell.
  for (let i = 3; i <= 11; i++) {
    const [u, v] = outline[i];
    vertex(u * 1.026, v * 1.049, 0.033, -0.276 * smooth(-0.346, 0.127, v));
  }
}

// The same 25-vertex fold repeats on every cap. A single shared index
// buffer covers the largest specimen, each mesh drawing only its own prefix.
function folds(models) {
  const leaves = models.map((model) => model.tips).filter(Boolean);
  if (!leaves.length) return;
  const count = Math.max(...leaves.map((g) => g.attributes.position.count));
  const s = new Shape();
  for (let base = 0; base < count; base += 25) {
    for (let i = 0; i < outline.length; i++) {
      const a = base + 2 + i,
        b = base + 2 + ((i + 1) % outline.length);
      const mid = i >= 4 && i < 10 ? base + 1 : base;
      s.tri(mid, a, b);
      if (i >= 3 && i < 11) s.quad(a, a + outline.length - 3, b + outline.length - 3, b);
    }
    s.tri(base, base + 6, base + 1);
    s.tri(base, base + 1, base + 12);
  }
  const full = s.index.length;
  const edge = [2, 4, 6, 8, 9, 10, 12, 14];
  for (let base = 0; base < count; base += 25) {
    for (let i = 0; i < edge.length; i++) {
      const mid = i >= 2 && i < 6 ? base + 1 : base;
      s.tri(mid, base + edge[i], base + edge[(i + 1) % edge.length]);
    }
    s.tri(base, base + 6, base + 1);
    s.tri(base, base + 1, base + 12);
  }
  leaves[0].setIndex(s.index);
  const index = leaves[0].index;
  for (const g of leaves) {
    g.setIndex(index);
    g.userData.flat = full;
    g.setDrawRange(0, (g.attributes.position.count / 25) * 96);
  }
}

// Distribute the accents over the ledges in the canopy. The off-centre
// direction agrees within a patch, then turns downhill at the sides.
function mantle(s, caps, cap, r, density) {
  const { scale, step, count, sample } = cap;
  const phase = r(-Math.PI, Math.PI),
    drift = r(-Math.PI, Math.PI);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const a = phase + i * goldenAngle;
    const b = Math.acos(1 - (1.5 * (i + r(0.15, 0.85))) / count);
    const side = vec(-Math.sin(a), 0, Math.cos(a));
    const down = vec(Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b));
    const d = polar(a, b);
    const radius = step / scale;
    d.addScaledVector(side, r(-0.298, 0.298) * radius)
      .addScaledVector(down, r(-0.27, 0.27) * radius)
      .normalize();
    const { point, n } = sample(d);
    if (caps.some((other) => other !== cap && other.contains(point))) continue;
    const top = smooth(-0.42, 0.738, n.y);
    const bunch = cap.patch(d),
      accent = smooth(0.262, 0.718, bunch);
    const chance = 0.108 + 0.691 * top + 0.341 * accent - 0.176 * (1 - accent);
    if (r() > chance * Math.min(1, density / 0.4)) continue;
    const wind =
      drift + 0.992 * Math.sin(3.42 * d.x + 2.714 * d.z + phase) + 0.734 * Math.cos(4.916 * d.z + drift);
    const turn =
      Math.atan2(0.749 * Math.sin(wind - a), Math.sin(b) + 0.802 * Math.cos(b) * Math.cos(wind - a)) +
      r(-0.694, 0.694);
    // Account for stretch as the surface turns a corner.
    for (const w of [side, down]) {
      const delta = sample(d.clone().addScaledVector(w, 0.025).normalize()).point.distanceTo(point);
      w.multiplyScalar(0.025 / Math.max(0.017, delta));
    }
    const axis = down.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn));
    const across = side.clone().multiplyScalar(Math.cos(turn)).addScaledVector(down, -Math.sin(turn));
    const len = step * r(1.054, 1.57);
    const width = len * r(0.334, 0.506);
    const strength = (0.327 + 0.716 * accent) * (0.251 + 0.749 * top);
    leaf(s, r, cap, d, axis, across, len, width, r(0.021, 0.054) * (0.62 + 0.38 * accent), strength, bunch);
  }
}

function bough(s, from, to, w0, w1, tone) {
  const dir = to.clone().sub(from).normalize();
  const side = dir
    .clone()
    .cross(vec(0, 0, 1))
    .normalize();
  const up = dir.clone().cross(side);
  const start = s.p.length / 3;
  // Each four-ring shrub twig is flat-shaded, with 18 vertices per face.
  const offset = s.index.length;
  rings(s, 5, 2, (i, j) => offset + 36 * i + 14 * j);
  for (let i = 0; i < 9; i++) {
    const angle = (i * TAU) / 9 + 0.13;
    const norm = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    for (const [d, width, val] of [
      [0, w0, 0.76],
      [0.16, w0 * 0.94, 0.99],
      [0.87, w1 * 1.11, 1],
      [1, w1, 0.88],
    ]) {
      const p = from.clone().lerp(to, d).addScaledVector(norm, width);
      s.point(p.x, p.y, p.z, tint(tone, val * (0.959 + 0.079 * Math.sin(4.8 * i))));
    }
    const k = start + 4 * i,
      next = start + 4 * ((i + 1) % 9);
    for (let j = 0; j < 3; j++) s.quad(k + j, next + j, next + j + 1, k + j + 1);
  }
}

const leafChannels = Object.entries({ position: 3, normal: 3, color: 1, uv: 2, mark: 3 });

function specimen(profile, index, density, tiles, trunkSeed, tips) {
  const r = random(1469 + (index >= trees.length ? index - 2 : index) * 745);
  const caps = profile.map((p, i) => makeCap(p, r, tiles.length + i, density));
  const body = new Shape(),
    wood = new Shape();
  body.normals = [];
  body.marks = [];
  // Reuse the scratch arrays across species. Packing copies the active
  // prefixes into their final form before the next crown is generated.
  const limit = density > 0 ? 25 * caps.reduce((n, cap) => n + cap.count, 0) : 0;
  tips.count = 0;
  if (limit > (tips.color?.length ?? 0))
    for (const [name, width] of leafChannels) tips[name] = new Float32Array(width * limit);
  const bark = rgb(0x96512a);
  const shrub = index >= trees.length;
  const lower = 0.36;

  const elbow = vec(r(-0.14, 0.14), 0.816 * lower, r(-0.135, 0.135));
  if (shrub) bough(wood, vec(0, -0.2, 0), elbow, 0.343, 0.251, bark);
  for (const part of caps) {
    shell(body, part);
    if (density > 0) mantle(tips, caps, part, r, density);
    tiles.push(part.marks);
    if (!shrub) continue;
    const fork = elbow.clone().lerp(part.center, 0.643);
    fork.y -= 0.19;
    bough(wood, elbow.clone().add(vec(0, -0.128, 0)), fork, 0.249, 0.192, bark);
    bough(wood, fork.clone().add(vec(0, -0.102, 0)), part.center, 0.193, 0.139, bark);
  }
  // Balance the broad analytic normal with the actual sculpted surface.
  const volume = woodlandMesh(body);
  volume.setAttribute('mark', new T.Float32BufferAttribute(body.marks, 2));
  const normal = volume.getAttribute('normal');
  for (let i = 0; i < normal.count; i++) {
    const n = vec()
      .fromBufferAttribute(normal, i)
      .lerp(vec().fromArray(body.normals, 3 * i), 0.62)
      .normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  const relief = tips.count ? new T.BufferGeometry() : null;
  if (relief) {
    for (const [name, width] of leafChannels) {
      const data = tips[name].subarray(0, tips.count * width);
      relief.setAttribute(name, new T.BufferAttribute(data, width));
    }
    pack(relief);
  }
  return {
    body: volume,
    tips: relief,
    stems: shrub ? [{ wood: woodlandMesh(wood, true) }] : hardwood(caps, index, trunkSeed),
  };
}

// Paint the leaf contours once and retain only the shared texture and
// meshes. The placement seed never affects their geometry or tile order.
export function canopyModels(density = 1, trunkSeed = 8367, renderer) {
  const tiles = [],
    tips = {};
  const models = trees
    .concat(shrubs)
    .map((profile, i) => specimen(profile, i, density, tiles, trunkSeed, tips));
  folds(models);
  return {
    trees: models.slice(0, trees.length),
    shrubs: models.slice(trees.length),
    atlas: leafAtlas(tiles, renderer),
  };
}
