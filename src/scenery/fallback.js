import { hash, mix, smooth } from '../rendering/meshes.js';
export function grainBytes(bytes = new Uint8Array(1 << 20)) {
  for (let y = 0, o = 0; y < 512; y++) for (let x = 0; x < 512; x++, o += 4) bytes[o] = 255 * hash(x, y);
  for (let k = 1; k < 4; k++) {
    const p = 1 << (2 * k),
      mask = 512 / p - 1;
    for (let y = 0, o = k; y < 512; y++) {
      const j = (y / p) | 0,
        v = smooth(0, p, y % p);
      let a;
      for (let i = 0; i <= mask + 1; i++) {
        const x = 533 * k + (i & mask);
        const b = 255 * mix(hash(x, j), hash(x, (j + 1) & mask), v);
        if (i) for (let u = 0; u < p; u++, o += 4) bytes[o] = mix(a, b, smooth(0, p, u));
        a = b;
      }
    }
  }
  return bytes;
}
