import { Shape, random, rgb } from '../rendering/meshes.js';
import { bloom, tuft } from '../scenery/plants.js';
import {
  both,
  group,
  joint,
  piece,
  ball,
  trim,
  GOLD,
  box,
  beam,
  drum,
  oak,
  pine,
  bark,
  iron,
  ink,
  steel,
  cream,
  METAL,
  LEAF,
  WOOD,
} from '../rendering/geometry.js';
import { rockShape } from '../scenery/stone.js';

// A removable signpost for the last shop slot. It reserves no cells.
export function signpost(root) {
  const frame = group(root, 0, 0, 0, Math.PI * 0.25);
  const r = random(861);
  const grass = new Shape(5600); // Capacity for 34 tufts and six flowers.
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4;
    const x = Math.sin(a) * r(0.32, 1.34),
      z = Math.cos(a) * r(0.29, 0.774);
    tuft(grass, r, x, 0.01, z, r(0.14, 0.312), rgb(r() > 0.5 ? 0x71ab2d : 0xa5bf2d));
    if (i % 6 === 1) bloom(grass, r, x + 0.06, 0.012, z, 0.293, rgb(i % 5 ? 0xffd239 : 0xffffc4));
    if (i % 5 === 0) {
      const stone = piece(frame, rockShape(i % 4), 0xb2a39c, x, 0.025, z);
      stone.scale.set(0.145, 0.104, 0.107);
      stone.rotation.y = i;
    }
  }
  piece(frame, grass.geometry(), 0xffedca, 0, 0, 0, LEAF);
  for (let i = 0; i < 3; i++) {
    box(frame, i === 1 ? pine : oak, -0.27, 0.1 + 0.161 * i, 0.266, 0.936, 0.16, 0.486, 0.028, WOOD).rotation.y =
      i % 2 ? -0.22 : 0.12;
  }
  box(frame, bark, 0, 0.849, -0.21, 0.322, 1.638, 0.238, 0.05, WOOD);
  for (const side of both) beam(frame, oak, [side * 0.56, 0.645, -0.214], [0, 0.365, -0.214], 0.15, 0.16);
  const board = joint(frame, 0, 1.384, -0.19, 0, -0.604);
  box(board, bark, 0, 0, 0, 1.65, 1.324, 0.254, 0.124, WOOD);
  box(board, pine, 0, 0, 0.104, 1.637, 1.336, 0.186, 0.099, WOOD);
  box(board, 0x29483b, 0, 0, 0.183, 1.48, 1.193, 0.164, 0.11);
  box(board, 0x457260, 0, 0.036, 0.229, 1.458, 1.119, 0.16, 0.112);
  for (const x of [-0.59, 0.59])
    for (const y of [-0.417, 0.47]) ball(board, cream, x, y, 0.316, 0.041, 0.041, 0.041, GOLD, 0);
  for (let i = 0; i < 2; i++) {
    box(board, i ? 0xffedca : 0x22382f, 0, 0.016 + i * 0.046, 0.321 + 0.029 * i, 0.758, 0.252, 0.087, 0.048);
    box(board, i ? 0xffedca : 0x22382f, 0, 0.016 + i * 0.046, 0.319 + 0.029 * i, 0.252, 0.739, 0.087, 0.048);
  }
  const mallet = group(frame, 0.678, 0.049, 0.673, -0.18, -0.53, -0.345);
  drum(mallet, oak, 0, 0.583, 0, 0.119, 1.249, 0.087, WOOD, 10);
  for (let i = 0; i < 3; i++)
    drum(mallet, i % 2 ? bark : pine, 0, 0.102 + i * 0.122, 0, 0.136, 0.137, 0.138, WOOD, 10);
  box(mallet, iron, 0, 1.173, 0, 0.634, 0.335, 0.371, 0.074, METAL);
  box(mallet, ink, 0, 1.181, 0, 0.244, 0.369, 0.385, 0.047, METAL);
  for (const x of [-0.314, 0.314]) box(mallet, steel, x, 1.175, 0, 0.134, 0.382, 0.413, 0.036, METAL);
  ball(mallet, trim, 0, 1.174, 0.185, 0.069, 0.069, 0.069, GOLD, 0);

  return (t) => {
    board.rotation.z = -0.071 + 0.026 * Math.sin(t * 2.9);
  };
}
