import { knots } from '../rendering/knots.js';
import { rings, ringFaces, fixed, foliage } from './grove.js';
import * as T from '../../vendor/three.module.js';
import { hardwood, radial } from './bark.js';
import { Shape, clamp, strokes, pack, staticBuffers, soften, random, rgb, tint, TAU, smooth, mix, noise, vec } from '../rendering/meshes.js';

// Each tree starts with a crown and up to two side boughs.
// Rows specify centre, radii, footprint and dome powers, lean and tint.
const trees = [
  knots`
    .16 3.69 .05 1.58 1.297 1.47 3.42 3.04 .14 1,
    -1.315 2.96 .52 .924 .784 .884 3.04 2.79 -.18 .913
  `,
  knots`
    -.638 3.563 -.17 1.361 1.401 1.255 2.87 2.93 -.138 1,
    1.081 2.782 .373 1.114 .874 1.016 3.3 2.93 .188 .957
  `,
  knots`.232 3.48 .1 1.587 1.327 1.563 3.25 2.989 .109 .986`,
  knots`
    .344 3.915 .074 1.449 1.283 1.387 3.26 2.983 .16 1.018,
    -1.047 3.208 -.451 1.196 1.139 1.167 3.12 2.87 -.223 .957,
    -.96 2.836 1.052 .884 .747 .791 3.28 2.69 .13 .919
  `,
  knots`
    -.094 3.77 -.04 1.342 1.581 1.276 3.16 2.85 .174 .994,
    .543 2.864 -1.041 .837 .852 .805 2.979 2.75 -.134 .901
  `,
  knots`
    .231 2.992 -.271 1.695 1.092 1.524 3.24 2.792 -.179 .944,
    -.637 3.991 .438 1.121 .933 .972 3.433 2.889 -.13 1
  `,
  // An old tree with an open fork, and its smaller two-stemmed relative.
  knots`
    .27 4.164 -.32 1.518 1.262 1.294 3.21 2.83 .13 1,
    -1.387 3.443 -.056 1.063 .907 .962 3.12 2.78 -.176 .944,
    1.538 3.147 .29 .935 .84 .898 3.14 2.88 .188 .921
  `,
  knots`
    .484 3.642 -.073 1.256 1.361 1.226 3.24 3.08 .09 1.012,
    -1.019 2.817 .311 .856 .774 .871 2.94 2.691 -.26 .931
  `,
];

// Low, spreading shapes tuck into the smaller spaces between rocks.
const shrubs = [
  knots`
    -.47 1.19 -.21 1.33 1.36 1.441 2.83 2.56 -.115 .981,
    .84 .77 -.42 1.097 .935 .951 2.54 2.25 .24 .94,
    .26 .746 .86 .884 .863 .814 2.36 2.52 .167 .926
  `,
  knots`
    .29 1.29 -.13 1.49 1.438 1.43 2.95 2.68 .204 .975,
    -1.01 .768 .272 1.064 .836 1.18 2.47 2.29 -.192 .951
  `,
  knots`
    -.41 1.327 .358 1.35 1.548 1.2 2.63 2.35 .116 .993,
    .71 .919 -.473 1.245 1.061 1.08 2.79 2.562 .165 .947,
    -.796 .958 -.829 .991 1.08 .834 2.31 2.24 -.124 .887
  `,
];

const absPow = (x, n) => Math.pow(Math.abs(x), n);

// Sample the same surface for shell and leaves so corners stay flush.
function makeCap([x, y, z, rx, ry, rz, p, q, lean, tone], r, slot, density) {
  const phase = r(Math.PI),
    phi = r(Math.PI);
  const ox = r(15),
    oz = r(15);
  const scale = Math.sqrt(rx * rz);
  const center = vec(x, y, z);
  function sample(d, point, n) {
    const { x: dx, y: u, z: dz } = d;
    const a = Math.atan2(dz, dx), w = Math.sqrt(dx * dx + dz * dz);
    const px = absPow(dx, p),
      pz = absPow(dz, p),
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
      0.046 * Math.sin(5.1 * u + 1.93 * dx + phase) + 0.024 * Math.cos(7.71 * dz - 2.39 * dx + phi);
    const edge = 1 + w * turn + roll + 0.09 * Math.min(0, u);
    const lift =
      0.067 * Math.sin(4 * dz + 2.668 * dx + phi) +
      0.052 * Math.cos(5.6 * dx + phase) +
      0.029 * Math.sin(8.9 * dz + phase) +
      0.016 * Math.sin(11 * dx + 3.67 * dz - phi);
    point.set(
      x + rx * t * (dx * edge + lean * u),
      y + ry * (u * t + lift - 0.052 * dx),
      z + rz * t * (dz * edge - 0.067 * lean * u),
    );
    if (!n) return;
    // At a pole the transverse gradients vanish, even for q < p.
    const m = base ? ridge / base : 0;
    const gx = dx ? (m * px) / dx : 0, gz = dz ? (m * pz) / dz : 0;
    n.set(gx / rx, ((u ? py / u : 0) - lean * gx) / ry, gz / rz).normalize();
    n.lerp(d, 0.168).normalize();
    return w;
  }
  function contains(point) {
    const v = (point.y - y) / ry;
    if (Math.abs(v) > 0.91) return false;
    const a = (point.x - x) / rx - lean * v,
      b = (point.z - z) / rz;
    return Math.pow(absPow(a, p) + absPow(b, p), q / p) + absPow(v, q) < 0.66;
  }
  function patch(d) {
    const k = noise(ox + d.x * 1.83 + d.y * 0.684, oz + d.z * 1.96 - d.y * 0.96);
    const b = noise(oz + d.y * 3.61 - d.z * 2.932, ox + d.x * 3.47 - d.z * 1.5);
    return 0.692 * k + 0.308 * b;
  }
  // Limit blade width below 40% density, then thin the accents.
  const step = (0.252 * Math.sqrt(scale / 1.54)) / Math.sqrt(Math.max(0.4, density));
  const area = TAU * scale * ry * 1.5;
  const count = Math.ceil(area / (step * step));
  return { sample, contains, center, patch, scale, step, count, tone, slot, marks: [] };
}

// Project shell and leaf directions onto one atlas disc per cap, seam underneath.
const profiles = trees.concat(shrubs);
const columns = 5, tileRows = Math.ceil(profiles.flat().length / columns);
function project(cap, d, p, n, uv) {
  const { slot } = cap, span = cap.sample(d, p, n);
  const b = Math.min(2.32, Math.acos(clamp(d.y, -1, 1)));
  const r = (0.204 * b) / Math.max(0.00001, span);
  uv[0] = ((slot % columns) + 0.5 + d.x * r) / columns;
  uv[1] = (Math.floor(slot / columns) + 0.5 + d.z * r) / tileRows;
}

export const atlasSize = columns * 192;
function leafAtlas(tiles) {
  const size = atlasSize;
  const { mark, data } = strokes(tiles.reduce((sum, list) => sum + 3 * list.length, 0));
  for (const marks of tiles) {
    marks.sort((a, b) => a[0] - b[0]);
    for (const [, amount, tint, x0, y0, x1, y1, x2, y2, x3, y3] of marks) {
      const dx = (x2 - x0) * size, dy = (y2 - y0) * size;
      const u = ((x1 - x3) * size + 0.044 * dx) / 1.982;
      const v = ((y1 - y3) * size + 0.044 * dy) / 1.982;
      const a = (dx - 0.064 * u) / 1.062,
        b = (dy - 0.064 * v) / 1.062;
      const x = x0 * size + 0.51 * a,
        y = y0 * size + 0.51 * b;
      mark(x + dx * 0.16, y + dy * 0.16, a, b, u, v, 34, amount * 0.331);
      mark(x + dx * 0.084, y + dy * 0.084, a, b, u, v, 34, amount * 0.859);
      mark(x, y, a, b, u, v, Math.round(121 + 214 * tint), -Math.min(0.98, amount * 1.43));
    }
  }
  return data;
}

function shell(s, cap) {
  const { tone, patch } = cap, color = [tone, tone, tone];
  const wide = cap.scale > 1.31;
  const cols = wide ? 28 : 20, rows = wide ? 16 : 12;
  const p = vec(), n = vec(), uv = [];
  function vertex(d) {
    project(cap, d, p, n, uv);
    s.normals.push(n.x, n.y, n.z);
    s.marks.push(uv[0], uv[1]);
    return s.point(p.x, p.y, p.z, color, patch(d), d.y);
  }
  const pole = vertex(vec(0, 1, 0));
  for (let row = 1; row < rows; row++) {
    const start = s.p.length / 3, angle = (Math.PI * row) / rows;
    const y = Math.cos(angle), radius = Math.sin(angle);
    for (let i = 0; i < cols; i++) {
      const k = vertex(radial((TAU * i) / cols, y, radius));
      if (row === 1) s.tri(pole, start + ((i + 1) % cols), k);
    }
    if (row > 1) s.joinRow(cols, true);
  }
  const foot = vertex(vec(0, -1, 0));
  // Skip rings near the poles but preserve the full silhouette.
  const bands = wide ? [0, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16] : [0, 2, 3, 4, 5, 6, 7, 8, 9, 12];
  rings(s, cols, bands.length, (i, j) =>
    !j ? pole : bands[j] === rows ? foot : pole + 1 + (bands[j] - 1) * cols + i,
  );
  for (let i = 0; i < cols; i++) s.tri(foot, foot - cols + i, foot - cols + ((i + 1) % cols));
}

// The turned-under lip reveals a sliver of the cooler underside.
const outline = knots`
  0 -.51, .425 -.424, .802 -.271, .985 -.091, .959 .109,
  .744 .29, .412 .456, .064 .552, -.35 .49, -.71 .337,
  -.918 .163, -.997 -.044, -.871 -.246, -.511 -.41
`;
const blade = [
  [-0.017, -0.183, 0, 0.024],
  [0.018, 0.241, 0, 0.039],
  ...outline.map(([u, v]) => [u, v, 0, 0.009 - 0.023 * Math.abs(u)]),
  ...outline.slice(3, 12).map(([u, v]) => [u * 1.026, v * 1.049, 0.033, -0.276 * smooth(-0.346, 0.127, v)]),
].map(([u, v, roll, shade]) => ({ u, v, roll, shade, t: smooth(-0.453, 0.409, v) }));

function relief(tips) {
  const s = foliage(tips.length * 25);
  const mark = new Int16Array(75 * tips.length);
  const p = vec(), n = vec(), point = vec(), uv = [];
  for (const [cap, d, along, across, len, wid, strength, bunch, depth, phase, twist, foldTint, pigment, order] of tips) {
    const contour = [order, strength, pigment];
    cap.marks.push(contour);
    for (let j = 0; j < blade.length; j++) {
      const { u, v, roll, shade, t } = blade[j];
      const x = u + twist * (v + 0.302) * (v + 0.302);
      point.copy(d)
        .addScaledVector(along, (v + u * phase) * len)
        .addScaledVector(across, x * wid)
        .normalize();
      project(cap, point, p, n, uv);
      const height = (mix(-0.014, depth, t) + 0.014 * (1 - Math.abs(u)) - roll) * cap.scale;
      p.addScaledVector(n, height);
      // Only the root, shoulders and tip define the texture axes.
      if (j === 2 || j === 5 || j === 9 || j === 13) contour.push(uv[0], uv[1]);
      n.addScaledVector(across, u * 0.19)
        .addScaledVector(along, (t - 0.52) * 0.168)
        .normalize();
      const k = s.put(p, n, cap.tone, bunch, point.y) * 3;
      const stroke = (pigment - 0.031 * (1 - t) + foldTint * Math.sign(u) + shade) * strength;
      mark[k] = fixed(uv[0], 32767);
      mark[k + 1] = fixed(uv[1], 32767);
      mark[k + 2] = fixed(stroke, 32767);
    }
  }
  const g = s.finish();
  g.setAttribute('mark', new T.BufferAttribute(mark, 3, true));
  return g;
}

// All meshes draw prefixes of one shared index for the 25-vertex fold.
function folds(models) {
  const leaves = models.map(({ tips }) => tips).filter(Boolean);
  if (!leaves.length) return;
  const count = Math.max(...leaves.map((g) => g.attributes.position.count)) / 25;
  function border(edge, lip) {
    const s = new Shape();
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i], b = edge[(i + 1) % edge.length];
      s.tri(a >= 6 && a < 12 ? 1 : 0, a, b);
      if (lip && a >= 5 && a < 13) s.quad(a, a + 11, b + 11, b);
    }
    s.tri(0, 6, 1);
    s.tri(0, 1, 12);
    return s.index;
  }
  const near = border(outline.map((_, i) => i + 2), true);
  const far = border([2, 4, 6, 8, 9, 10, 12, 14]);
  const data = new Uint16Array(count * (near.length + far.length));
  let k = 0;
  for (const faces of [near, far])
    for (let i = 0; i < count; i++)
      for (const vertex of faces) data[k++] = i * 25 + vertex;
  const index = new T.BufferAttribute(data, 1);
  for (const g of leaves) {
    g.setIndex(index);
    g.userData.flat = count * near.length;
    g.setDrawRange(0, (g.attributes.position.count / 25) * near.length);
  }
}

// Leaves within a patch turn together, then tip downhill at the sides.
function mantle(tips, caps, cap, r, density) {
  const { scale, step, count, sample } = cap;
  const phase = r(Math.PI),
    drift = r(Math.PI);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const radius = step / scale, likelihood = Math.min(1, density / 0.4);
  const point = vec(), n = vec(), probe = vec(), offset = vec();
  const side = vec(), down = vec(), axes = [side, down];
  candidates: for (let i = 0; i < count; i++) {
    const a = phase + i * goldenAngle;
    const b = Math.acos(1 - (1.5 * (i + r(0.15, 0.85))) / count);
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
    side.set(-sa, 0, ca);
    down.set(ca * cb, -sb, sa * cb);
    const d = vec(ca * sb, cb, sa * sb);
    d.addScaledVector(side, r(0.298) * radius)
      .addScaledVector(down, r(0.27) * radius)
      .normalize();
    sample(d, point, n);
    for (const other of caps) if (other !== cap && other.contains(point)) continue candidates;
    const top = smooth(-0.42, 0.738, n.y);
    const bunch = cap.patch(d),
      accent = smooth(0.262, 0.718, bunch);
    const chance = 0.108 + 0.691 * top + 0.341 * accent - 0.176 * (1 - accent);
    if (r() > chance * likelihood) continue;
    const wind =
      drift + 0.992 * Math.sin(3.42 * d.x + 2.714 * d.z + phase) + 0.734 * Math.cos(4.916 * d.z + drift);
    const turn =
      Math.atan2(0.749 * Math.sin(wind - a), sb + 0.802 * cb * Math.cos(wind - a)) +
      r(0.694);
    // Account for stretch as the surface turns a corner.
    for (const w of axes) {
      sample(probe.copy(d).addScaledVector(w, 0.025).normalize(), offset);
      const delta = offset.distanceTo(point);
      w.multiplyScalar(0.025 / Math.max(0.017, delta));
    }
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const along = down.clone().multiplyScalar(cos).addScaledVector(side, sin);
    const across = side.clone().multiplyScalar(cos).addScaledVector(down, -sin);
    const len = step * r(1.054, 1.57);
    const wid = len * r(0.334, 0.506);
    const strength = (0.327 + 0.716 * accent) * (0.251 + 0.749 * top);
    tips.push([
      cap, d, along, across, len, wid, strength, bunch,
      r(0.021, 0.054) * (0.62 + 0.38 * accent),
      r(0.123), r(0.236), r(0.078), r(-0.047, 0.072), d.y + r(0.09),
    ]);
  }
}

function bough(s, from, to, w0, w1, tone) {
  const dir = to.clone().sub(from).normalize();
  const side = dir.clone().cross(vec(0, 0, 1)).normalize();
  const up = dir.clone().cross(side);
  const start = s.p.length / 3;
  // Each four-ring shrub twig is flat-shaded, with 18 vertices per face.
  const offset = s.index.length;
  rings(s, 5, 2, (i, j) => offset + 36 * i + 14 * j);
  const rows = [[0, w0, 0.76], [0.16, w0 * 0.94, 0.99], [0.87, w1 * 1.11, 1], [1, w1, 0.88]];
  const p = vec(), norm = vec();
  for (let i = 0; i < 9; i++) {
    const angle = (i * TAU) / 9 + 0.13;
    norm.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    const light = 0.959 + 0.079 * Math.sin(4.8 * i);
    for (const [d, width, val] of rows) {
      p.lerpVectors(from, to, d).addScaledVector(norm, width);
      s.point(p.x, p.y, p.z, tint(tone, val * light));
    }
  }
  ringFaces(9, 4, (i, j) => start + 4 * i + j, (a, b, c) => s.tri(a, b, c));
}

function specimen(profile, index, density, tiles, trunkSeed) {
  const shrub = index >= trees.length;
  const r = random(1469 + (shrub ? index - 2 : index) * 745);
  const caps = profile.map((p, i) => makeCap(p, r, tiles.length + i, density));
  const body = new Shape(), wood = shrub && new Shape();
  body.normals = [];
  body.marks = [];
  const tips = [];
  const bark = rgb(0x96512a);

  const elbow = vec(r(0.14), 0.816 * 0.36, r(0.135));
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
  const volume = body.geometry();
  volume.setAttribute('mark', new T.Float32BufferAttribute(body.marks, 2));
  soften(volume, 0.62, (v, i) => v.fromArray(body.normals, 3 * i));
  return {
    body: volume,
    tips: tips.length ? relief(tips) : null,
    stems: shrub ? [{ wood: wood.geometry(true) }] : hardwood(caps, index, trunkSeed),
  };
}

// Each specimen owns its seed so placement cannot change geometry or tile order.
export function canopyModels(density = 1, trunkSeed = 8367, prepared) {
  if (prepared) return restore(prepared);
  const tiles = [];
  const models = profiles.map((profile, i) => specimen(profile, i, density, tiles, trunkSeed));
  folds(models);
  return {
    trees: models.slice(0, trees.length),
    shrubs: models.slice(trees.length),
    atlas: leafAtlas(tiles),
  };
}

// Specimens are independent of terrain. Send each typed buffer once,
// including the shared index of the eleven folded-leaf meshes.
function walkShapes({ trees, shrubs }, visit) {
  for (const tree of trees.concat(shrubs))
    for (const part of [tree, ...tree.stems])
      for (const key in part) if (part[key]?.attributes) part[key] = visit(part[key]);
}
export function canopyTransfer() {
  const result = canopyModels();
  const buffers = new Set([result.atlas.buffer]);
  const share = staticBuffers();
  walkShapes(result, (shape) => {
    // Scatter accepts the same packed attributes on either thread.
    pack(shape);
    share(shape);
    if (shape.index) buffers.add(shape.index.array.buffer);
    for (const attr of Object.values(shape.attributes)) buffers.add(attr.array.buffer);
    return shape;
  });
  return [result, [...buffers]];
}

// Structured cloning preserves shared objects and removes class methods.
function restore(models) {
  const indices = new WeakMap();
  const attribute = a => new T.BufferAttribute(a.array, a.itemSize, a.normalized);
  walkShapes(models, shape => {
    const { index, attributes, boundingSphere } = shape;
    if (index) {
      if (!indices.has(index)) indices.set(index, attribute(index));
      shape.index = indices.get(index);
    }
    for (const name in attributes) attributes[name] = attribute(attributes[name]);
    if (boundingSphere) shape.boundingSphere = new T.Sphere().copy(boundingSphere);
    return Object.assign(new T.BufferGeometry(), shape);
  });
  return models;
}
