import { smooth, mix } from '../../scenery/core.js';
import { TEXTILE, LEATHER, SKIN, GOLD } from '../objects/kit.js';
import { both, blend, section, spot } from './surface.js';
import { backpack, beltPouch, satchel } from './gear.js';

// A fitted outer layer uses the very same sections as the garment below.
// This keeps a leather strap attached all the way over a curved shoulder.
function fitted(rows) {
  return (x, y, face = 1) => {
    const [, w, h, z, ox, e] = section(rows, y);
    return z + face * h * Math.pow(Math.max(0.001, 1 - Math.abs((x - ox) / w) ** (2 / e)), e * 0.5);
  };
}
function stud(r, b, c, x, y, z, w = 10) {
  r.loft(
    b,
    c,
    GOLD,
    [
      [-1, 0.1, 0.1],
      [-0.8, 0.76, 0.71],
      [-0.36, 1, 1],
      [0.34, 1, 1],
      [0.83, 0.782, 0.731],
      [1, 0.1, 0.1],
    ],
    ([u, v, l]) => [x + w * u, y + w * v, z + w * l * 0.48],
    10,
    1,
  );
}
function buckle(r, b, x, y, z, w, h) {
  const rows = [
    [-1, 0.43],
    [-1, 0.9],
    [-0.91, 1],
    [-0.5, 1],
    [0.47, 1],
    [0.91, 1],
    [1, 0.89],
    [1, -0.12],
    [1, -0.89],
    [0.87, -1],
    [0.39, -1],
    [-0.54, -1],
    [-0.88, -1],
    [-1, -0.89],
    [-1, -0.2],
    [-1, 0.5],
  ];
  r.stroke(
    b,
    0xe4a243,
    GOLD,
    rows.map(([u, v]) => [x + u * w, y + v * h, z - 3 * u * u, 8, 7]),
    [0, 0, 1],
    undefined,
    8,
    3,
    0.559,
  );
  r.stroke(
    b,
    0xfac871,
    GOLD,
    [
      [x - w, y, z - 1, 6],
      [x - w * 0.5, y, z + 3, 6],
      [x + 4, y, z + 3, 5.7],
      [x + 9, y, z + 2, 2],
    ],
    [0, 0, 1],
    undefined,
    8,
    2,
    0.608,
  );
}
function neck(r, who, { chest, head }, size) {
  const y = who.shoulder;
  const end = who.eyeY - 49;
  r.loft(
    chest,
    who.skin,
    SKIN,
    [
      [y - 57, size * 1.27, size * 1.19, 9, 0, 0.848, 0.91],
      [y + 27, size * 1.31, size * 1.29, 7, 0, 0.907, 0.949],
      [y + 93, size, size * 0.932, 12, 0, 0.873, 1],
      [end - 31, size * 1.16, size * 1.13, who.faceZ * 0.63, 0, 0.936, 0.943],
      [end, size * 1.126, size * 1.17, who.faceZ * 0.84, 0, 0.873, 0.683],
    ],
    (p) => {
      p[4] = blend(chest, head, 0.76 * smooth(who.neck - 56, end, p[1]));
      return p;
    },
    20,
    2,
  );
}

// Join the two upper trouser legs under the belt. The hem of a shirt
// sits in the waistband and is free to turn with the shoulders.
function breeches(r, who, hips) {
  const { leg: f, stance, hip: h } = who;
  const w = stance + 64 * f;
  r.loft(
    hips,
    who.trouser,
    TEXTILE,
    [
      [h - 69, 14 * f, 37 * f, -14, 0, 0.779, 0.71],
      [h - 61, w * 0.562, 74 * f, -14, 0, 0.767, 0.841],
      [h - 42, w * 0.91, 106 * f, -9, 0, 0.764, 0.938],
      [h + 2, w * 1.031, 127 * f, -7, 0, 0.795, 1],
      [h + 31, w, 119 * f, -3, 0, 0.795, 0.962],
      [h + 57, w * 0.85, 107 * f, -1, 0, 0.81, 0.871],
    ],
    (p, u, v) => {
      p[1] += u * u * 22 + 4 * v;
      return p;
    },
    24,
    2,
  );
}

// Use one pattern for all fitted layers. Every seam, shoulder strap and
// panel follows the same blend across the waist when the spine turns.
function jacket(r, who, { chest, hips }) {
  const { hip, shoulder, spread: w, coat, id } = who;
  const y = hip + 44;
  const stocky = id === 'mine' || id === 'works' || id === 'moss';
  const d = w * (stocky ? 0.843 : 0.826);
  const a = w * (stocky ? 0.965 : 0.913);
  const rows = [
    [hip - 19, a * 0.93, d * 0.897, -4, 0, 0.752, 0.71],
    [hip + 8, a * 1.042, d * 0.996, -3, 0, 0.752, 0.807],
    [y, a, d * 0.947, 0, 0, 0.736, 0.865],
    [y + 27, a * 1.037, d * 1.026, 0, 0, 0.742, 0.932],
    [y + 40, a * 1.019, d * 0.992, 1, 0, 0.761, 0.973],
    [shoulder - 78, w * 1.097, d * 1.071, 4, 0, 0.784, 1.045],
    [shoulder - 23, w * 1.124, d * 1.031, 3, 0, 0.801, 1.03],
    [shoulder + 17, w * 1.092, d * 0.936, 0, 0, 0.817, 0.962],
    [shoulder + 42, w * 0.915, d * 0.797, 0, 0, 0.869, 0.888],
    [shoulder + 58, w * 0.635, d * 0.625, 0, 0, 0.915, 0.783],
    [shoulder + 60, 4, 3, 0, 0, 0.921, 0.64],
  ];
  const tilt = (v) => blend(hips, chest, smooth(y + 14, y + 96, v));
  const fit = fitted(rows);
  r.loft(
    chest,
    coat,
    TEXTILE,
    rows,
    (p, u, v, t) => {
      const sideSeam = smooth(0.836, 0.981, Math.abs(u));
      p[3] *= 1 - 0.133 * sideSeam - 0.114 * spot(u - 0.682, v - 0.823, 0.132, 0.31);
      p[4] = tilt(p[1]);
      p[1] += 7 * u * Math.sin(13 * t) * smooth(0.226, 0.673, t);
      return p;
    },
    24,
    2,
  );
  return { w, d, a, y, tilt, fit, sectionAt: (h) => section(rows, h) };
}

// The lower panels pull forward independently with each knee. A notch
// opens between the two points of June's coat without splitting the belt.
function tails(r, who, { hips, flap, drape }, { w, d, a, y }) {
  const { id, hip } = who;
  const front = id === 'works' || id === 'mine';
  const length =
    who.role === 'tower'
      ? 59
      : who.role === 'news'
        ? 34
        : { june: 99, drill: 76, moss: 33, press: 16, works: 24, mine: 22, kit: 12 }[id];
  const panel =
    who.role === 'tower'
      ? { split: 26, slope: 1, ease: 14 }
      : {
          june: { split: 48, slope: 12, ease: 26, trim: 0xe9a44a },
          drill: { split: 29, slope: -17, ease: 18, trim: 0xb6b945 },
        }[id] || { split: 0, slope: 4, ease: 7 };
  const flare = panel.split ? 1.307 : 1.155;
  const bottom = hip - length;
  const rows = [
    [bottom + 7, w * (flare - 0.137), d * 1.049, 0, 0, 0.741, 0.494],
    [bottom, w * (flare - 0.05), d * 1.177, 0, 0, 0.731, 0.792],
    [bottom + 4, w * flare, d * 1.212, 0, 0, 0.731, 0.984],
    [bottom + 15, w * (flare - 0.017), d * 1.195, 0, 0, 0.735, 1.022],
    [mix(bottom + 15, y, 0.573), mix(w * flare, a, 0.55), d * 1.104, -2, 0, 0.746, 0.951],
    [y - 11, a * 1.045, d * 1.006, -1, 0, 0.737, 0.86],
    [y + 5, a * 0.985, d * 0.957, 0, 0, 0.738, 0.76],
  ];
  const fall = (p, u, v, t, angle) => {
    const f = 1 - smooth(0.29, 0.91, t);
    const notch =
      id === 'june' || who.role === 'tower'
        ? spot(u + 0.067, v - 1, 0.187, 0.52)
        : spot(u - 0.691, v - 0.755, 0.206, 0.475);
    const pleat = Math.sin(angle * 5 - 0.374);
    p[1] += f * (panel.split * notch + panel.slope * u - 6 * pleat);
    p[0] += 7 * u * pleat * f;
    p[2] += (5 * pleat + panel.ease) * v * f;
    if (front) p[2] -= (1 - smooth(0.325, 0.988, t)) * 47 * smooth(0.245, 0.798, v);
    p[3] *= 1 - f * ((panel.split ? notch * 0.29 : 0) + pleat * 0.053);
    const pull = smooth(y - 17, bottom + 16, p[1]) * (front ? 1 - smooth(0.02, 0.384, v) : 1);
    p[4] = [
      hips,
      flap,
      pull,
      drape[u > 0 ? 1 : 0],
      smooth(-0.05, 0.834, v) * smooth(0.001, 0.427, Math.abs(u)),
    ];
    return p;
  };
  r.loft(hips, who.coat, TEXTILE, rows, fall, 32, 2);
  if (panel.trim) {
    r.loft(
      hips,
      panel.trim,
      TEXTILE,
      [rows[2], rows[3]],
      (p, u, v, t, angle) => {
        p[0] += 1.7 * u;
        p[2] += 1.7 * v;
        return fall(p, u, v, 0.322 + 0.141 * t, angle);
      },
      32,
      2,
    );
  }
  if (!front) return;
  // A leather mill apron and a separate, longer linen bakery apron.
  const oven = id === 'works';
  const lengthApron = oven ? 139 : 101;
  const edge = hip - lengthApron;
  const cloth = who.apron ?? (oven ? 0xffe7b3 : who.hide);
  function apron(u, t, extra = 0) {
    const k = 2 * u - 1;
    // Let the curved sides wrap around the thighs. Split the apron
    // between both folds so the centre lifts with either leading knee.
    const wrap = k ** 8 * (1 - t);
    const wide = mix(1.036, 0.783, t);
    const x = k * w * (wide + 0.091 * wrap);
    const end = edge + 13 * k ** 4 + 14 * k ** 12 + 8 * k;
    const h = mix(end, y, t);
    const arc = mix(oven ? 1.334 : 1.244, 1.005, t ** 2.285) - 0.242 * k * k - 0.409 * wrap;
    const z = d * arc + 2.8 * Math.sin(8 * k) * (1 - t) + extra;
    const pull = (1 - smooth(hip - 57, y - 10, h)) * (1 - 0.315 * wrap);
    return [
      x,
      h,
      z,
      0.99 - 0.135 * k * k - 0.182 * t ** 4 - 0.092 * smooth(0.035, 0, t),
      [hips, drape[0], pull, drape[1], smooth(-0.513, 0.513, k)],
    ];
  }
  const material = oven ? TEXTILE : LEATHER;
  r.patch(hips, cloth, material, 22, 10, (u, t) => apron(u, t));
  r.patch(
    hips,
    cloth,
    material,
    22,
    2,
    (u, t) => {
      const p = apron(u, 0, -6 * t);
      p[1] -= 2 * Math.sin(Math.PI * t);
      p[3] *= 0.785;
      return p;
    },
    false,
    true,
  );
  // Turn the raw edges under along the sides and into the bottom hem.
  for (const side of both) {
    r.patch(
      hips,
      cloth,
      material,
      2,
      10,
      (u, t) => {
        const p = apron(side > 0 ? 1 : 0, t, -6 * u);
        p[0] += side * 2 * Math.sin(Math.PI * u);
        p[3] *= 0.87;
        return p;
      },
      false,
      side < 0,
    );
  }
  if (oven)
    r.patch(hips, who.role ? who.band : 0xb44432, TEXTILE, 22, 2, (u, t) => apron(u, 0.068 + 0.047 * t, 2.4));
}

// Lay a piece of cloth over the curved front of the jacket. The profile
// is given in fractions of the person's shoulder width.
function chestPiece(r, chest, { fit, tilt, w, y }, color, finish, shape, offset = 7) {
  r.patch(chest, color, finish, 16, 14, (u, t) => {
    const [x, h] = shape(u, t);
    const depth = fit(x * w, h) + offset + 2.8 * Math.sin(u * Math.PI);
    return [
      x * w,
      h,
      depth,
      1.016 - 0.184 * Math.abs(2 * u - 1) ** 6 - 0.151 * smooth(y + 44, y, h),
      tilt(h),
    ];
  });
}

function bodice(r, who, { chest }, cut) {
  const { id, shoulder, shirt, hide } = who;
  const { y, fit, w, tilt } = cut;
  const oven = id === 'works',
    miller = id === 'mine';
  if (oven || miller) {
    const cloth = who.apron ?? (oven ? 0xffe5b7 : hide);
    const finish = oven ? TEXTILE : LEATHER;
    const top = shoulder - (oven ? 66 : 52);
    chestPiece(r, chest, cut, cloth, finish, (u, t) => {
      const k = u * 2 - 1;
      return [k * mix(0.766, 0.585, t), mix(y, top + 6 * k * k, t)];
    });
    // The straps return across the back to opposite sides of the belt.
    for (const s of both) {
      const x = s * w * 0.467;
      const z = fit(x, top);
      r.stroke(
        chest,
        cloth,
        finish,
        [
          [x, top - 16, z + 9, 14, 6],
          [x, top + 6, z + 9, 15, 8],
          [s * w * 0.591, shoulder - 32, fit(s * w * 0.591, shoulder - 32) + 12, 15, 7],
          [s * w * 0.641, shoulder + 10, fit(s * w * 0.641, shoulder + 10) + 9, 14, 7],
          [s * w * 0.626, shoulder + 42, fit(s * w * 0.626, shoulder + 42) + 4, 13, 6],
          [s * w * 0.592, shoulder + 49, 3, 12, 4],
        ],
        [0, 0, 1],
        undefined,
        10,
        3,
        0.481,
      );
      stud(r, chest, 0xe89f39, x, top - 7, z + 16, 8.7);
      r.patch(
        chest,
        cloth,
        finish,
        6,
        16,
        (u, t) => {
          const h = mix(y, shoulder + 49, t);
          const a = mix(-0.733, 0.595, t);
          const x = w * s * a + (u - 0.5) * 31;
          return [
            x,
            h,
            fit(x, h, -1) - 5 - (s > 0 ? 3 : 0),
            0.948 - 0.157 * Math.abs(u * 2 - 1) ** 3,
            tilt(h),
          ];
        },
        false,
        true,
      );
    }
    if (miller && (!who.role || who.role === 'factory')) {
      // A little barley stamp in the leather, directly above the buckle.
      const ear = (x, a) => [x, y + a + 25, fit(x, y + a + 25) + 13];
      const stamp = (p) => {
        p[4] = tilt(p[1]);
        return p;
      };
      r.stroke(
        chest,
        0xe3a352,
        TEXTILE,
        [
          [...ear(-21, 36), 1.5],
          [...ear(17, 75), 2],
        ],
        undefined,
        stamp,
        6,
        2,
      );
      for (let i = 0; i < 3; i++)
        for (const s of both) {
          const x = -13 + 9 * i,
            h = 45 + 9 * i;
          r.stroke(
            chest,
            0xe3a352,
            TEXTILE,
            [
              [...ear(x, h), 1, 1],
              [...ear(x + 7 + s * 7, h + 7 - s * 7), 4, 2],
              [...ear(x + 11 + s * 11, h + 12 - s * 11), 0.5, 1],
            ],
            undefined,
            stamp,
            6,
            2,
          );
        }
    }
  } else if (id === 'june' || id === 'drill' || id === 'press') {
    const lapel = id === 'june';
    const tunic = lapel ? (who.role ? who.coat : 0x4469b1) : id === 'press' ? shirt : 0xffe8ad;
    chestPiece(r, chest, cut, tunic, TEXTILE, (u, t) => {
      const spread = mix(id === 'press' ? 0.288 : 0.048, 0.467, t);
      const left = lapel ? mix(-0.398, -0.802, t) : -spread;
      const right = lapel ? mix(-0.339, 0.645, t) : spread;
      const base = lapel || id === 'press' ? y : y + 81;
      return [mix(left, right, u), mix(base, shoulder + 18, t)];
    });
    if (lapel) {
      const seam = [
        [y, -0.339],
        [y + 53, -0.119],
        [shoulder - 41, 0.353],
        [shoulder + 16, 0.658],
      ];
      r.stroke(
        chest,
        0xe7a344,
        TEXTILE,
        seam.map(([h, x]) => [x * w, h, fit(x * w, h) + 10, 6, 4]),
        [0, 0, 1],
        (p) => {
          p[4] = tilt(p[1]);
          return p;
        },
        8,
        4,
      );
    }
  }
  if (id === 'drill') {
    // One shoulder sling ends at the harvest bag, below the clasp of
    // the hood. Fit both edges to the coat across the rib cage.
    r.patch(chest, 0x7b4529, LEATHER, 6, 18, (u, v) => {
      const h = mix(y + 4, shoulder + 22, v);
      const x = w * mix(-0.779, 0.687, v) + (u - 0.5) * 34;
      return [
        x,
        h,
        fit(x, h) + 12 + 5 * Math.sin(Math.PI * u),
        0.77 + 0.286 * Math.sin(Math.PI * u),
        tilt(h),
      ];
    });
  } else if (!miller && !oven) {
    for (const s of both) {
      const strapWidth = id === 'kit' ? 14 : 16;
      const x = s * w * 0.713;
      const start = y + 23;
      const cross = shoulder - 58;
      r.stroke(
        chest,
        who.shoe,
        LEATHER,
        [
          [s * w * 0.924, start, fit(s * w * 0.924, start) - 1, strapWidth, 6],
          [s * w * 0.819, y + 51, fit(s * w * 0.819, y + 51) + 5, strapWidth, 8],
          [x, cross, fit(x, cross) + 8, strapWidth, 8],
          [x * 0.977, shoulder + 8, fit(x * 0.977, shoulder + 8) + 5, strapWidth, 8],
          [x, shoulder + 53, 22, strapWidth, 8],
          [x, shoulder + 45, -58, strapWidth, 8],
          [x, shoulder - 18, -cut.d - 26, strapWidth, 8],
        ],
        [0, 0, 1],
        (p, u) => {
          p[4] = tilt(p[1]);
          p[3] = 1.047 - 0.193 * u ** 4;
          return p;
        },
        12,
        4,
        0.573,
      );
      if (id === 'moss' || id === 'kit') {
        const h = shoulder - 88;
        stud(r, chest, 0xdf9d46, s * w * 0.759, h, fit(s * w * 0.759, h) + 14, 8);
      }
    }
  }
}

function belt(r, who, { hips }, cut) {
  const { id } = who;
  const { a, d, y } = cut;
  const h = id === 'works' ? 19 : 24;
  const width = a + 13,
    depth = d + 12;
  const waist = [
    [-1, 0.913, 0.632],
    [-0.976, 0.978, 0.74],
    [-0.804, 1, 0.902],
    [0.671, 1, 1],
    [0.903, 0.994, 1.086],
    [1, 0.951, 0.873],
    [1, 0.895, 0.602],
  ];
  const baking = id === 'works';
  r.loft(
    hips,
    baking ? (who.role ? who.scarf : 0x923c2d) : 0x623224,
    baking ? TEXTILE : LEATHER,
    waist.map(([v, k, l]) => [y + h * v, width * k, depth * k, 1, 0, 0.716, l]),
    (p, u) => {
      p[1] += u * 7 + 2 * u * u;
      return p;
    },
    24,
    2,
  );
  if (!baking) {
    buckle(r, hips, 0, y, depth + 4, Math.min(a * 0.272, 31), 19);
    const side = id === 'press' || id === 'june' ? 1 : -1;
    const size = id === 'mine' || id === 'drill' ? 1.16 : id === 'kit' ? 0.811 : 0.95;
    const anchor = r.bone('Purse', hips, side * width * 0.779, y, depth * 0.762);
    beltPouch(r, anchor, who, side, y, depth, size);
    if (id === 'drill') {
      // A fresh cutting tucked through the strap of the picking bag.
      const dx = -width * 0.845;
      for (const s of both)
        r.stroke(
          anchor,
          s > 0 ? 0x87a934 : 0x567936,
          TEXTILE,
          [
            [dx, y + 1, depth * 0.923, 2, 2],
            [dx + 14 * s, y + 22, depth * 0.935, 11, 4],
            [dx + s * 24, y + 33 + (s > 0 ? 7 : 0), depth * 0.967, 1, 1],
          ],
          [0, 0, 1],
          undefined,
          9,
          3,
        );
    }
  } else {
    const tie = r.bone('Sash', hips, -width * 0.817, y, depth * 0.712);
    for (const s of both) {
      r.stroke(
        tie,
        0xf8d697,
        TEXTILE,
        [
          [-width * 0.775, y + 14, depth * 0.663, 14, 8],
          [-width * 0.897, y - 22, depth * 0.733, 25, 9],
          [-width * 0.979 + 8 * s, y - 67, depth * 0.828 + s * 12, 23, 7],
          [-width * 0.983 + 14 * s, y - 97 + 18 * s, depth * 0.887 + s * 16, 19, 6],
        ],
        [0, 0, 1],
        undefined,
        10,
        3,
        0.58,
      );
    }
  }
}

// The miller's scarf and the baker's knotted neckerchief leave
// the bib and the work straps visible from above.
function workCollar(r, who, chest, cut) {
  const { shoulder: y, id } = who;
  const { w, d } = cut;
  const mill = id === 'mine';
  const color = who.role || who.dress ? who.scarf : 0xffe3b4;
  // A red scarf on Flint, a flour-coloured neck tie on Poppy.
  r.loft(
    chest,
    mill ? who.scarf : color,
    TEXTILE,
    [
      [y - 32, 0.345, 0.907, 0.714],
      [y - 24, 0.612, 1.046, 0.967],
      [y + 16, 0.747, 1.029, 1.042],
      [y + 62, 0.671, 0.901, 1],
      [y + 88, 0.417, 0.545, 0.869],
    ].map(([h, a, k, l]) => [h, w * a, d * k, 12, 0, 0.798, l]),
    (p, u, v, t) => {
      p[1] += u * u * 26 - 7 * v + 11 * u * (1 - t);
      return p;
    },
    24,
    2,
  );
  if (mill) {
    stud(r, chest, 0xe9b65d, 0, y - 37, d + 23, 11);
  } else {
    for (const s of both) {
      r.stroke(
        chest,
        color,
        TEXTILE,
        [
          [0, y - 26, d + 22, 9, 7],
          [s * 14, y - 43, d + 29, 16, 7],
          [s * 27, y - 67 - 11 * s, d + 35, 13, 6],
          [s * 28, y - 72 - 11 * s, d + 34, 1, 1],
        ],
        [0, 0, 1],
        undefined,
        10,
        3,
        0.637,
      );
    }
    r.loft(
      chest,
      who.scarf,
      TEXTILE,
      [
        [-15, 1],
        [-11, 17],
        [6, 20],
        [15, 12],
        [16, 1],
      ].map(([h, a]) => [y - 25 + h, a, a * 0.814, d + 27, 0, 0.618, 1]),
      undefined,
      10,
      2,
    );
  }
}

// Cut the cowl higher over the chest than the nape. Separate sections
// give the orchard hood, the runner's point and the felt wraps their
// own weight and angle. The loose ends hang behind the travel packs.
function collar(r, who, { chest }, cut) {
  const { shoulder: y, scarf, id } = who;
  const { d, w, fit } = cut;
  if (id === 'mine' || id === 'works') return workCollar(r, who, chest, cut);
  const hood = id === 'drill',
    runner = id === 'press';
  const [width, depth, drop, slant] = {
    june: [1.211, 1.262, 45, 18],
    kit: [1.019, 1.193, 28, -23],
    moss: [1.073, 1.172, 25, 28],
    drill: [1.132, 1.097, 18, -19],
    press: [1.044, 1.113, 54, -14],
  }[id];
  const simple = runner || hood;
  const rows = simple
    ? [
        [6, 0.666, 0.761, 0.62],
        [-5, 0.895, 0.942, 0.779],
        [-1, 0.99, 1.021, 0.987],
        [26, 1, 1.046, 1.033],
        [54, 0.977, 0.989, 1.042],
        [74, 0.937, 0.956, 0.963],
        [92, 0.668, 0.743, 0.838],
        [86, 0.371, 0.46, 0.707],
      ]
    : [
        [11, 0.691, 0.743, 0.644],
        [-9, 0.903, 0.923, 0.756],
        [-6, 0.969, 0.99, 0.973],
        [9, 1, 1, 1.014],
        [27, 0.961, 0.971, 0.917],
        [31, 0.944, 0.95, 0.812],
        [38, 0.986, 1.022, 1.013],
        [52, 0.971, 1.014, 1.052],
        [81, 0.862, 0.941, 0.987],
        [91, 0.651, 0.718, 0.826],
        [87, 0.331, 0.426, 0.653],
      ];
  r.loft(
    chest,
    scarf,
    TEXTILE,
    rows.map(([v, a, k, l]) => [y + v, w * width * a, d * depth * k, 8, 0, 0.765, l]),
    (p, u, v, t) => {
      const front = Math.max(v, 0);
      const fall = runner ? Math.max(0, 1 - 1.074 * Math.abs(u - 0.162)) : front ** 2;
      p[1] -= drop * fall * (1 - 0.687 * t) + u * slant * (1 - 1.638 * t);
      p[2] += front * (7 - 5 * t) + 7 * u * v;
      p[3] *= 0.953 + 0.067 * v + 0.056 * u;
      if (hood) {
        p[1] -= 121 * Math.max(-v, 0) ** 2 * (1 - t);
        p[2] -= 34 * Math.max(-v, 0) ** 2;
      }
      return p;
    },
    28,
    2,
  );
  if (hood) {
    const x = w * 0.448,
      h = y - 16;
    stud(r, chest, 0xf4c667, x, h, fit(x, h) + 23, 14);
    stud(r, chest, 0xad5236, x, h, fit(x, h) + 27, 9);
  }
  if (id === 'moss') {
    r.stroke(
      chest,
      scarf,
      TEXTILE,
      [
        [w * 0.637, y + 21, d * 0.869, 19, 11],
        [w * 0.667, y - 32, d * 0.991, 33, 14],
        [w * 0.604, y - 105, d * 1.167, 28, 11],
        [w * 0.71, y - 141, d * 1.092, 26, 9],
        [w * 0.745, y - 146, d * 1.078, 1, 1],
      ],
      [0, 0, 1],
      (p, u, v, t) => {
        p[3] = 1 - 0.131 * u - 0.163 * smooth(0.71, 0.941, t);
        p[1] += 9 * u;
        return p;
      },
      12,
      3,
      0.533,
    );
  }
  if (id !== 'kit' && id !== 'june' && id !== 'press') return;
  const s = id === 'press' ? 1 : -1;
  const b = r.bone('Scarf', chest, s * w * 0.917, y + 17, -d * 0.871);
  const tail = id === 'june' ? 1.28 : id === 'kit' ? 1 : 0.769;
  // Two unequal ends behind the collar, free of the shoulder and pack.
  for (const k of both) {
    r.stroke(
      b,
      scarf,
      TEXTILE,
      [
        [s * w * 0.846, y + 32, -d * 0.651, 25, 18],
        [s * w * 1.136, y + 9, -d * 1.143, 32, 14],
        [s * (w * 1.193 + 15 * k), y - 53 * tail, -d * 1.451, 29, 11],
        [s * (w * 1.191 + 32 * k), y - (124 + 28 * k) * tail, -d * 1.933, 22, 8],
        [s * (w * 1.177 + 43 * k), y - (135 + 29 * k) * tail, -d * 2.031, 2, 3],
      ],
      [0, 0, -1],
      (p, u, v, t) => {
        p[3] = 0.91 + 0.104 * k - 0.119 * u * u + 0.021 * v;
        p[1] += 13 * u * t;
        return p;
      },
      12,
      3,
      0.59,
    );
  }
}

// A continuous, fitted shirtfront and notched lapels. Align all four
// layers with the jacket's moving waist instead of overlapping the sash.
function officeCollar(r, who, { chest }, cut) {
  const { y, w, tilt, fit } = cut;
  const top = who.shoulder + 32;
  const base = y + 61,
    white = 0xfff1d9;
  const panel = (colour, rows, lift) =>
    r.patch(chest, colour, TEXTILE, 9, (rows.length - 1) * 3, (u, t) => {
      const k = t * (rows.length - 1),
        i = Math.min(rows.length - 2, Math.floor(k));
      const h = mix(rows[i][0], rows[i + 1][0], k - i);
      const at = (j) => mix(rows[i][j], rows[i + 1][j], k - i);
      const x = w * mix(at(1), at(2), u);
      return [
        x,
        h,
        fit(x, h) + lift + 2 * Math.sin(u * Math.PI),
        0.945 + 0.08 * Math.sin(u * Math.PI),
        tilt(h),
      ];
    });
  panel(
    white,
    [
      [base, -0.095, 0.095],
      [top - 45, -0.449, 0.449],
      [top, -0.5, 0.5],
    ],
    7,
  );
  const bow = who.variant % 3 === 1;
  if (bow) {
    for (const s of both) {
      r.loft(
        chest,
        who.scarf,
        TEXTILE,
        [
          [-19, 2],
          [-13, 12],
          [0, 20],
          [13, 12],
          [19, 2],
        ].map(([v, a]) => [top - 43 + v, a, a * 0.55, fit(s * 18, top - 43) + 23, s * (37 - a)]),
        null,
        12,
        2,
      );
    }
    panel(
      who.scarf,
      [
        [top - 53, -0.09, 0.09],
        [top - 43, -0.116, 0.116],
        [top - 32, -0.09, 0.09],
      ],
      33,
    );
  } else
    panel(
      who.scarf,
      [
        [base - 9, -0.031, 0.031],
        [base + 23, -0.162, 0.162],
        [top - 50, -0.095, 0.095],
        [top - 39, -0.16, 0.16],
        [top - 23, -0.136, 0.136],
      ],
      13,
    );
  for (const s of both) {
    const pair = (h, a, b) => [h, ...(s === 1 ? [a, b] : [-b, -a])];
    panel(white, [pair(top - 56, 0.298, 0.32), pair(top - 23, 0.058, 0.497), pair(top + 1, 0.18, 0.423)], 15);
    panel(
      who.shirt,
      [
        pair(base - 11, 0.021, 0.049),
        pair(top - 72, 0.3, 0.638),
        pair(top - 58, 0.34, 0.503),
        pair(top - 52, 0.355, 0.696),
        pair(top - 8, 0.443, 0.595),
        pair(top + 8, 0.488, 0.536),
      ],
      18,
    );
  }
  panel(
    white,
    [
      [top - 101, 0.603, 0.886],
      [top - 92, 0.621, 0.862],
      [top - 91, 0.674, 0.799],
    ],
    9,
  );
  for (const h of [y + 8, y + 40]) {
    r.loft(
      chest,
      0xd6a353,
      GOLD,
      [
        [-8, 1],
        [-5, 8],
        [5, 8],
        [8, 1],
      ].map(([v, a]) => [h + v, a, a * 0.55, fit(0, h) + 10]),
      (p) => {
        p[4] = tilt(p[1]);
        return p;
      },
      10,
      1,
    );
  }
}

// Small sewn marks follow the apron over the ribcage. Each badge fits
// between the turning straps on the narrowest shirt.
function badge(r, who, { chest }, { fit, tilt, y }) {
  const { role } = who;
  const ink = (c, x, h, wide, high, offset = 16, lean = 0) => {
    r.loft(
      chest,
      c,
      TEXTILE,
      [
        [-1, 0.05],
        [-0.74, 0.75],
        [0, 1],
        [0.74, 0.75],
        [1, 0.05],
      ].map(([a, w]) => [y + 64 + h + a * high, wide * w, 3 * w, offset, x + lean * a]),
      (p) => {
        p[2] += fit(p[0], p[1]);
        p[4] = tilt(p[1]);
        return p;
      },
      10,
      1,
    );
  };
  if (role === 'market' || role === 'press') {
    const fruit = role === 'market' ? 0xe74a28 : 0xffc11c;
    ink(0xfff6c4, 0, 0, 27, 24);
    ink(fruit, 0, 0, 21, 20, 20, role === 'press' ? 10 : 0);
    ink(0x9bc342, 15, 22, 9, 10, 20, 9);
    ink(0xffeda7, -8, 4, 4, 8, 24, 3);
  } else if (role === 'coffee') {
    ink(0xffe6aa, 22, 3, 11, 10);
    ink(who.apron, 23, 3, 6, 6, 20);
    ink(0xffebbf, 0, 1, 23, 16, 21);
    ink(0xffeabe, 0, -15, 29, 4);
    for (const s of both) ink(0xffdb9b, s * 7, 23, 3, 9, 17, 3);
  } else if (role === 'pizza') {
    for (const s of both) for (const dy of [-13, 11]) ink(who.band, s * 28, dy, 5, 5);
  }
}

// Fit the pleats to the moving folds over each leg. Use one continuous
// circular hem so the skirt stays closed when a walker changes direction.
function skirt(r, who, { hips, flap, drape }, { w, d, y }) {
  const long = who.dress === 'meadow',
    buttons = who.dress === 'raincoat';
  const edge = who.hip - (long ? 159 : buttons ? 109 : 133);
  const spread = long ? 1.65 : buttons ? 1.51 : 1.56;
  const dress = (u, t, trim = 0) => {
    const a = u * Math.PI * 2,
      x = Math.sin(a),
      z = Math.cos(a);
    const pleat = Math.cos((buttons ? 7 : 12) * a + 0.06) * 0.036;
    const width = mix(spread, 0.946, t ** 1.24) + pleat * (1 - t);
    const flare = 1 - smooth(0.37, 0.97, t);
    return [
      x * (width * w + trim),
      mix(edge, y + 10, t) + flare * (6 * Math.sin(a * 4) + 4 * x),
      z * (width * d * 1.18 + trim) + 5 * flare,
      1 + pleat * 3 * flare,
      [hips, flap, flare, drape[x > 0 ? 1 : 0], smooth(-0.43, 0.95, z) * smooth(0.02, 0.48, Math.abs(x))],
    ];
  };
  r.patch(hips, who.coat, TEXTILE, 48, 12, (u, t) => dress(u, t), true);
  const edgeColor = long ? 0xffe7af : buttons ? 0xffd258 : 0xf98f61;
  r.patch(hips, edgeColor, TEXTILE, 48, 2, (u, t) => dress(u, t * 0.075 + 0.04, 2), true);
  r.patch(
    hips,
    edgeColor,
    TEXTILE,
    48,
    2,
    (u, t) => {
      const p = dress(u, 0, 8 * (t - 1));
      p[1] -= Math.sin(t * Math.PI) * 3;
      return p;
    },
    true,
  );
}

// A flat waist ribbon, bound to the hips at the jacket seam.
function ribbon(r, { hips }, { a, d, y }, color) {
  r.loft(
    hips,
    color,
    TEXTILE,
    [
      [-15, 0.987],
      [-11, 1],
      [10, 1],
      [15, 0.99],
    ].map(([offset, f]) => [y + offset, (a + 12) * f, (d + 16) * f, 0, 0, 0.74]),
    undefined,
    28,
    1,
  );
}
function rowOfButtons(r, { chest }, cut, top, c = 0xffbf52, x = 0) {
  for (let i = 1; i <= 3; i++) {
    const y = mix(cut.y + 13, top, i / 3);
    const z = cut.fit(x, y);
    r.loft(
      chest,
      c,
      GOLD,
      [
        [-9, 1],
        [-7, 8],
        [0, 10],
        [7, 8],
        [9, 1],
      ].map(([v, w]) => [v + y, w, w * 0.68, z + 12, x]),
      (p) => {
        p[4] = cut.tilt(p[1]);
        return p;
      },
      10,
      1,
    );
  }
}
function streetClothes(r, who, parts, cut) {
  const { dress, shoulder, scarf } = who;
  const { chest } = parts;
  const { w, y, fit } = cut;
  if (['meadow', 'raincoat', 'petal'].includes(dress)) skirt(r, who, parts, cut);
  else if (dress !== 'dungarees') tails(r, { ...who, id: 'moss' }, parts, cut);
  if (dress === 'meadow' || dress === 'petal') {
    const accent = dress === 'petal' ? scarf : 0xffe3a6;
    // A scalloped yoke and a bow at the waist.
    chestPiece(r, chest, cut, who.shirt, TEXTILE, (u, t) => {
      const x = (2 * u - 1) * 0.69;
      return [x, mix(shoulder - 64 + 47 * Math.abs(x) + 7 * Math.cos(u * Math.PI * 4), shoulder + 33, t)];
    });
    ribbon(r, parts, cut, accent);
    for (const s of both) {
      const z = fit(0, shoulder - 39);
      r.stroke(chest, accent, TEXTILE, [
        [0, shoulder - 39, z + 14, 5, 6],
        [s * 24, shoulder - 34, z + 18, 19, 10],
        [s * 42, shoulder - 30, z + 14, 23, 10],
        [s * 49, shoulder - 29, z + 10, 5, 4],
      ]);
    }
    stud(r, chest, 0xdf8a38, 0, shoulder - 39, fit(0, shoulder - 39) + 24, 14);
    rowOfButtons(r, parts, cut, shoulder - 81, accent);
  } else if (dress === 'raincoat') {
    collar(r, { ...who, id: 'drill', scarf: 0xeb8d23 }, parts, cut);
    for (const s of both) rowOfButtons(r, parts, cut, shoulder - 64, scarf, w * s * 0.33);
  } else if (dress === 'dungarees') {
    bodice(r, { ...who, id: 'works', apron: who.trouser }, parts, cut);
    tails(r, { ...who, id: 'moss', coat: who.trouser }, parts, cut);
    ribbon(r, parts, cut, who.trouser);
    chestPiece(
      r,
      chest,
      cut,
      0x4e7391,
      TEXTILE,
      (u, t) => [(2 * u - 1) * 0.39, mix(y + 27 + 11 * Math.abs(u * 2 - 1), y + 94, t)],
      13,
    );
    stud(r, chest, 0xffbc29, 0, y + 76, fit(0, y + 76) + 21, 11);
  } else if (dress === 'mariner') {
    // Broad navy bands go all the way around the jersey.
    for (let j = 0; j < 3; j++) {
      const y0 = y + 7 + j * 49;
      r.loft(
        chest,
        who.shirt,
        TEXTILE,
        [y0, y0 + 11, y0 + 23].map((h) => {
          const [, a, b, z, , e] = cut.sectionAt(h);
          return [h, a + 3, b + 3, z, 0, e];
        }),
        (p, u) => {
          p[4] = cut.tilt(p[1]);
          p[1] += u * 4;
          return p;
        },
        24,
        1,
      );
    }
    workCollar(r, { ...who, id: 'works' }, chest, cut);
    ribbon(r, parts, cut, who.trouser);
  } else {
    rowOfButtons(r, parts, cut, shoulder - 53);
    satchel(r, who, parts, cut);
    collar(r, { ...who, id: 'moss' }, parts, cut);
    ribbon(r, parts, cut, who.shoe);
  }
}

export function outfit(r, who, parts) {
  breeches(r, who, parts.hips);
  neck(r, who, parts, who.spread * 0.431);
  const cut = jacket(r, who, parts);
  if (who.dress) return streetClothes(r, who, parts, cut);
  if (who.role) {
    // Recut the village jacket for each trade without changing the
    // underlying actor's shoulders, arm lengths or stride.
    const uniform = { ...who, id: who.pattern };
    tails(r, uniform, parts, cut);
    if (who.role === 'tower') return officeCollar(r, who, parts, cut);
    if (who.role === 'news') {
      rowOfButtons(r, parts, cut, who.shoulder - 67);
      satchel(r, who, parts, cut);
      ribbon(r, parts, cut, who.shoe);
      workCollar(r, { ...who, id: 'works' }, parts.chest, cut);
      return;
    }
    bodice(r, uniform, parts, cut);
    badge(r, who, parts, cut);
    belt(r, uniform, parts, cut);
    collar(r, uniform, parts, cut);
    return;
  }
  tails(r, who, parts, cut);
  bodice(r, who, parts, cut);
  belt(r, who, parts, cut);
  collar(r, who, parts, cut);
  backpack(r, parts.chest, who, cut.d);
}
