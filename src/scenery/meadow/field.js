import { clamp } from '../noise.js';
import { pitch } from '../settings.js';
import { woodland } from './woods.js';

// One quarter-cell grid covers the square field. A diamond spans
// an even number of its diagonals and divides the 672-cell extent.
export const span = 12, side = 1344 / span;
const stride = 673;

export function fieldData(land) {
  const tone = [0, 0, 0], tiles = {};
  const elevations = tiles.elevations = new Int16Array(2 * stride * stride);
  // The trail only reaches x < -20 and -28 <= z < 20.
  const paths = tiles.paths = new Int16Array(256 * 192).fill(10240);
  // Keep the index of each distinct rounded normal beside its height.
  const bins = new Uint16Array(131072), slopes = new Int8Array(4 * 65536);
  let size = 0;
  const colors = tiles.colors = new Uint8ClampedArray(4 * stride * stride);
  const lookup = tiles.lookup = new Int16Array(stride * stride);
  tiles.shadow = land.shadow;
  // A centred slope needs three rows of heights and two of woodland.
  const relief = Array.from({ length: 3 }, () => new Float32Array(stride));
  const cover = [new Float64Array(stride), new Float64Array(stride)];

  function sample(j) {
    const y = relief[j % 3], wood = cover[j % 2], z = j / 4 - 84;
    for (let i = 0; i < stride; i++) {
      const x = i / 4 - 84;
      wood[i] = woodland(x, z);
      y[i] = land.ground(x, z, wood[i]);
    }
  }

  sample(0);
  for (let j = 0; j < stride; j++) {
    if (j < stride - 1) sample(j + 1);
    paint(j);
  }
  function paint(j) {
    const z = j / 4 - 84;
    const a = j ? 1 : 0, b = j < stride - 1 ? 1 : 0;
    const row = relief[j % 3], above = relief[(j - a) % 3], below = relief[(j + b) % 3];
    const wood = cover[j % 2];
    for (let i = 0; i < stride; i++) {
      const x = i / 4 - 84;
      const l = i ? 1 : 0, r = i < stride - 1 ? 1 : 0;
      const dx = (row[i - l] - row[i + r]) * (4 / (l + r));
      const dz = (above[i] - below[i]) * (4 / (a + b));
      const unit = 127 / Math.sqrt(1 + dx * dx + dz * dz);
      const track = land.path(x, z);
      const growth = land.field(x, z, track, wood[i], tone);
      // Signed samples round down after the bias. Positive ones truncate on write.
      const y = Math.floor(row[i] * 2048 + 0.5);
      if (y < 0 || y > 32767) throw Error('Terrain relief out of range');
      const nx = Math.floor(dx * unit + 0.5), ny = Math.floor(unit + 0.5), nz = Math.floor(dz * unit + 0.5);
      let key = (nx & 255) | ((nz & 255) << 8) | ((ny & 1) << 16);
      while (bins[key]) {
        const t = 4 * bins[key];
        if (slopes[t] === nx && slopes[t + 1] === ny && slopes[t + 2] === nz) break;
        key = (key + 1) & 131071;
      }
      if (!bins[key]) {
        if (++size === 65536) throw Error('Too many terrain normals');
        bins[key] = size;
        slopes[4 * size] = nx;
        slopes[4 * size + 1] = ny;
        slopes[4 * size + 2] = nz;
      }
      const p = (j * stride + i) * 4;
      elevations[p / 2] = y;
      elevations[p / 2 + 1] = bins[key];
      colors[p] = 255 * tone[0];
      colors[p + 1] = 255 * tone[1];
      colors[p + 2] = 255 * tone[2];
      colors[p + 3] = Math.floor(255 * growth + 0.5);
      // Keep even tiny growth whose rounded byte is zero.
      if (growth) lookup[p / 4] = 1;
      if (track < 10) paths[(j - 224) * 256 + i] = track * 1024 + 0.5;
    }
  }

  // Translation and zoom leave the viewing angle fixed. Measure each
  // diamond vertically in sixteenths of a quarter cell, rounding outward.
  const slope = Math.SQRT2 / (512 * Math.tan(pitch));
  const limits = tiles.limits = new Int16Array(2 * side * side);
  for (let j = 0, p = 0; j < side; j++) {
    for (let i = 0; i < side; i++, p += 2) {
      const x = ((i + j) * span - 672) / 2;
      const z = ((j - i) * span + 672) / 2;
      let low = 2047, high = -2047;
      if (x < 672 && x + span > 0 && z - span / 2 < 672 && z + span / 2 > 0) {
        for (let v = 0; v <= span; v++) {
          for (let u = -(v & 1); u <= span; u += 2) {
            const a = x + (v + u) / 2, b = z + (v - u) / 2;
            if (a < 0 || a > 672 || b < 0 || b > 672) continue;
            const y = elevations[(b * stride + a) * 2];
            const height = v - y * slope;
            low = Math.min(low, height);
            high = Math.max(high, height);
          }
        }
      }
      limits[p] = Math.floor(low * 16);
      limits[p + 1] = Math.ceil(high * 16);
    }
  }
  tiles.slopes = slopes.slice(0, (1 + (size >> 8)) * 1024);
  return tiles;
}

// Revisit the growing plants touched by shade or exclusion. Each
// colour index preserves the exact rounded RGB, growth and shadow.
export function finishField(tiles, land) {
  const colors = tiles.colors, shadow = land ? land.shadow : tiles.shadow;
  const raw = new Uint32Array(colors.buffer);
  const tone = [0, 0, 0];
  const data = new Uint32Array(131072);
  const bins = new Uint32Array(131072), foot = new Uint8Array(131072);
  const lookup = tiles.lookup;
  let size = 0;
  for (let i = 0; i < stride * stride; i++) {
    const shade = shadow[i];
    if (land && lookup[i] && (shade || land.blocked[i])) {
      const x = (i % stride) / 4 - 84, z = Math.floor(i / stride) / 4 - 84;
      const growth = land.field(x, z, land.path(x, z), woodland(x, z), tone);
      colors[4 * i + 3] = Math.floor(255 * growth + 0.5);
      for (let j = 0; j < 3; j++) colors[4 * i + j] = Math.round(255 * clamp(tone[j]));
    }
    const code = raw[i];
    let j = (Math.imul(code, 0x9e3779b1) + Math.imul(shade, 0x85ebca77)) >>> 15;
    while (bins[j] && (data[bins[j]] !== code || foot[bins[j]] !== 255 - shade)) {
      j = (j + 1) & 131071;
    }
    if (!bins[j]) {
      if (++size === 131072) throw Error('Terrain palette full');
      bins[j] = size;
      data[size] = code;
      foot[size] = 255 - shade;
    }
    // The top bit of the height carries the seventeenth swatch bit.
    tiles.elevations[i * 2] |= (bins[j] >> 16) << 15;
    lookup[i] = bins[j];
  }
  const n = (1 + (size >> 8)) * 256;
  tiles.palette = new Uint8Array(data.buffer.slice(0, n * 4));
  tiles.contacts = foot.slice(0, n);
  tiles.shadow = tiles.colors = undefined;
  return tiles;
}
