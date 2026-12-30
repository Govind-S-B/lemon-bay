import { pitch } from '../settings.js';
import { visibleInstances } from '../../rendering/meshes.js';

// The meadow wraps three sides of the board. One sphere around it would
// keep every village view animated. Group real plants in small patches
// along the camera axes before the instance sheet replaces their roots.
export function meadowMotion(air, insects) {
  const patches = new Map();
  // Along the camera's vertical axis, use each sphere's true projected
  // centre and radius. Combining heights from opposite ends overestimates it.
  const slope = Math.SQRT2 / Math.tan(pitch), size = Math.SQRT2 / Math.sin(pitch);
  function include({ x, y, z }, radius) {
    const u = x - z, v = x + z, span = Math.SQRT2 * radius;
    const key = Math.floor(u / 5) * 128 + Math.floor(v / 5);
    let box = patches.get(key);
    if (!box) {
      box = [u, u, v, v, y, y, Infinity, -Infinity];
      patches.set(key, box);
    }
    box[0] = Math.min(box[0], u - span);
    box[1] = Math.max(box[1], u + span);
    box[2] = Math.min(box[2], v - span);
    box[3] = Math.max(box[3], v + span);
    box[4] = Math.min(box[4], y - radius);
    box[5] = Math.max(box[5], y + radius);
    const centre = v - y * slope, r = radius * size;
    box[6] = Math.min(box[6], centre - r);
    box[7] = Math.max(box[7], centre + r);
  }
  const moving = air.children.filter((mesh) => mesh.userData.instances);
  const cull = visibleInstances(moving, include);
  insects.bounds(include);
  return { patches: [...patches.values()], cull };
}
