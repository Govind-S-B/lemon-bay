import * as T from 'three';
import { LIT, FLUME } from './timberline.js';
import { lime, doorway } from './fresco.js';
import { finishGeometry, pigment, weldCorners } from '../pack.js';
import { TAU, vec } from '../../scenery/core.js';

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
  GLASS = 4,
  LAMP = 5,
  VOLT = 6,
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
  dark = 0x673829,
  bark = 0x97502a,
  oak = 0xc4773e,
  pine = 0xe39b55,
  rope = 0xffdda1,
  cream = 0xffedc0;

export function group(parent, x = 0, y = 0, z = 0, turn = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  node.rotation.y = turn;
  parent.add(node);
  return node;
}

// Keep only kinematic joints separate at draw time.
export function joint(parent, x = 0, y = 0, z = 0, turn = 0) {
  const node = group(parent, x, y, z, turn);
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

// The same 26 flat faces, bevels and corners fit every cut block. Entries
// of magnitude two land on the outer plane, the others on its inset.
const cuts = [],
  normals = [],
  triangles = [],
  sides = [-1, 1];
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
for (let i = 0; i < 3; i++) {
  const q = (x, y, z) => (i === 0 ? [x, y, z] : i === 1 ? [z, x, y] : [y, z, x]);
  for (const x of sides) {
    const a = 2 * x;
    face(q(x, 0, 0), -x, q(a, 1, 1), q(a, 1, -1), q(a, -1, -1), q(a, -1, 1));
    for (const y of sides) face(q(x, y, 0), x * y, q(a, y, -1), q(x, 2 * y, -1), q(x, 2 * y, 1), q(a, y, 1));
  }
}
for (const x of sides)
  for (const y of sides)
    for (const z of sides) face([x, y, z], x * y * z, [2 * x, y, z], [x, 2 * y, z], [x, y, 2 * z]);
const cutNormals = new T.Float32BufferAttribute(normals, 3);
const cutIndex = new T.BufferAttribute(new Uint16Array(triangles), 1);
function chamfer(w, h, d, edge) {
  const half = [w / 2, h / 2, d / 2];
  const r = Math.min(edge * 0.823, Math.min(...half) * 0.692);
  if (r < 0.001) return new T.BoxGeometry(w, h, d);
  const pos = new Float32Array(cuts.length);
  for (let i = 0; i < pos.length; i++) {
    const a = cuts[i];
    pos[i] = Math.sign(a) * (half[i % 3] - (Math.abs(a) === 1 ? r : 0));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', cutNormals);
  g.setIndex(cutIndex);
  return g;
}

export function box(parent, c, x, y, z, w, h, d, edge = 0.04, finish = 0) {
  const axis = h >= Math.max(w, d) ? 1 : w >= d ? 0 : 2;
  return piece(parent, chamfer(w, h, d, edge), c, x, y, z, finish, axis);
}
export function timber(parent, c, x, y, z, w, h, d, edge = 0.048) {
  return box(parent, c, x, y, z, w, h, d, edge, WOOD);
}
// The two geodesic meshes and their facet normals are independent of the
// final radii. Split at edge midpoints before projecting onto the sphere.
const balls = [];
function sphere(detail, glass) {
  const t = (1 + Math.sqrt(5)) / 2;
  const corners = [
    vec(-1, t, 0),
    vec(1, t, 0),
    vec(-1, -t, 0),
    vec(1, -t, 0),
    vec(0, -1, t),
    vec(0, 1, t),
    vec(0, -1, -t),
    vec(0, 1, -t),
    vec(t, 0, -1),
    vec(t, 0, 1),
    vec(-t, 0, -1),
    vec(-t, 0, 1),
  ];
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
      n.fromArray(pos, j)
        .normalize()
        .lerp(f, glass ? 0.32 : 0.796)
        .normalize()
        .toArray(norm, j);
  }
  return [pos, norm];
}
export function ball(parent, c, x, y, z, rx, ry = rx, rz = rx, finish = 0, detail = 1) {
  const glass = finish === GLASS;
  const [pos, norm] = (balls[(detail ? 2 : 0) + glass] ??= sphere(detail, glass));
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  g.scale(rx, ry, rz);
  return piece(parent, g, c, x, y, z, finish);
}

// Flat primitives share the two corners along each quad's diagonal only
// when both facets have exactly the same normal. Keep all sharp edges.
function planar(g) {
  const p = g.attributes.position.array,
    n = g.attributes.normal.array;
  const index = new Uint16Array(p.length / 3);
  let end = 0;
  for (let i = 0; i < p.length; i += 3) {
    let j = end;
    for (let k = end - 3; k >= 0 && k >= end - 18; k -= 3) {
      if (
        p[k] === p[i] &&
        p[k + 1] === p[i + 1] &&
        p[k + 2] === p[i + 2] &&
        n[k] === n[i] &&
        n[k + 1] === n[i + 1] &&
        n[k + 2] === n[i + 2]
      ) {
        j = k;
        break;
      }
    }
    if (j === end) {
      for (let k = 0; k < 3; k++) {
        p[end] = p[i + k];
        n[end++] = n[i + k];
      }
    }
    index[i / 3] = j / 3;
  }
  g.setAttribute('position', new T.BufferAttribute(p.subarray(0, end), 3));
  g.setAttribute('normal', new T.BufferAttribute(n.subarray(0, end), 3));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}

// Emit only the flat faces used by the paint pass. At a pole the other
// half of the quad collapses to a line, so it never needs vertices.
function turn(profile, n, ring = false) {
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const a = (ring ? i / n : i * (1 / n)) * TAU,
      s = Math.sin(a),
      c = Math.cos(a);
    return profile.map(([r, h]) => (ring ? [r * c, r * s, h] : [r * s, h, r * c]));
  });
  const pos = [];
  if (ring) {
    for (let j = 1; j < profile.length; j++)
      for (let i = 1; i <= n; i++) {
        const a = rows[i - 1],
          b = rows[i];
        pos.push(...a[j], ...a[j - 1], ...b[j], ...a[j - 1], ...b[j - 1], ...b[j]);
      }
  } else {
    for (let i = 1; i <= n; i++)
      for (let j = 1; j < profile.length; j++) {
        const a = rows[i - 1],
          b = rows[i];
        if (profile[j - 1][0]) pos.push(...a[j - 1], ...b[j - 1], ...a[j]);
        if (profile[j][0]) pos.push(...b[j], ...a[j], ...b[j - 1]);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  if (ring) g.rotateX(Math.PI * 0.5);
  return planar(g);
}
export function lathe(parent, c, x, y, z, profile, finish = METAL, n = 20) {
  return piece(parent, turn(profile, Math.min(n, 14)), c, x, y, z, finish);
}
export function drum(parent, c, x, y, z, rb, h, rt = rb, finish = METAL, n = 20, e = 0.026) {
  const r = Math.min(rb * 0.36, rt * 0.36, h * 0.31, e),
    b = h * 0.5;
  const profile = [
    [0, -b],
    [rb - r, -b],
    [rb, -b + r],
    [rt, b - r],
    [rt - r, b],
    [0, b],
  ];
  return lathe(parent, c, x, y, z, profile, finish, n);
}
export function ring(parent, c, x, y, z, r, t, finish = METAL, n = 28) {
  const profile = Array.from({ length: 7 }, (_, j) => {
    const a = (j / 6) * TAU;
    return [r + t * Math.cos(a), t * Math.sin(a)];
  });
  return piece(parent, turn(profile, Math.min(n, 16), true), c, x, y, z, finish);
}
export function band(parent, c, x, y, z, r, h, thickness, finish = METAL, n = 16) {
  const a = h / 2,
    b = r - thickness,
    e = Math.min(0.03, a * 0.6, thickness * 0.35);
  return lathe(
    parent,
    c,
    x,
    y,
    z,
    [
      [b, -a],
      [r - e, -a],
      [r, -a + e],
      [r, a - e],
      [r - e, a],
      [b + e, a],
      [b, a - e],
      [b, -a],
    ],
    finish,
    n,
  );
}
const yAxis = vec(0, 1, 0);
function join(shape, a, b) {
  const v = vec(...a),
    w = vec(...b);
  const d = w.clone().sub(v);
  shape.position.copy(v.add(w).multiplyScalar(0.5));
  shape.quaternion.setFromUnitVectors(yAxis, d.normalize());
  return shape;
}
export function rod(parent, c, a, b, r, finish = METAL, end = r, segments = 12) {
  const len = vec(...a).distanceTo(vec(...b));
  return join(drum(parent, c, 0, 0, 0, r, len, end, finish, segments, r * 0.18), a, b);
}
export function beam(parent, c, a, b, w, d = w, finish = WOOD, edge = 0.033) {
  const len = vec(...a).distanceTo(vec(...b));
  return join(box(parent, c, 0, 0, 0, w, len, d, edge, finish), a, b);
}
export function pipe(parent, c, pts, r, finish = METAL, n = 24) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => vec(...p)));
  return piece(parent, new T.TubeGeometry(curve, n, r, 10, false), c, 0, 0, 0, finish);
}
export function relief(parent, c, x, y, z, pts, d, bevel = 0.02, finish = 0) {
  const path = new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v)));
  path.closePath();
  const g = new T.ExtrudeGeometry(path, {
    depth: d,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    steps: 1,
  });
  g.translate(0, 0, -d / 2);
  return piece(parent, planar(g), c, x, y, z, finish, 0);
}

// The horizon silhouette uses the same vertices. Keep the full folds
// close to the camera and when casting into the static light map.
function vergeView(renderer, scene, camera, g) {
  const [a, b, n, m] = g.userData.vergeRange;
  if (!scene.overrideMaterial && camera.top >= 9) g.setDrawRange(b, m);
  else g.setDrawRange(a, n);
}

// Rigid pieces have affine transforms. Their position uses the full
// 3x4 matrix and the normal uses its inverse transpose, including scale.
const normalMatrix = new T.Matrix3();

function writePart(shape, color, axis, finish, transform, pos, norm, colors, fiber, base) {
  const { position, normal, color: shade } = shape.attributes;
  normalMatrix.getNormalMatrix(transform);
  const r = (color >> 16) / 255,
    g = ((color >> 8) & 255) / 255,
    b = (color & 255) / 255;
  const offset =
    0.41 * transform.elements[12] + 0.89 * transform.elements[13] + 1.07 * transform.elements[14];
  const unit = norm.BYTES_PER_ELEMENT === 1 ? 127 : 32767;
  const points = position.array,
    shades = shade?.array;
  const u = (axis + 1) % 3,
    w = (axis + 2) % 3;
  const a = transform.elements,
    m = normalMatrix.elements,
    ns = normal.array;
  for (let i = 0, j = base * 3, k = base * 4; i < points.length; i += 3, j += 3, k += 4) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2];
    pos[j] = a[0] * x + a[4] * y + a[8] * z + a[12];
    pos[j + 1] = a[1] * x + a[5] * y + a[9] * z + a[13];
    pos[j + 2] = a[2] * x + a[6] * y + a[10] * z + a[14];
    const X = ns[i],
      Y = ns[i + 1],
      Z = ns[i + 2];
    const nx = m[0] * X + m[3] * Y + m[6] * Z;
    const ny = m[1] * X + m[4] * Y + m[7] * Z;
    const nz = m[2] * X + m[5] * Y + m[8] * Z;
    const length = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    norm[j] = Math.floor(Math.fround(nx * length) * unit + 0.5);
    norm[j + 1] = Math.floor(Math.fround(ny * length) * unit + 0.5);
    norm[j + 2] = Math.floor(Math.fround(nz * length) * unit + 0.5);
    colors[k] = pigment(shades ? r * shades[i] : r);
    colors[k + 1] = pigment(shades ? g * shades[i + 1] : g);
    colors[k + 2] = pigment(shades ? b * shades[i + 2] : b);
    colors[k + 3] = finish;
    fiber[j] = points[i + axis];
    fiber[j + 1] = points[i + u] + offset;
    fiber[j + 2] = points[i + w] + offset;
  }
}

// Bake all the pieces of a rigid assembly into one indexed mesh. Pigment,
// finish and local grain direction travel with the assembly when it moves.
export function batch(root, material) {
  const parts = [];
  let count = 0,
    size = 0;
  // Keep each transform in the node's own scratch matrix until the final
  // buffers are sized. A moving joint starts a separate coordinate frame.
  function flatten(parent, mat) {
    for (const child of [...parent.children]) {
      const { joint, shape } = child.userData;
      if (joint) {
        batch(child, material);
        continue;
      }
      if (child.isMesh || child.isSprite) continue;
      child.updateMatrix();
      child.matrixWorld.multiplyMatrices(mat, child.matrix);
      if (shape) {
        parts.push(child);
        count += shape.attributes.position.count;
        size += shape.index?.count ?? shape.attributes.position.count;
      }
      flatten(child, child.matrixWorld);
      if (!child.children.length) parent.remove(child);
    }
  }
  flatten(root, new T.Matrix4());
  if (!size) return;
  const far = root.userData.verge;
  // Put every clock-driven finish at the end of its original assembly.
  // The actor and prop meshes stay entirely live, including cargo.
  let fixed = 0;
  if (!root.userData.joint || root.userData.decor) {
    const animated = ({ userData: { finish: t } }) =>
      t === LAMP || t === VOLT || (t >= lime && t <= doorway) || t === LIT || t === FLUME;
    for (const part of parts)
      if (!animated(part)) {
        const g = part.userData.shape;
        fixed += g.index?.count ?? g.attributes.position.count;
      }
    if (fixed && fixed < size) parts.sort((a, b) => animated(a) - animated(b));
  }
  const length = size + (far?.length || 0);
  const pos = new Float32Array(count * 3),
    // Props can contract nearly flat. Use the extra precision when
    // inverse scale would magnify small errors in a moving normal.
    norm = root.userData.joint && !root.userData.decor ? new Int16Array(count * 3) : new Int8Array(count * 3),
    colors = new Uint8Array(count * 4),
    fiber = new Float32Array(count * 3),
    indices = count > 65535 ? new Uint32Array(length) : new Uint16Array(length);
  let base = 0,
    cursor = 0;
  for (const {
    userData: { shape, color, finish, axis },
    matrixWorld: transform,
  } of parts) {
    writePart(shape, color, axis, finish, transform, pos, norm, colors, fiber, base);
    const start = cursor;
    if (shape.index) {
      const a = shape.index.array;
      for (let i = 0; i < a.length; i++) indices[cursor++] = base + a[i];
    } else for (let i = 0; i < shape.attributes.position.count; i++) indices[cursor++] = base + i;
    base += shape.attributes.position.count;
    // Preserve the winding when a mirrored part loses its negative scale.
    if (transform.determinant() < 0) {
      for (let i = start; i < cursor; i += 3) {
        const first = indices[i];
        indices[i] = indices[i + 2];
        indices[i + 2] = first;
      }
    }
  }
  const g = new T.BufferGeometry();
  finishGeometry(g, pos, norm, colors, fiber, indices);
  const mesh = new T.Mesh(g, material);
  if (far) {
    // The verge is one untransformed part, so its grain is position.yzx.
    // Use that fixed-point buffer for both attributes, rotate the normals
    // to match, and undo the axis permutation with the mesh transform.
    const normal = g.attributes.normal.array;
    for (let i = 0; i < normal.length; i += 3) {
      const x = normal[i];
      normal[i] = normal[i + 1];
      normal[i + 1] = normal[i + 2];
      normal[i + 2] = x;
    }
    g.setAttribute('position', g.attributes.fiber);
    mesh.quaternion.set(0.5, 0.5, 0.5, 0.5);
    mesh.scale.setScalar(1 / 4096);
    if (far.length) {
      indices.set(far, size);
      const ranges = (g.userData.vergeRange = far.range);
      g.userData.pieces = far.groups;
      ranges[1] += size;
      g.setDrawRange(ranges[0], ranges[2]);
      const shared = material.vergeIndex;
      if (!shared) material.vergeIndex = g.index;
      else if (shared.array?.length === indices.length && indices.every((v, i) => v === shared.array[i]))
        g.setIndex(shared);
      mesh.onBeforeRender = vergeView;
    }
    delete root.userData.verge;
  } else if (g.attributes.fiber.array instanceof Int16Array) weldCorners(g);
  g.computeBoundingSphere();
  if (fixed === size) mesh.userData.fixed = true;
  else if (fixed) mesh.userData.liveStart = fixed;
  mesh.name = 'Enamel & timber';
  mesh.layers.enable(1);
  root.add(mesh);
}

export function circle(n, fn, offset = 0) {
  for (let i = 0; i < n; i++) {
    const a = TAU * (i / n) + offset;
    fn(Math.sin(a), Math.cos(a), a, i);
  }
}
