import { knots } from '../rendering/knots.js';
import { forward } from './surface.js';
import { appearance } from './appearance.js';
import { placed, varied, hairstyle, features } from './styling.js';
import { TAU } from '../rendering/meshes.js';
import { both, GOLD, TEXTILE, LEATHER, METAL } from '../rendering/geometry.js';

// Each cut has a band and three sets of shirt, apron, scarf and cap dyes.
// prettier-ignore
const trades = {
  press: ['works', 0xfff3c5,
    'ffedc2 278873 ffab22 ffad15',
    'ffd675 266c61 eb6636 f38b1f',
    'fff6db 478046 ed8c2c fac52c'],
  news: ['moss', 0xd3dadd,
    'ecdfbc 396282 af422f 487694',
    'ecd4a6 33495e cc703b 375673',
    'e9b773 426b79 45647b 598592'],
  pizza: ['works', 0xc23523,
    'bf4028 ffedc9 c63022 fff6dc',
    '8b2d28 f8d7a6 3f6446 fff1d4',
    'd05a31 ffefcf 9b3226 fff7e5'],
  coffee: ['mine', 0xffe3a9,
    'ffe8c4 75422d 387866 9d392f',
    'f8c481 563430 ffbd6d 792d37',
    'fff0d1 8c5439 3c6762 c25337'],
  market: ['works', 0x4c7e43,
    'f3ac52 3a784d c44231 e1a348',
    'ffe7b0 406b42 c87138 e6ba6d',
    'e58750 206352 e8b14b c88b3d'],
  factory: ['mine', 0xffc74b,
    '48758d 8a4f33 b33823 f3a120',
    '364f74 6e402d e28239 eb8424',
    '367474 8e5636 f4b536 ffba26'],
  tower: ['moss', 0xffb147,
    '415572 25354f b93329 313448',
    '396572 1f434f e69e34 363c48',
    '65516a 433446 4e7fa1 4f3e4e'],
};
export function uniform(role, variant) {
  const colour = Math.floor(variant / 4) % 3;
  const dyes = trades[role];
  const [pattern, band] = dyes;
  const outfit = dyes[2 + (variant + colour) % 3];
  const [shirt, apron, scarf, cap] = outfit.split(' ').map(c => parseInt(c, 16));
  const office = role === 'tower';
  const coat = office || role === 'news' ? apron : shirt;
  return {
    ...appearance(variant),
    role,
    pattern,
    cap,
    band,
    apron,
    shirt,
    coat,
    scarf,
    variant,
    cuff: colour === 2 ? band : 0xffdfaf,
    glove: 0x693a26,
    bare: role !== 'factory',
    ...(office ? { shoe: 0x302129, hide: 0x48303a } : {}),
    trouser: office ? coat : [0x364c62, 0x4d3e3a, 0x384e4b][colour],
  };
}

// Fit brim, lining and crown in the same tilted head space.
export function headwear(r, who, b, face) {
  const { role, cap, band } = who;
  const market = role === 'market';
  const brim = role === 'tower' ? 0 : market ? 34 : 42;
  const { frame, cloth, stripe, headband, oval: button } =
    hairstyle(r, b, face, who, market ? 24 : 17, brim, role === 'press');
  features(r, b, face, who);
  if (!brim) return;
  const stitch = (c, points, axis, edit = frame, finish = TEXTILE) =>
    r.stroke(b, c, finish, points, axis, edit, 9, 3);
  function crown(rows, ribs) {
    const pleats = role === 'pizza';
    cloth(cap, rows, ribs * 5, (p, x, z, t, a) => {
      const seam = 0.5 + 0.5 * Math.cos(a * ribs + 0.15);
      const gather = pleats ? Math.sin(Math.PI * Math.max(0, (t - 0.31) / 0.69)) : Math.sin(Math.PI * t);
      const puff = pleats ? 18 * seam : 4.8 * seam ** 3;
      p[0] += x * puff * gather;
      p[2] += z * puff * gather;
      if (pleats) p[1] += 20 * seam * gather * Math.max(0, t * 2 - 1);
      p[3] *= 1 - (pleats ? 0.16 * (1 - seam) : 0.08 * seam ** 3) * gather;
      return frame(p);
    });
  }
  if (role === 'press') {
    headband(cap, 49);
    stripe(band, 57, 6, 157.5, 171.5, -10);
    button(cap, 0, 49, 131, 138, 9, 79);
    button(band, 0, 46, 135, 135, 5, 78);
    button(0x96551d, 79, 75, 135, 28, 26, 14, LEATHER);
    button(0xfff5c9, 79, 76, 144, 26, 25, 9);
    button(0xffcb17, 79, 76, 151, 21, 20, 7, GOLD);
    button(0x469845, 97, 101, 136, 19, 10, 9);
  } else if (role === 'news') {
    button(0x45382e, 0, 44, 112, 147, 10, 90, LEATHER);
    crown(knots`
      46 134 142 -4, 55 166 179 6, 86 176 181 12,
      129 151 156 9, 160 109 112 0, 181 34 40 -9,
      182 1 1 -9
    `, 8);
    stripe(0x294255, 39, 18, 151, 167, -6);
    button(0x2d516d, 0, 184, -8, 19, 10, 19);
    for (const s of both)
      stitch(0x385f7b, placed(knots`
        108 67 150 3 3, 94 133 129 4 4, 51 172 67 4 3, 0 183 -6 2 3
      `, s), [0, 0.7, 0.7]);
    // Tuck the press card under the band.
    const pressCard = (p) => {
      p[2] -= 0.34 * (p[0] - 71);
      return frame(p);
    };
    r.loft(b, 0xffefcd, TEXTILE, knots`
      49 23 4 157 72 .23, 74 25 6 179 70 .23, 111 25 5 184 66 .23, 112 23 4 184 66 .23
    `, pressCard, 12, 1);
    stitch(0xb6442a, knots`48 100 189 5 4, 66 100 190 5 4, 84 100 189 5 4`, forward, pressCard);
    stitch(0x385067, knots`48 86 189 3 3, 59 86 189 3 3, 72 86 189 3 3`, forward, pressCard);
  } else if (role === 'pizza') {
    crown(knots`
      41 131 133 -12, 52 149 162 -9, 98 148 157 -9,
      123 145 151 -10, 155 170 173 -9, 191 174 175 -10,
      220 147 149 -10, 233 93 101 -10, 230 43 47 -10,
      224 1 1 -10
    `, 9);
    stripe(band, 56, 15, 155, 169, -9);
  } else if (role === 'coffee') {
    crown(knots`
      43 123 137 -12, 56 150 165 -11, 77 154 162 -17,
      122 150 151 -35, 154 123 114 -53, 172 56 60 -70,
      170 1 1 -70
    `, 6);
    stripe(band, 53, 9, 154, 169, -11);
    const bow = knots`
      97 108 86 9 9 0 0 0, 120 134 101 21 18 23 0 0,
      139 151 95 19 11 29 -12 -12, 146 176 78 1 1 38 -15 -17
    `;
    for (const s of both) stitch(cap, varied(bow, s), [0, 0.05, 1]);
    button(band, 112, 116, 106, 17, 19, 17);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      button(band, 155 * Math.sin(a), 85, 163 * Math.cos(a) - 19, 7, 7, 7);
    }
  } else if (market) {
    cloth(cap, knots`
      37 137 141 -13, 34 192 194 -10, 39 218 224 -11,
      48 212 219 -11, 54 152 160 -11, 117 147 151 -15,
      152 126 123 -16, 158 87 87 -16, 147 1 1 -17
    `);
    stripe(band, 57, 28, 159, 165, -10);
    stripe(0xffcb62, 97, 5, 153, 159, -12);
    button(0xbd3824, 100, 74, 126, 23, 22, 20);
    button(0x658d38, 110, 95, 121, 15, 7, 9);
  } else {
    // Follow the shell ellipsoid to keep the helmet ridges raised.
    cloth(cap, [
      ...knots`46 133 148 -8, 50 170 187 2, 63 170 184 2, 71 155 167 -10`,
      ...Array.from({ length: 7 }, (_, i) => {
        const a = ((i + 1) * Math.PI) / 14;
        return [71 + 115 * Math.sin(a), 155 * Math.cos(a), 167 * Math.cos(a), -10];
      }),
    ], 32, frame, METAL);
    for (const s of [-1, 0, 1]) {
      const x = s * 63;
      const k = Math.sqrt(1 - (x / 155) ** 2);
      stitch(
        band,
        Array.from({ length: 11 }, (_, i) => {
          const a = 0.12 + (0.1 * Math.PI - 0.024) * i;
          const h = Math.sin(a);
          return [x, 71 + 115 * h * k, -10 + 167 * Math.cos(a) * k, 9 * h, 13 * h];
        }),
        [1, 0, 0], frame, METAL,
      );
    }
    stripe(0xa05b28, 43, 11, 155, 170, -10);
    button(0x44404a, 0, 95, 156, 37, 34, 17, METAL);
    button(0xffefb4, 0, 95, 172, 25, 24, 10, GOLD);
  }
}
