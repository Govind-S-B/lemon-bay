import { clamp, random, smooth } from '../noise.js';

export const size = 192, span = size * 4;

function ribbons(seed, draw) {
  const r = random(seed);
  const pixels = new Uint8Array(4 * span * span);
  for (let i = 0; i < 16; i++) draw(pixels, size * ((i % 4) + (i >> 2) * span), r);
  return sparse(pixels);
}

// Keep one bit per texel plus the nonempty RGBA words. A camera can
// spend a whole session in town without needing either brush sheet.
export function sparse(pixels) {
  const words = new Uint32Array(pixels.buffer);
  const mask = new Uint32Array(words.length / 32);
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    if (!words[i]) continue;
    mask[i >>> 5] |= 1 << (i & 31);
    words[n++] = words[i];
  }
  const packed = new Uint32Array(mask.length + n);
  packed.set(mask);
  packed.set(words.subarray(0, n), mask.length);
  return packed;
}

// Each ribbon carries an independent brushful of grasses. Draw the curled
// blades from back to front, encoding fold, height and bloom in RGB.
// Premultiplication preserves their fine pale edges in the distant mips.
export function paintGrass() {
  return ribbons(64137, (bytes, base, r) => {
    const part = r(0.32, 0.68);
    for (let b = 0; b < 47; b++) {
      const behind = b < 24;
      const tall = b >= 45;
      const x = r(0.21, 0.79),
        y = r(0.02, 0.13);
      const extent = x - part;
      const end = clamp(x + r(-0.092, 0.11) + extent * 0.26, 0.074, 0.926);
      const curl = r(-0.055, 0.047);
      const tip = tall
        ? r(0.866, 0.996)
        : r(0.703, 0.968) - Math.abs(extent) * 0.17 - (behind ? 0 : r(0.025, 0.18));
      const half = size * (tall ? r(0.0135, 0.022) : behind ? r(0.009, 0.025) : r(0.021, 0.047));
      const ivory = r() < 0.16;
      const tone = r(0.328, 0.61) + (ivory ? 0.084 : 0);
      const face = r() < 0.5 ? -1 : 1;
      paint(bytes, base, x, y, tip, end, curl, half, tone, face, tall ? 1 : ivory ? 0.44 : 0);
    }
  });
}

function paint(bytes, base, x, y, tip, end, curl, half, tone, face, bloom) {
  for (let j = Math.ceil(size * y); j < size * tip; j++) {
    const t = (j / size - y) / (tip - y);
    const center = size * (x + (end - x) * t * (0.44 + 0.56 * t) + 4 * curl * t * (1 - t));
    const w = half * Math.sqrt(1 - t) * (0.89 + 0.49 * smooth(0.08, 0.71, t));
    const green = 255 * t;
    const blue = 255 * bloom * smooth(0.48, 0.976, t);
    const fade = smooth(0, 0.21, t);
    const slope = face / (w + 0.4);
    const left = Math.ceil(center - w - 1),
      right = center + w + 1;
    for (let k = left, p = (base + j * span + left) * 4; k <= right; k++, p += 4) {
      const edge = k - center,
        u = slope * edge;
      const fold = 0.088 * (1 - Math.abs(u)) + 0.032 * u - 0.103 * u * u;
      const a = smooth(-1, 1, w - Math.abs(edge)) * fade;
      const old = 1 - a;
      bytes[p] = 255 * (tone + fold) * a + bytes[p] * old;
      bytes[p + 1] = green * a + bytes[p + 1] * old;
      bytes[p + 2] = blue * a + bytes[p + 2] * old;
      bytes[p + 3] = 255 * a + bytes[p + 3] * old;
    }
  }
}

// Paint long bundles of awns. The lighter face of a folded blade follows
// its curve all the way into the tiny bright point. Store the ink with
// coverage so each bundle also has an unbroken silhouette at map scale.
export function paintAwns() {
  return ribbons(63154, (pixels, base, r) => {
    const crown = r(0.27, 0.73);
    for (let j = 0; j < 32; j++) {
      const x = r(0.093, 0.907),
        diff = x - crown;
      const loose = j > 28;
      const shoulder = loose ? r(0.687, 0.98) : r(0.682, 0.909) - 0.135 * diff * diff - 0.259 * (j / 32) ** 3;
      const slant = r(0.044) + 0.061 * diff;
      const curl = r(0.054);
      const paint = r(0.412, 0.596);
      for (let i = 0; i < (loose ? 2 : 6); i++) {
        const fine = i === 5 || loose;
        const x0 = x + r(0.047);
        const drift = slant + r(0.077);
        const tip = Math.min(0.984, shoulder + (fine ? r(0.053, 0.181) : r(-0.083, 0.041)));
        const width = size * (fine ? r(0.005, 0.012) : r(0.008, 0.026));
        const tint = paint + r(-0.145, 0.133);
        const flip = r() < 0.5 ? -1 : 1;
        plume(pixels, base, x0, drift, tip, curl, width, tint, flip, fine, loose);
      }
    }
  });
}

function plume(pixels, base, x0, drift, tip, curl, width, tint, flip, fine, loose) {
  for (let y = 0; y < tip * size; y++) {
    const t = y / (size * tip);
    const centre = size * (x0 + t * t * drift + 4 * curl * t * (1 - t));
    const half = width * Math.sqrt(1 - t) * (0.71 + 0.67 * t);
    const high = smooth(0.54, 0.98, t);
    const green = 255 * t;
    const blue = 255 * high * (fine ? 1 : 0.27);
    const bright = tint + 0.061 + high * 0.071 + (loose ? 0.144 * t : 0);
    const slope = flip / (half + 0.45);
    const left = Math.max(0, Math.ceil(centre - half - 0.69));
    const right = Math.min(size - 1, Math.floor(centre + half + 0.69));
    for (let a = left, k = 4 * (base + span * y + left); a <= right; a++, k += 4) {
      const edge = a - centre;
      const f = slope * edge;
      // Clipped edges guarantee nonnegative coverage. The darkest tint
      // still clears zero even at the maximum fold (|f| <= .69 / .45).
      const value = Math.min(1, bright + 0.072 * f - 0.122 * Math.abs(f));
      const alpha = 0.87 * Math.min(1, half + 0.69 - Math.abs(edge));
      const old = 1 - alpha;
      pixels[k] = pixels[k] * old + 255 * value * alpha;
      pixels[k + 1] = pixels[k + 1] * old + green * alpha;
      pixels[k + 2] = pixels[k + 2] * old + blue * alpha;
      pixels[k + 3] = pixels[k + 3] * old + 255 * alpha;
    }
  }
}
