import * as T from 'three';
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

// Six flat faces, twelve straight bevels and eight corner cuts. Separate
// vertices carry a different normal on either side of a cut. This avoids
// both the rolled edge of a rounded box and the sparkle of a knife edge.
function chamfer(w, h, d, edge) {
  const half = [0.5 * w, 0.5 * h, 0.5 * d];
  const r = Math.min(edge * 0.823, ...half.map((x) => x * 0.692));
  if (r < 0.001) return new T.BoxGeometry(w, h, d);
  const positions = [],
    normals = [],
    indices = [];
  const near = half.map((v) => v - r);
  const point = (v, axis) => v.map((s, j) => s * (axis === j ? half[j] : near[j]));
  function face(normal, pts) {
    const index = positions.length / 3;
    const [x, y, z] = normal;
    const n = Math.hypot(x, y, z);
    for (const p of pts) {
      positions.push(...p);
      normals.push(x / n, y / n, z / n);
    }
    const u = pts[1].map((a, i) => a - pts[0][i]),
      v = pts[2].map((a, i) => a - pts[0][i]);
    const sign =
      x * (u[1] * v[2] - u[2] * v[1]) + y * (u[2] * v[0] - u[0] * v[2]) + z * (u[0] * v[1] - u[1] * v[0]);
    for (let i = 2; i < pts.length; i++)
      indices.push(index, index + i - (sign > 0 ? 1 : 0), index + i - (sign > 0 ? 0 : 1));
  }
  const sides = [-1, 1];
  for (let i = 0; i < 3; i++)
    for (const sign of sides) {
      const j = (i + 1) % 3,
        k = (i + 2) % 3;
      const xyz = (b, c) => {
        const p = [];
        p[i] = sign;
        p[j] = b;
        p[k] = c;
        return p;
      };
      face(
        xyz(0, 0),
        [xyz(1, 1), xyz(1, -1), xyz(-1, -1), xyz(-1, 1)].map((p) => point(p, i)),
      );
      for (const b of sides) {
        const a = xyz(b, -1),
          c = xyz(b, 1);
        face(xyz(b, 0), [point(a, i), point(a, j), point(c, j), point(c, i)]);
      }
    }
  for (const x of sides)
    for (const y of sides)
      for (const z of sides) {
        const p = [x, y, z];
        face(p, [point(p, 0), point(p, 1), point(p, 2)]);
      }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

export function box(parent, c, x, y, z, w, h, d, edge = 0.04, finish = 0) {
  const axis = h >= Math.max(w, d) ? 1 : w >= d ? 0 : 2;
  return piece(parent, chamfer(w, h, d, edge), c, x, y, z, finish, axis);
}
export function timber(parent, c, x, y, z, w, h, d, edge = 0.048) {
  return box(parent, c, x, y, z, w, h, d, edge, WOOD);
}
export function ball(parent, c, x, y, z, rx, ry = rx, rz = rx, finish = 0, detail = 1) {
  const g = new T.IcosahedronGeometry(1, Math.min(1, detail));
  const { normal, position } = g.attributes;
  const f = vec(),
    p = vec(),
    q = vec(),
    n = vec();
  for (let i = 0; i < normal.count; i += 3) {
    const a = q.fromBufferAttribute(position, i);
    f.fromBufferAttribute(position, i + 1)
      .sub(a)
      .cross(p.fromBufferAttribute(position, i + 2).sub(a))
      .normalize();
    for (let k = 0; k < 3; k++) {
      n.fromBufferAttribute(position, i + k)
        .normalize()
        .lerp(f, finish === GLASS ? 0.32 : 0.796)
        .normalize();
      normal.setXYZ(i + k, n.x, n.y, n.z);
    }
  }
  g.scale(rx, ry, rz);
  return piece(parent, g, c, x, y, z, finish);
}

// Turn a list of [radius, height] sections around the local vertical.
export function lathe(parent, c, x, y, z, profile, finish = METAL, n = 20) {
  const g = new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    Math.min(n, 14),
  ).toNonIndexed();
  g.computeVertexNormals();
  return piece(parent, g, c, x, y, z, finish);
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
  const g = new T.TorusGeometry(r, t, 6, Math.min(n, 16)).toNonIndexed();
  g.computeVertexNormals();
  g.rotateX(Math.PI * 0.5);
  return piece(parent, g, c, x, y, z, finish);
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
  return piece(parent, g, c, x, y, z, finish, 0);
}

// Bake all the pieces of a rigid assembly into one indexed mesh. Pigment,
// finish and local grain direction travel with the assembly when it moves.
export function batch(root, material) {
  const pos = [],
    norm = [],
    colors = [],
    fiber = [],
    indices = [];
  const normalMatrix = new T.Matrix3(),
    p = vec(),
    n = vec(),
    v = vec();
  function append(node, transform) {
    const { shape, color, finish, axis } = node.userData;
    if (!shape) return;
    const { position, normal, color: shade } = shape.attributes;
    normalMatrix.getNormalMatrix(transform);
    const base = pos.length / 3;
    const r = (color >> 16) / 255,
      g = ((color >> 8) & 255) / 255,
      b = (color & 255) / 255;
    const offset =
      0.41 * transform.elements[12] + 0.89 * transform.elements[13] + 1.07 * transform.elements[14];
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      p.copy(v).applyMatrix4(transform);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      pos.push(p.x, p.y, p.z);
      norm.push(n.x, n.y, n.z);
      if (shade) colors.push(r * shade.getX(i), g * shade.getY(i), b * shade.getZ(i), finish);
      else colors.push(r, g, b, finish);
      fiber.push(
        v.getComponent(axis),
        v.getComponent((axis + 1) % 3) + offset,
        v.getComponent((axis + 2) % 3) + offset,
      );
    }
    const index = shape.getIndex();
    const start = indices.length;
    if (index) for (const i of index.array) indices.push(base + i);
    else for (let i = 0; i < position.count; i++) indices.push(base + i);
    // A mirrored part loses its negative scale when merged. Keep the
    // triangle fronts on the same side as their transformed normals.
    if (transform.determinant() < 0) {
      for (let i = start; i < indices.length; i += 3) {
        const first = indices[i];
        indices[i] = indices[i + 2];
        indices[i + 2] = first;
      }
    }
  }
  function flatten(parent, mat) {
    for (const child of [...parent.children]) {
      if (child.userData.joint) {
        batch(child, material);
        continue;
      }
      if (child.isMesh || child.isSprite) continue;
      child.updateMatrix();
      const transform = mat.clone().multiply(child.matrix);
      append(child, transform);
      flatten(child, transform);
      if (!child.children.length) parent.remove(child);
    }
  }
  flatten(root, new T.Matrix4());
  if (!indices.length) return;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  g.setAttribute('pigment', new T.Float32BufferAttribute(colors, 4));
  g.setAttribute('fiber', new T.Float32BufferAttribute(fiber, 3));
  g.setIndex(indices);
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, material);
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
