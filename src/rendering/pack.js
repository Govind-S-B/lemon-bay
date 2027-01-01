import { DataTexture, BufferAttribute } from '../../vendor/three.module.js';

// These sequential passes never keep scratch data. Reuse one buffer for
// a batch of models or uploads, then release it before the next task.
let pool;
export function workspace(words) {
  if (!pool)
    queueMicrotask(() => {
      pool = null;
    });
  if (!pool || pool.byteLength < 4 * words) pool = new ArrayBuffer(Math.ceil(words / 16384) * 65536);
  return pool;
}

// Round once at each vertex, preserving the old float rounding before
// conversion. Dyes have room for highlights above 1. Keep finish IDs exact.
export const pigment = (v) => Math.min(255, Math.fround(v) * 200 + 0.5);

function packNormals(raw) {
  const norm = new Int8Array((raw.length / 3) * 4);
  for (let i = 0, j = 0; i < raw.length; j += 4)
    for (let k = 0; k < 3; k++) norm[j + k] = Math.floor(raw[i++] * 127 + 0.5);
  return norm;
}

// Positions stay in model space at full precision for ray picking and skinning.
// Pack only the shading inputs, after any shared-vertex normals are complete.
export function finishGeometry(g, pos, norm, colors, fiber, indices) {
  const skin = !norm;
  g.setIndex(new BufferAttribute(indices, 1));
  g.setAttribute('position', new BufferAttribute(pos, 3));
  if (skin) {
    // Indexed normals clear their output first. Only the packed copy
    // below survives this call, so reuse the scratch space for the sums.
    const raw = new Float32Array(workspace(pos.length), 0, pos.length);
    g.setAttribute('normal', new BufferAttribute(raw, 3));
    g.computeVertexNormals();
    // Keep the actor's normal on a four-byte boundary as well.
    norm = packNormals(raw);
  }
  g.setAttribute('normal', new BufferAttribute(norm, skin ? 4 : 3, true));
  g.setAttribute('pigment', new BufferAttribute(colors, 4));
  g.setAttribute('fiber', fiber === pos ? g.attributes.position : new BufferAttribute(fiber, skin ? 2 : 3));
}

// A full grid needs four bytes, independent of its vertex count. One
// restart per row, a repeated corner for winding and word-aligned draws.
function stripLength({ rows }) {
  let n = 0;
  for (let i = 0; i < rows.length; i += 4)
    n += (2 * rows[i] + 4 - rows[i + 3]) * rows[i + 1];
  return n + (n & 1);
}

function packRows({ index, userData: { skyRange, villageRange, mapRange } }) {
  const { array: a, header, detail } = index;
  if (header) header.length ??= stripLength(header);
  if (detail) {
    skyRange.first = 0;
    skyRange.length = detail.length = stripLength(detail);
  }
  if (index.rows) return;
  let n = 0;
  for (const range of [skyRange, villageRange, mapRange]) {
    if (range === skyRange && detail) continue;
    const end = range.start + range.count;
    range.first = n;
    const begin = range === skyRange && header ? header.count : range.start;
    for (let i = begin; i < end;) {
      const flip = a[i + 1] !== a[i + 3];
      if (!flip) a[n++] = a[i];
      a[n++] = a[i];
      a[n++] = a[i + (flip ? 1 : 2)];
      do {
        a[n++] = a[i + 3];
        a[n++] = a[i + (flip ? 5 : 4)];
        i += 6;
      } while (i < end && a[i] === a[n - 2]);
      a[n++] = -1; // WebGL 2 restarts at the largest unsigned index.
    }
    if (n & 1) a[n++] = -1; // Word-aligned draws.
    range.length = n - range.first;
  }
  index.array = a.subarray(0, n);
}

// Both scales of a reduced mesh borrow the same dimensions as its
// close-up. Expand straight to strips, once per index buffer.
export function refine(grid) {
  const a = new Uint16Array(grid.length);
  let n = 0, at = 0;
  const reduced = grid.header && grid.rows;
  function strips({ rows, first }) {
    let p = first;
    for (let k = 0; k < rows.length; k += 4) {
      const nu = rows[k], nv = rows[k + 1], stride = rows[k + 2];
      const w = reduced ? reduced[at++] : nu;
      for (let v = 0; v < nv;) {
        const next = reduced ? reduced[at++] : v + 1;
        const x = p + v * stride, y = p + next * stride;
        if (!rows[k + 3]) a[n++] = x;
        for (let i = 0; i <= w; i++) {
          const u = i === w && stride === nu ? 0 : Math.round(i * nu / w);
          a[n++] = x + u;
          a[n++] = y + u;
        }
        a[n++] = -1;
        v = next;
      }
      p += (nv + 1) * stride;
    }
  }
  for (let i = 0; i < (reduced ? 2 : 1); i++) {
    strips(grid.header || grid);
    if (reduced) strips(grid.detail);
    if (n & 1) a[n++] = -1;
  }
  return a;
}

// Leave every weighted triple intact. A rigid point only needs its
// active joint, freeing two words for the face's ink coordinates.
export function packRig(g) {
  packRows(g);
  const { skinWeight, fiber } = g.attributes;
  const data = skinWeight.array, uv = fiber.array;
  for (let p = 0; p < data.length; p += 3) {
    const y = data[p + 1], z = data[p + 2];
    const shift = y + z === 0 ? 0 : y === 65535 ? 5 : z === 65535 ? 10 : -1;
    if (shift < 0) continue;
    data[p] = 32768 + ((data[p] >> shift) & 31);
    data[p + 1] = data[p + 2] = 32768;
  }
  for (let k = 0, p = 3 * fiber.first; k < uv.length; k += 2, p += 3) {
    data[p + 1] = Math.floor(32768.5 + 128 * uv[k]);
    data[p + 2] = Math.floor(32768.5 + 128 * uv[k + 1]);
  }
  g.setAttribute('rig', new BufferAttribute(data, 3));
  g.deleteAttribute('skinIndex').deleteAttribute('skinWeight').deleteAttribute('fiber');
}

// Reuse exact paint and bone recipes within each immutable mesh. Each
// colour occupies one RGBA8 texel. Skin recipes are independent of dye.
export function swatches(attributes) {
  const { pigment, rig, fiber, position, normal } = attributes;
  const n = pigment.count,
    colors = new Uint32Array(pigment.array.buffer, pigment.array.byteOffset, n);
  const words = (rig ? 3 * n + 32 : n) + 63;
  const buffer = workspace(words + n / 2);
  // Compact colours in place, leaving the palette space free for the lookup.
  // The next power of two fits in at most n words of 16-bit slots.
  const shift = Math.clz32(n), mask = 2 ** (32 - shift) - 1;
  const table = new Uint32Array(buffer, 0, words),
    refs = new Uint16Array(buffer, words * 4, n),
    ids = new Uint16Array(buffer, 0, mask + 1).fill(0);
  // Zero means empty. The first colour already has that index.
  let used = n ? 1 : 0;
  for (let i = 0; i < n;) {
    const k = colors[i];
    let p = Math.imul(k, -1640531535) >>> shift, j;
    while ((j = ids[p]) && colors[j] !== k) p = (p + 1) & mask;
    if (!j && k !== colors[0]) {
      ids[p] = j = used++;
      colors[j] = k;
    }
    do refs[i++] = j; while (i < n && colors[i] === k);
  }
  table.set(colors.subarray(0, used));
  pigment.itemSize = 1;
  if (!rig && used <= 254 && fiber !== position && fiber?.array instanceof Int16Array) {
    // Two aligned triples already have two spare channels. Store the last
    // grain coordinate in position.w and the dye in normal.w. Zero still
    // means ordinary paint for grass, wide paths and larger palettes.
    const tint = normal.ink = new normal.array.constructor(colors.buffer, colors.byteOffset, n);
    const code = pigment.array = new Uint16Array(colors.buffer, colors.byteOffset + 2 * n, n);
    const unit = tint.BYTES_PER_ELEMENT === 1 ? 1 : 32767 / 127;
    const f = fiber.array;
    for (let i = 0; i < n; i++) {
      const k = refs[i];
      tint[i] = Math.round((k < 127 ? k - 127 : k - 126) * unit);
      f[2 * i] = f[3 * i];
      f[2 * i + 1] = f[3 * i + 1];
      code[i] = f[3 * i + 2] + 32768;
    }
    fiber.array = f.subarray(0, 2 * n);
    fiber.itemSize = 2;
  } else if (!rig) {
    const Type = used <= 256 ? Uint8Array : Uint16Array;
    pigment.array = new Type(colors.buffer, colors.byteOffset, n);
    pigment.array.set(refs);
  } else {
    // The fourth normal byte holds 255 exact shades per bank. The
    // position word selects the bank and a joint, eye or blend recipe.
    const a = rig.array, normals = normal.array;
    if (used > 8 * 255) throw Error('Actor palette overflow');
    used = Math.max(used, 32);
    const slots = new Uint16Array(colors.buffer, colors.byteOffset, mask + 1).fill(0);
    for (let i = 0; i < n; i++) {
      const x = a[3 * i], y = a[3 * i + 1], z = a[3 * i + 2];
      const dye = refs[i], bank = (dye / 255) | 0;
      normals[4 * i + 3] = dye - bank * 255 - 127;
      if (x >= 32768 && y === 32768 && z === 32768) {
        a[i] = (bank << 13) | (x & 31);
        continue;
      }
      // Eye ink follows Look. Projections need its joint but no ink.
      const eye = x >= 32768;
      if (eye && x !== 32770) throw Error('Unexpected ink joint');
      const extra = eye ? 0 : z;
      const lo = eye ? y + 65536 * z : x + (extra ? 32768 : 0) + 65536 * y;
      const key = Math.imul(lo ^ extra, -1640531535) >>> shift;
      let recipe = slots[key], j = recipe & 4095;
      if (!j || (recipe >= 4096) !== eye || table[j] !== lo || (extra && table[j + 1] !== z)) {
        if (used >= 4096) throw Error('Actor palette overflow');
        slots[key] = recipe = used | (eye ? 4096 : 0);
        table[used++] = lo;
        if (extra) table[used++] = z;
      }
      a[i] = (bank << 13) | recipe;
    }
    pigment.array = a.subarray(0, n);
    delete attributes.rig;
  }
  const rows = Math.ceil(used / 64);
  table.fill(0, used, rows * 64);
  return new DataTexture(new Uint8Array(table.buffer.slice(0, rows * 256)), 64, rows);
}

// Just the upload is rounded. Picking and roof outlines still use the
// original Float32 positions. GL consumes this temporary view immediately.
export function packPoints(position) {
  const { array: a, pointFrame, ink } = position;
  if (!pointFrame) {
    // Metal needs a four-byte stride. Stage triples as whole words to
    // avoid a second, converted buffer while keeping CPU geometry intact.
    if (a.BYTES_PER_ELEMENT < 4) {
      const n = a.length / 3, width = a.BYTES_PER_ELEMENT;
      const src = new DataView(a.buffer, a.byteOffset);
      const dst = new Uint32Array(workspace(n * width), 0, n * width);
      if (width === 1) {
        for (let i = 0, j = 0; j < n; i += 3, j++)
          dst[j] = src.getUint16(i, true) | (src.getUint8(i + 2) << 16) | (ink ? ink[j] << 24 : 0);
      } else {
        for (let i = 0, j = 0; j < n; i += 6, j++) {
          dst[2 * j] = src.getUint32(i, true);
          dst[2 * j + 1] = src.getUint16(i + 4, true) | (ink ? ink[j] << 16 : 0);
        }
      }
      return new a.constructor(dst.buffer, 0, n * 4);
    }
    const n = ink.length, raw = new Float32Array(workspace(n * 4), 0, n * 4);
    for (let i = 0, j = 0; i < a.length; i += 3, j += 4) {
      raw[j] = a[i];
      raw[j + 1] = a[i + 1];
      raw[j + 2] = a[i + 2];
      raw[j + 3] = ink[j >> 2];
    }
    return raw;
  }
  const packed = new Int16Array(workspace(ink.length * 2), 0, ink.length * 4);
  const [x, y, z, step] = pointFrame;
  const scale = 1 / step;
  for (let i = 0, j = 0; i < a.length; i += 3, j += 4) {
    packed[j] = Math.floor((a[i] - x) * scale + 0.5);
    packed[j + 1] = Math.floor((a[i + 1] - y) * scale + 0.5);
    packed[j + 2] = Math.floor((a[i + 2] - z) * scale + 0.5);
    packed[j + 3] = ink[j >> 2];
  }
  return packed;
}

// Merge identical corners without smoothing a seam or changing triangle order.
// The lookup is local and collision checked. Compare Float32 bit patterns too.
export function weldCorners(g) {
  const { position, normal, pigment, fiber } = g.attributes;
  const p = new Uint32Array(position.array.buffer, position.array.byteOffset, position.count * 3),
    c = new Uint32Array(pigment.array.buffer, pigment.array.byteOffset, pigment.count);
  const n = normal.array,
    f = fiber.array;
  const buffer = workspace(16384 + position.count);
  const table = new Uint32Array(buffer, 0, 16384).fill(0),
    refs = new Uint32Array(buffer, 65536, position.count);
  let count = 0;
  for (let i = 0, j = 0; i < refs.length; i++, j += 3) {
    const h = hash(p[j] + n[j], p[j + 1] + n[j + 1], p[j + 2] + n[j + 2]);
    let k = table[h] - 1,
      q = 3 * k;
    if (
      k < 0 ||
      c[k] !== c[i] ||
      p[q] !== p[j] ||
      p[q + 1] !== p[j + 1] ||
      p[q + 2] !== p[j + 2] ||
      n[q] !== n[j] ||
      n[q + 1] !== n[j + 1] ||
      n[q + 2] !== n[j + 2] ||
      f[q] !== f[j] ||
      f[q + 1] !== f[j + 1] ||
      f[q + 2] !== f[j + 2]
    ) {
      k = count++;
      table[h] = count;
      if (k !== i) {
        c[k] = c[i];
        for (let s = 0; s < 3; s++) {
          const t = 3 * k + s;
          p[t] = p[j + s];
          n[t] = n[j + s];
          f[t] = f[j + s];
        }
      }
    }
    refs[i] = k;
  }
  const index = g.index.array;
  for (let i = 0; i < index.length; i++) index[i] = refs[index[i]];
  for (const a of Object.values(g.attributes)) {
    a.array = a.array.subarray(0, count * a.itemSize);
    a.count = count;
  }
  // A moving piece needs its seams for paint, but the height maps
  // transform just its position. Share equal corners in both projections.
  if (n instanceof Int16Array && count * 5 > 2 * index.length) {
    table.fill(0);
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const h = hash(p[j], p[j + 1], p[j + 2]);
      const k = table[h] - 1, q = 3 * k;
      if (k < 0 || p[q] !== p[j] || p[q + 1] !== p[j + 1] || p[q + 2] !== p[j + 2])
        table[h] = i + 1;
      refs[i] = table[h] - 1;
    }
    const order = new index.constructor(index.length);
    for (let i = 0; i < index.length; i++) order[i] = refs[index[i]];
    g.index.projection = new BufferAttribute(order, 1);
  }
}

// Each block holds 60 faces. A zero byte introduces a new Float32 point.
// Other bytes refer to one of the previous 255 points. Repeated groups
// of four faces can then share their twelve index bytes.
const span = 180, grid = 2048;
const hash = (x, y, z) => Math.imul((x * 31 + y * 17 + z) | 0, -1640531535) >>> 18;
function packBlock(a, p, bits, points, table, stream, bounds, b, i, count) {
  let l = Infinity,
    d = Infinity,
    f = Infinity,
    r = -Infinity,
    u = -Infinity,
    t = -Infinity;
  const end = Math.min(i + span, a.length);
  bounds[b] = count;
  for (let j = i; j < end; j++) {
    const k = 3 * a[j],
      x = bits[k],
      y = bits[k + 1],
      z = bits[k + 2];
    // Distinguish the signs of mirrored corners in the lookup key.
    const key = hash(x, y >>> 1, z >>> 2);
    const q = 3 * table[key],
      delta = count - table[key];
    if (delta && delta <= 255 && points[q] === x && points[q + 1] === y && points[q + 2] === z) {
      stream[j] = delta;
    } else {
      table[key] = count;
      points[3 * count] = x;
      points[3 * count + 1] = y;
      points[3 * count++ + 2] = z;
    }
    l = Math.min(l, p[k]);
    r = Math.max(r, p[k]);
    d = Math.min(d, p[k + 1]);
    u = Math.max(u, p[k + 1]);
    f = Math.min(f, p[k + 2]);
    t = Math.max(t, p[k + 2]);
  }
  // Pad the half-width for truncation of both values at Int16 precision.
  // The box only rejects misses. Vertices keep their exact Float32 bits.
  function axis(k, lo, hi) {
    bounds[b + k] = (lo + hi) * (grid / 2);
    bounds[b + k + 3] = (hi - lo) * (grid / 2) + 2;
  }
  axis(1, l, r);
  axis(2, d, u);
  axis(3, f, t);
  return count;
}

function shareFaces(codes, refs, table) {
  table.fill(0);
  let used = 0;
  for (let i = 0; i < refs.length; i++) {
    const x = codes[i * 3],
      y = codes[i * 3 + 1],
      z = codes[i * 3 + 2];
    const key = hash(x, y, z);
    let k = table[key];
    if (!used || codes[k] !== x || codes[k + 1] !== y || codes[k + 2] !== z) {
      table[key] = k = used;
      codes[used++] = x;
      codes[used++] = y;
      codes[used++] = z;
    }
    refs[i] = k / 3;
  }
  return used * 4;
}

// Only after the original indices and painted vertices have reached GL.
// Bound the reference table and leave any unsupported geometry untouched.
export function weldPicks(g) {
  const {
    attributes: { position },
    index,
  } = g;
  const a = index.array,
    n = a.length,
    p = position.array;
  if (n > 4 * 65535 || !(p instanceof Float32Array)) return;
  const sphere = g.boundingSphere;
  if (!sphere || (sphere.center.length() + sphere.radius) * grid >= 32766) return;
  const bits = new Uint32Array(p.buffer, p.byteOffset, p.length);
  const words = Math.ceil(n / 12);
  const buffer = workspace(3 * n + 8192 + 3 * words);
  const points = new Uint32Array(buffer, 0, 3 * n),
    table = new Uint16Array(buffer, 12 * n, 16384).fill(0);
  const stream = new Uint8Array(buffer, 12 * n + 32768, words * 12).fill(0);
  const bounds = new Int16Array(7 * Math.ceil(n / span));
  let count = 0;
  for (let i = 0, b = 0; i < n; i += span, b += 7)
    count = packBlock(a, p, bits, points, table, stream, bounds, b, i, count);
  if (count > 65535) return;
  // Once the points have their exact-sized store, reuse this space for references.
  position.array = new Float32Array(buffer.slice(0, count * 12));
  position.count = count;
  const refs = new Uint16Array(buffer, 0, words);
  const bytes = shareFaces(new Uint32Array(buffer, stream.byteOffset, words * 3), refs, table);
  // Each reference selects a dictionary entry of twelve corner codes.
  const Refs = bytes <= 12 * 256 ? Uint8Array : Uint16Array;
  const start = bounds.byteLength + Refs.BYTES_PER_ELEMENT * words;
  const packed = new Uint8Array(start + bytes);
  index.blocks = new Int16Array(packed.buffer, 0, bounds.length);
  index.blocks.set(bounds);
  index.refs = new Refs(packed.buffer, bounds.byteLength, words);
  index.refs.set(refs);
  index.array = packed.subarray(start);
  index.array.set(stream.subarray(0, bytes));
  g.raycast = castBlocks;
}

// Expand only the blocks whose box meets the ray line. Keep the original
// Three.js triangle, sidedness, depth and near/far tests in every block.
const scratch = new Uint16Array(span);
function castBlocks(mesh, caster, hits, local, castFaces) {
  const { index, drawRange: { start, count } } = this;
  const { blocks, refs, array } = index;
  const { x, y, z } = local.direction, o = local.origin;
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  const end = Math.min(index.count, start + count);
  try {
    index.array = scratch;
    for (let i = 0, b = 0; i < end; i += span, b += 7) {
      // Separate the line and box along each coordinate-plane projection.
      const dx = blocks[b + 1] - grid * o.x, dy = blocks[b + 2] - grid * o.y, dz = blocks[b + 3] - grid * o.z;
      const hx = blocks[b + 4], hy = blocks[b + 5], hz = blocks[b + 6];
      if (
        i + span <= start ||
        Math.abs(x * dz - z * dx) > ax * hz + az * hx ||
        Math.abs(y * dx - x * dy) > ay * hx + ax * hy ||
        Math.abs(y * dz - z * dy) > ay * hz + az * hy
      ) continue;
      let top = blocks[b] & 65535;
      for (let j = 0; j < span && i + j < end; ) {
        const at = refs[(i + j) / 12] * 12;
        for (let k = at; k < at + 12; k++) scratch[j++] = array[k] ? top - array[k] : top++;
      }
      const a = Math.max(0, start - i);
      this.setDrawRange(a, Math.min(span, end - i) - a);
      let h = hits.length;
      castFaces.call(mesh, caster, hits, local);
      for (; h < hits.length; h++) hits[h].faceIndex += i / 3;
    }
  } finally {
    index.array = array;
    this.setDrawRange(start, count);
  }
}
