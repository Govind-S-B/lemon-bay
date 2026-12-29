import { drum } from './kit.js';

export const milk = 0xf1e4c9,
  cedar = 0x985f39,
  caramel = 0xbc834d,
  poppy = 0xe25136;

// A front-facing disc for clock faces, crests and coins.
export function medallion(parent, c, x, y, z, r, d, finish = 0, sides = 20) {
  const disc = drum(parent, c, x, y, z, r, d, r, finish, sides, 0.032);
  disc.rotation.x = Math.PI * 0.5;
  return disc;
}
