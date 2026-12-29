import * as T from 'three';
import { finishGeometry, pigment } from '../pack.js';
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
    (x, j) =>
      x + (c[j] - x) * (3 * v - 2 * w) + 0.5 * ((c[j] - a[j]) * (u - 2 * v + w) + (d[j] - x) * (w - v)),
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
  const patches = [],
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
    const stride = closed ? nu : nu + 1;
    // Order closed torso sections first, then the limbs and face.
    // Tailor-specific trim comes last. Actual reuse requires an exact
    // match on the generated index stream.
    const torso =
      stride === nu && ((nu === 24 && nv > 8) || (nu === 20 && nv === 8) || (nu === 32 && nv === 12));
    const order = torso ? 0 : nv >= 8 ? 1 : 2;
    patches.push({ b, c, finish, nu, nv, point, stride, flip, order });
  }
  // A row reuses the same rounded section for each repeated exponent.
  const profiles = [];
  function sectionRing(sides, n) {
    const cache = (profiles[sides] ??= new Map());
    if (!cache.has(n)) {
      const ring = new Float64Array(2 * sides);
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * TAU;
        ring[2 * i] = power(Math.sin(a), n);
        ring[2 * i + 1] = power(Math.cos(a), n);
      }
      cache.set(n, ring);
    }
    return cache.get(n);
  }
  // [height, half width, half depth, forward offset, lateral offset,
  //  section exponent, light]. A section can be bent or repainted by hand.
  function loft(b, c, finish, rows, edit, sides = 24, steps = 2, flip = false) {
    let x, y, z, w, h, n, shade, ring;
    patch(
      b,
      c,
      finish,
      sides,
      steps * (rows.length - 1),
      (u, v, i, j) => {
        if (!i) {
          [y, w, h, z = 0, x = 0, n = 1, shade = 1] = steps === 1 ? rows[j] : spline(rows, j / steps);
          w = Math.max(0.1, w);
          h = Math.max(0.1, h);
          ring = sectionRing(sides, n);
        }
        const a = u * TAU;
        const sx = ring[2 * i],
          sz = ring[2 * i + 1];
        const p = [x + w * sx, y, z + h * sz, shade, b];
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
    let previous, x, y, z, w, d, shade;
    const ring = sectionRing(sides, pow);
    patch(
      b,
      c,
      finish,
      sides,
      (rows.length - 1) * steps,
      (u, v, i, j) => {
        if (!i) {
          const f = j / steps;
          [x, y, z, w, d = w, shade = 1] = spline(rows, f);
          w = Math.max(0.1, w);
          d = Math.max(0.1, d);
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
        const s = ring[2 * i],
          l = ring[2 * i + 1];
        const p = a
          .set(x, y, z)
          .addScaledVector(r, s * w)
          .addScaledVector(k, l * d);
        const ans = [p.x, p.y, p.z, shade, b];
        return edit ? edit(ans, s, l, v, u * TAU, j / steps) : ans;
      },
      true,
    );
  }
  function finish(name) {
    patches.sort((a, b) => a.order - b.order);
    let vertices = 0;
    for (const p of patches) {
      p.off = vertices;
      vertices += p.stride * (p.nv + 1);
    }
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(vertices * 3),
      fibers = new Float32Array(vertices * 2),
      rgb = new Uint8Array(vertices * 4),
      joints = new Uint8Array(vertices * 4),
      weights = new Uint16Array(vertices * 4);
    for (const { b, c, finish, nu, nv, point, stride, off } of patches) {
      const r = (c >> 16) / 255,
        g = ((c >> 8) & 255) / 255,
        blue = (c & 255) / 255;
      let k = off;
      for (let j = 0; j <= nv; j++) {
        for (let i = 0; i < stride; i++, k++) {
          const p = point(i / nu, j / nv, i, j);
          const dye = p[3] ?? 1,
            attach = p[4] ?? b;
          const t = k * 3,
            q = k * 4;
          pos[t] = p[0] * 0.001;
          pos[t + 1] = p[1] * 0.001;
          pos[t + 2] = p[2] * 0.001;
          fibers[2 * k] = p[5] ?? 0;
          fibers[2 * k + 1] = p[6] ?? 0;
          if (typeof attach === 'number') {
            joints[q] = joints[q + 1] = attach;
            weights[q] = 65535;
          } else {
            joints[q] = attach[0];
            joints[q + 1] = attach[1];
            joints[q + 2] = attach[3] ?? 0;
            // Quantize the split, then subdivide the rounded remainder.
            // Every vertex still has unit total weight on the GPU.
            const blend = Math.round(attach[2] * 65535);
            weights[q] = 65535 - blend;
            weights[q + 2] = Math.round(blend * (attach[4] ?? 0));
            weights[q + 1] = blend - weights[q + 2];
          }
          const flat = typeof dye === 'number';
          rgb[q] = pigment(r * (flat ? dye : dye[0]));
          rgb[q + 1] = pigment(g * (flat ? dye : dye[1]));
          rgb[q + 2] = pigment(blue * (flat ? dye : dye[2]));
          rgb[q + 3] = finish;
        }
      }
    }

    // A single index buffer connects exactly the same skinned vertices at
    // three scales. Keep the first and last row and join closed seams even
    // where the number of sections isn't divisible by the reduction factor.
    let size = 0;
    const levels = [1, 2, 3].map((detail) => {
      const start = size;
      const grids = patches.map(({ nu, nv, stride, off }) => {
        // The widest patches form the facial surface, hairline and brims.
        const step = nu >= 30 ? Math.min(detail, 2) : detail;
        const w = Math.max(stride === nu ? 4 : 1, Math.round(nu / step));
        const rows = [0];
        // Keep shoulders, brims, locks and toes where interpolation would
        // visibly cut across a turn between two neighbouring rings.
        function span(a, b) {
          let error = step === 2 ? 0.007 ** 2 : 0.011 ** 2;
          let chosen;
          for (let j = a + 1; j < b; j++) {
            const u = (j - a) / (b - a);
            for (let k = 0; k < stride; k += 3) {
              const p = 3 * (off + a * stride + k);
              const q = 3 * (off + b * stride + k);
              const r = 3 * (off + j * stride + k);
              let sum = 0;
              for (let axis = 0; axis < 3; axis++) {
                const delta = pos[r + axis] - mix(pos[p + axis], pos[q + axis], u);
                sum += delta * delta;
              }
              if (sum > error) {
                error = sum;
                chosen = j;
              }
            }
          }
          if (chosen) {
            span(a, chosen);
            span(chosen, b);
          } else rows.push(b);
        }
        if (step > 1) span(0, nv);
        else for (let j = 1; j <= nv; j++) rows.push(j);
        size += w * (rows.length - 1) * 6;
        return [w, rows];
      });
      return { start, count: size - start, grids };
    });
    const index = vertices > 65535 ? new Uint32Array(size) : new Uint16Array(size);
    let write = 0;
    for (const { grids } of levels) {
      patches.forEach(({ nu, stride, off, flip }, k) => {
        const [w, rows] = grids[k];
        for (let j = 0; j + 1 < rows.length; j++) {
          const a = off + rows[j] * stride;
          const b = off + rows[j + 1] * stride;
          for (let i = 0; i < w; i++) {
            const x = Math.round((i * nu) / w),
              y = Math.round(((i + 1) * nu) / w) % stride;
            index[write++] = a + x;
            index[write++] = flip ? b + x : a + y;
            index[write++] = flip ? a + y : b + x;
            index[write++] = a + y;
            index[write++] = flip ? b + x : b + y;
            index[write++] = flip ? b + y : b + x;
          }
        }
      });
    }
    // Compute smooth normals from the original triangles alone.
    const [near, village, map] = levels.map(({ start, count }) => ({ start, count }));
    finishGeometry(geo, pos, null, rgb, fibers, index.subarray(0, near.count));
    geo.setIndex(new T.BufferAttribute(index, 1));
    geo.setAttribute('skinIndex', new T.BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4, true));
    geo.userData.skyRange = near;
    geo.userData.villageRange = village;
    geo.userData.mapRange = map;
    geo.setDrawRange(0, near.count);
    const skin = new T.SkinnedMesh(geo, material);
    // Skin weights sum to one. Every deformed vertex stays in the convex
    // hull of the transformed spheres of its influencing bones. Include the
    // maximum position quantization error in the radius, in model units.
    const reach = (skin.reach = new Float32Array(bones.length));
    for (let i = 0; i < joints.length; i++) {
      if (!weights[i]) continue;
      const b = joints[i],
        t = (i >> 2) * 3,
        p = origin[b];
      const x = pos[t] - 0.001 * p[0],
        y = pos[t + 1] - 0.001 * p[1],
        z = pos[t + 2] - 0.001 * p[2];
      reach[b] = Math.max(reach[b], x * x + y * y + z * z);
    }
    for (let i = 0; i < reach.length; i++) reach[i] = Math.sqrt(reach[i]) + 0.001;
    skin.name = name;
    skin.add(bones[0]);
    skin.updateMatrixWorld(true);
    skin.bind(new T.Skeleton(bones), new T.Matrix4());
    skin.layers.enable(1);
    skin.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 1.1);
    // The finished skeleton needs none of the sampled patch functions,
    // bind coordinates or profile lookup tables.
    patches.length = profiles.length = origin.length = 0;
    root.add(skin);
    return skin;
  }
  return { bone, bones, patch, loft, stroke, finish };
}
