import { carve } from '../../scenery/stone.js';
import { piece, STONE } from './kit.js';

// Cut from the same stock as the shore. Width, height and depth are the
// dimensions of the course it occupies. Blocks have a flatter bearing face.
export function fieldstone(p, c, x, y, z, w, h, d, seed, turn = 0, squared = true) {
  const mesh = piece(p, carve(seed, squared, false).rounded, c, x, y + h * 0.196, z, STONE);
  mesh.scale.set(w * 0.532, h * 0.813, d * 0.534);
  mesh.rotation.y = turn;
  return mesh;
}
