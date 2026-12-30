import { knots } from '../rendering/knots.js';
import { smooth, mix } from '../rendering/meshes.js';
import { both, TEXTILE, LEATHER, SKIN, GOLD } from '../rendering/geometry.js';
import { blend, forward, hinge, outline, spot, rings } from './surface.js';
import { placed } from './styling.js';
import { backpack, beltPouch, satchel } from './gear.js';

const buckleRim = knots`
  -1 .43, -1 .9, -.91 1,
  -.5 1, .47 1, .91 1,
  1 .89, 1 -.12, 1 -.89,
  .87 -1, .39 -1, -.54 -1,
  -.88 -1, -1 -.89, -1 -.2,
  -1 .5
`;

function buckle(r, b, y, z, w) {
  const rim = buckleRim.map(([u, v]) => [u * w, y + v * 19, z - 3 * u * u, 8, 7]);
  r.stroke(b, 0xe4a243, GOLD, rim, forward, undefined, 8, 3, 0.559);
  r.stroke(b, 0xfac871, GOLD, [
    [-w, y, z - 1, 6], [-w * 0.5, y, z + 3, 6], [4, y, z + 3, 5.7], [9, y, z + 2, 2],
  ], forward, undefined, 8, 2, 0.608);
}

function neck(r, who, { chest, head }) {
  const size = who.spread * 0.431;
  const y = who.shoulder;
  const end = who.eyeY - 49;
  const tilt = hinge(chest, head, who.neck - 56, end, 0.76);
  // The last two sections follow the chin.
  r.loft(chest, who.skin, SKIN, knots`
    -57 1.27 1.19 9 .848 .91, 27 1.31 1.29 7 .907 .949,
    93 1 .932 12 .873 1, -31 1.16 1.13 .63 .936 .943, 0 1.126 1.17 .84 .873 .683
  `.map(([h, a, b, z, n, k], i) => [
    (i < 3 ? y : end) + h, a * size, b * size, i < 3 ? z : who.faceZ * z, 0, n, k,
  ]), (p) => {
    p[4] = tilt(p[1]);
    return p;
  }, 20);
}

// Join the two upper trouser legs under the belt. The hem of a shirt
// sits in the waistband and is free to turn with the shoulders.
function breeches(r, who, hips) {
  const { leg: f, stance, hip: h } = who;
  const w = stance + 64 * f;
  r.loft(hips, who.trouser, TEXTILE, [
    [h - 69, 14 * f, 37 * f, -14, 0, 0.779, 0.71],
    ...rings(knots`
      -61 .562 74 .841 -14 .767, -42 .91 106 .938 -9 .764,
      2 1.031 127 1 -7 .795, 31 1 119 .962 -3 .795,
      57 .85 107 .871 -1 .81
    `, 0, h, 0, w, 1, f),
  ], (p, u, v) => {
    p[1] += u * u * 22 + 4 * v;
    return p;
  });
}

const panels = {
  tower: [59, 26, 1, 14],
  news: [34],
  june: [99, 48, 12, 26, 0xe9a44a],
  drill: [76, 29, -17, 18, 0xb6b945],
  moss: [33],
  works: [24],
  mine: [22],
  kit: [12],
};

// Use one pattern for all fitted layers. Every seam, shoulder strap and
// panel follows the same blend across the waist when the spine turns.
export function outfit(r, who, parts) {
  const { chest, hips, flap, drape } = parts;
  const { hip, shoulder, spread: w, coat, scarf, shirt, shoe, trouser, id: build,
    dress, role, pattern = build, apron: bib = who.hide } = who;
  r.cut('base');
  breeches(r, who, hips);
  neck(r, who, parts);

  const y = hip + 44;
  const stocky = build === 'mine' || build === 'works' || build === 'moss';
  const d = w * (stocky ? 0.843 : 0.826);
  const a = w * (stocky ? 0.965 : 0.913);
  const rows = [
    ...rings(knots`
      -19 .93 .897 .71 -4 .752, 8 1.042 .996 .807 -3 .752,
      44 1 .947 .865 0 .736, 71 1.037 1.026 .932 0 .742,
      84 1.019 .992 .973 1 .761
    `, 0, hip, 0, a, 1, d),
    ...rings(knots`
      -78 1.097 1.071 1.045 4 .784, -23 1.124 1.031 1.03 3 .801,
      17 1.092 .936 .962 0 .817, 42 .915 .797 .888 0 .869,
      58 .635 .625 .783 0 .915
    `, 0, shoulder, 0, w, 1, d),
    [shoulder + 60, 4, 3, 0, 0, 0.921, 0.64],
  ];
  const tilt = hinge(hips, chest, y + 14, y + 96);
  const { fit, sectionAt } = outline(rows, 0.001);
  function bind(p) {
    p[4] = tilt(p[1]);
    return p;
  }
  r.loft(chest, coat, TEXTILE, rows, (p, u, v, t) => {
    const sideSeam = smooth(0.836, 0.981, Math.abs(u));
    p[3] *= 1 - 0.133 * sideSeam - 0.114 * spot(u - 0.682, v - 0.823, 0.132, 0.31);
    bind(p);
    p[1] += 7 * u * Math.sin(13 * t) * smooth(0.226, 0.673, t);
    return p;
  });

  if (dress) return streetClothes();
  r.cut(role === 'tower' && who.variant % 3 === 1 ? 'bow' : role);
  tails();
  if (role === 'tower') return officeCollar();
  if (role === 'news') {
    messenger(shoulder - 67);
    ribbon(shoe);
    return workCollar();
  }
  bodice();
  if (role) badge();
  belt(pattern);
  collar();
  if (!role) backpack(r, chest, who, d);

  // Strap endpoints are measured from the waist and shoulder.
  function strap(color, finish, side, rows, width, [from, low, to, high], lift, shade) {
    r.patch(chest, color, finish, 6, rows, (u, t) => {
      const h = mix(y + low, shoulder + high, t);
      const x = w * mix(from, to, t) + (u - 0.5) * width;
      return [x, h, fit(x, h, side) + side * lift(u, t), shade(u), tilt(h)];
    }, false, side < 0);
  }

  function stud(c, x, h, lift, size, depth = fit(x, h)) {
    const shape = rings(knots`
      -1 .1 .1, -.8 .76 .71, -.36 1 1,
      .34 1 1, .83 .782 .731, 1 .1 .1
    `, x, h, depth + lift, size, size, size * 0.48);
    r.loft(chest, c, GOLD, shape, null, 10, 1);
  }

  // The lower panels pull forward independently with each knee. A notch
  // opens between the two points of June's coat without splitting the belt.
  function tails(id = pattern, colour = coat) {
    const front = id === 'works' || id === 'mine';
    const [length, split = 0, slope = 4, ease = 7, trim] = panels[role] ?? panels[id];
    const flare = split ? 1.307 : 1.155;
    const bottom = hip - length;
    const rows = [
      ...knots`
        7 .137 1.049 .741 .494, 0 .05 1.177 .731 .792,
        4 0 1.212 .731 .984, 15 .017 1.195 .735 1.022
      `.map(([h, inset, depth, n, k]) => [bottom + h, w * (flare - inset), d * depth, 0, 0, n, k]),
      [mix(bottom + 15, y, 0.573), mix(w * flare, a, 0.55), d * 1.104, -2, 0, 0.746, 0.951],
      ...rings(knots`-11 1.045 1.006 .86 -1 .737, 5 .985 .957 .76 0 .738`, 0, y, 0, a, 1, d),
    ];
    const fall = (p, u, v, t, angle) => {
      const f = 1 - smooth(0.29, 0.91, t);
      const notch = !split ? 0 : id === 'drill'
        ? spot(u - 0.691, v - 0.755, 0.206, 0.475)
        : spot(u + 0.067, v - 1, 0.187, 0.52);
      const pleat = Math.sin(angle * 5 - 0.374);
      p[1] += f * (split * notch + slope * u - 6 * pleat);
      p[0] += 7 * u * pleat * f;
      p[2] += (5 * pleat + ease) * v * f;
      if (front) p[2] -= (1 - smooth(0.325, 0.988, t)) * 47 * smooth(0.245, 0.798, v);
      p[3] *= 1 - f * (notch * 0.29 + pleat * 0.053);
      const pull = smooth(y - 17, bottom + 16, p[1]) * (front ? 1 - smooth(0.02, 0.384, v) : 1);
      p[4] = blend(
        hips, flap, pull, drape[u > 0 ? 1 : 0],
        smooth(-0.05, 0.834, v) * smooth(0.001, 0.427, Math.abs(u)),
      );
      return p;
    };
    r.loft(hips, colour, TEXTILE, rows, fall, 32);
    if (trim) {
      r.loft(hips, trim, TEXTILE, [rows[2], rows[3]], (p, u, v, t, angle) => {
        p[0] += 1.7 * u;
        p[2] += 1.7 * v;
        return fall(p, u, v, 0.322 + 0.141 * t, angle);
      }, 32);
    }
    if (!front) return;
    // A leather mill apron and a separate, longer linen bakery apron.
    const oven = id === 'works';
    const edge = hip - (oven ? 139 : 101);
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
        blend(hips, drape[0], pull, drape[1], smooth(-0.513, 0.513, k)),
      ];
    }
    const material = oven ? TEXTILE : LEATHER;
    r.patch(hips, bib, material, 22, 10, (u, t) => apron(u, t));
    r.patch(hips, bib, material, 22, 2, (u, t) => {
      const p = apron(u, 0, -6 * t);
      p[1] -= 2 * Math.sin(Math.PI * t);
      p[3] *= 0.785;
      return p;
    }, false, true);
    // Turn the raw edges under along the sides and into the bottom hem.
    for (const side of both) {
      r.patch(hips, bib, material, 2, 10, (u, t) => {
        const p = apron(side > 0 ? 1 : 0, t, -6 * u);
        p[0] += side * 2 * Math.sin(Math.PI * u);
        p[3] *= 0.87;
        return p;
      }, false, side < 0);
    }
    if (oven) r.patch(hips, who.band, TEXTILE, 22, 2, (u, t) => apron(u, 0.068 + 0.047 * t, 2.4));
  }

  // Lay a piece of cloth over the curved front of the jacket. The profile
  // is given in fractions of the person's shoulder width.
  function chestPiece(color, finish, shape, offset = 7) {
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

  function bodice(id = pattern, cloth = bib) {
    const point = (x, h, lift, width, depth = width) => [x, h, fit(x, h) + lift, width, depth];
    const oven = id === 'works',
      miller = id === 'mine';
    if (oven || miller) {
      const finish = oven ? TEXTILE : LEATHER;
      const top = shoulder - (oven ? 66 : 52);
      chestPiece(cloth, finish, (u, t) => {
        const k = u * 2 - 1;
        return [k * mix(0.766, 0.585, t), mix(y, top + 6 * k * k, t)];
      });
      // The straps return across the back to opposite sides of the belt.
      for (const s of both) {
        const x = s * w * 0.467;
        const z = fit(x, top);
        r.stroke(chest, cloth, finish, [
          [x, top - 16, z + 9, 14, 6],
          [x, top + 6, z + 9, 15, 8],
          point(s * w * 0.591, shoulder - 32, 12, 15, 7),
          point(s * w * 0.641, shoulder + 10, 9, 14, 7),
          point(s * w * 0.626, shoulder + 42, 4, 13, 6),
          [s * w * 0.592, shoulder + 49, 3, 12, 4],
        ], forward, undefined, 10, 3, 0.481);
        stud(0xe89f39, x, top - 7, 16, 8.7, z);
        strap(cloth, finish, -1, 16, 31, [-0.733 * s, 0, 0.595 * s, 49],
          () => s > 0 ? 8 : 5, u => 0.948 - 0.157 * Math.abs(u * 2 - 1) ** 3);
      }
      if (miller && (!role || role === 'factory')) {
        // A little barley stamp in the leather, directly above the buckle.
        const ear = (x, h, width, depth) => point(x, y + h + 25, 13, width, depth);
        const stamp = (rows) => r.stroke(chest, 0xe3a352, TEXTILE, rows, undefined, bind, 6, 2);
        stamp([ear(-21, 36, 1.5), ear(17, 75, 2)]);
        for (let i = 0; i < 3; i++) {
          const x = -13 + 9 * i, h = 45 + 9 * i;
          for (const s of both) {
            stamp([
              ear(x, h, 1),
              ear(x + 7 + s * 7, h + 7 - s * 7, 4, 2),
              ear(x + 11 + s * 11, h + 12 - s * 11, 0.5, 1),
            ]);
          }
        }
      }
      return;
    }
    if (id === 'june' || id === 'drill') {
      const lapel = id === 'june';
      const tunic = lapel ? 0x4469b1 : 0xffe8ad;
      chestPiece(tunic, TEXTILE, (u, t) => {
        const spread = mix(0.048, 0.467, t);
        const left = lapel ? mix(-0.398, -0.802, t) : -spread;
        const right = lapel ? mix(-0.339, 0.645, t) : spread;
        const base = lapel ? y : y + 81;
        return [mix(left, right, u), mix(base, shoulder + 18, t)];
      });
      if (lapel) {
        const seam = (h, x) => point(x * w, h, 10, 6, 4);
        r.stroke(chest, 0xe7a344, TEXTILE, [
          seam(y, -0.339), seam(y + 53, -0.119), seam(shoulder - 41, 0.353), seam(shoulder + 16, 0.658),
        ], forward, bind, 8, 4);
      }
    }
    if (id === 'drill') {
      // One shoulder sling ends at the harvest bag, below the clasp of
      // the hood. Fit both edges to the coat across the rib cage.
      strap(0x7b4529, LEATHER, 1, 18, 34, [-0.779, 4, 0.687, 22],
        u => 12 + 5 * Math.sin(Math.PI * u), u => 0.77 + 0.286 * Math.sin(Math.PI * u));
    } else {
      for (const s of both) {
        const strapWidth = id === 'kit' ? 14 : 16;
        const x = s * w * 0.713;
        const start = y + 23;
        const cross = shoulder - 58;
        r.stroke(chest, shoe, LEATHER, [
          point(s * w * 0.924, start, -1, strapWidth, 6),
          point(s * w * 0.819, y + 51, 5, strapWidth, 8),
          point(x, cross, 8, strapWidth, 8),
          point(x * 0.977, shoulder + 8, 5, strapWidth, 8),
          [x, shoulder + 53, 22, strapWidth, 8],
          [x, shoulder + 45, -58, strapWidth, 8],
          [x, shoulder - 18, -d - 26, strapWidth, 8],
        ], forward, (p, u) => {
          p[3] = 1.047 - 0.193 * u ** 4;
          return bind(p);
        }, 12, 4, 0.573);
        if (id === 'moss' || id === 'kit') {
          const h = shoulder - 88;
          stud(0xdf9d46, s * w * 0.759, h, 14, 8);
        }
      }
    }
  }

  function belt(id) {
    const baking = id === 'works';
    const h = baking ? 19 : 24;
    const width = a + 13,
      depth = d + 12;
    const waist = rings(knots`
      -1 .913 .913 .632, -.976 .978 .978 .74, -.804 1 1 .902,
      .671 1 1 1, .903 .994 .994 1.086, 1 .951 .951 .873, 1 .895 .895 .602
    `, 0, y, 1, width, h, depth, 0.716);
    r.loft(hips, baking ? scarf : 0x623224, baking ? TEXTILE : LEATHER, waist, (p, u) => {
      p[1] += u * 7 + 2 * u * u;
      return p;
    });
    if (!baking) {
      buckle(r, hips, y, depth + 4, Math.min(a * 0.272, 31));
      const side = id === 'june' ? 1 : -1;
      const size = id === 'mine' || id === 'drill' ? 1.16 : id === 'kit' ? 0.811 : 0.95;
      const anchor = r.bone('Purse', hips, side * width * 0.779, y, depth * 0.762);
      beltPouch(r, anchor, who, side, y, depth, size);
      if (id === 'drill') {
        // A fresh cutting tucked through the strap of the picking bag.
        const dx = -width * 0.845;
        for (const s of both)
          r.stroke(anchor, s > 0 ? 0x87a934 : 0x567936, TEXTILE, [
            [dx, y + 1, depth * 0.923, 2, 2],
            [dx + 14 * s, y + 22, depth * 0.935, 11, 4],
            [dx + s * 24, y + 33 + (s > 0 ? 7 : 0), depth * 0.967, 1, 1],
          ], forward, undefined, 9);
      }
    } else {
      const tie = r.bone('Sash', hips, -width * 0.817, y, depth * 0.712);
      for (const s of both) {
        r.stroke(tie, 0xf8d697, TEXTILE, [
          [-width * 0.775, y + 14, depth * 0.663, 14, 8],
          [-width * 0.897, y - 22, depth * 0.733, 25, 9],
          [-width * 0.979 + 8 * s, y - 67, depth * 0.828 + s * 12, 23, 7],
          [-width * 0.983 + 14 * s, y - 97 + 18 * s, depth * 0.887 + s * 16, 19, 6],
        ], forward, undefined, 10, 3, 0.58);
      }
    }
  }

  // The miller's scarf and the baker's knotted neckerchief leave
  // the bib and the work straps visible from above.
  function workCollar(mill = false) {
    const y = shoulder;
    r.loft(chest, scarf, TEXTILE, rings(knots`
      -32 .345 .907 .714, -24 .612 1.046 .967, 16 .747 1.029 1.042,
      62 .671 .901 1, 88 .417 .545 .869
    `, 0, y, 12, w, 1, d, 0.798), (p, u, v, t) => {
      p[1] += u * u * 26 - 7 * v + 11 * u * (1 - t);
      return p;
    });
    if (mill) {
      stud(0xe9b65d, 0, y - 37, 23, 11, d);
    } else {
      for (const s of both) {
        r.stroke(chest, scarf, TEXTILE, [
          [0, y - 26, d + 22, 9, 7], [s * 14, y - 43, d + 29, 16, 7],
          [s * 27, y - 67 - 11 * s, d + 35, 13, 6], [s * 28, y - 72 - 11 * s, d + 34, 1, 1],
        ], forward, undefined, 10, 3, 0.637);
      }
      const knot = rings(knots`-15 1, -11 17, 6 20, 15 12, 16 1`, 0, y - 25, d + 27, 1, 1, 0.814, 0.618);
      r.loft(chest, scarf, TEXTILE, knot, null, 10);
    }
  }

  // Cut the cowl higher over the chest than the nape. Separate sections
  // give the orchard hood and felt wraps their own weight and angle.
  // The loose ends hang behind the travel packs.
  function collar(id = pattern, cloth = scarf) {
    const y = shoulder;
    if (id === 'mine' || id === 'works') return workCollar(id === 'mine');
    const hood = id === 'drill';
    const [width, depth, drop, slant] = {
      june: [1.211, 1.262, 45, 18],
      kit: [1.019, 1.193, 28, -23],
      moss: [1.073, 1.172, 25, 28],
      drill: [1.132, 1.097, 18, -19],
    }[id];
    const rows = hood
      ? knots`
        6 .666 .761 .62, -5 .895 .942 .779, -1 .99 1.021 .987,
        26 1 1.046 1.033, 54 .977 .989 1.042, 74 .937 .956 .963,
        92 .668 .743 .838, 86 .371 .46 .707
      `
      : knots`
        11 .691 .743 .644, -9 .903 .923 .756, -6 .969 .99 .973,
        9 1 1 1.014, 27 .961 .971 .917, 31 .944 .95 .812,
        38 .986 1.022 1.013, 52 .971 1.014 1.052, 81 .862 .941 .987,
        91 .651 .718 .826, 87 .331 .426 .653
      `;
    r.loft(
      chest,
      cloth,
      TEXTILE,
      rings(rows, 0, y, 8, w * width, 1, d * depth, 0.765),
      (p, u, v, t) => {
        const front = Math.max(v, 0);
        p[1] -= drop * front ** 2 * (1 - 0.687 * t) + u * slant * (1 - 1.638 * t);
        p[2] += front * (7 - 5 * t) + 7 * u * v;
        p[3] *= 0.953 + 0.067 * v + 0.056 * u;
        if (hood) {
          p[1] -= 121 * Math.max(-v, 0) ** 2 * (1 - t);
          p[2] -= 34 * Math.max(-v, 0) ** 2;
        }
        return p;
      },
      28,
    );
    if (hood) {
      const x = w * 0.448,
        h = y - 16;
      stud(0xf4c667, x, h, 23, 14);
      stud(0xad5236, x, h, 27, 9);
    }
    if (id === 'moss') {
      r.stroke(chest, cloth, TEXTILE, knots`
        .637 21 .869 19 11, .667 -32 .991 33 14, .604 -105 1.167 28 11,
        .71 -141 1.092 26 9, .745 -146 1.078 1 1
      `.map(([x, h, z, a, b]) => [w * x, y + h, d * z, a, b]), forward, (p, u, v, t) => {
        p[3] = 1 - 0.131 * u - 0.163 * smooth(0.71, 0.941, t);
        p[1] += 9 * u;
        return p;
      }, 12, 3, 0.533);
    }
    if (id !== 'kit' && id !== 'june') return;
    const b = r.bone('Scarf', chest, -w * 0.917, y + 17, -d * 0.871);
    const tail = id === 'june' ? 1.28 : 1;
    // Two unequal ends behind the collar, free of the shoulder and pack.
    for (const k of both) {
      r.stroke(b, cloth, TEXTILE, [
        [-w * 0.846, y + 32, -d * 0.651, 25, 18],
        [-w * 1.136, y + 9, -d * 1.143, 32, 14],
        [-(w * 1.193 + 15 * k), y - 53 * tail, -d * 1.451, 29, 11],
        [-(w * 1.191 + 32 * k), y - (124 + 28 * k) * tail, -d * 1.933, 22, 8],
        [-(w * 1.177 + 43 * k), y - (135 + 29 * k) * tail, -d * 2.031, 2, 3],
      ], [0, 0, -1], (p, u, v, t) => {
        p[3] = 0.91 + 0.104 * k - 0.119 * u * u + 0.021 * v;
        p[1] += 13 * u * t;
        return p;
      }, 12, 3, 0.59);
    }
  }

  // A continuous, fitted shirtfront and notched lapels. Align all four
  // layers with the jacket's moving waist instead of overlapping the sash.
  function officeCollar() {
    const top = shoulder + 32;
    const base = y + 61,
      white = 0xfff1d9;
    // A panel starts at the waist or the collar. A single width gives
    // a centred strip. Pairs of edges can be mirrored for the left lapel.
    function panel(colour, lift, rows, s = 1, waist = 0) {
      rows = rows.map(([h, a, b], i) => [
        (i < waist ? base : top) + h,
        b == null ? -a : s < 0 ? -b : a,
        b == null ? a : s < 0 ? -a : b,
      ]);
      r.patch(chest, colour, TEXTILE, 9, (rows.length - 1) * 3, (u, t) => {
        const k = t * (rows.length - 1),
          i = Math.min(rows.length - 2, Math.floor(k));
        const at = (j) => mix(rows[i][j], rows[i + 1][j], k - i);
        const h = at(0), x = w * mix(at(1), at(2), u);
        const curve = Math.sin(u * Math.PI);
        return [x, h, fit(x, h) + lift + 2 * curve, 0.945 + 0.08 * curve, tilt(h)];
      });
    }
    panel(white, 7, knots`0 .095, -45 .449, 0 .5`, 1, 1);
    if (who.variant % 3 === 1) {
      for (const s of both) {
        const z = fit(s * 18, top - 43) + 23;
        r.loft(chest, scarf, TEXTILE, knots`
          -19 2, -13 12, 0 20, 13 12, 19 2
        `.map(([v, a]) => [top - 43 + v, a, a * 0.55, z, s * (37 - a)]), null, 12);
      }
      panel(scarf, 33, knots`-53 .09, -43 .116, -32 .09`);
    } else {
      panel(scarf, 13, knots`-9 .031, 23 .162, -50 .095, -39 .16, -23 .136`, 1, 2);
    }
    for (const s of both) {
      panel(white, 15, knots`-56 .298 .32, -23 .058 .497, 1 .18 .423`, s);
      panel(shirt, 18, knots`
        -11 .021 .049, -72 .3 .638, -58 .34 .503,
        -52 .355 .696, -8 .443 .595, 8 .488 .536
      `, s, 1);
    }
    panel(white, 9, knots`-101 .603 .886, -92 .621 .862, -91 .674 .799`);
    for (const h of [y + 8, y + 40]) button(0xd6a353, 0, h, true);
  }

  // Small sewn marks follow the apron over the ribcage. Each badge fits
  // between the turning straps on the narrowest shirt.
  function badge() {
    const ink = (c, x, h, wide, high, offset = 16, lean = 0) => {
      r.loft(chest, c, TEXTILE, knots`
        -1 .05, -.74 .75, 0 1, .74 .75, 1 .05
      `.map(([a, w]) => [y + 64 + h + a * high, wide * w, 3 * w, offset, x + lean * a]), (p) => {
        p[2] += fit(p[0], p[1]);
        return bind(p);
      }, 10, 1);
    };
    if (role === 'market' || role === 'press') {
      const fruit = role === 'market' ? 0xe74a28 : 0xffc11c;
      ink(0xfff6c4, 0, 0, 27, 24);
      ink(fruit, 0, 0, 21, 20, 20, role === 'press' ? 10 : 0);
      ink(0x9bc342, 15, 22, 9, 10, 20, 9);
      ink(0xffeda7, -8, 4, 4, 8, 24, 3);
    } else if (role === 'coffee') {
      ink(0xffe6aa, 22, 3, 11, 10);
      ink(bib, 23, 3, 6, 6, 20);
      ink(0xffebbf, 0, 1, 23, 16, 21);
      ink(0xffeabe, 0, -15, 29, 4);
      for (const s of both) ink(0xffdb9b, s * 7, 23, 3, 9, 17, 3);
    } else if (role === 'pizza') {
      for (const s of both) for (const dy of [-13, 11]) ink(who.band, s * 28, dy, 5, 5);
    }
  }

  // Fit the pleats to the moving folds over each leg. Use one continuous
  // circular hem so the skirt stays closed when a walker changes direction.
  function skirt() {
    const long = dress === 'meadow',
      buttons = dress === 'raincoat';
    const edge = hip - (long ? 159 : buttons ? 109 : 133);
    const spread = long ? 1.65 : buttons ? 1.51 : 1.56;
    const hem = (u, t, trim = 0) => {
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
        blend(hips, flap, flare, drape[x > 0 ? 1 : 0], smooth(-0.43, 0.95, z) * smooth(0.02, 0.48, Math.abs(x))),
      ];
    };
    r.patch(hips, coat, TEXTILE, 48, 12, (u, t) => hem(u, t), true);
    const edgeColor = long ? 0xffe7af : buttons ? 0xffd258 : 0xf98f61;
    r.patch(hips, edgeColor, TEXTILE, 48, 2, (u, t) => hem(u, t * 0.075 + 0.04, 2), true);
    r.patch(hips, edgeColor, TEXTILE, 48, 2, (u, t) => {
      const p = hem(u, 0, 8 * (t - 1));
      p[1] -= Math.sin(t * Math.PI) * 3;
      return p;
    }, true);
  }

  // A flat waist ribbon, bound to the hips at the jacket seam.
  function ribbon(color) {
    const row = rings(knots`-15 .987, -11 1, 10 1, 15 .99`, 0, y, 0, a + 12, 1, d + 16, 0.74);
    r.loft(hips, color, TEXTILE, row, null, 28, 1);
  }
  function button(c, x, h, flat = false) {
    const shape = flat ? knots`-8 1, -5 8, 5 8, 8 1` : knots`-9 1, -7 8, 0 10, 7 8, 9 1`;
    const z = fit(x, h) + (flat ? 10 : 12);
    r.loft(chest, c, GOLD, rings(shape, x, h, z, 1, 1, flat ? 0.55 : 0.68), bind, 10, 1);
  }
  function rowOfButtons(top, c = 0xffbf52, x = 0) {
    for (let i = 1; i <= 3; i++) button(c, x, mix(y + 13, top, i / 3));
  }
  function messenger(top) {
    rowOfButtons(top);
    satchel(r, chest, who, d, y, strap);
  }
  function streetClothes() {
    if (['meadow', 'raincoat', 'petal'].includes(dress)) skirt();
    else if (dress !== 'dungarees') tails('moss');
    if (dress === 'meadow' || dress === 'petal') {
      const accent = dress === 'petal' ? scarf : 0xffe3a6;
      // A scalloped yoke and a bow at the waist.
      chestPiece(shirt, TEXTILE, (u, t) => {
        const x = (2 * u - 1) * 0.69;
        return [x, mix(shoulder - 64 + 47 * Math.abs(x) + 7 * Math.cos(u * Math.PI * 4), shoulder + 33, t)];
      });
      ribbon(accent);
      const z = fit(0, shoulder - 39);
      for (const s of both) {
        r.stroke(chest, accent, TEXTILE, placed(knots`
          0 -39 14 5 6, 24 -34 18 19 10, 42 -30 14 23 10, 49 -29 10 5 4
        `, s, 0, shoulder, z));
      }
      stud(0xdf8a38, 0, shoulder - 39, 24, 14, z);
      rowOfButtons(shoulder - 81, accent);
    } else if (dress === 'raincoat') {
      collar('drill', 0xeb8d23);
      for (const s of both) rowOfButtons(shoulder - 64, scarf, w * s * 0.33);
    } else if (dress === 'dungarees') {
      bodice('works', trouser);
      tails('moss', trouser);
      ribbon(trouser);
      chestPiece(
        0x4e7391,
        TEXTILE,
        (u, t) => [(2 * u - 1) * 0.39, mix(y + 27 + 11 * Math.abs(u * 2 - 1), y + 94, t)],
        13,
      );
      stud(0xffbc29, 0, y + 76, 21, 11);
    } else if (dress === 'mariner') {
      // Broad navy bands go all the way around the jersey.
      for (let j = 0; j < 3; j++) {
        const y0 = y + 7 + j * 49;
        r.loft(chest, shirt, TEXTILE, [y0, y0 + 11, y0 + 23].map((h) => {
          const [a, b, z, e] = sectionAt(h);
          return [h, a + 3, b + 3, z, 0, e];
        }), (p, u) => {
          bind(p);
          p[1] += u * 4;
          return p;
        }, 24, 1);
      }
      workCollar();
      ribbon(trouser);
    } else {
      messenger(shoulder - 53);
      collar('moss');
      ribbon(shoe);
    }
  }
}
