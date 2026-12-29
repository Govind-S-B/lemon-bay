import { DataTexture, BufferAttribute, Matrix4, Mesh, Raycaster, Sphere } from 'three';

// Round once at each vertex, preserving the old float rounding before
// conversion. Dyes have room for highlights above 1. Keep finish IDs exact.
export const pigment = (v) => Math.min(255, Math.fround(v) * 200 + 0.5);

// Positions stay in model space at full precision for ray picking and skinning.
// Pack only the shading inputs, after any shared-vertex normals are complete.
export function finishGeometry(g, pos, norm, colors, fiber, indices) {
  const skin = !norm;
  g.setIndex(new BufferAttribute(indices, 1));
  g.setAttribute('position', new BufferAttribute(pos, 3));
  if (skin) {
    g.computeVertexNormals();
    const raw = g.attributes.normal.array;
    norm = new Int8Array(raw.length);
    for (let i = 0; i < raw.length; i++) norm[i] = Math.floor(raw[i] * 127 + 0.5);
  }
  g.setAttribute('normal', new BufferAttribute(norm, 3, true));
  g.setAttribute('pigment', new BufferAttribute(colors, 4));
  if (skin) {
    // The two face coordinates are in thousandths of a tile. The vertex
    // shader fills the third component with ambient light.
    g.setAttribute('fiber', new BufferAttribute(fiber, 2));
  } else {
    // Wood grain is local, except the stones spread over a whole village.
    let grain = new Int16Array(fiber.length);
    for (let i = 0; i < grain.length; i++) {
      const value = Math.floor(fiber[i] * 4096 + 0.5);
      if (value < -32768 || value > 32767) {
        grain = new Float32Array(fiber.length);
        for (let j = 0; j < grain.length; j++) grain[j] = fiber[j] * 4096;
        break;
      }
      grain[i] = value;
    }
    g.setAttribute('fiber', new BufferAttribute(grain, 3));
  }
}

// The renderer calls this on first use. The modelling tools keep Three's
// regular four-component skin data until then. Faces are rigid, so their
// two ink coordinates fit in the slots otherwise used for blend weights.
export function packRig(g) {
  const { skinIndex, skinWeight, fiber } = g.attributes;
  const j = skinIndex.array,
    w = skinWeight.array,
    uv = fiber.array;
  const data = new Uint16Array(skinIndex.count * 3);
  for (let i = 0, p = 0, k = 0; i < j.length; i += 4, p += 3, k += 2) {
    // A rigid vertex needs just one matrix. The high bit selects it.
    const bone = w[i] === 65535 ? 0 : w[i + 1] === 65535 ? 1 : w[i + 2] === 65535 ? 2 : -1;
    if (bone >= 0) {
      data[p] = 32768 + j[i + bone];
      data[p + 1] = Math.floor(32768.5 + 128 * uv[k]);
      data[p + 2] = Math.floor(32768.5 + 128 * uv[k + 1]);
    } else {
      data[p] = j[i] | (j[i + 1] << 5) | (j[i + 2] << 10);
      data[p + 1] = w[i + 1];
      data[p + 2] = w[i + 2];
    }
  }
  g.setAttribute('rig', new BufferAttribute(data, 3));
  g.deleteAttribute('skinIndex').deleteAttribute('skinWeight').deleteAttribute('fiber');
}

// Reuse exact paint and bone recipes within each immutable mesh. Each
// colour occupies one RGBA8 texel. A bone recipe occupies two more.
export function swatches({ pigment, rig }) {
  const n = pigment.count,
    colors = new Uint32Array(pigment.array.buffer, pigment.array.byteOffset, n);
  const table = new Uint32Array(n * (rig ? 3 : 1) + 63),
    ids = new Map();
  let used = 0;
  const refs = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const k = colors[i];
    let j = ids.get(k);
    if (j === undefined) {
      ids.set(k, (j = used++));
      table[j] = k;
    }
    refs[i] = j;
  }
  pigment.array = used <= 256 ? new Uint8Array(refs) : refs;
  pigment.itemSize = 1;
  if (rig) {
    ids.clear();
    const a = rig.array;
    for (let i = 0; i < n; i++) {
      const x = a[3 * i],
        y = a[3 * i + 1],
        z = a[3 * i + 2];
      const k = x + 65536 * y + 4294967296 * z;
      let j = ids.get(k);
      if (j === undefined) {
        ids.set(k, (j = used));
        table[used++] = x + 65536 * y;
        table[used++] = z;
      }
      a[i] = j;
    }
    rig.array = a.subarray(0, n);
    rig.itemSize = 1;
  }
  const rows = Math.ceil(used / 64);
  return new DataTexture(new Uint8Array(table.buffer.slice(0, rows * 256)), 64, rows);
}

// Just the upload is rounded. Picking and roof outlines still use the
// original Float32 positions. Each assembly fills its own range.
export function packPoints(position) {
  const a = position.array,
    packed = new Int16Array(a.length);
  const [x, y, z, step] = position.pointFrame;
  const scale = 1 / step;
  for (let i = 0; i < a.length; i += 3) {
    packed[i] = Math.floor((a[i] - x) * scale + 0.5);
    packed[i + 1] = Math.floor((a[i + 1] - y) * scale + 0.5);
    packed[i + 2] = Math.floor((a[i + 2] - z) * scale + 0.5);
  }
  return packed;
}

// Merge identical corners without smoothing a seam or changing triangle order.
// The lookup is local and collision checked. Compare Float32 bit patterns too.
export function weldCorners(g) {
  const { position, normal, pigment, fiber } = g.attributes;
  const p = new Uint32Array(position.array.buffer),
    c = new Uint32Array(pigment.array.buffer);
  const n = normal.array,
    f = fiber.array;
  const table = new Uint32Array(16384),
    refs = new Uint32Array(position.count);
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
      c[k] = c[i];
      for (let s = 0; s < 3; s++) {
        const t = 3 * k + s;
        p[t] = p[j + s];
        n[t] = n[j + s];
        f[t] = f[j + s];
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
}

// Each block holds 80 faces. A zero byte introduces a new Float32 point.
// Other bytes refer to one of the previous 255 points. Repeated groups
// of four faces can then share their twelve index bytes.
const span = 240;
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
    const key = hash(x, y, z);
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
  // Pad the radius for the midpoint's Float32 rounding.
  bounds[b + 1] = (l + r) / 2;
  bounds[b + 2] = (d + u) / 2;
  bounds[b + 3] = (f + t) / 2;
  bounds[b + 4] = Math.sqrt((r - l) ** 2 + (u - d) ** 2 + (t - f) ** 2) / 2 + 0.00001;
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
export function weldPicks(mesh) {
  const {
    attributes: { position },
    index,
  } = mesh.geometry;
  const a = index.array,
    n = a.length,
    p = position.array;
  if (n > 4 * 65535 || !(p instanceof Float32Array)) return;
  const bits = new Uint32Array(p.buffer, p.byteOffset, p.length);
  const points = new Uint32Array(n * 3),
    table = new Uint16Array(16384);
  const words = Math.ceil(n / 12);
  const stream = new Uint8Array(words * 12);
  const bounds = new Float32Array(5 * Math.ceil(n / span));
  let count = 0;
  for (let i = 0, b = 0; i < n; i += span, b += 5)
    count = packBlock(a, p, bits, points, table, stream, bounds, b, i, count);
  if (count > 65535) return;
  const refs = new Uint16Array(words);
  const bytes = shareFaces(new Uint32Array(stream.buffer), refs, table);
  // Each reference selects a dictionary entry of twelve corner codes.
  const Refs = bytes <= 12 * 256 ? Uint8Array : Uint16Array;
  const start = bounds.byteLength + Refs.BYTES_PER_ELEMENT * words;
  const packed = new Uint8Array(start + bytes);
  index.blocks = new Float32Array(packed.buffer, 0, bounds.length);
  index.blocks.set(bounds);
  index.refs = new Refs(packed.buffer, bounds.byteLength, words);
  index.refs.set(refs);
  index.array = packed.subarray(start);
  index.array.set(stream.subarray(0, bytes));
  position.array = new Float32Array(points.buffer.slice(0, count * 12));
  position.count = count;
  mesh.raycast = castBlocks;
}

// Expand only the blocks whose sphere meets this ray. Keep the original
// Three.js triangle, sidedness, depth and near/far tests in every block.
const scratch = new Uint16Array(span),
  guard = new Sphere();
const local = new Raycaster().ray,
  inverse = new Matrix4();
function castBlocks(caster, hits) {
  const g = this.geometry,
    {
      index,
      drawRange: { start, count },
    } = g;
  const { blocks, refs, array } = index;
  guard.copy(g.boundingSphere).applyMatrix4(this.matrixWorld);
  guard.radius += 0.00001;
  if (!caster.ray.intersectsSphere(guard)) return;
  local.copy(caster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert());
  const end = Math.min(index.count, start + count);
  try {
    index.array = scratch;
    for (let i = 0, b = 0; i < end; i += span, b += 5) {
      guard.center.fromArray(blocks, b + 1);
      guard.radius = blocks[b + 4];
      if (i + span <= start || !local.intersectsSphere(guard)) continue;
      let top = blocks[b];
      for (let j = 0; j < span && i + j < end;) {
        const at = refs[(i + j) / 12] * 12;
        for (let k = at; k < at + 12; k++) scratch[j++] = array[k] ? top - array[k] : top++;
      }
      const a = Math.max(0, start - i);
      g.setDrawRange(a, Math.min(span, end - i) - a);
      let h = hits.length;
      Mesh.prototype.raycast.call(this, caster, hits);
      for (; h < hits.length; h++) hits[h].faceIndex += i / 3;
    }
  } finally {
    index.array = array;
    g.setDrawRange(start, count);
  }
}
