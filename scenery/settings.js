// All views and visibility tests use this overhead angle, in radians.
export const pitch = 48.6 * Math.PI / 180;

// World units are board cells.
export const settings = {
  verge: { seed: 1191, height: 1, density: 1 },
  trail: { seed: 850, z: -1.85, rise: 1, width: 1.9 },
  light: { x: -0.18, z: -0.74, strength: 1 },
};
