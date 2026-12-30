import { knots } from '../rendering/knots.js';
import { mix, smooth } from '../rendering/meshes.js';
import { both, FACE, SKIN } from '../rendering/geometry.js';
import { outline, spot } from './surface.js';

// Keep both eyes visible in three-quarter view with a broad front plane.
const headShape = knots`
  -117 1 2 49 0 .83, -114 57 63 45 0 .78, -104 94 99 27 0 .736,
  -82 115 117 14 0 .712, -47 122 125 8 0 .693, -12 126 133 1 0 .704,
  35 128 134 -3 0 .733, 67 125 131 -6 0 .777, 103 110 116 -8 0 .856,
  130 73 82 -11 0 .906, 141 32 37 -12 0 .96, 144 1 1 -12 0 1
`;

export function carveFace(r, who, head) {
  const { head: s, eyeY, faceZ, skin, eyeSpan, eyeHeight, jaw } = who;
  const width = s * (who.width ?? 1);
  const frame = (p) => {
    p[0] *= width;
    p[1] = eyeY + s * p[1];
    p[2] = faceZ + s * p[2];
    return p;
  };

  const lower = (y) => mix(1, jaw, smooth(-29, -101, y));
  const { sectionAt, fit: cheek } = outline(headShape, 0, lower);
  // Bake eye coordinates into the skin so the ink follows the head.
  r.loft(head, skin, FACE, headShape, ([x, y, z]) => {
    const warmth = eyeHeight ? spot(Math.abs(x) - 80, y + 57, 32, 20) * smooth(78, 119, z) : 0;
    const vertical = eyeHeight ? (y + 14) / eyeHeight - 14 : y;
    return frame([
      x * lower(y), y, z, 1, head,
      1 + 0.06 * warmth, 1 - 0.18 * warmth, 1 - 0.094 * warmth, x / eyeSpan, vertical,
    ]);
  }, 36);

  const ears = who.style !== 'bob' && who.style !== 'twists';
  if (ears) {
    const ear = knots`
      -59 1 1 10 126 1 .83, -52 15 10 9 128 .93 .91, -34 24 17 6 131 .88 .95,
      -14 23 16 4 134 .9 1, -4 15 11 5 134 .9 .96, 0 1 1 5 131 1 .85
    `;
    for (const side of both) {
      r.loft(head, skin, SKIN, ear, (p) => {
        p[0] *= side;
        return frame(p);
      }, 14, 2, side < 0);
    }
  }
  return { frame, sectionAt, cheek, ears };
}
