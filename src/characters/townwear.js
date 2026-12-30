import { knots } from '../rendering/knots.js';
import { TAU } from '../rendering/meshes.js';
import { both, TEXTILE, LEATHER, GOLD } from '../rendering/geometry.js';
import { hairstyle, varied } from './styling.js';

// A hat sits on exactly the sloping plane used to trim the hair below.
export function townHair(r, who, b, face) {
  const { dress, scarf } = who;
  const rain = dress === 'raincoat',
    sea = dress === 'mariner',
    garden = dress === 'meadow';
  const tilt = rain || garden ? 28 : 16;
  const open = dress === 'dungarees';
  const brim = rain ? 25 : sea || garden || open ? 38 : 0;
  const { cloth, stripe, oval, lock, headband } = hairstyle(r, b, face, who, tilt, brim, open);
  if (!brim && dress !== 'petal') return;
  function daisy(x, y, z, c) {
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      oval(c, x + Math.sin(a) * 22, y + Math.cos(a) * 22, z - Math.sin(a) * 10, 16, 18, 13, TEXTILE);
    }
    oval(0xffae1c, x, y, z + 11, 18, 18, 12, GOLD);
  }
  if (rain) {
    cloth(0xffbb22, knots`
      26 143 147 -10, 9 182 201 -8, 10 196 213 -8,
      24 194 211 -8, 66 159 174 -9, 137 146 146 -4,
      170 112 113 -9, 177 1 1 -9
    `);
    stripe(0xffda57, 70, 21, 162, 172);
    for (const x of [-48, 48]) oval(0x995420, x, 105, 141, 9, 9, 8, GOLD);
  } else if (sea) {
    oval(0x202638, 0, 51, 115, 149, 13, 103, LEATHER);
    cloth(0xfff4db, knots`
      48 132 147 -9, 69 158 173 -10, 111 198 199 12,
      145 193 192 19, 177 138 128 16, 178 20 20 13,
      174 1 1 13
    `);
    stripe(0x183655, 44, 40, 164, 178);
    stripe(0xffbc48, 47, 9, 166, 181);
    oval(0x283854, 0, 107, 202, 37, 37, 9, TEXTILE);
    const anchor = (rows) => lock(0xffb945, rows.map(([x, y, w]) => [x, y, 214, w]), undefined, GOLD);
    anchor(knots`0 126 6, 0 109 5, 0 86 5`);
    anchor(knots`-21 106 3, -16 96 6, 0 88 6, 16 96 6, 21 106 3`);
    anchor(knots`-14 113 4, 0 113 4, 14 113 4`);
  } else if (garden) {
    cloth(0xf1bb64, knots`
      47 140 150 -6, 28 190 199 -8, 31 238 248 -8,
      43 237 246 -8, 57 165 182 -9, 96 156 168 -12,
      163 117 118 -19, 176 71 73 -14, 173 1 1 -11
    `, 40);
    stripe(scarf, 62, 34, 168, 181);
    daisy(93, 87, 144, 0xfff8d7);
  } else if (dress === 'petal') {
    daisy(103, 97, 111, 0xffd756);
    daisy(142, 85, 76, 0xfff5da);
  } else {
    headband(scarf, 46);
    for (const s of both)
      lock(scarf, varied(knots`
        94 68 128 10 13 0 0, 112 97 120 27 19 26 0,
        121 124 105 16 17 42 -16, 123 145 95 3 2 51 -22
      `, s), undefined, TEXTILE);
    oval(0xffcf54, 101, 77, 137, 17, 17, 14, TEXTILE);
  }
}
