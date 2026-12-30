import { TAU } from '../../scenery/core.js';
import { TEXTILE, LEATHER, GOLD } from '../objects/kit.js';
import { hairstyle, details, headband } from './styling.js';

// A hat sits on exactly the sloping plane used to trim the hair below.
export function townHair(r, who, b, face) {
  const { dress, scarf, lean } = who;
  const rain = dress === 'raincoat',
    sea = dress === 'mariner',
    garden = dress === 'meadow';
  const tilt = rain || garden ? 28 : 16;
  const hat = rain || sea || garden || dress === 'dungarees';
  hairstyle(
    r,
    b,
    face,
    who,
    hat ? { lean, tilt, bottom: rain ? 25 : 38, open: !rain && !sea && !garden } : null,
  );
  const tiltHat = (p) => {
    p[1] += (lean * p[0]) / 155 + (tilt * (p[2] + 10)) / 157;
    return face.frame(p);
  };
  function cloth(c, rows, n = 32) {
    r.loft(b, c, TEXTILE, rows, tiltHat, n, 2);
  }
  function binding(c, y, h, w, d) {
    cloth(c, [
      [y, w - 6, d - 6, -9],
      [y + 3, w, d, -9],
      [y + h - 4, w, d, -9],
      [y + h, w - 5, d - 5, -9],
    ]);
  }
  const { oval, lock } = details(r, b, tiltHat);
  function daisy(x, y, z, c) {
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      oval(c, x + Math.sin(a) * 22, y + Math.cos(a) * 22, z - Math.sin(a) * 10, 16, 18, 13, TEXTILE);
    }
    oval(0xffae1c, x, y, z + 11, 18, 18, 12, GOLD);
  }
  if (rain) {
    cloth(0xffbb22, [
      [26, 143, 147, -10],
      [9, 182, 201, -8],
      [10, 196, 213, -8],
      [24, 194, 211, -8],
      [66, 159, 174, -9],
      [137, 146, 146, -4],
      [170, 112, 113, -9],
      [177, 1, 1, -9],
    ]);
    binding(0xffda57, 70, 21, 162, 172);
    for (const x of [-48, 48]) oval(0x995420, x, 105, 141, 9, 9, 8, GOLD);
  } else if (sea) {
    oval(0x202638, 0, 51, 115, 149, 13, 103, LEATHER);
    cloth(0xfff4db, [
      [48, 132, 147, -9],
      [69, 158, 173, -10],
      [111, 198, 199, 12],
      [145, 193, 192, 19],
      [177, 138, 128, 16],
      [178, 20, 20, 13],
      [174, 1, 1, 13],
    ]);
    binding(0x183655, 44, 40, 164, 178);
    binding(0xffbc48, 47, 9, 166, 181);
    oval(0x283854, 0, 107, 202, 37, 37, 9, TEXTILE);
    lock(
      0xffb945,
      [
        [0, 126, 214, 6],
        [0, 109, 214, 5],
        [0, 86, 214, 5],
      ],
      undefined,
      GOLD,
    );
    lock(
      0xffb945,
      [
        [-21, 106, 214, 3],
        [-16, 96, 214, 6],
        [0, 88, 214, 6],
        [16, 96, 214, 6],
        [21, 106, 214, 3],
      ],
      undefined,
      GOLD,
    );
    lock(
      0xffb945,
      [
        [-14, 113, 214, 4],
        [0, 113, 214, 4],
        [14, 113, 214, 4],
      ],
      undefined,
      GOLD,
    );
  } else if (garden) {
    cloth(
      0xf1bb64,
      [
        [47, 140, 150, -6],
        [28, 190, 199, -8],
        [31, 238, 248, -8],
        [43, 237, 246, -8],
        [57, 165, 182, -9],
        [96, 156, 168, -12],
        [163, 117, 118, -19],
        [176, 71, 73, -14],
        [173, 1, 1, -11],
      ],
      40,
    );
    binding(scarf, 62, 34, 168, 181);
    daisy(93, 87, 144, 0xfff8d7);
  } else if (dress === 'petal') {
    daisy(103, 97, 111, 0xffd756);
    daisy(142, 85, 76, 0xfff5da);
  } else if (dress === 'dungarees') {
    headband(r, b, tiltHat, scarf, 46);
    for (const s of [-1, 1])
      lock(
        scarf,
        [
          [94, 68, 128, 10, 13],
          [112 + s * 26, 97, 120, 27, 19],
          [121 + s * 42, 124 - s * 16, 105, 16, 17],
          [123 + s * 51, 145 - s * 22, 95, 3, 2],
        ],
        undefined,
        TEXTILE,
      );
    oval(0xffcf54, 101, 77, 137, 17, 17, 14, TEXTILE);
  }
}
