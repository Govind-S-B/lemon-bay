import { appearance } from './appearance.js';
import { hairstyle, features, headband } from './styling.js';
import { TAU } from '../../scenery/core.js';
import { GOLD, TEXTILE, LEATHER, METAL } from '../objects/kit.js';

// Pick each trade's cut, piping and coordinated shirt, apron, scarf
// and hat colours together. All three dyes keep the role recognizable.
// prettier-ignore
const trades = {
  press: ['works',0xfff3c5,
    [0xffedc2,0x278873,0xffab22,0xffad15],
    [0xffd675,0x266c61,0xeb6636,0xf38b1f],
    [0xfff6db,0x478046,0xed8c2c,0xfac52c]],
  news: ['moss',0xd3dadd,
    [0xecdfbc,0x396282,0xaf422f,0x487694],
    [0xecd4a6,0x33495e,0xcc703b,0x375673],
    [0xe9b773,0x426b79,0x45647b,0x598592]],
  pizza: ['works',0xc23523,
    [0xbf4028,0xffedc9,0xc63022,0xfff6dc],
    [0x8b2d28,0xf8d7a6,0x3f6446,0xfff1d4],
    [0xd05a31,0xffefcf,0x9b3226,0xfff7e5]],
  coffee: ['mine',0xffe3a9,
    [0xffe8c4,0x75422d,0x387866,0x9d392f],
    [0xf8c481,0x563430,0xffbd6d,0x792d37],
    [0xfff0d1,0x8c5439,0x3c6762,0xc25337]],
  market: ['works',0x4c7e43,
    [0xf3ac52,0x3a784d,0xc44231,0xe1a348],
    [0xffe7b0,0x406b42,0xc87138,0xe6ba6d],
    [0xe58750,0x206352,0xe8b14b,0xc88b3d]],
  factory: ['mine',0xffc74b,
    [0x48758d,0x8a4f33,0xb33823,0xf3a120],
    [0x364f74,0x6e402d,0xe28239,0xeb8424],
    [0x367474,0x8e5636,0xf4b536,0xffba26]],
  tower: ['moss',0xffb147,
    [0x415572,0x25354f,0xb93329,0x313448],
    [0x396572,0x1f434f,0xe69e34,0x363c48],
    [0x65516a,0x433446,0x4e7fa1,0x4f3e4e]],
};
export function uniform(role, variant, identity = appearance(variant)) {
  const colour = Math.floor(variant / 4) % 3;
  const [pattern, band, ...dyes] = trades[role];
  const [shirt, apron, scarf, cap] = dyes[(variant + colour) % 3];
  const coat = role === 'tower' || role === 'news' ? apron : shirt;
  return {
    ...identity,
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
    ...(role === 'tower' ? { shoe: 0x302129, hide: 0x48303a } : {}),
    trouser: role === 'tower' ? coat : [0x364c62, 0x4d3e3a, 0x384e4b][colour],
  };
}

// Hat dimensions are in the same head-relative frame as the face and
// locks. The brim, lining and crown follow one slope as the head turns.
export function headwear(r, who, b, face) {
  const { role, cap, band, lean } = who;
  const tilt = role === 'market' ? 24 : 17;
  const open = role === 'press';
  hairstyle(
    r,
    b,
    face,
    who,
    role === 'tower' ? null : { lean, tilt, open, bottom: role === 'market' ? 34 : 42 },
  );
  features(r, b, face, who);
  if (role === 'tower') return;
  const tailored = (p) => {
    p[1] += (lean * p[0]) / 155 + (tilt * (p[2] + 10)) / 157;
    return face.frame(p);
  };
  const stitch = (c, points, finish = TEXTILE, axis = [0, 0, 1], edit = tailored) =>
    r.stroke(b, c, finish, points, axis, edit, 9, 3);
  function crown(c, rows, ribs = 0, finish = TEXTILE) {
    r.loft(
      b,
      c,
      finish,
      rows,
      (p, x, z, t, a) => {
        const pleats = role === 'pizza' && ribs;
        const seam = 0.5 + 0.5 * Math.cos(a * ribs + 0.15);
        const gather = pleats ? Math.sin(Math.PI * Math.max(0, (t - 0.31) / 0.69)) : Math.sin(Math.PI * t);
        const puff = pleats ? 18 * seam : ribs ? 4.8 * seam ** 3 : 0;
        p[0] += x * puff * gather;
        p[2] += z * puff * gather;
        if (pleats) p[1] += 20 * seam * gather * Math.max(0, t * 2 - 1);
        p[3] *= 1 - (pleats ? 0.16 * (1 - seam) : ribs ? 0.08 * seam ** 3 : 0) * gather;
        return tailored(p);
      },
      ribs ? 5 * ribs : 32,
      2,
    );
  }
  function stripe(c, y, w, d, z = -10, h = 15) {
    crown(c, [
      [y, w - 4, d - 4, z],
      [y + 2, w, d, z],
      [y + h - 2, w, d, z],
      [y + h, w - 4, d - 4, z],
    ]);
  }
  function button(c, x, y, z, w, h, d, finish = TEXTILE, edit = tailored) {
    const section = [
      [-1, 0.1],
      [-0.72, 0.76],
      [0, 1],
      [0.72, 0.76],
      [1, 0.1],
    ];
    r.loft(
      b,
      c,
      finish,
      section.map(([u, v]) => [y + u * h, w * v, d * v, z, x]),
      edit,
      12,
      1,
    );
  }
  if (role === 'press') {
    // A citrus vendor's peaked visor with a lemon pin.
    headband(r, b, tailored, cap, 49);
    stripe(band, 57, 157.5, 171.5, -10, 6);
    button(cap, 0, 49, 131, 138, 9, 79);
    button(band, 0, 46, 135, 135, 5, 78);
    button(0x96551d, 79, 75, 135, 28, 26, 14, LEATHER);
    button(0xfff5c9, 79, 76, 144, 26, 25, 9);
    button(0xffcb17, 79, 76, 151, 21, 20, 7, GOLD);
    button(0x469845, 97, 101, 136, 19, 10, 9);
  } else if (role === 'news') {
    button(0x45382e, 0, 44, 112, 147, 10, 90, LEATHER);
    crown(
      cap,
      [
        [46, 134, 142, -4],
        [55, 166, 179, 6],
        [86, 176, 181, 12],
        [129, 151, 156, 9],
        [160, 109, 112, 0],
        [181, 34, 40, -9],
        [182, 1, 1, -9],
      ],
      8,
    );
    stripe(0x294255, 39, 151, 167, -6, 18);
    button(0x2d516d, 0, 184, -8, 19, 10, 19);
    for (const s of [-1, 1])
      stitch(
        0x385f7b,
        [
          [s * 108, 67, 150, 3, 3],
          [s * 94, 133, 129, 4, 4],
          [s * 51, 172, 67, 4, 3],
          [0, 183, -6, 2, 3],
        ],
        TEXTILE,
        [0, 0.7, 0.7],
      );
    // A cream press card tucked under the cap band.
    const pressCard = (p) => {
      p[2] -= 0.34 * (p[0] - 71);
      return tailored(p);
    };
    r.loft(
      b,
      0xffefcd,
      TEXTILE,
      [
        [49, 23, 4, 157, 72, 0.23],
        [74, 25, 6, 179, 70, 0.23],
        [111, 25, 5, 184, 66, 0.23],
        [112, 23, 4, 184, 66, 0.23],
      ],
      pressCard,
      12,
      1,
    );
    stitch(
      0xb6442a,
      [
        [48, 100, 189, 5, 4],
        [66, 100, 190, 5, 4],
        [84, 100, 189, 5, 4],
      ],
      TEXTILE,
      [0, 0, 1],
      pressCard,
    );
    stitch(
      0x385067,
      [
        [48, 86, 189, 3, 3],
        [59, 86, 189, 3, 3],
        [72, 86, 189, 3, 3],
      ],
      TEXTILE,
      [0, 0, 1],
      pressCard,
    );
  } else if (role === 'pizza') {
    crown(
      cap,
      [
        [41, 131, 133, -12],
        [52, 149, 162, -9],
        [98, 148, 157, -9],
        [123, 145, 151, -10],
        [155, 170, 173, -9],
        [191, 174, 175, -10],
        [220, 147, 149, -10],
        [233, 93, 101, -10],
        [230, 43, 47, -10],
        [224, 1, 1, -10],
      ],
      9,
    );
    stripe(band, 56, 155, 169, -9, 15);
  } else if (role === 'coffee') {
    crown(
      cap,
      [
        [43, 123, 137, -12],
        [56, 150, 165, -11],
        [77, 154, 162, -17],
        [122, 150, 151, -35],
        [154, 123, 114, -53],
        [172, 56, 60, -70],
        [170, 1, 1, -70],
      ],
      6,
    );
    stripe(band, 53, 154, 169, -11, 9);
    for (const s of [-1, 1]) {
      stitch(
        cap,
        [
          [97, 108, 86, 9, 9],
          [120 + 23 * s, 134, 101, 21, 18],
          [139 + 29 * s, 151 - 12 * s, 95 - 12 * s, 19, 11],
          [146 + 38 * s, 176 - 15 * s, 78 - 17 * s, 1, 1],
        ],
        TEXTILE,
        [0, 0.05, 1],
      );
    }
    button(band, 112, 116, 106, 17, 19, 17);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      button(band, 155 * Math.sin(a), 85, 163 * Math.cos(a) - 19, 7, 7, 7);
    }
  } else if (role === 'market') {
    crown(cap, [
      [37, 137, 141, -13],
      [34, 192, 194, -10],
      [39, 218, 224, -11],
      [48, 212, 219, -11],
      [54, 152, 160, -11],
      [117, 147, 151, -15],
      [152, 126, 123, -16],
      [158, 87, 87, -16],
      [147, 1, 1, -17],
    ]);
    stripe(band, 57, 159, 165, -10, 28);
    stripe(0xffcb62, 97, 153, 159, -12, 5);
    button(0xbd3824, 100, 74, 126, 23, 22, 20);
    button(0x658d38, 110, 95, 121, 15, 7, 9);
  } else if (role === 'factory') {
    // The ridges share the shell's ellipsoid so they stay proud of
    // the surface from front to back, including on a tilted helmet.
    crown(
      cap,
      [
        [46, 133, 148, -8],
        [50, 170, 187, 2],
        [63, 170, 184, 2],
        [71, 155, 167, -10],
        ...Array.from({ length: 7 }, (_, i) => {
          const a = ((i + 1) * Math.PI) / 14;
          return [71 + 115 * Math.sin(a), 155 * Math.cos(a), 167 * Math.cos(a), -10];
        }),
      ],
      0,
      METAL,
    );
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
        METAL,
        [1, 0, 0],
      );
    }
    stripe(0xa05b28, 43, 155, 170, -10, 11);
    button(0x44404a, 0, 95, 156, 37, 34, 17, METAL);
    button(0xffefb4, 0, 95, 172, 25, 24, 10, GOLD);
  }
}
