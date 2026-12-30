import * as T from '../../vendor/three.module.js';
import { mix } from '../scenery/noise.js';
export { clamp, mix, noise, hash, smooth, random } from '../scenery/noise.js';

// The town collects its meshes while posing them for the camera.
// Independent scenes and temporarily hidden roofs use the live tree.
export function visibleMeshes(scene, visit) {
  const drawn = !scene.matrixWorldAutoUpdate && scene.drawn;
  if (drawn) {
    for (let i = 0; i < drawn.length; i++) visit(drawn[i]);
  } else scene.traverseVisible(visit);
}

export function localSphere(g) {
  if (!g.boundingSphere) g.computeBoundingSphere();
  return g.boundingSphere;
}

// A resident carries its own motion bound. Rigid meshes share the
// geometry bound and transform a scratch copy for each pass.
export function worldSphere(o, result) {
  const g = o.boundingSphere === undefined ? o.geometry : o;
  return result.copy(localSphere(g)).applyMatrix4(o.matrixWorld);
}

export const opaqueBlack = Object.freeze({ r: 0, g: 0, b: 0, a: 1 });
export const transparentBlack = Object.freeze({ ...opaqueBlack, a: 0 });

// Portraits can request their own shadow pass. Each caller keeps the
// surrounding target and clear state until its pass is complete.
export function offscreen(renderer, saved = {}, color = transparentBlack) {
  saved.target = renderer.getRenderTarget();
  saved.clearRGBA = renderer.clearRGBA;
  saved.autoClear = renderer.autoClear;
  renderer.clearRGBA = color;
  renderer.autoClear = true;
  return saved;
}

export function restorePass(renderer, saved) {
  renderer.setRenderTarget(saved.target);
  renderer.clearRGBA = saved.clearRGBA;
  renderer.autoClear = saved.autoClear;
  saved.target = null;
}

export const TAU = 2 * Math.PI;
export const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const tint = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
export const blend = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
export const vec = (x, y, z) => new T.Vector3(x, y, z);
export const power = (x, n) => Math.sign(x) * Math.pow(Math.abs(x), n);

// A short pair stores the origin in sixteenths of a texel. The two local
// axes use 1/256 texel steps. Opacity sign selects the canopy pigment wash.
export function strokes(count) {
  const data = new Int16Array(count * 8);
  let n = 0;
  function mark(x, y, dx, dy, u, v, tone, opacity) {
    data[n++] = Math.round(x * 16);
    data[n++] = Math.round(y * 16);
    data[n++] = Math.round(dx * 256);
    data[n++] = Math.round(dy * 256);
    data[n++] = Math.round(u * 256);
    data[n++] = Math.round(v * 256);
    data[n++] = tone;
    data[n++] = Math.round(opacity * 8192);
  }
  return { mark, data };
}

// Sample each meridian once per profile. A half-turn puts the seam at the back.
export function ringProfile(sides, exponent, shift = 0) {
  const ring = new Float64Array(2 * sides);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides - shift) * TAU;
    ring[2 * i] = power(Math.sin(a), exponent);
    ring[2 * i + 1] = power(Math.cos(a), exponent);
  }
  return ring;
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

// A folded blade has a left rim, a midrib and a right rim. Heights
// scale with half-width and the light at each point tints the base colour.
export function ridge(lift, light) {
  return (s, row, x, y, z, dx, dz, width, color, gain = 1, base = 0, u, v) => {
    for (let i = 0; i < 3; i++) {
      s.point(x + (i - 1) * dx * width, y + lift[i] * width, z + (i - 1) * dz * width, color, u, v, base + gain * light[i]);
    }
    if (row) s.joinRow();
  };
}

// Smaller models edit their arrays directly. UVs can also hold surface data.
export class Shape {
  uv = [];
  constructor(capacity) {
    this.p = capacity ? new Scratch(capacity) : [];
    this.c = capacity ? new Scratch(capacity) : [];
    this.index = capacity ? new Scratch(capacity * 2, Uint16Array) : [];
  }
  point(x, y, z, color = [1, 1, 1], u, v, light = 1) {
    this.p.push(x, y, z);
    this.c.push(color[0] * light, color[1] * light, color[2] * light);
    if (u !== undefined) this.uv.push(u, v);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    // Index 65535 is reserved for primitive restart in a 16-bit draw.
    if (Math.max(a, b, c) >= 65535 && this.index.data instanceof Uint16Array)
      this.index.data = new Uint32Array(this.index.data);
    this.index.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.tri(a, b, d);
    this.tri(b, c, d);
  }
  // Join the latest row to the one below it. Stems and crowns wrap around.
  joinRow(width = 3, wrap = false) {
    const end = this.p.length / 3, start = end - width;
    for (let i = start + 1; i < end; i++) this.quad(i - width - 1, i - width, i, i - 1);
    if (wrap) this.quad(end - width - 1, start - width, start, end - 1);
  }
  geometry(flat = false, normals) {
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.p.view || new Float32Array(this.p), 3));
    g.setAttribute('color', new T.BufferAttribute(this.c.view || new Float32Array(this.c), 3));
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    const indices = this.index.view;
    g.setIndex(indices ? new T.BufferAttribute(indices, 1) : this.index);
    if (flat) g = g.toNonIndexed();
    if (normals) g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    else g.computeVertexNormals();
    // The near triangles determine normals and bake the light maps.
    if (this.far?.length) {
      const near = this.index.length, medium = this.medium?.length || 0;
      const Index = g.attributes.position.count > 65535 ? Uint32Array : Uint16Array;
      const index = new Index(near + medium + this.far.length);
      if (flat) for (let i = 0; i < near; i++) index[i] = i;
      else index.set(g.index.array);
      if (medium) index.set(this.medium, near);
      index.set(this.far, near + medium);
      g.setIndex(new T.BufferAttribute(index, 1));
      g.userData.near = near;
      g.userData.medium = medium;
      g.setDrawRange(0, near);
    }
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

// Blend a sculpted guide into the triangle normals.
export function soften(g, amount, guide) {
  const { normal } = g.attributes;
  const n = vec(), target = vec();
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i).lerp(guide(target, i), amount).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

// Share identical triangle lists. Draw ranges stay local.
export function staticBuffers() {
  const pool = new Map();
  return (g) => {
    const a = g.index;
    if (!a) return;
    const data = a.array;
    let group = pool.get(data.length);
    if (!group) pool.set(data.length, (group = []));
    for (const b of group) {
      if (a === b) return;
      const other = b.array;
      if (data.constructor !== other.constructor) continue;
      let i = data.length;
      while (i && data[i - 1] === other[i - 1]) i--;
      if (!i) {
        g.setIndex(b);
        return;
      }
    }
    group.push(a);
  };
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
  const { rootPos, turn, hue } = mesh.userData.instances;
  if (hue.rows) i = hue.rows[i];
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

// Packed plants arrive in mixed patch order. Reserve 64 records at a time
// from a slab of 16 pages, then join each patch once in planting order.
const pageSize = 64;
function plantBuffer(n) {
  const data = new ArrayBuffer(n * 16);
  return {
    count: 0,
    p: new Int16Array(data, 0, 4 * n),
    t: new Int16Array(data, 8 * n, 2 * n),
    c: new Uint8Array(data, 12 * n),
  };
}

// Repeat modeled assets without duplicating vertex buffers.
export class Scatter {
  nextPage = 0;
  slabs = [];
  constructor(group, material, name) {
    this.group = group;
    this.material = material;
    this.name = name;
    this.batches = new Map();
  }
  tiles(g) {
    let tiles = this.batches.get(g);
    if (!tiles) this.batches.set(g, (tiles = new Map()));
    return tiles;
  }
  plant(g, x, y, z, w, h, angle, color, chunk) {
    const tiles = this.tiles(g);
    let tile = tiles.get(chunk);
    if (!tile) tiles.set(chunk, (tile = { x, z, count: 0, pages: [] }));
    const offset = tile.count++ % pageSize;
    if (!offset) tile.pages.push(this.nextPage++);
    const page = tile.pages[tile.pages.length - 1];
    const { p, t, c } = this.slabs[page >> 4] ??= plantBuffer(16 * pageSize);
    const i = (page & 15) * pageSize + offset;
    p[4 * i] = Math.floor((x - tile.x) * 2048 + 0.5);
    p[4 * i + 1] = Math.floor(y * 2048 + 0.5);
    p[4 * i + 2] = Math.floor((z - tile.z) * 2048 + 0.5);
    p[4 * i + 3] = Math.floor(h * 16384 + 0.5);
    t[2 * i] = Math.floor(Math.cos(angle) * w * 16384 + 0.5);
    t[2 * i + 1] = Math.floor(-Math.sin(angle) * w * 16384 + 0.5);
    c[4 * i] = color[0] * 255 + 0.5;
    c[4 * i + 1] = color[1] * 255 + 0.5;
    c[4 * i + 2] = color[2] * 255 + 0.5;
  }
  put(g, x, y, z, sx, sy, sz, angle, color = [1, 1, 1], chunk = '') {
    const tiles = this.tiles(g);
    let tile = tiles.get(chunk);
    if (!tile) tiles.set(chunk, (tile = { p: [], t: [], c: [], count: 0 }));
    tile.p.push(x * 2048, y * 2048, z * 2048, sy * 16384);
    tile.t.push(Math.cos(angle) * sx * 16384, -Math.sin(angle) * sx * 16384, sz / sx - 1);
    tile.c.push(color[0], color[1], color[2]);
    tile.count++;
    return tile;
  }
  // A stem follows one crown transform but keeps its own paint.
  follow(g, crown, color) {
    const tiles = this.tiles(g);
    let tile = tiles.get(crown);
    if (!tile) tiles.set(crown, (tile = { crown, rows: [], count: 0, c: [] }));
    tile.rows.push(crown.count - 1);
    tile.c.push(color[0], color[1], color[2]);
    tile.count++;
  }
  // Keep each patch's origin in its model matrix. Moving it into the
  // instance texture can change which texels the sun and wind sample.
  collect(buffers) {
    if (this.nextPage) {
      for (const tiles of this.batches.values()) for (const [key, tile] of tiles) {
        if (!tile.pages) continue;
        const field = plantBuffer(tile.count);
        field.x = tile.x;
        field.z = tile.z;
        let left = tile.count;
        for (const page of tile.pages) {
          const { p, t, c } = this.slabs[page >> 4];
          const a = (page & 15) * pageSize, n = Math.min(left, pageSize);
          field.p.set(p.subarray(a * 4, (a + n) * 4), field.count * 4);
          field.t.set(t.subarray(a * 2, (a + n) * 2), field.count * 2);
          field.c.set(c.subarray(a * 4, (a + n) * 4), field.count * 4);
          field.count += n;
          left -= n;
        }
        tiles.set(key, field);
        buffers?.push(field.p.buffer);
      }
      this.nextPage = this.slabs.length = 0;
    }
    return this.batches;
  }
  build(sway = 0, data = this.collect(), forms) {
    const meshes = [];
    for (const [index, batches] of data) {
      const g = forms ? forms[index] : index;
      pack(g);
      for (const tile of batches.values()) {
        const local = tile.x !== undefined;
        const m = new T.Mesh(g, this.material);
        m.name = this.name;
        m.count = tile.count;
        const attr = (a, n, normalized = false) =>
          new T.BufferAttribute(local ? a : new Float32Array(a), n, normalized);
        const hue = attr(tile.c, local ? 4 : 3, local);
        if (tile.crown) {
          hue.source = tile.crown.inputs;
          hue.source.hue.parent = true;
          hue.rows = tile.rows;
        }
        m.userData.instances = tile.inputs = {
          rootPos: hue.source?.rootPos || attr(tile.p, 4),
          turn: hue.source?.turn || attr(tile.t, local ? 2 : 3),
          hue,
        };
        if (local) m.position.set(tile.x, 0, tile.z);
        // visibleInstances computes the bounds for these patches, including sway.
        m.frustumCulled = false;
        m.userData.sway = sway;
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
      const { hue } = attrs;
      max = Math.max(max, hue.count);
      if (hue.normalized) n += hue.count;
      else {
        if (hue.rows) {
          // Shrub trunks have zero slope and the same order as their crowns.
          const shared = hue.rows.every((v, i) => v === i) && hue.array.every((v) => v === 0);
          hue.stride = shared ? -1 : 1;
        }
        // Full crown rows are addressed from other groups. A monochrome
        // batch with no dependants only needs one tint channel.
        else if (!hue.parent && hue.array.every((v, i, a) => v === a[i - (i % 3)])) hue.stride = 2;
        if (hue.stride !== -1) n += Math.ceil((hue.stride || 2.5) * hue.count);
      }
    }
    m.userData.instances = groups.get(attrs);
  });
  const rows = Math.ceil(n / 1024),
    data = new Int32Array(rows * 4096),
    wide = new Float32Array(data.buffer);
  // Upload each changed list as soon as it is culled. Every dynamic mesh
  // can therefore use one staging area, sized to the largest batch.
  // Four-byte records keep the instance list aligned after every upload.
  const shared = new Float32Array(max);
  let first = 0;
  for (const [attrs, target] of groups) {
    const { rootPos, turn, hue } = attrs;
    const dynamic = rootPos.usage === T.DynamicDrawUsage;
    const slot = new T.BufferAttribute(shared.subarray(0, dynamic ? hue.count : 0), 1);
    slot.stream = stream;
    slot.sheetStart = (first + 1) * (hue.normalized ? 1 : -1);
    if (dynamic) slot.setUsage(T.DynamicDrawUsage);
    slot.recordStride = hue.stride;
    const source = hue.source && groups.get(hue.source).slot.sheetStart;
    const p = rootPos.array, t = turn.array, c = hue.array;
    if (hue.stride === -1) slot.sheetStart = source;
    else if (hue.normalized) {
      writePlants(first * 4, p, t, c);
      first += hue.count;
    } else if (hue.rows) {
      writeStems(first * 4, c, hue.rows, 4 * (-source - 1));
      first += hue.count;
    } else {
      const stride = hue.stride || 2.5;
      writeTrees(first * 4, p, t, c, stride * 4);
      first += Math.ceil(hue.count * stride);
    }
    target.slot = slot;
  }
  // Most rows belong to the packed grass. Keep the packing loops
  // independent so each reads and writes just one type of record.
  function writePlants(k, p, t, c) {
    for (let i = 0; i < p.length; i += 4, k += 4) {
      data[k] = (p[i] & 65535) | (p[i + 2] << 16);
      data[k + 1] = (p[i + 1] & 65535) | (p[i + 3] << 16);
      data[k + 2] = (t[i / 2] & 65535) | (t[i / 2 + 1] << 16);
      data[k + 3] = c[i] | (c[i + 1] << 8) | (c[i + 2] << 16);
    }
  }
  function writeTrees(k, p, t, c, step) {
    for (let i = 0, j = 0; i < p.length; i += 4, j += 3, k += step) {
      wide[k] = p[i];
      wide[k + 1] = p[i + 1];
      wide[k + 2] = p[i + 2];
      wide[k + 3] = p[i + 3];
      wide[k + 4] = t[j];
      wide[k + 5] = t[j + 1];
      wide[k + 6] = t[j + 2];
      wide[k + 7] = c[j];
      if (step === 10) {
        wide[k + 8] = c[j + 1];
        wide[k + 9] = c[j + 2];
      }
    }
  }
  function writeStems(k, c, rows, base) {
    for (let i = 0; i < rows.length; i++, k += 4) {
      data[k] = base + 10 * rows[i];
      wide[k + 1] = c[3 * i];
      wide[k + 2] = c[3 * i + 1];
      wide[k + 3] = c[3 * i + 2];
    }
  }
  const sheet = new T.DataTexture(data, 1024, rows);
  sheet.records = true;
  return sheet;
}

function plantBounds(world, p, t, position, bound) {
  let largest = 0;
  for (let i = 0; i < world.length; i += 4) {
    const h = p[i + 3] / 16384;
    const w = Math.sqrt(t[i / 2] ** 2 + t[i / 2 + 1] ** 2) / 16384;
    world[i] = p[i] / 2048 + bound.x * h + position.x;
    world[i + 1] = p[i + 1] / 2048 + bound.y * h + position.y;
    world[i + 2] = p[i + 2] / 2048 - bound.x * h + position.z;
    const radius = Math.max(bound.w * w + bound.h * h, bound.u * w + bound.v * h + bound.pad) + 0.001;
    largest = Math.max(largest, (world[i + 3] = radius));
  }
  return largest;
}

// Only the screen rectangle changes as the camera pans and zooms.
// Nine bits per coordinate and six for the radius fit in three bytes.
// Keep the source order, including for overlapping plants.
export function visibleInstances(meshes, onBound) {
  const sphere = new T.Sphere();
  const mask = 511, blockSize = 64;
  // Wide batches can surround bare ground. Test the coarse mask first.
  const cell = (x) => (x <= 0 ? 0 : x >= 512 ? 15 : x >> 5);
  const columns = (l, r) => (-1 << cell(l)) & (-1 >>> (31 - cell(r)));
  const groups = meshes.map((mesh) => {
    const n = mesh.count,
      world = new Float32Array(n * 4);
    const g = mesh.geometry.boundingSphere;
    // In the fixed camera, a tuft's two projected half-extents are
    // linear in width and height. Center the bound between gust extremes
    // and leave .001 cells for packed positions and camera rounding.
    const bound = mesh.geometry.userData.fieldBound;
    const { rootPos, turn } = mesh.userData.instances;
    const span = mesh.userData.span;
    const wide = span ? Math.max(span[0], span[1]) : 1;
    let largest = 0;
    // The sleep decision still needs the full sway envelope, even when
    // a tighter bound will skip drawing the tuft.
    if (onBound || !bound) {
      for (let i = 0; i < n; i++) {
        instanceSphere(mesh, i, sphere);
        if (span) {
          sphere.center.y += (span[2] - g.center.y) * rootPos.array[4 * i + 3] / 16384;
          sphere.radius *= wide / g.radius;
        }
        sphere.radius += mesh.userData.sway || 0;
        sphere.center.add(mesh.position);
        onBound?.(sphere.center, sphere.radius);
        if (!bound) {
          sphere.center.toArray(world, 4 * i);
          largest = Math.max(largest, (world[4 * i + 3] = sphere.radius));
        }
      }
    }
    if (bound) largest = plantBounds(world, rootPos.array, turn.array, mesh.position, bound);
    mesh.frustumCulled = false;
    rootPos.setUsage(T.DynamicDrawUsage);
    return { mesh, n, world, largest, rx: span ? span[0] / wide : 1, ry: span ? span[1] / wide : 1 };
  });
  // Initialise once, then keep the per-frame loop independent of the world coordinates.
  function prepare(group, planes, blocked) {
    const { mesh, n, world } = group;
    const bounds = (group.bounds = new DataView(new ArrayBuffer(n * 3 + 1)));
    // Sixteen occupancy rows, then one bound per block in planting order.
    // Entire blocks often miss a strip or fit inside it.
    const cells = blocked ? Math.ceil(n / blockSize) * 4 : 0;
    const tiles = (group.tiles = n >= 32 && new Int16Array(16 + cells));
    // The camera only translates and zooms. Project once and fit
    // each 9-bit axis to its actual span, even for long narrow strips.
    let x = Infinity, y = Infinity, right = -Infinity, top = -Infinity;
    const a = planes[0].normal, b = planes[2].normal;
    for (let k = 0; k < world.length; k += 4) {
      const p = world[k], q = world[k + 1], r = world[k + 2];
      const u = (world[k] = a.x * p + a.y * q + a.z * r);
      const v = (world[k + 1] = b.x * p + b.y * q + b.z * r);
      const w = world[k + 3] * group.rx, h = world[k + 3] * group.ry;
      x = Math.min(x, u - w);
      y = Math.min(y, v - h);
      right = Math.max(right, u + w);
      top = Math.max(top, v + h);
    }
    group.x = x;
    group.y = y;
    const ux = (group.ux = (mask - 1) / Math.max(right - x, 0.2));
    const uy = (group.uy = (mask - 1) / Math.max(top - y, 0.2));
    const rx = group.rx * ux, ry = group.ry * uy;
    const size = (group.largest + 0.52 / Math.min(rx, ry) + 0.00003) / 63;
    const sx = (group.sx = size * rx), sy = (group.sy = size * ry);
    for (let i = 0; i < n; i++) {
      const x0 = (world[4 * i] - x) * ux, y0 = (world[4 * i + 1] - y) * uy;
      const u = Math.round(x0), v = Math.round(y0);
      // Round outward by the actual coordinate error plus float slack.
      const error = Math.max(Math.abs(u - x0) / rx, Math.abs(v - y0) / ry);
      const r = Math.ceil((world[4 * i + 3] + error + 0.00002) / size);
      if (tiles) {
        const bits = columns(u - r * sx, u + r * sx), end = cell(v + r * sy);
        for (let j = cell(v - r * sy); j <= end; j++) tiles[j] |= bits;
        if (blocked) {
          const j = 16 + Math.floor(i / blockSize) * 4;
          if (!(i % blockSize)) tiles[j] = tiles[j + 2] = 512;
          tiles[j] = Math.min(tiles[j], Math.floor(u - r * sx));
          tiles[j + 1] = Math.max(tiles[j + 1], Math.ceil(u + r * sx));
          tiles[j + 2] = Math.min(tiles[j + 2], Math.floor(v - r * sy));
          tiles[j + 3] = Math.max(tiles[j + 3], Math.ceil(v + r * sy));
        }
      }
      // Each 24-bit record uses one unaligned read. Ignore the high
      // byte, which holds the next record or the trailing padding.
      bounds.setUint32(i * 3, u | (v << 9) | (r << 18), true);
    }
    group.world = null;
    const { slot, ...inputs } = mesh.userData.instances;
    group.slot = slot || new T.BufferAttribute(new Uint32Array(n).fill(n), 1);
    group.inputs = Object.values(inputs).map((a) => [a, a.array.slice()]);
  }
  return (frustum, band) => {
    const { planes } = frustum;
    const left = -planes[0].constant,
      right = planes[1].constant,
      bottom = -planes[2].constant,
      top = planes[3].constant;
    for (let m = 0; m < groups.length; m++) {
      const group = groups[m],
        { mesh, n } = group;
      const blocked = n >= 512;
      if (group.world) prepare(group, planes, blocked);
      const { bounds, ux, uy, x, y, sx, sy, inputs } = group;
      const l = (left - x) * ux,
        r = (right - x) * ux,
        d = (bottom - y) * uy,
        u = (top - y) * uy;
      if (l > mask || d > mask || r < -1 || u < -1) {
        mesh.count = 0;
        mesh.visible = false;
        continue;
      }
      const tiles = group.tiles;
      if (tiles) {
        const bits = columns(l, r), end = cell(u);
        let j = cell(d);
        while (j <= end && !(tiles[j] & bits)) j++;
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
          list.recordStride = slot.recordStride;
          list.strip = {};
          strips[band] = list;
        }
        mesh.userData.instances.slot = slot = strips[band];
      }
      const rect = slot.strip || group;
      const full = l <= 0 && r >= mask - 1 && d <= 0 && u >= mask - 1;
      if ((full && rect.count === n) ||
          (rect.left === l && rect.right === r && rect.bottom === d && rect.top === u)) {
        mesh.count = rect.count;
        mesh.visible = mesh.count > 0;
        continue;
      }
      let count = 0, changed = !rect.count;
      const ids = slot.array;
      // Test one distance per axis. Apply the same centre and half
      // extent arithmetic to the previous crop when checking for changes.
      const mx = (l + r) * 0.5, dx = (r - l) * 0.5;
      const my = (d + u) * 0.5, dy = (u - d) * 0.5;
      for (let i = 0, j = 16; i < n; j += 4) {
        const end = blocked ? Math.min(i + blockSize, n) : n;
        if (blocked) {
          const x0 = tiles[j], x1 = tiles[j + 1], y0 = tiles[j + 2], y1 = tiles[j + 3];
          if (x1 < l || x0 > r || y1 < d || y0 > u) {
            i = end;
            continue;
          }
          if (x0 >= l && x1 <= r && y0 >= d && y1 <= u &&
              (changed || (x0 >= rect.left && x1 <= rect.right && y0 >= rect.bottom && y1 <= rect.top))) {
            while (i < end) ids[count++] = i++;
            continue;
          }
        }
        for (; i < end; i++) {
          const p = bounds.getUint32(i * 3, true);
          const a = p & mask, b = (p >> 9) & mask, t = (p >> 18) & 63;
          const w = t * sx, h = t * sy;
          const visible = (Math.abs(a - mx) <= dx + w) & (Math.abs(b - my) <= dy + h);
          if (!changed && visible)
            changed = Math.abs(a - rect.mx) > rect.dx + w || Math.abs(b - rect.my) > rect.dy + h;
          ids[count] = i;
          count += visible;
        }
      }
      // Equal counts and no new members imply the same ordered list.
      changed ||= count !== rect.count;
      rect.left = l;
      rect.right = r;
      rect.bottom = d;
      rect.top = u;
      rect.mx = mx;
      rect.my = my;
      rect.dx = dx;
      rect.dy = dy;
      rect.count = count;
      if (count && changed) {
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
