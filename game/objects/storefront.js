// All trade windows have a real opening in the boards. The sill extends
// through the reveal, with a warm recess and a strip of light at the lip.
import { group, box } from './kit.js';
import { reveal } from './cladding.js';
import { slab } from './plaster.js';
import { pine, dusk, WOODGRAIN, LIT } from './timberline.js';

export function counter(p, front, [left, right, sill, head], trim, depth = 0.39) {
  const q = group(p, (left + right) / 2, sill, front);
  const w = right - left,
    h = head - sill;
  reveal(q, trim, 0, h / 2, 0, w, h, 0.153, depth);
  box(q, dusk, 0, h / 2, -depth - 0.054, w, h, 0.116, 0.016, WOODGRAIN);
  const colors = [0xad6234, 0xe9984b, 0xffc473, 0xffcf8a, 0xfbbb63, 0xd88c41];
  for (const [i, c] of colors.entries()) {
    const height = h / colors.length;
    box(q, c, 0, height * (i + 0.5), -depth, w - 0.068, height - 0.005, 0.036, 0.006, LIT);
  }
  slab(q, pine, 0, 0.009, 0, w + 0.207, 0.097, depth * 2.2, 0.118, WOODGRAIN, 0.023);
  return group(q, 0, 0.106, 0);
}
