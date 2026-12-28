import { group, joint, rod, timber, STONE, WOOD, LAMP } from '../../game/objects/kit.js';
import { surface, sweep, tone } from '../../game/objects/sculpt.js';
import { smooth } from '../../scenery/core.js';
import { loaf, basket } from '../../game/objects/produce.js';
import { smoke, glow } from '../../game/objects/effects.js';
import {
  slab,
  panel,
  cottage,
  courses,
  door,
  slit,
  pot,
  plaster,
  terracotta,
  brick,
  night,
  wood,
  honey,
  spruce,
} from '../../game/objects/terrace.js';

function bakehouse(root) {
  const p = group(root, -0.419, 0, -0.344);
  cottage(p, {
    width: 2.536,
    depth: 2.344,
    eave: 1.784,
    rise: 1.219,
    ridge: -0.21,
    tiles: terracotta,
    pitch: 0.403,
  });
  slit(p, -0.202, 2.242, 1.15, 0.231, 0.442);
  const shop = group(p, 1.254, 0, 0, Math.PI / 2);
  door(shop, -0.48, 0.013, spruce, 0.656, 1.335);
  panel(shop, wood, 0.445, 1.093, 0.02, 0.92, 0.895, 0.101, 0.148, WOOD);
  panel(shop, night, 0.445, 1.101, 0.072, 0.804, 0.781, 0.044, 0.113);
  for (const x of [0.253, 0.633]) panel(shop, 0xffac4b, x, 1.091, 0.1, 0.319, 0.668, 0.026, 0.061, LAMP);
  slab(shop, honey, 0.445, 0.763, 0.298, 1.055, 0.122, 0.742, 0.09, 0.018, WOOD);
  for (const x of [0.113, 0.776]) timber(shop, wood, x, 0.397, 0.314, 0.102, 0.713, 0.119);
  basket(shop, 0.497, 0.81, 0.38, 0.624);
  for (let i = -1; i <= 1; i++) {
    const roll = loaf(shop, 0.492 + 0.147 * i, 1.173, 0.39 + 0.081 * (i === 0), 0.393);
    roll.rotation.z = 1.466 - i * 0.392;
    roll.rotation.x = 0.508;
  }
  pot(root, 0.737, 0.016, 1.183, 1.024, 0x2b8790, 0xff694d);
  pot(root, 1.13, 0.017, 1.403, 0.628, brick);
}

function oven(root) {
  // The working mouth is a real opening in the brick arch. The upper
  // half is built out of clay voussoirs and the hearth stays flat.
  const p = group(root, -0.756, 0, 1.343);
  slab(p, 0xc8875e, 0, 0.267, -0.199, 1.656, 0.531, 1.067, 0.315, 0.051, STONE);
  slab(p, 0xe2af74, 0, 0.544, -0.106, 1.675, 0.142, 1.053, 0.243, 0.041, STONE);
  slab(p, 0x874130, 0, 0.624, -0.014, 1.182, 0.055, 0.857, 0.091, 0.014);
  panel(p, 0x431f24, 0, 0.978, -0.391, 1.236, 0.795, 0.124, 0.34);
  panel(p, 0xad3014, 0, 0.887, -0.299, 0.958, 0.489, 0.041, 0.223, LAMP);
  const fire = joint(p, 0, 0.626, -0.194);
  for (let i = 0; i < 4; i++) {
    const x = -0.307 + i * 0.204;
    const top = [1.062, 1.231, 1.206, 1.096][i];
    sweep(
      fire,
      i % 2 ? 0xff7809 : 0xffae1d,
      [
        [x, 0.632, -0.118, 0.133, 0.073, 0.88],
        [x, 0.815, -0.118, 0.12, 0.061, 1],
        [x + 0.026, 0.9, -0.118, 0.083, 0.067, 1],
        [x - 0.024, top - 0.075, -0.123, 0.034, 0.029, 1],
        [x + 0.022, top, -0.127, 0.002, 0.001, 1],
      ],
      LAMP,
      { sides: 6, steps: 2 },
    ).position.set(0, -0.626, 0.117);
  }
  function around(u, r, z) {
    const t = Math.max(0, Math.min(1, (u - 0.1) / 0.8)),
      a = t * Math.PI;
    const down = Math.max(0.1 - u, u - 0.9, 0) * 2.11;
    return [r * Math.cos(a), 0.846 + r * 0.925 * Math.sin(a) - down, z];
  }
  surface(
    p,
    plaster,
    20,
    6,
    (u, v) => {
      const [r, z, lum] = [
        [0.659, -0.917, 0.69],
        [0.75, -0.596, 0.89],
        [0.731, -0.204, 1.019],
        [0.696, -0.047, 1.04],
        [0.644, -0.012, 1.014],
        [0.49, -0.018, 0.937],
        [0.486, -0.337, 0.651],
      ][Math.round(v * 6)];
      return [...around(u, r, z), tone(lum)];
    },
    0,
  );
  for (let i = 0; i < 9; i++) {
    const colors = [0xba5032, 0xb7432a, 0xd96336];
    surface(
      p,
      colors[i % 3],
      4,
      5,
      (u, v) => {
        const [r, z, lum] = [
          [0.687, -0.088, 0.74],
          [0.702, 0.012, 1],
          [0.675, 0.067, 1.014],
          [0.525, 0.074, 1],
          [0.486, 0.044, 0.917],
          [0.471, -0.075, 0.686],
        ][Math.round(5 * v)];
        return [...around((i + 0.022 + u * 0.956) / 9, r, z), tone(lum * (u === 0 || u === 1 ? 0.785 : 1))];
      },
      0,
    );
  }
  const peel = joint(root, -0.756, 0.681, 0.664);
  peel.name = 'Bread peel';
  slab(peel, honey, 0, 0, 0, 0.873, 0.073, 0.692, 0.152, 0.018, WOOD);
  rod(peel, wood, [0, -0.01, 0.221], [0, -0.022, 0.436], 0.039, WOOD, 0.047, 8);
  const bread = joint(peel, 0, 0.035, 0);
  bread.name = 'Baking loaf';
  loaf(bread, 0, 0, 0, 0.678, true).rotation.y = -0.136;
  const ember = glow(root, -0.766, 0.925, 1.431, 1.327);
  return (t, phase) => {
    const extend = smooth(0.524, 0.72, phase) - smooth(0.882, 0.985, phase);
    peel.position.z = 0.643 + 0.895 * extend;
    fire.scale.y = 0.824 + 0.1 * Math.sin(t * 6.437) + 0.076 * Math.cos(t * 10.24);
    bread.scale.setScalar(0.001 + smooth(0.011, 0.463, phase) - smooth(0.804, 0.862, phase));
    bread.position.y = 0.035 + 0.118 * smooth(0.781, 0.86, phase);
    ember(0.711 + 0.09 * Math.cos(t * 8.42) + 0.069 * Math.sin(t * 12.784));
  };
}

function chimney(root) {
  const p = group(root, -1.29, 0, 0.68);
  courses(p, plaster, [
    [1.026, 0.704, 0.695, 0.165, 0.75],
    [1.625, 0.599, 0.575, 0.137, 0.984],
    [2.47, 0.51, 0.48, 0.105, 1.004],
    [3.28, 0.468, 0.464, 0.098, 1.011, -0.033],
  ]);
  courses(p, brick, [
    [3.117, 0.477, 0.465, 0.098, 0.6, -0.033],
    [3.139, 0.573, 0.571, 0.11, 1, -0.033],
    [3.268, 0.593, 0.586, 0.114, 1, -0.033],
    [3.298, 0.548, 0.555, 0.096, 1.037, -0.033],
    [3.306, 0.344, 0.328, 0.093, 1.05, -0.033],
    [3.282, 0.325, 0.294, 0.076, 0.7, -0.033],
    [3.197, 0.327, 0.296, 0.077, 0.32, -0.033],
  ]);
  slab(p, 0x2d2029, -0.033, 3.196, 0, 0.369, 0.029, 0.351, 0.061, 0.01);
  return smoke(root, -1.319, 3.287, 0.681, 0.563);
}

export function bakery(root) {
  bakehouse(root);
  const bake = oven(root);
  const wisp = chimney(root);
  return (t, { phase }) => {
    bake(t, phase);
    wisp(t);
  };
}
