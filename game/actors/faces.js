import { mix, smooth } from '../../scenery/core.js';
import { FACE, SKIN } from '../objects/kit.js';
import { both, section, spot } from './surface.js';

// The chin has a short flat turn, with the widest section just above
// the eyes. A broad front plane keeps both marks visible in three-quarter view.
const headShape = [
  [-117, 1, 2, 49, 0, 0.83],
  [-114, 57, 63, 45, 0, 0.78],
  [-104, 94, 99, 27, 0, 0.736],
  [-82, 115, 117, 14, 0, 0.712],
  [-47, 122, 125, 8, 0, 0.693],
  [-12, 126, 133, 1, 0, 0.704],
  [35, 128, 134, -3, 0, 0.733],
  [67, 125, 131, -6, 0, 0.777],
  [103, 110, 116, -8, 0, 0.856],
  [130, 73, 82, -11, 0, 0.906],
  [141, 32, 37, -12, 0, 0.96],
  [144, 1, 1, -12, 0, 1],
];

export function carveFace(r, who, head) {
  const { head: s, eyeY, faceZ, skin, eyeSpan, jaw } = who;
  const frame = (p) => {
    p[0] *= s * (who.width ?? 1);
    p[1] = eyeY + s * p[1];
    p[2] = faceZ + s * p[2];
    return p;
  };
  function brush(b, c, k, pts, axis = [0, 0, 1], edit = frame, n = 10, steps = 3, p = 0.896) {
    r.stroke(b, c, k, pts, axis, edit, n, steps, p);
  }

  const lower = (y) => mix(1, jaw, smooth(-29, -101, y));
  function sectionAt(y) {
    const [, w, d, z, , e] = section(headShape, y);
    return [w * lower(y), d, z, e];
  }
  function cheek(x, y) {
    const [w, d, z, e] = sectionAt(y);
    return z + d * Math.max(0, 1 - Math.abs(x / w) ** (2 / e)) ** (e / 2);
  }
  // Bake local face coordinates into the skin. The ink in light.js follows
  // the head through every turn without an extra mesh or a gap at the cheek.
  r.loft(
    head,
    skin,
    FACE,
    headShape,
    ([x, y, z]) => {
      const warmth = who.eyeHeight ? spot(Math.abs(x) - 80, y + 57, 32, 20) * smooth(78, 119, z) : 0;
      const tint = warmth ? [1 + 0.06 * warmth, 1 - 0.18 * warmth, 1 - 0.094 * warmth] : 1;
      const vertical = who.eyeHeight ? (y + 14) / who.eyeHeight - 14 : y;
      return frame([x * lower(y), y, z, tint, head, x / eyeSpan, vertical]);
    },
    36,
    2,
  );

  // A small warm fold, mostly hidden behind the locks at either temple.
  if (who.style !== 'bob' && who.style !== 'twists')
    for (const side of both) {
      r.loft(
        head,
        skin,
        SKIN,
        [
          [-59, 1, 1, 10, 126, 1, 0.83],
          [-52, 15, 10, 9, 128, 0.93, 0.91],
          [-34, 24, 17, 6, 131, 0.88, 0.95],
          [-14, 23, 16, 4, 134, 0.9, 1],
          [-4, 15, 11, 5, 134, 0.9, 0.96],
          [0, 1, 1, 5, 131, 1, 0.85],
        ],
        (p) => {
          p[0] *= side;
          return frame(p);
        },
        14,
        2,
        side < 0,
      );
    }
  return { frame, brush, sectionAt, cheek };
}
