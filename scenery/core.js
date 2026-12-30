import * as T from 'three';

// The town collects its meshes while posing them for the camera.
// Independent scenes and temporarily hidden roofs use the live tree.
export function visibleMeshes(scene, visit) {
  const drawn = !scene.matrixWorldAutoUpdate && scene.drawn;
  if (drawn) {
    for (let i = 0; i < drawn.length; i++) visit(drawn[i]);
  } else scene.traverseVisible(visit);
}

export const TAU = 2 * Math.PI;
export const rad = (a) => (a * Math.PI) / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x) => x * x * (3 - 2 * x);
export function smooth(a, b, v) {
  const t = (v - a) / (b - a);
  return t >= 1 ? 1 : t <= 0 ? 0 : ease(t);
}
export const mix = (a, b, t) => a + (b - a) * t;
export const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const tint = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
export const blend = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
export const vec = (x, y, z) => new T.Vector3(x, y, z);
export function random(seed) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return mix(a, b, (seed >>> 0) / 4294967296);
  };
}
export function hash(x, z) {
  return lattice(Math.imul(x, 374761393) + Math.imul(z, 668265263));
}
function lattice(h) {
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = ease(x - i),
    v = ease(z - j);
  const h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  return mix(
    mix(lattice(h), lattice(h + 374761393), u),
    mix(lattice(h + 668265263), lattice(h + 668265263 + 374761393), u),
    v,
  );
}

// Large terrain batches only append vertex and index triples. Stage those
// in the same precision as the mesh and grow the buffer when needed.
class Scratch {
  length = 0;
  constructor(n, Type = Float32Array) {
    this.data = new Type(n * 3);
  }
  get view() {
    return this.data.subarray(0, this.length);
  }
  push(x, y, z) {
    const i = this.length;
    if (i === this.data.length) {
      const next = new this.data.constructor(2 * i);
      next.set(this.data);
      this.data = next;
    }
    this.data[i] = x;
    this.data[i + 1] = y;
    this.data[i + 2] = z;
    this.length = i + 3;
  }
}

// Smaller models edit their arrays directly. UVs can also hold surface data.
export class Shape {
  uv = [];
  constructor(capacity) {
    this.p = capacity ? new Scratch(capacity) : [];
    this.c = capacity ? new Scratch(capacity) : [];
    this.index = capacity ? new Scratch(capacity * 2, Uint32Array) : [];
  }
  point(x, y, z, color = [1, 1, 1], u, v) {
    this.p.push(x, y, z);
    this.c.push(color[0], color[1], color[2]);
    if (u !== undefined) this.uv.push(u, v);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.index.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.tri(a, b, d);
    this.tri(b, c, d);
  }
  geometry(flat = false, normals) {
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.p.view || new Float32Array(this.p), 3));
    g.setAttribute('color', new T.BufferAttribute(this.c.view || new Float32Array(this.c), 3));
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    const indices = this.index.view;
    if (indices) {
      const wide = this.p.length / 3 >= 65536 && indices.some((i) => i >= 65535);
      g.setIndex(new T.BufferAttribute(wide ? indices.slice() : new Uint16Array(indices), 1));
    } else g.setIndex(this.index);
    if (flat) g = g.toNonIndexed();
    if (normals) g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    else g.computeVertexNormals();
    return g;
  }
  add(parent, material, name, flat = false, packed = true) {
    if (!this.index.length) return;
    const m = new T.Mesh(this.geometry(flat), material);
    if (packed) pack(m.geometry, m);
    m.name = name;
    parent.add(m);
    return m;
  }
}

// Local coordinates retain fine detail independently of world location.
// Colors need headroom up to 1.25. The other fixed-point ranges are
// [-8,8) for instanced prototypes and [-32,32) for UV channel data.
export function pack(g, mesh) {
  const a = g.attributes;
  if (a.position.array instanceof Int16Array) return;
  g.computeBoundingSphere();
  const { center, radius } = g.boundingSphere;
  if (mesh) {
    mesh.position.copy(center);
    mesh.scale.setScalar((radius || 1) / 32766);
    const p = a.position.array;
    for (let i = 0; i < p.length; i += 3) {
      p[i] -= center.x;
      p[i + 1] -= center.y;
      p[i + 2] -= center.z;
    }
    center.set(0, 0, 0);
    g.boundingSphere.radius = 32768;
    mesh.material.defines.PACKED = 1;
  }
  function fixed(name, Type, scale, normalized = false) {
    const old = a[name];
    if (!old) return;
    const src = old.array,
      dst = new Type(src.length);
    for (let i = 0; i < src.length; i++) dst[i] = Math.floor(src[i] * scale + 0.5);
    g.setAttribute(name, new T.BufferAttribute(dst, old.itemSize, normalized));
  }
  fixed('position', Int16Array, mesh ? 1 / mesh.scale.x : 4096);
  fixed('normal', Int8Array, 127, true);
  fixed('color', Uint8Array, 204);
  fixed('uv', Int16Array, 1024);
  fixed('mark', Int16Array, 32767, true);
}

// Stone and crown vertices describe brightness. The instance supplies
// their RGB tint. Only the first mesh sharing a prototype has work here.
export function brightness(g) {
  const { color } = g.attributes;
  if (color.itemSize === 1) return;
  const value = new Uint8Array(color.count);
  for (let i = 0; i < color.count; i++) value[i] = color.array[3 * i];
  color.array = value;
  color.itemSize = 1;
}

// One Y-rotated frame replaces the 4x4 matrix. The angle shares its
// representation with horizontal scale. Only asymmetric prototypes need a
// third component. Small grass tiles fit 16 bytes including color.
function instanceSphere(mesh, i, result) {
  const { rootPos, turn } = mesh.userData.instances;
  const p = rootPos.array,
    t = turn.array;
  const j = i * turn.itemSize;
  const a = t[j] / 16384,
    b = t[j + 1] / 16384,
    k = turn.itemSize === 2 ? 1 : 1 + t[j + 2];
  const h = p[4 * i + 3] / 16384;
  const { center, radius } = mesh.geometry.boundingSphere;
  result.center.set(
    p[4 * i] / 2048 + a * center.x - b * k * center.z,
    p[4 * i + 1] / 2048 + h * center.y,
    p[4 * i + 2] / 2048 + b * center.x + a * k * center.z,
  );
  result.radius = (radius + 0.00022) * Math.max(h, Math.sqrt(a * a + b * b) * Math.max(1, k)) + 0.00002;
  return result;
}

// Find the southernmost caster in both height projections. The solid
// scenery is axis aligned. Before packing the instance sheet we can use
// each individual sphere, including the tallest canopies in a group.
export function coastLimit(model, sun) {
  let end = -84;
  const reach = Math.hypot(1, sun),
    one = new T.Sphere();
  function include(y, z, r) {
    end = Math.max(end, z + r, z - y * sun + r * reach);
  }
  model.traverseVisible((m) => {
    const g = m.geometry;
    if (!g) return;
    const { y, z } = m.position;
    const scale = m.scale.x;
    if (m.userData.instances) {
      for (let i = 0; i < m.count; i++) {
        const { center, radius } = instanceSphere(m, i, one);
        include(y + center.y, z + center.z, radius);
      }
    } else if (g.attributes.elevation && z > 34) {
      // A submerged triangle encodes zero below Y=-3. For all others,
      // Z+4.1*(Y+3) bounds Z at the water side of this affine plane.
      // Its maximum, even on clipped triangles, is at a source vertex.
      const { position, elevation } = g.attributes;
      const slope = Math.max(4.1, -sun);
      for (let i = 0; i < elevation.count; i++) {
        const h = y + (elevation.array[i] - 32768) * scale;
        const v = z + position.array[2 * i + 1] * scale;
        end = Math.max(end, v + slope * (h + 3) + 3 * Math.max(0, sun));
      }
    } else {
      if (!g.boundingSphere) g.computeBoundingSphere();
      const { center, radius } = g.boundingSphere;
      include(y + center.y * scale, z + center.z * scale, radius * scale);
    }
  });
  return end;
}

// Repeat modeled assets without duplicating their vertex buffers. Partition by
// location so inspection only draws detail near the camera.
export class Scatter {
  constructor(group, material, name, compact = false) {
    this.compact = compact;
    this.group = group;
    this.material = material;
    this.name = name;
    this.batches = new Map();
  }
  put(g, x, y, z, sx, sy, sz, angle, color = [1, 1, 1], chunk = '') {
    if (!this.batches.has(g)) this.batches.set(g, new Map());
    const batches = this.batches.get(g);
    if (!batches.has(chunk)) batches.set(chunk, []);
    // Keep one dense numeric array per patch. The meadow alone has over
    // eighty thousand placements, and most are discarded once packed.
    batches.get(chunk).push(x, y, z, sx, sy, sz, angle, color[0], color[1], color[2]);
  }
  removeWhere(covered) {
    for (const tiles of this.batches.values()) {
      for (const [key, items] of tiles) {
        let length = 0;
        for (let k = 0; k < items.length; k += 10) {
          if (covered(items[k], items[k + 1], items[k + 2], items[k + 3])) continue;
          for (let j = k; j < k + 10; j++) items[length++] = items[j];
        }
        items.length = length;
        if (!length) tiles.delete(key);
      }
    }
  }
  build() {
    const meshes = [];
    const sphere = new T.Sphere();
    for (const [g, batches] of this.batches) {
      pack(g);
      for (const items of batches.values()) {
        const m = new T.Mesh(g, this.material);
        m.name = this.name;
        m.count = items.length / 10;
        const ox = items[0],
          oz = items[2];
        let small = this.compact;
        for (let k = 0; small && k < items.length; k += 10) {
          small =
            items[k + 3] === items[k + 5] &&
            items[k + 3] < 1.999 &&
            items[k + 4] < 1.999 &&
            Math.abs(items[k] - ox) < 15 &&
            Math.abs(items[k + 2] - oz) < 15 &&
            Math.abs(items[k + 1]) < 15.99;
          for (let j = k + 7; j < k + 10; j++) if (items[j] < 0 || items[j] > 1) small = false;
        }
        if (small) m.position.set(ox, 0, oz);
        const Type = small ? Int16Array : Float32Array;
        const n = small ? 2 : 3;
        const p = new Type(4 * m.count),
          t = new Type(n * m.count),
          c = small ? new Uint8Array(4 * m.count) : new Float32Array(3 * m.count);
        m.userData.instances = {
          rootPos: new T.BufferAttribute(p, 4),
          turn: new T.BufferAttribute(t, n),
          hue: new T.BufferAttribute(c, small ? 4 : 3, small),
        };
        m.boundingSphere = new T.Sphere();
        // Center only the packed tiles. World height remains available to
        // the grass animation, and absolute roots feed the rock and bark shaders.
        const encode = (v) => (small ? Math.floor(v + 0.5) : v);
        for (let i = 0; i < m.count; i++) {
          const k = 10 * i,
            x = items[k],
            y = items[k + 1],
            z = items[k + 2],
            sx = items[k + 3],
            sy = items[k + 4],
            sz = items[k + 5],
            angle = items[k + 6];
          const a = Math.cos(angle) * sx,
            b = -Math.sin(angle) * sx;
          p[4 * i] = encode((x - m.position.x) * 2048);
          p[4 * i + 1] = encode(y * 2048);
          p[4 * i + 2] = encode((z - m.position.z) * 2048);
          p[4 * i + 3] = encode(sy * 16384);
          t[n * i] = encode(a * 16384);
          t[n * i + 1] = encode(b * 16384);
          if (small) {
            for (let l = 0; l < 3; l++) c[4 * i + l] = items[k + 7 + l] * 255 + 0.5;
          } else {
            // A missing third component arrives at the shader as zero.
            t[3 * i + 2] = sz / sx - 1;
            for (let l = 0; l < 3; l++) c[3 * i + l] = items[k + 7 + l];
          }
          m.boundingSphere.union(instanceSphere(m, i, sphere));
        }
        this.group.add(m);
        meshes.push(m);
      }
    }
    this.batches.clear();
    return meshes;
  }
}

// Store each transform once. The light maps and camera share these rows.
// A plant and its leaf tips can reuse a single list of visible instances.
export function instanceSheet(root, stream) {
  const groups = new Map();
  let n = 0,
    max = 0;
  root.traverse((m) => {
    const attrs = m.userData.instances;
    // Replace all copies of a shared source set together. A new one-field
    // record lets go of the old attributes without mutating their layout.
    if (!attrs) return;
    if (!groups.has(attrs)) {
      groups.set(attrs, { slot: null });
      max = Math.max(max, attrs.rootPos.count);
      n += attrs.rootPos.count * (attrs.hue.normalized ? 1 : 3);
    }
    m.userData.instances = groups.get(attrs);
  });
  const rows = Math.ceil(n / 1024),
    data = new Int32Array(rows * 4096),
    wide = new Float32Array(data.buffer);
  // Upload each changed list as soon as it is culled. Every dynamic mesh
  // can therefore use one staging area, sized to the largest batch.
  const Id = max > 65535 ? Uint32Array : Uint16Array;
  const shared = stream && new Id(max);
  let first = 0;
  for (const [attrs, target] of groups) {
    const { rootPos, turn, hue } = attrs;
    const dynamic = rootPos.usage === T.DynamicDrawUsage;
    const slot = new T.BufferAttribute(
      shared ? shared.subarray(0, dynamic ? rootPos.count : 0) : new Id(rootPos.count),
      1,
    );
    slot.stream = stream;
    const compact = hue.normalized;
    slot.sheetStart = (first + 1) * (compact ? 1 : -1);
    if (dynamic) slot.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < rootPos.count; i++) {
      if (!stream) slot.array[i] = i;
      const k = 4 * first,
        p = rootPos.array,
        t = turn.array,
        c = hue.array;
      if (compact) {
        data[k] = (p[4 * i] & 65535) | (p[4 * i + 2] << 16);
        data[k + 1] = (p[4 * i + 1] & 65535) | (p[4 * i + 3] << 16);
        data[k + 2] = (t[2 * i] & 65535) | (t[2 * i + 1] << 16);
        data[k + 3] = c[4 * i] | (c[4 * i + 1] << 8) | (c[4 * i + 2] << 16);
        first++;
      } else {
        for (let j = 0; j < 4; j++) wide[k + j] = p[4 * i + j];
        for (let j = 0; j < 3; j++) {
          wide[k + 4 + j] = t[3 * i + j];
          wide[k + 8 + j] = c[3 * i + j];
        }
        first += 3;
      }
    }
    target.slot = slot;
  }
  const sheet = new T.DataTexture(data, 1024, rows);
  sheet.records = true;
  return sheet;
}

// Only the screen rectangle changes as the camera pans and zooms.
// Nine bits per coordinate and five for the radius fit each instance in three bytes.
// Keep the source order, including for overlapping shoreline plants.
export function visibleInstances(meshes, grass = false, onBound) {
  const sphere = new T.Sphere();
  // The sign bit marks visibility.
  const mask = 511;
  // Wide batches can surround a completely bare patch of ground. The
  // coarse mask marks every cell touched by a packed visibility bound.
  const cell = (x) => (x <= 0 ? 0 : x >= 512 ? 15 : x >> 5);
  const columns = (l, r) => (-1 << cell(l)) & (-1 >>> (31 - cell(r)));
  const groups = meshes.map((mesh) => {
    const n = mesh.count,
      world = new Float32Array(n * 4),
      tile = new T.Sphere();
    const g = mesh.geometry.boundingSphere;
    const reach = ((g.radius + g.center.length()) * 1.34) / 16384;
    const { rootPos } = mesh.userData.instances;
    let largest = 0;
    for (let i = 0; i < n; i++) {
      if (grass) {
        sphere.center.fromArray(rootPos.array, 4 * i).multiplyScalar(1 / 2048);
        sphere.radius = rootPos.array[4 * i + 3] * reach + 2 / 2048;
      } else instanceSphere(mesh, i, sphere);
      sphere.radius += mesh.userData.sway || 0;
      sphere.center.add(mesh.position).toArray(world, 4 * i);
      onBound?.(sphere.center, sphere.radius);
      largest = Math.max(largest, (world[4 * i + 3] = sphere.radius));
      tile.union(sphere);
    }
    mesh.frustumCulled = false;
    rootPos.setUsage(T.DynamicDrawUsage);
    return { mesh, n, world, tile, largest };
  });
  return (frustum, band) => {
    const { planes } = frustum;
    const left = -planes[0].constant,
      right = planes[1].constant,
      bottom = -planes[2].constant,
      top = planes[3].constant;
    for (let m = 0; m < groups.length; m++) {
      const group = groups[m],
        { mesh, n, world, tile } = group;
      if (world) {
        const bounds = (group.bounds = new Uint8Array(n * 3 + (n >= 32 ? 32 : 0)));
        const unit = (group.unit = (mask - 1) / 2 / Math.max(tile.radius, 0.1));
        const x = (group.x = planes[0].normal.dot(tile.center) - tile.radius);
        const y = (group.y = planes[2].normal.dot(tile.center) - tile.radius);
        const size = (group.size = (group.largest * unit + 1) / 30);
        for (let i = 0; i < n; i++) {
          sphere.center.fromArray(world, 4 * i);
          const u = Math.round((planes[0].normal.dot(sphere.center) - x) * unit);
          const v = Math.round((planes[2].normal.dot(sphere.center) - y) * unit);
          const r = Math.ceil((world[4 * i + 3] * unit + 0.57) / size);
          if (n >= 32) {
            const bits = columns(u - r * size, u + r * size);
            const end = cell(v + r * size);
            for (let j = cell(v - r * size); j <= end; j++) {
              bounds[3 * n + j] |= bits;
              bounds[3 * n + j + 16] |= bits >>> 8;
            }
          }
          // Three byte planes separate the coordinates from the visibility flags.
          // Store both low bits, the radius and previous membership together.
          bounds[i] = u >> 1;
          bounds[i + n] = v >> 1;
          bounds[i + 2 * n] = (u & 1) | ((v & 1) << 1) | (r << 2);
        }
        group.world = null;
        const { slot, ...inputs } = mesh.userData.instances;
        group.slot = slot || new T.BufferAttribute(new Uint32Array(n).fill(n), 1);
        group.inputs = Object.values(inputs).map((a) => [a, a.array.slice()]);
      }
      if (!frustum.intersectsSphere(tile)) {
        mesh.count = 0;
        mesh.visible = false;
        continue;
      }
      const { bounds, unit, x, y, size, inputs } = group;
      const l = (left - x) * unit,
        r = (right - x) * unit,
        d = (bottom - y) * unit,
        u = (top - y) * unit;
      if (n >= 32) {
        const bits = columns(l, r);
        let j = 3 * n + cell(d);
        const end = 3 * n + cell(u);
        while (j <= end && !((bounds[j] | (bounds[j + 16] << 8)) & bits)) j++;
        if (j > end) {
          mesh.visible = false;
          mesh.count = 0;
          continue;
        }
      }
      // A moving plant can appear in several strips of the same frame.
      // Keep a GPU list for each visible strip, all sharing one CPU
      // staging array. A stationary camera needs no further uploads.
      let slot = group.slot;
      if (band != null && slot.stream) {
        const strips = (group.strips ??= []);
        if (!strips[band]) {
          const list = new T.BufferAttribute(slot.array, 1).setUsage(T.DynamicDrawUsage);
          list.stream = slot.stream;
          list.sheetStart = slot.sheetStart;
          list.strip = {};
          strips[band] = list;
        }
        mesh.userData.instances.slot = slot = strips[band];
        const rect = slot.strip;
        const full = l <= 0 && r >= mask - 1 && d <= 0 && u >= mask - 1;
        if ((full && rect.count === n) ||
            (rect.left === left && rect.right === right && rect.bottom === bottom && rect.top === top)) {
          mesh.count = rect.count;
          mesh.visible = mesh.count > 0;
          continue;
        }
        rect.left = left;
        rect.right = right;
        rect.bottom = bottom;
        rect.top = top;
      }
      let count = 0,
        changed = 0;
      const ids = slot.array;
      for (let i = 0; i < n; i++) {
        const p = bounds[i + 2 * n];
        const a = 2 * bounds[i] + (p & 1),
          b = 2 * bounds[i + n] + ((p >> 1) & 1);
        const radius = ((p >> 2) & 31) * size;
        const visible = (a + radius >= l) & (a - radius <= r) & (b + radius >= d) & (b - radius <= u);
        // The high bit remembers membership in the preceding draw.
        changed |= visible ^ (p >> 7);
        bounds[i + 2 * n] = (p & 127) | (visible << 7);
        ids[count] = i;
        count += visible;
      }
      // A shared list needs an upload only when its membership changes.
      // Independent strips remember their own selection above.
      if (slot.strip) slot.strip.count = count;
      if (count && (changed || slot.strip)) {
        slot.needsUpdate = true;
        slot.stream?.(slot, count);
        // Unbaked meshes retain regular CPU attributes.
        for (const [a, source] of inputs) {
          const w = a.itemSize;
          for (let i = 0; i < count; i++)
            for (let j = 0; j < w; j++) a.array[w * i + j] = source[w * slot.array[i] + j];
          a.needsUpdate = true;
        }
      }
      mesh.count = count;
      mesh.visible = count > 0;
    }
  };
}

export function cylinder(s, a, b, r0, r1, c, n = 7) {
  const axis = b.clone().sub(a).normalize();
  const side = vec(0, 0, 1);
  if (Math.abs(axis.z) > 0.94) side.set(1, 0, 0);
  side.cross(axis).normalize();
  const up = axis.clone().cross(side);
  const start = s.p.length / 3,
    v = vec();
  for (let i = 0; i < n; i++) {
    const t = (TAU * i) / n;
    v.copy(side).multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
    s.point(a.x + v.x * r0, a.y + v.y * r0, a.z + v.z * r0, c);
    s.point(b.x + v.x * r1, b.y + v.y * r1, b.z + v.z * r1, c);
    const j = start + i * 2,
      k = start + ((i + 1) % n) * 2;
    s.quad(j, k, k + 1, j + 1);
    if (i > 0 && i < n - 1) {
      s.tri(start, j + 2, j);
      s.tri(start + 1, j + 1, j + 3);
    }
  }
}
