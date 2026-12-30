export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x) => x * x * (3 - 2 * x);
export function smooth(a, b, v) {
  const t = (v - a) / (b - a);
  return t >= 1 ? 1 : t <= 0 ? 0 : ease(t);
}
export const mix = (a, b, t) => a + (b - a) * t;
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

// With one argument, draw an offset equally far in either direction.
export function random(seed) {
  return (a, b) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const t = (seed >>> 0) / 4294967296;
    return a === undefined ? t : b === undefined ? mix(-a, a, t) : mix(a, b, t);
  };
}
