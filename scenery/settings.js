// World units are board cells. Angles are degrees. Positive Z is the coast.
// Keep these controls independent so e.g. a different grove does not move the shore.
export const settings = {
  forest: {
    seed: 7291,
    trunkSeed: 8367,
    size: 1,
    height: 1,
    rotation: 0,
    hue: 0,
    density: 1,
    maxDensity: 2,
    leaves: 1,
  },
  verge: { seed: 1191, height: 1, density: 1 },
  shore: { seed: 3402, width: 1, rockSize: 1, rotation: 0, speed: 1 },
  falls: { seed: 962, width: 1, height: 1, speed: 1, x: 14.45, z: -36.2, rotation: 45 },
  trail: { seed: 850, z: -1.85, rise: 1, width: 1.9 },
  light: { x: -0.18, z: -0.74, strength: 1 },
};
