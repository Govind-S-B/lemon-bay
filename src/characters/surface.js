import * as T from '../../vendor/three.module.js';
import { FACE } from '../rendering/geometry.js';
import { finishGeometry, pigment, workspace } from '../rendering/pack.js';
import { TAU, clamp, mix, rgb, ringProfile, smooth, vec } from '../rendering/meshes.js';

// All controls are in thousandths of one tile, face forward along +Z and
// live in the same bind pose. A seam in a garment needn't be a joint.
export const forward = [0, 0, 1];

export const contour = (u, n, floor = 0) => Math.max(floor, 1 - Math.abs(u) ** (2 / n)) ** (n / 2);
export const spot = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));

// Adjacent samples often share a height. Retain just the current row.
export function byHeight(sample) {
  let height, value;
  return (h) => {
    if (h !== height) {
      height = h;
      value = sample(h);
    }
    return value;
  };
}

// Three 16-bit words hold 5-bit joint IDs, the rounded blend and its
// third share. XOR keeps a lone ID rigid, with the first two IDs equal.
export function blend(a, b, t, c = 0, split = 0) {
  const w = Math.round(clamp(t) * 65535);
  return (a | ((a ^ b) << 5) | (c << 10)) + 65536 * (w + 65536 * Math.round(w * split));
}

// A joint influences the rings between two heights.
export const jointAt = (a, b, low, high, h, strength = 1) => blend(a, b, smooth(low, high, h) * strength);
export const hinge = (a, b, low, high, strength) => byHeight(h => jointAt(a, b, low, high, h, strength));

export function spline(rows, f, size) {
  const i = Math.min(rows.length - 2, Math.floor(Math.max(0, f)));
  const b = rows[i], u = clamp(f - i);
  if (!u) return b;
  const c = rows[i + 1], a = rows[i - 1] ?? b, d = rows[i + 2] ?? c;
  const v = u * u, w = v * u;
  const h = 3 * v - 2 * w,
    l = u - 2 * v + w,
    r = w - v;
  const values = [];
  for (let j = 0; j < (size ?? b.length); j++) {
    const x = b[j];
    values.push(mix(x, c[j], h) + 0.5 * ((c[j] - a[j]) * l + (d[j] - x) * r));
  }
  return values;
}

// Place a profile in its own frame. A row is height, width, optional
// depth, light, depth offset and exponent. A single radius makes a disc.
export function rings(rows, x, y, z, w = 1, h = 1, d = 1, n = 1) {
  return rows.map(([v, a, b = a, k = 1, dz = 0, e = n]) => [y + h * v, w * a, d * b, z + dz, x, e, k]);
}

// Centred cross-sections need only the two radii, depth offset and exponent.
export function section(rows, y) {
  let i = 1;
  while (i < rows.length - 1 && y > rows[i][0]) i++;
  const b = rows[i - 1], c = rows[i];
  const a = rows[i - 2] ?? b, d = rows[i + 1] ?? c;
  const h = c[0] - b[0], u = clamp((y - b[0]) / h);
  const l = c[0] - a[0], r = d[0] - b[0];
  const f = u * u * (3 - 2 * u), scale = u * (1 - u) * h;
  const at = j => mix(b[j], c[j], f) + scale * ((1 - u) * ((c[j] - a[j]) / l) - u * ((d[j] - b[j]) / r));
  return [at(1), at(2), at(3), at(5)];
}

// Fit a detail to the front or back of a loft, including a shaped jaw.
export function outline(rows, floor = 0, widen) {
  const sectionAt = byHeight(y => {
    const ring = section(rows, y);
    if (widen) ring[0] *= widen(y);
    return ring;
  });
  function fit(x, y, side = 1) {
    const [w, d, z, n] = sectionAt(y);
    return z + side * d * contour(x / w, n, floor);
  }
  return { sectionAt, fit };
}

// Ring coordinates depend only on the cut, shared by all outfits.
const profiles = [];
function sectionRing(sides, n) {
  const cache = (profiles[sides] ??= new Map());
  let ring = cache.get(n);
  if (!ring) cache.set(n, (ring = ringProfile(sides, n)));
  return ring;
}

// Coarser rows are a subset of village rows. Split each span at
// its largest error once, stopping at each scale's own tolerance.
function reduce(p, pos) {
  const { nu, nv, stride, off } = p;
  // The first row is always zero. Store the column count in its slot.
  const min = stride === nu ? 4 : 1;
  const village = [Math.max(min, Math.round(nu / 2))];
  const map = nu >= 30 ? village : [Math.max(min, Math.round(nu / 3))];
  const pitch = stride * 3;
  function span(a, b, distant) {
    let error = 0.007 ** 2,
      chosen;
    const left = (off + a * stride) * 3,
      end = left + pitch,
      right = (b - a) * pitch;
    for (let j = a + 1; j < b; j++) {
      const u = (j - a) / (b - a);
      const offset = (j - a) * pitch;
      for (let i = left; i < end; i += 9) {
        let sum = 0;
        for (let k = i; k < i + 3; k++) {
          const d = pos[k + offset] - mix(pos[k], pos[k + right], u);
          sum += d * d;
        }
        if (sum > error) {
          error = sum;
          chosen = j;
        }
      }
    }
    if (distant && error <= 0.011 ** 2) {
      map.push(b);
      distant = false;
    }
    if (chosen) {
      span(a, chosen, distant);
      span(chosen, b, distant);
    } else village.push(b);
  }
  span(0, nv, village !== map);
  return { village, map };
}

// Keep the full vertex numbering for the modeller, including zeroes
// everywhere outside the single face grid.
function eyeCoordinate(i, axis) {
  return this.array[2 * (i - this.first) + axis] ?? 0;
}

// Resolve a loft or stroke once per row. Freeform patches supply their own points.
const point = vec(), tangent = vec(), across = vec(), normal = vec(), previous = vec();
function writePatch(patch, [pos, colors, links], fibers) {
  const { b, c, finish, nu, nv, edit, stride, off, rows, steps, out } = patch;
  // Samples hold XYZ, light and joints. Overrides append RGB, then eye UV.
  const tint = rgb(c), sample = [0, 0, 0, 1, b];
  let k = off, x, y, z, w, d, shade, ring, pow = patch.pow;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    if (rows) {
      const f = j / steps;
      if (out) {
        [x, y, z, w, d = w, shade = 1] = spline(rows, f);
        point.fromArray(spline(rows, f - 0.04, 3));
        tangent.fromArray(spline(rows, f + 0.04, 3)).sub(point).normalize();
        across.fromArray(out).crossVectors(tangent, across);
        if (across.lengthSq() < 0.005) across.set(0, 1, 0).cross(tangent);
        if (j && previous.dot(across) < 0) across.negate();
        across.normalize();
        previous.copy(across);
        normal.crossVectors(across, tangent).normalize();
      } else {
        [y, w, d, z = 0, x = 0, pow = 1, shade = 1] = steps === 1 ? rows[j] : spline(rows, f);
      }
      w = Math.max(0.1, w);
      d = Math.max(0.1, d);
      if (!out || !j) ring = sectionRing(nu, pow);
    }
    for (let i = 0; i < stride; i++, k++) {
      let p;
      if (rows) {
        const s = ring[2 * i], t = ring[2 * i + 1];
        if (out) point.set(x, y, z).addScaledVector(across, s * w).addScaledVector(normal, t * d).toArray(sample);
        else {
          sample[0] = x + w * s;
          sample[1] = y;
          sample[2] = z + d * t;
        }
        sample[3] = shade;
        sample[4] = b;
        p = edit ? edit(sample, s, t, v, i / nu * TAU) : sample;
      } else p = edit(i / nu, v, i, j);
      const dye = p[3] ?? 1, attach = p[4] ?? b;
      const q = k * 4;
      for (let axis = 0; axis < 3; axis++) {
        pos[k * 3 + axis] = p[axis] * 0.001;
        colors[q + axis] = pigment(tint[axis] * (p.length > 5 ? p[5 + axis] : dye));
      }
      colors[q + 3] = finish;
      if (finish === FACE) {
        fibers[2 * (k - off)] = p[8];
        fibers[2 * (k - off) + 1] = p[9];
      }
      // Undo blend's XOR in the low word. The other words are
      // independent shares. The first share is their complement.
      const t = k * 3;
      links[t] = attach ^ ((attach & 31) << 5);
      links[t + 2] = attach / (2 ** 32);
      links[t + 1] = (attach >>> 16) - links[t + 2];
    }
  }
}

// Write a grid at the chosen detail level in triangle order.
function writeGrid(index, write, { nu, nv, stride, off, flip }, rows) {
  const w = rows ? rows[0] : nu;
  const n = rows ? rows.length - 1 : nv;
  // Reverse both triangles by swapping their second and third corners.
  const side = flip ? 2 : 1, other = 3 - side;
  let a = off;
  for (let j = 1; j <= n; j++) {
    const b = off + (rows ? rows[j] : j) * stride;
    let x = 0;
    for (let i = 1; i <= w; i++) {
      const y = i === w && stride === nu ? 0 : rows ? Math.round((i * nu) / w) : i;
      index[write] = a + x;
      index[write + side] = index[write + 3] = a + y;
      index[write + other] = index[write + 3 + other] = b + x;
      index[write + 3 + side] = b + y;
      write += 6;
      x = y;
    }
    a = b;
  }
  return write;
}

// Three's skinning and the modeller can read all four channels from
// the same six bytes the renderer needs. The fourth channel is zero.
class Joints extends T.BufferAttribute {
  getComponent(i, axis) {
    return (this.array[3 * i] >> (5 * axis)) & 31;
  }
}
class Weights extends T.BufferAttribute {
  getComponent(i, axis) {
    const a = this.array, t = 3 * i;
    return (axis === 3 ? 0 : axis ? a[t + axis] : 65535 - a[t + 1] - a[t + 2]) / 65535;
  }
}

// Unit weights keep the skin inside the convex hull of its bone spheres.
// Pad the radii for position quantization.
function boneRadii(origin, pos, links) {
  const reach = new Float32Array(origin.length);
  for (let t = 0; t < links.length; t += 3) {
    for (let axis = 0; axis < 3; axis++) {
      if (!(axis ? links[t + axis] : 65535 - links[t + 1] - links[t + 2])) continue;
      const b = (links[t] >> (5 * axis)) & 31,
        p = origin[b];
      const x = pos[t] - 0.001 * p[0],
        y = pos[t + 1] - 0.001 * p[1],
        z = pos[t + 2] - 0.001 * p[2];
      reach[b] = Math.max(reach[b], x * x + y * y + z * z);
    }
  }
  for (let i = 0; i < reach.length; i++) reach[i] = Math.sqrt(reach[i]) + 0.001;
  return reach;
}

export function rig(root, material, panels) {
  const patches = [],
    bones = [];
  const origin = [];
  let vertices = 0;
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
  let stock, part;
  // Each body pattern numbers its panels before sorting. Slot zero
  // counts uses in this town update. Skip tracking the first two fits.
  function cut(id) {
    const fits = panels && id && (panels[id] ??= [0]);
    stock = fits && ++fits[0] > 2 ? fits : null;
    part = 1;
  }
  // U runs around the body. Only an open patch needs a separate end vertex.
  function patch(b, c, finish, nu, nv, edit, closed = false, flip = false, rows, steps, out, pow) {
    const stride = closed ? nu : nu + 1;
    // Group shared torso grids first so hires can reuse their indices.
    const torso =
      closed && ((nu === 24 && nv > 8) || (nu === 20 && nv === 8) || (nu === 32 && nv === 12));
    const order = torso ? 0 : nv >= 8 ? 1 : 2;
    vertices += stride * (nv + 1);
    const panel = stock && (stock[part++] ??= { dyes: new Map() });
    patches.push({ b, c, finish, nu, nv, edit, stride, flip: +flip, order, rows, steps, out, pow, panel });
  }
  // Loft rows are [height, half width, half depth, z, x, exponent, light].
  function loft(b, c, finish, rows, edit, sides = 24, steps = 2, flip = false, out, pow) {
    patch(b, c, finish, sides, (rows.length - 1) * steps, edit, true, flip, rows, steps, out, pow);
  }
  // Stroke rows are [x, y, z, half width, half depth, light]. The
  // tangent and outward vector orient each ring along the space curve.
  function stroke(b, c, finish, rows, out = forward, edit, sides = 10, steps = 3, pow = 0.92) {
    loft(b, c, finish, rows, edit, sides, steps, false, out, pow);
  }
  function finish(name, head, uniform) {
    patches.sort((a, b) => a.order - b.order);
    const geo = new T.BufferGeometry();
    // Only the face panel carries eye coordinates.
    const face = patches.find(p => p.finish === FACE);
    const pos = new Float32Array(vertices * 3),
      fibers = new Float32Array(face ? 2 * face.stride * (face.nv + 1) : 0),
      rgb = new Uint8Array(vertices * 4),
      links = new Uint16Array(vertices * 3);
    const data = [pos, rgb, links];

    // All levels share vertices and preserve closed seams and end sections.
    let off = 0, full = 0, medium = 0, coarse = 0, bytes = 0;
    const rows = [];
    let prefix = head != null && material, key = '', count = 0, first = 0;
    for (const p of patches) {
      const { nu, nv, stride, flip, panel } = p;
      p.off = off;
      off += stride * (nv + 1);
      // A panel shares reduced rows across dyes. Exact colour matches
      // also reuse the other four attributes. Eye coordinates stay zero.
      const prior = panel && panel.dyes.get(p.c);
      if (prior) {
        const end = prior.off + stride * (nv + 1);
        for (let i = 0; i < data.length; i++) {
          const step = i === 1 ? 4 : 3;
          data[i].set(prior.data[i].subarray(prior.off * step, end * step), p.off * step);
        }
      } else {
        writePatch(p, data, fibers);
        if (panel) panel.dyes.set(p.c, { data, off: p.off });
      }
      const lod = p.lod = panel ? (panel.lod ??= reduce(p, pos)) : reduce(p, pos);
      full += nu * nv * 6;
      // Share the index prefix through the head only for matching grids and winding.
      if (prefix) {
        key += String.fromCharCode(nu, nv, stride, flip);
        count = full;
        first = off;
        prefix = p.b !== head;
      } else if (uniform) rows.push(nu, nv, stride, flip);
      bytes += lod.village.length + lod.map.length;
      medium += lod.village[0] * (lod.village.length - 1) * 6;
      coarse += lod.map[0] * (lod.map.length - 1) * 6;
    }
    const near = { start: 0, count: full },
      village = { start: full, count: medium },
      map = { start: full + medium, count: coarse };
    // Use the original triangle order for normal sums, even on a distant
    // hire. Borrow the space after the sums for this one construction pass.
    const compact = key && rows.length && material.compactGrid && vertices <= 65535;
    const Index = vertices > 65535 ? Uint32Array : Uint16Array;
    const grid = compact ? new Uint16Array(workspace(pos.length + full / 2), pos.byteLength, full)
      : new Index(full + medium + coarse);
    let write = 0;
    for (const p of patches) write = writeGrid(grid, write, p);
    // Compute smooth normals from the original triangles alone.
    finishGeometry(geo, pos, null, rgb, fibers, grid.subarray(0, near.count));
    const uv = geo.attributes.fiber;
    uv.first = face?.off ?? 0;
    uv.count = vertices;
    uv.getComponent = eyeCoordinate;
    if (compact) {
      // Reuse the full grid dimensions. Each reduced patch stores only
      // its width and the selected rows, ending at its last full row.
      const recipe = new Uint8Array(bytes);
      let at = 0, length = 0;
      function scale(range, level) {
        range.first = length;
        for (const { flip, lod } of patches) {
          const lines = lod[level];
          recipe.set(lines, at);
          at += lines.length;
          length += (2 * lines[0] + 4 - flip) * (lines.length - 1);
        }
        length += length & 1;
        range.length = length - range.first;
      }
      scale(village, 'village');
      scale(map, 'map');
      geo.setIndex(new T.BufferAttribute(undefined, 1));
      geo.index.rows = recipe;
      geo.index.length = length;
    } else {
      for (const p of patches) write = writeGrid(grid, write, p, p.lod.village);
      for (const p of patches) write = writeGrid(grid, write, p, p.lod.map);
      geo.setIndex(new T.BufferAttribute(grid, 1));
    }
    // Draw ranges count indices in the logical, full-resolution stream.
    geo.index.count = full + medium + coarse;
    if (key) {
      const headers = (material.rigHeaders ??= new Map());
      if (!headers.has(key)) headers.set(key, {
        count, rows: Uint8Array.from(key, c => c.charCodeAt(0)), first: 0, usage: geo.index.usage,
      });
      geo.index.header = headers.get(key);
      // Only close views need the full-resolution accessory strips.
      if (rows.length) geo.index.detail = { rows: new Uint8Array(rows), first, usage: geo.index.usage };
    }
    geo.setAttribute('skinIndex', new Joints(links, 3));
    geo.setAttribute('skinWeight', new Weights(links, 3, true));
    geo.userData.skyRange = near;
    geo.userData.villageRange = village;
    geo.userData.mapRange = map;
    geo.setDrawRange(0, near.count);
    const skin = new T.SkinnedMesh(geo, material);
    skin.reach = boneRadii(origin, pos, links);
    skin.name = name;
    skin.add(bones[0]);
    skin.updateMatrixWorld(true);
    skin.bind(new T.Skeleton(bones), new T.Matrix4());
    skin.layers.enable(1);
    skin.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 1.1);
    patches.length = origin.length = 0;
    root.add(skin);
    return skin;
  }
  return { bone, bones, patch, loft, stroke, cut, finish };
}
