import * as T from '../../vendor/three.module.js';
import { pitch } from '../scenery/settings.js';
import { LIT, FLUME } from '../buildings/timberline.js';
import { finishGeometry, pigment, weldCorners } from './pack.js';
import { TAU, vec, rgb } from './meshes.js';

// The static meadow has a single resolved depth per pixel, while the
// town is multisampled. Bias its ground decals by less than a pixel of
// slope so distant plots keep their colour as the camera zooms out.
export const groundDecal = {
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -0.84,
};

export const WOOD = 1,
  METAL = 2,
  GOLD = 3,
  LAMP = 5,
  LEAF = 7,
  SKIN = 8,
  HAIR = 9,
  TEXTILE = 10,
  LEATHER = 11,
  FACE = 12,
  GLOVE = 13,
  CANVAS = 14,
  STONE = 15;
export const ink = 0x414257,
  iron = 0x68738b,
  steel = 0x9daabe,
  trim = 0xffcc53,
  brass = 0xd9872d,
  bark = 0x97502a,
  oak = 0xc4773e,
  pine = 0xe39b55,
  cream = 0xffedc0;

// Specify turn (Y), tilt (X) and bank (Z). The Euler order stays XYZ.
export function group(parent, x = 0, y = 0, z = 0, turn = 0, tilt = 0, bank = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  node.rotation.set(tilt, turn, bank);
  parent.add(node);
  return node;
}

// Keep only kinematic joints separate at draw time.
export function joint(parent, ...pose) {
  const node = group(parent, ...pose);
  node.userData.joint = true;
  return node;
}

export function piece(parent, shape, color, x, y, z, finish = 0, axis = 1) {
  const node = new T.Object3D();
  node.userData = { shape, color, finish, axis };
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Repeated boards, fruit and fittings differ in placement or paint.
// Build their unpainted, immutable geometry just once per model.
const forms = new Map();
export function form(key, make) {
  let g = forms.get(key);
  if (!g) forms.set(key, (g = make()));
  return g;
}

export function stamp(p, c, x, y, z, finish, key, make, axis) {
  return piece(p, key ? form(key, make) : make(), c, x, y, z, finish, axis);
}

function primitive(pos, normal, index) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  if (normal) g.setAttribute('normal', normal);
  if (index) g.setIndex(index);
  return g;
}

// The same 26 flat faces, bevels and corners fit every cut block. Entries
// of magnitude two land on the outer plane, the others on its inset.
const cuts = [],
  normals = [],
  triangles = [];
export const both = [-1, 1];
const axes = [(x, y, z) => [x, y, z], (x, y, z) => [z, x, y], (x, y, z) => [y, z, x]];
function face([x, y, z], winding, ...corners) {
  const start = cuts.length / 3,
    n = Math.hypot(x, y, z);
  for (const p of corners) {
    cuts.push(...p);
    normals.push(x / n, y / n, z / n);
  }
  for (let i = start + 2; i < start + corners.length; i++)
    triangles.push(start, winding > 0 ? i - 1 : i, winding > 0 ? i : i - 1);
}
for (const q of axes) {
  for (const x of both) {
    const a = 2 * x;
    face(q(x, 0, 0), -x, q(a, 1, 1), q(a, 1, -1), q(a, -1, -1), q(a, -1, 1));
    for (const y of both) face(q(x, y, 0), x * y, q(a, y, -1), q(x, 2 * y, -1), q(x, 2 * y, 1), q(a, y, 1));
  }
}
for (const x of both)
  for (const y of both)
    for (const z of both) face([x, y, z], x * y * z, [2 * x, y, z], [x, 2 * y, z], [x, y, 2 * z]);
const cutNormals = new T.Float32BufferAttribute(normals, 3);
const cutIndex = new T.BufferAttribute(new Uint16Array(triangles), 1);
export function chamfer(w, h, d, edge) {
  const half = [w / 2, h / 2, d / 2];
  const r = Math.min(edge * 0.823, Math.min(...half) * 0.692);
  const pos = new Float32Array(cuts.length);
  for (let i = 0; i < pos.length; i++) {
    const a = cuts[i];
    pos[i] = Math.sign(a) * (half[i % 3] - (Math.abs(a) === 1 ? r : 0));
  }
  return primitive(pos, cutNormals, cutIndex);
}

export function box(parent, c, x, y, z, w, h, d, edge, finish = 0) {
  const axis = h >= Math.max(w, d) ? 1 : w >= d ? 0 : 2;
  return stamp(parent, c, x, y, z, finish, 'b' + [w, h, d, edge], () => chamfer(w, h, d, edge), axis);
}

// The two geodesic meshes and their facet normals are independent of the
// final radii. Split at edge midpoints before projecting onto the sphere.
const balls = [];
function sphere(detail) {
  const t = (1 + Math.sqrt(5)) / 2;
  const corners = [];
  for (const q of axes)
    for (const y of [t, -t])
      for (const x of both) corners.push(vec(...q(x, y, 0)));
  // prettier-ignore
  const faces = [
    0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11,
    1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
    3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9,
    4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1
  ].map(i=>corners[i]);
  const points = [];
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2];
    if (!detail) points.push(b, c, a);
    else {
      const ab = a.clone().lerp(b, 0.5),
        ac = a.clone().lerp(c, 0.5),
        bc = b.clone().lerp(c, 0.5);
      points.push(ab, ac, a, ab, bc, ac, b, bc, ab, bc, c, ac);
    }
  }
  const pos = new Float32Array(points.length * 3),
    norm = new Float32Array(pos.length);
  for (const p of new Set(points)) p.normalize();
  for (let i = 0; i < points.length; i++) points[i].toArray(pos, i * 3);
  const a = vec(),
    f = vec(),
    n = vec();
  for (let i = 0; i < pos.length; i += 9) {
    a.fromArray(pos, i);
    f.fromArray(pos, i + 3)
      .sub(a)
      .cross(n.fromArray(pos, i + 6).sub(a))
      .normalize();
    for (let j = i; j < i + 9; j += 3)
      n.fromArray(pos, j).normalize().lerp(f, 0.796).normalize().toArray(norm, j);
  }
  return [pos, norm];
}
export function ball(parent, c, x, y, z, rx, ry, rz, finish = 0, detail = 1) {
  return stamp(parent, c, x, y, z, finish, 's' + [rx, ry, rz, detail], () => {
    const [pos, norm] = (balls[detail ? 1 : 0] ??= sphere(detail));
    const shape = primitive(pos.slice(), new T.Float32BufferAttribute(norm, 3));
    return shape.scale(rx, ry, rz);
  });
}

// Flat primitives share the two corners along each quad's diagonal only
// when both facets have exactly the same normal. Keep all sharp edges.
function planar(g) {
  const same = (a, i, j) => a[i] === a[j] && a[i + 1] === a[j + 1] && a[i + 2] === a[j + 2];
  const { position, normal } = g.attributes;
  const p = position.array, n = normal.array;
  const index = new Uint16Array(p.length / 3);
  let end = 0;
  corner: for (let i = 0; i < p.length; i += 3) {
    for (let k = end - 3; k >= 0 && k >= end - 18; k -= 3) {
      if (same(p, k, i) && same(n, k, i)) {
        index[i / 3] = k / 3;
        continue corner;
      }
    }
    index[i / 3] = end / 3;
    for (let k = 0; k < 3; k++) {
      p[end] = p[i + k];
      n[end++] = n[i + k];
    }
  }
  position.array = p.subarray(0, end);
  normal.array = n.subarray(0, end);
  position.count = normal.count = end / 3;
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}

// Emit only the flat faces used by the paint pass. At a pole the other
// half of the quad collapses to a line, so it never needs vertices.
function turn(profile, n, ring = false) {
  const angles = form('a' + [n, ring], () => Array.from({ length: n + 1 }, (_, i) => {
    const a = (ring ? i / n : i * (1 / n)) * TAU;
    return [Math.sin(a), Math.cos(a)];
  }));
  let triangles = 0;
  for (let j = 1; j < profile.length; j++) {
    if (ring || profile[j - 1][0]) triangles++;
    if (ring || profile[j][0]) triangles++;
  }
  const pos = new Float32Array(9 * n * triangles);
  let end = 0;
  function point(i, j) {
    const knot = profile[j], ray = angles[i], r = knot[0];
    pos[end++] = r * ray[ring ? 1 : 0];
    pos[end++] = ring ? r * ray[0] : knot[1];
    pos[end++] = ring ? knot[1] : r * ray[1];
  }
  if (ring) {
    for (let j = 1; j < profile.length; j++)
      for (let i = 1; i <= n; i++) {
        point(i - 1, j);
        point(i - 1, j - 1);
        point(i, j);
        point(i - 1, j - 1);
        point(i, j - 1);
        point(i, j);
      }
  } else {
    for (let i = 1; i <= n; i++)
      for (let j = 1; j < profile.length; j++) {
        if (profile[j - 1][0]) {
          point(i - 1, j - 1);
          point(i, j - 1);
          point(i - 1, j);
        }
        if (profile[j][0]) {
          point(i, j);
          point(i - 1, j);
          point(i, j - 1);
        }
      }
  }
  const g = primitive(pos);
  g.computeVertexNormals();
  if (ring) g.rotateX(Math.PI * 0.5);
  return planar(g);
}
export function lathe(parent, c, x, y, z, profile, finish, n) {
  n = Math.min(n, 14);
  return stamp(parent, c, x, y, z, finish, 't' + [n, profile], () => turn(profile, n));
}
export function drum(parent, c, x, y, z, rb, h, rt, finish, n = 14, e = 0.026) {
  const r = Math.min(rb * 0.36, rt * 0.36, h * 0.31, e),
    b = h * 0.5;
  n = Math.min(n, 14);
  return stamp(parent, c, x, y, z, finish, 'd' + [n, rb, h, rt, r], () => turn([
    [0, -b],
    [rb - r, -b],
    [rb, -b + r],
    [rt, b - r],
    [rt - r, b],
    [0, b],
  ], n));
}
export function ring(parent, c, y, r, t, finish) {
  return stamp(parent, c, 0, y, 0, finish, 'r' + [r, t], () => {
    const profile = Array.from({ length: 7 }, (_, j) => {
      const a = (j / 6) * TAU;
      return [r + t * Math.cos(a), t * Math.sin(a)];
    });
    return turn(profile, 16, true);
  });
}
export function band(parent, c, x, y, z, r, h, thickness, finish, n = 14) {
  const a = h / 2,
    b = r - thickness,
    e = Math.min(0.03, a * 0.6, thickness * 0.35);
  const profile = [
    [b, -a],
    [r - e, -a],
    [r, -a + e],
    [r, a - e],
    [r - e, a],
    [b + e, a],
    [b, a - e],
    [b, -a],
  ];
  return lathe(parent, c, x, y, z, profile, finish, n);
}
const yAxis = vec(0, 1, 0), axis = vec();
function join([x, y, z], [u, v, w], make) {
  axis.set(u - x, v - y, w - z);
  const shape = make(axis.length());
  shape.position.set((x + u) / 2, (y + v) / 2, (z + w) / 2);
  shape.quaternion.setFromUnitVectors(yAxis, axis.normalize());
  return shape;
}
export function rod(parent, c, a, b, r, finish = METAL, segments = 12, tip = r) {
  return join(a, b, (h) => drum(parent, c, 0, 0, 0, r, h, tip, finish, segments, r * 0.18));
}
export function beam(parent, c, a, b, w, d, finish = WOOD, edge = 0.033) {
  return join(a, b, (h) => box(parent, c, 0, 0, 0, w, h, d, edge, finish));
}
export function pipe(parent, c, pts, r, finish, n) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => vec(...p)));
  return piece(parent, new T.TubeGeometry(curve, n, r, 10), c, 0, 0, 0, finish);
}
export function relief(parent, c, x, y, z, pts, d, bevel, finish = 0) {
  return stamp(parent, c, x, y, z, finish, 'e' + [d, bevel, pts], () => {
    const path = new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v)));
    path.closePath();
    const cut = new T.ExtrudeGeometry(path, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel });
    return planar(cut.translate(0, 0, -d / 2));
  }, 0);
}

// Rigid pieces have affine transforms. Their position uses the full
// 3x4 matrix and the normal uses its inverse transpose, including scale.
const normalMatrix = new T.Matrix3(), identity = new T.Matrix4();
const quantize = (v, scale) => Math.floor(Math.fround(v) * scale + 0.5);
const shortGrain = (v) => quantize(v, 4096), wideGrain = (v) => v * 4096;

function dot(m, row, stride, p, i) {
  return m[row] * p[i] + m[row + stride] * p[i + 1] + m[row + 2 * stride] * p[i + 2];
}

function writePart(shape, color, axis, finish, transform, pos, norm, colors, fiber, base) {
  const { position, normal, color: shade } = shape.attributes;
  const a = transform.elements, m = normalMatrix.getNormalMatrix(transform).elements;
  const [r, g, b] = rgb(color);
  const red = pigment(r), green = pigment(g), blue = pigment(b);
  const offset = 0.41 * a[12] + 0.89 * a[13] + 1.07 * a[14];
  const unit = norm.BYTES_PER_ELEMENT === 1 ? 127 : 32767;
  const grain = fiber.BYTES_PER_ELEMENT === 2 ? shortGrain : wideGrain;
  const points = position.array,
    shades = shade?.array;
  const u = (axis + 1) % 3,
    w = (axis + 2) % 3;
  const ns = normal.array;
  for (let i = 0, j = base * 3, k = base * 4; i < points.length; i += 3, j += 3, k += 4) {
    pos[j] = dot(a, 0, 4, points, i) + a[12];
    pos[j + 1] = dot(a, 1, 4, points, i) + a[13];
    pos[j + 2] = dot(a, 2, 4, points, i) + a[14];
    const nx = dot(m, 0, 3, ns, i),
      ny = dot(m, 1, 3, ns, i),
      nz = dot(m, 2, 3, ns, i);
    const length = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    norm[j] = quantize(nx * length, unit);
    norm[j + 1] = quantize(ny * length, unit);
    norm[j + 2] = quantize(nz * length, unit);
    colors[k] = shades ? pigment(r * shades[i]) : red;
    colors[k + 1] = shades ? pigment(g * shades[i + 1]) : green;
    colors[k + 2] = shades ? pigment(b * shades[i + 2]) : blue;
    colors[k + 3] = finish;
    fiber[j] = grain(points[i + axis]);
    fiber[j + 1] = grain(points[i + u] + offset);
    fiber[j + 2] = grain(points[i + w] + offset);
  }
}

// Bake all the pieces of a rigid assembly into one indexed mesh. Pigment,
// finish and local grain direction travel with the assembly when it moves.
export function batch(root, material) {
  if (forms.size) forms.clear();
  if (root.userData.verge) {
    root.userData.verge(material);
    delete root.userData.verge;
    return;
  }
  // Append the clock-driven finishes last without sorting the assembly.
  const parts = [],
    live = [];
  const stationary = !root.userData.joint || root.userData.decor;
  let count = 0,
    size = 0,
    fixed = 0;
  function flatten(parent, mat) {
    const children = parent.children;
    let kept = 0;
    for (const child of children) {
      const { joint, shape, finish } = child.userData;
      if (joint) batch(child, material);
      else if (!child.isMesh) {
        child.updateMatrix();
        child.matrixWorld.multiplyMatrices(mat, child.matrix);
        if (shape) {
          const vertices = shape.attributes.position.count;
          const span = shape.index?.count ?? vertices;
          count += vertices;
          size += span;
          if (stationary && (finish === LAMP || finish === LIT || finish === FLUME)) live.push(child);
          else {
            parts.push(child);
            if (stationary) fixed += span;
          }
        }
        if (child.children.length) flatten(child, child.matrixWorld);
        if (!child.children.length) {
          child.parent = null;
          continue;
        }
      }
      children[kept++] = child;
    }
    children.length = kept;
  }
  flatten(root, identity);
  if (live.length) parts.push(...live);
  if (size) bake(root, material, parts, count, size, fixed);
}

// Paving is already in world space. Only this batch may need grain
// coordinates wider than eight tiles in either direction.
export function bake(root, material, parts, count, size, fixed, paving) {
  let fiber = paving ? new Float32Array(count * 3) : new Int16Array(count * 3);
  const pos = new Float32Array(count * 3),
    // Props can contract nearly flat. Use the extra precision when
    // inverse scale would magnify small errors in a moving normal.
    norm = root.userData.joint && !root.userData.decor ? new Int16Array(count * 3) : new Int8Array(count * 3),
    colors = new Uint8Array(count * 4),
    indices = count > 65535 && !paving ? new Uint32Array(size) : new Uint16Array(size);
  // Keep each stone whole. Only the element offsets restart, so all spans
  // use the same world coordinates and the same grain precision.
  let startVertex = 0, boundaries;
  let base = 0,
    cursor = 0;
  for (const {
    userData: { shape, color, finish, axis },
    matrixWorld: transform,
  } of parts) {
    writePart(shape, color, axis, finish, transform, pos, norm, colors, fiber, base);
    const start = cursor, vertices = shape.attributes.position.count;
    if (paving && base + vertices - startVertex > 65535) {
      (boundaries ??= []).push([base, cursor]);
      startVertex = base;
    }
    const local = base - startVertex;
    const index = shape.index?.array;
    if (index) {
      for (let i = 0; i < index.length; i++) indices[cursor++] = local + index[i];
    } else {
      for (let i = 0; i < vertices; i++) indices[cursor++] = local + i;
    }
    base += vertices;
    // Preserve the winding when a mirrored part loses its negative scale.
    if (transform.determinant() < 0) {
      for (let i = start; i < cursor; i += 3) {
        const first = indices[i];
        indices[i] = indices[i + 2];
        indices[i + 2] = first;
      }
    }
  }
  if (paving && !fiber.some((v) => v < -32768.5 || v >= 32767.5)) {
    const raw = fiber;
    fiber = new Int16Array(raw.length);
    for (let i = 0; i < raw.length; i++) fiber[i] = Math.floor(raw[i] + 0.5);
  }
  if (!boundaries) {
    const g = new T.BufferGeometry();
    finishGeometry(g, pos, norm, colors, fiber, indices);
    if (paving) g.userData.pieces = paving;
    if (fiber instanceof Int16Array) weldCorners(g);
    attach(root, material, g, fixed);
    return;
  }
  let first = 0, element = 0, next = 0;
  boundaries.push([count, size]);
  for (const [end, stop] of boundaries) {
    const g = new T.BufferGeometry();
    finishGeometry(g, pos.subarray(first * 3, end * 3), norm.subarray(first * 3, end * 3),
      colors.subarray(first * 4, end * 4), fiber.subarray(first * 3, end * 3), indices.subarray(element, stop));
    // A short final span still belongs to a village-wide path. Never
    // recenter its positions as if it were an isolated small prop.
    g.userData.wide = true;
    const at = next;
    do next += 5; while (paving[next - 1] < stop);
    g.userData.pieces = paving.subarray(at, next);
    for (let i = at + 4; i < next; i += 5) paving[i] -= element;
    if (fiber instanceof Int16Array) weldCorners(g);
    attach(root, material, g);
    first = end;
    element = stop;
  }
}

export function attach(root, material, g, fixed = g.index.count) {
  const mesh = new T.Mesh(g, material);
  // Reuse the sphere's extrema for the per-part plot checks.
  g.computeBoundingSphere(g.half = new T.Vector3());
  if (fixed === g.index.count) mesh.userData.fixed = true;
  else if (fixed) {
    mesh.userData.liveStart = fixed;
    // Only the windows, lamps and water at the end of this assembly
    // change between light ticks. Share their projected bounds across lots.
    const p = g.attributes.position.array, order = g.index.array;
    const slope = Math.SQRT2 / Math.tan(pitch);
    let l = Infinity, b = Infinity, r = -Infinity, t = -Infinity;
    for (let i = fixed; i < order.length; i++) {
      const j = 3 * order[i], x = p[j], z = p[j + 2];
      const u = x - z, v = p[j + 1] * slope - x - z;
      l = Math.min(l, u);
      r = Math.max(r, u);
      b = Math.min(b, v);
      t = Math.max(t, v);
    }
    // Allow for the final fixed-point packing of the vertex positions.
    g.liveBounds = [l - .001, b - .001, r + .001, t + .001, slope];
  }
  mesh.name = 'Enamel & timber';
  mesh.layers.enable(1);
  root.add(mesh);
  return mesh;
}
