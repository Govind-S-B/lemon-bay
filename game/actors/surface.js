import * as T from 'three';
import { TAU, clamp, mix } from '../../scenery/core.js';

// All controls are in thousandths of one tile, face forward along +Z and
// live in the same bind pose. A seam in a garment needn't be a joint.
export const both = [-1, 1];
export const power = (x, n) => Math.sign(x) * Math.pow(Math.abs(x), n);
export const blend = (a, b, t) => [a, b, clamp(t)];
export const spot = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));
export function spline(rows, f) {
  const i = Math.min(rows.length - 2, Math.floor(Math.max(0, f)));
  const u = clamp(f - i),
    v = u * u,
    w = v * u;
  const a = rows[Math.max(i - 1, 0)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(i + 2, rows.length - 1)];
  return b.map(
    (x, j) => x + (c[j] - x) * (3 * v - 2 * w) + 0.5 * ((c[j] - a[j]) * (u - 2 * v + w) + (d[j] - x) * (w - v)),
  );
}

// Interpolate a cross section by height, without overshooting a tight turn.
export function section(rows, y) {
  if (y <= rows[0][0]) return rows[0];
  let i = 1;
  while (i < rows.length && y > rows[i][0]) i++;
  if (i === rows.length) return rows[i - 1];
  const a = rows[Math.max(0, i - 2)],
    b = rows[i - 1],
    c = rows[i],
    d = rows[Math.min(i + 1, rows.length - 1)];
  const h = c[0] - b[0],
    u = (y - b[0]) / h;
  const slope = (j, l, r) => (r[j] - l[j]) / (r[0] - l[0]);
  return b.map(
    (x, j) =>
      mix(x, c[j], u * u * (3 - 2 * u)) + u * (1 - u) * h * ((1 - u) * slope(j, a, c) - u * slope(j, b, d)),
  );
}

export function rig(root, material) {
  const pos = [],
    rgb = [],
    fibers = [],
    weights = [],
    joints = [],
    index = [],
    bones = [];
  const origin = [];
  function bone(name, parent, x, y, z) {
    const id = bones.length;
    const joint = new T.Bone();
    joint.name = name;
    const [px, py, pz] = origin[parent] || [0, 0, 0];
    joint.position.set((x - px) * 0.001, (y - py) * 0.001, (z - pz) * 0.001);
    bones[parent]?.add(joint);
    bones.push(joint);
    origin.push([x, y, z]);
    return id;
  }
  // U runs round the body, V goes from the first section to the last.
  // For an open patch like a visor the two ends are separate vertices.
  function patch(b, c, finish, nu, nv, point, closed = false, flip = false) {
    const off = pos.length / 3;
    const stride = closed ? nu : nu + 1;
    const r = (c >> 16) / 255,
      g = ((c >> 8) & 255) / 255,
      blue = (c & 255) / 255;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i < stride; i++) {
        const [x, y, z, dye = 1, attach = b, u = 0, v = 0] = point(i / nu, j / nv, i, j);
        const [from, to, w, third = 0, detail = 0] = typeof attach === 'number' ? [attach, attach, 0] : attach;
        pos.push(x * 0.001, y * 0.001, z * 0.001);
        joints.push(from, to, third, 0);
        weights.push(1 - w, w * (1 - detail), w * detail, 0);
        if (typeof dye === 'number') rgb.push(r * dye, g * dye, blue * dye, finish);
        else rgb.push(r * dye[0], g * dye[1], blue * dye[2], finish);
        fibers.push(u, v, 0);
        if (j && i < nu) {
          const p = off + (j - 1) * stride,
            first = p + i,
            last = p + ((i + 1) % stride);
          if (flip) index.push(first, first + stride, last, last, first + stride, last + stride);
          else index.push(first, last, first + stride, last, last + stride, first + stride);
        }
      }
    }
  }
  // [height, half width, half depth, forward offset, lateral offset,
  //  section exponent, light]. A section can be bent or repainted by hand.
  function loft(b, c, finish, rows, edit, sides = 24, steps = 2, flip = false) {
    let ring;
    patch(
      b,
      c,
      finish,
      sides,
      steps * (rows.length - 1),
      (u, v, i, j) => {
        if (!i) ring = steps === 1 ? rows[j] : spline(rows, j / steps);
        const [y, w, h, z = 0, x = 0, n = 1, shade = 1] = ring;
        const a = u * TAU;
        const sx = power(Math.sin(a), n),
          sz = power(Math.cos(a), n);
        const p = [x + Math.max(0.1, w) * sx, y, z + Math.max(0.1, h) * sz, shade, b];
        return edit ? edit(p, sx, sz, v, a, j / steps) : p;
      },
      true,
      flip,
    );
  }
  // Elliptical brush strokes along an authored space curve. Its shallow
  // axis follows 'out', e.g. the temple for a swept lock.
  const a = new T.Vector3(),
    t = new T.Vector3(),
    r = new T.Vector3(),
    k = new T.Vector3();
  function stroke(b, c, finish, rows, out = [0, 0, 1], edit, sides = 10, steps = 3, pow = 0.92) {
    let ring, previous;
    patch(
      b,
      c,
      finish,
      sides,
      (rows.length - 1) * steps,
      (u, v, i, j) => {
        if (!i) {
          const f = j / steps;
          ring = spline(rows, f);
          a.fromArray(spline(rows, f - 0.04));
          t.fromArray(spline(rows, f + 0.04))
            .sub(a)
            .normalize();
          r.fromArray(out).crossVectors(t, r);
          if (r.lengthSq() < 0.005) r.set(0, 1, 0).cross(t);
          if (previous && previous.dot(r) < 0) r.negate();
          r.normalize();
          if (!previous) previous = r.clone();
          else previous.copy(r);
          k.crossVectors(r, t).normalize();
        }
        const [x, y, z, w, d = w, shade = 1] = ring;
        const s = power(Math.sin(u * TAU), pow),
          l = power(Math.cos(u * TAU), pow);
        const p = a
          .set(x, y, z)
          .addScaledVector(r, s * Math.max(0.1, w))
          .addScaledVector(k, l * Math.max(0.1, d));
        const ans = [p.x, p.y, p.z, shade, b];
        return edit ? edit(ans, s, l, v, u * TAU, j / steps) : ans;
      },
      true,
    );
  }
  function finish(name) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    geo.setAttribute('pigment', new T.Float32BufferAttribute(rgb, 4));
    geo.setAttribute('fiber', new T.Float32BufferAttribute(fibers, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const skin = new T.SkinnedMesh(geo, material);
    skin.name = name;
    skin.add(bones[0]);
    skin.updateMatrixWorld(true);
    skin.bind(new T.Skeleton(bones), new T.Matrix4());
    skin.layers.enable(1);
    skin.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 1.1);
    root.add(skin);
    return skin;
  }
  return { bone, bones, patch, loft, stroke, finish };
}
