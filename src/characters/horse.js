import { knots } from '../rendering/knots.js';
import { TAU, mix, smooth, power } from '../rendering/meshes.js';
import { both, HAIR, LEATHER, TEXTILE, GOLD, cream, trim } from '../rendering/geometry.js';
import { rig, jointAt, byHeight, contour, outline, section, spline, rings } from './surface.js';
import { placed, mirror } from './styling.js';
import { actorDetail } from './movement.js';

const coat = 0xc66435, mane = 0x44202a, ink = 0x24131c;
const stride = 1.05;
const hip = 824,
  ankle = 120;

// The coach anchors the shaft pin and rein to these clasp centres.
export const collar = [354, 852, 344],
  girth = [341, 968, 11];

// Sections run from dock to breast along +Z.
const barrel = knots`
  -680 .1 .1 843 0 .66 .79, -673 121 129 843 0 .6 .85, -641 222 207 850 0 .57 .91,
  -611 258 240 851 0 .56 .95, -568 284 265 851 0 .56 .99, -506 299 280 852 0 .56 1.02,
  -430 305 285 853 0 .57 1.03, -253 292 264 849 0 .58 .99, -100 283 270 824 0 .59 .96,
  131 295 292 822 0 .56 1, 238 304 294 834 0 .58 1
`;

function trunk(r, body, neck) {
  // Tilt each ring between the crest and the underside of the throat.
  const rows = barrel.slice(0, -1).map(([z, w, h, y, , n, k]) => [w, z, y + h, z, y - h, n, k]);
  rows.push(...knots`
    304 172 1126 350 529 .57 1, 309 188 1139 523 575 .57 1.02,
    301 203 1164 624 679 .56 1.03, 283 226 1195 661 808 .54 1.03,
    254 256 1231 676 954 .53 1.025, 219 291 1287 682 1089 .54 1.02,
    178 353 1381 692 1214 .555 1.025, 157 422 1475 723 1327 .57 .995,
    132 487 1530 755 1427 .62 .87, 78 547 1554 702 1493 .63 .76,
    1 632 1540 634 1538 .65 .71
  `);
  r.patch(body, coat, 0, 32, rows.length - 1, (u, _v, _i, j) => {
    const [w, top, high, bottom, low, n, k] = rows[j];
    const up = power(Math.cos(TAU * u), n), across = power(Math.sin(TAU * u), n);
    const f = 0.5 + 0.5 * up;
    const y = mix(low, high, f), z = mix(bottom, top, f);
    const shade = k * (0.941 + 0.101 * up * Math.min(w / 168, 1));
    return [w * across, y, z, shade, jointAt(body, neck, 916, 1217, y, smooth(150, 296, z))];
  }, true, true);
}

// One skin spans the knee and pastern. The hock folds backwards.
function leg(r, body, side, front) {
  const fore = front === 1, x = side * 172, z = fore ? 388 : -410;
  const knee = fore ? 458 : 444;
  const thigh = r.bone(fore ? 'Shoulder' : 'Haunch', body, x, hip, z);
  const shin = r.bone(fore ? 'Knee' : 'Hock', thigh, x, knee, z);
  const foot = r.bone('Hoof', shin, x, ankle, z);
  const weights = byHeight((h) => {
    if (h < 242) return jointAt(foot, shin, 84, 178, h);
    if (h < 555) return jointAt(shin, thigh, knee - 71, knee + 67, h);
    return jointAt(thigh, body, 604, 830, h);
  });
  const sock = fore ? 0 : -16;
  const width = fore ? 110 : 130, depth = fore ? 145 : 180;
  const rows = rings([
    ...knots`
      74 66 68 .69 2, 124 83 85 .85 0, 162 82 81 1 -3,
      222 71 71 1.04 -3, 259 68 66 1.03 -2, 266 68 66 1.03 -2
    `,
    [361, 72, 71, 0.94, sock],
    [knee - 23, 81, 84, 0.95, fore ? 3 : -26],
    [knee + 18, 87, 90, 0.99, fore ? 4 : -27],
    [538, 93, 104, 1, fore ? -4 : 1],
    [635, width, depth - 6, 0.99, fore ? -12 : 18],
    [744, width + 7, depth - 10, 0.97],
    [867, fore ? 102 : 103, depth - 50, 0.97, -8],
    [932, 70, 95, 0.9], [981, 1, 2, 0.85],
  ], x, 0, z, 1, 1, 1, 0.57);
  r.loft(thigh, coat, 0, rows, (p, u, v) => {
    const h = p[1];
    p[4] = weights(h);
    // Roll the top of the leg in beneath the barrel.
    p[0] -= side * (fore ? 43 : 58) * smooth(490, 724, h);
    if (h < 350) p[1] += smooth(150, 230, h) * (sock + v * 6 + u * side * 4);
    if (h < 263) return [...p, 1.23 * p[3], 2.26 * p[3], 3.44 * p[3]];
    p[3] *= 0.71 + 0.29 * smooth(272, 610, h);
    return p;
  }, 16, 1);
  const hoof = rings(knots`
    0 .1 .1 .55 23, 1 91 106 .67 23, 11 103 120 .81 23, 32 103 120 .97 22,
    104 91 97 1.14 9, 126 85 89 1 3, 132 66 69 .77 1
  `, x, 0, z, 1, 1, 1, 0.5);
  r.loft(foot, 0x392330, LEATHER, hoof, null, 16, 1);
  // A planted hoof travels back exactly as far as the horse moves forward.
  const a = (hip - knee) / 1000,
    b = (knee - ankle) / 1000;
  return (phase, moving, y) => {
    const u = (phase + (side === front ? 0.5 : 0)) % 1;
    const lift = Math.max(0, Math.sin(TAU * (u - 0.5)));
    const sweep = u < 0.5 ? 0.25 - u : 0.5 * smooth(0.5, 1, u) - 0.25;
    const dz = mix(side * 0.052 + front * 0.008, stride * sweep, moving);
    const dy = y - ankle / 1000 - 0.146 * lift * moving;
    // Stop just shy of full extension to keep acos defined.
    const d = Math.min(a + b - 0.00001, Math.hypot(dz, dy));
    const bend = Math.acos((a * a + d * d - b * b) / (2 * a * d));
    const angle = -Math.atan2(dz, dy) - front * bend;
    const fold = front * (bend + Math.asin((a / b) * Math.sin(bend)));
    r.bones[thigh].rotation.x = angle;
    r.bones[shin].rotation.x = fold;
    r.bones[foot].rotation.x = -angle - fold + moving * lift * 0.36;
  };
}

// Head space measures d down the face and h above its centre line.
const brow = knots`
  -196 2 2 -3 0 .6 .83, -182 132 121 -4 0 .58 .88, -126 209 210 -9 0 .57 .98,
  -48 239 238 -11 0 .55 1, 63 245 241 -16 0 .56 1.05, 166 234 229 -15 0 .54 1.06,
  238 205 193 -3 0 .54 1.03, 336 175 158 11 0 .55 1.02, 409 174 145 14 0 .56 .97,
  414 175 146 14 0 .56 .99, 454 187 155 12 0 .57 1.04, 538 188 152 8 0 .56 1.01,
  591 169 135 9 0 .55 .97, 614 126 99 12 0 .59 .95, 622 .1 .1 10 0 .64 .94
`;
const slope = 0.51,
  sn = Math.sin(slope),
  cs = Math.cos(slope);
function face([x, d, h, k]) {
  return [x, 1450 + cs * h - sn * d, 705 + sn * h + cs * d, k];
}
const { fit: bridge, sectionAt } = outline(brow);
function cheek(d, h) {
  const [w, a, c, n] = sectionAt(d);
  return w * contour((h - c) / a, n);
}
function headShape(r, head) {
  r.loft(head, coat, 0, brow, (p) => {
    const k = p[3] * (0.95 + (0.095 * p[2]) / 211);
    p[3] = k;
    const q = face(p);
    return p[1] > 412 ? [...q, head, k * 1.28, k * 2.1, k * 2.62] : q;
  }, 32, 2, true);
  // A flat blaze tapers down the bridge and meets the cream muzzle.
  const blaze = knots`17 2, 77 63, 143 72, 214 56, 302 37, 368 35, 420 51`;
  r.patch(head, cream, 0, 4, 12, (u, v) => {
    const [d, w] = spline(blaze, v * (blaze.length - 1));
    const x = (2 * u - 1) * w + 7 * Math.sin(6 * v);
    return face([x, d, bridge(x, d) + 3]);
  }, false, true);

  // Scaling about eye level closes both lids with one bone.
  const [, eyeY, eyeZ] = face([0, 220, 94]);
  const eyes = r.bone('Blink', head, 0, eyeY, eyeZ);
  const lids = r.bones[eyes].scale;
  const eye = mirror(knots`-61 .1 .1, -56 15 6, -46 23 9, -36 25 10`);
  const nostril = mirror(knots`-26 .1 .1, -19 19 6`, [0, 26, 9]);
  const ear = knots`
    -49 36 52 632 140 .62 .68, 7 62 63 626 156 .61 .87, 96 63 49 619 181 .57 1.09,
    174 39 30 623 203 .6 1.09, 201 21 18 631 210 .64 1, 210 1 1 634 211 .64 .93
  `;
  const ears = both.map((s) => {
    const pin = r.bone('Ear', head, s * 152, 1610, 626);
    const rows = ear.map(([y, w, d, z, x, n, k]) => [1610 + y, w, d, z, s * x, n, k]);
    r.loft(pin, coat, 0, rows, (p, u, v, t) => {
      const inner = v > 0.6 && t > 0.26 && t < 0.77;
      if (inner) p[2] -= 19 * v;
      p[2] += s * 10 * u * smooth(0.97, 0.6, t);
      return inner ? [...p, 0.62, 0.47, 0.6] : p;
    }, 16);
    r.loft(eyes, ink, 0, eye, ([u, y, v]) => {
      const offset = u * (0.932 - 0.001 * y);
      const d = 220 - sn * y + cs * offset;
      const h = 94 + cs * y + sn * offset;
      return face([s * (cheek(d, h) + v + 3), d, h, 0.81]);
    }, 12, 2, s > 0);
    r.loft(head, 0x50242a, 0, nostril, ([u, y, v]) => {
      const x = s * 121 + u + s * y * 0.22, d = 575 + y;
      return face([x, d, bridge(x, d) + 5 + v]);
    }, 10, 2, true);
    return r.bones[pin].rotation;
  });
  return (t) => {
    const shut = smooth(0.991, 1, Math.cos(t * 1.46 - 2.89));
    lids.y = 1 - 0.87 * shut;
    lids.z = 1 + 0.23 * shut;
    for (let i = 0; i < ears.length; i++) {
      const flick = smooth(0.82, 1, Math.cos(t * 2.5 - i * 3));
      ears[i].set(
        0.08 - 0.24 * flick + 0.063 * Math.sin(t * 3.9 + i),
        both[i] * (0.38 + 0.29 * flick),
        both[i] * (0.062 - 0.136 * flick),
      );
    }
  };
}

function hair(r, body, neck, head, tail) {
  function crest(p) {
    const y = p[1];
    p[4] = y < 1210 ? jointAt(body, neck, 882, 1190, y) : jointAt(neck, head, 1370, 1608, y);
    return p;
  }
  // Measure all locks from hip height and tail lengths from the dock.
  function lock(bone, colour, sides, exponent, rows) {
    const axis = bone === neck ? [1, 0, 0] : bone === head ? [0, 1, 1] : [0, 0, -1];
    placed(rows, 1, 0, hip, bone === tail ? -600 : 0);
    r.stroke(bone, colour, HAIR, rows, axis, bone === neck ? crest : undefined,
      sides, bone === head ? 3 : 2, exponent);
  }
  lock(tail, mane, 16, 0.52, knots`
    0 147 22 26 27, 0 161 -75 91 87, 0 100 -185 112 99,
    0 -49 -242 122 107, 10 -242 -252 122 95, 32 -408 -282 106 80,
    51 -491 -328 65 44, 73 -526 -366 2 2
  `);
  lock(tail, 0x552530, 12, 0.6, knots`
    -18 150 -76 4 4, -29 117 -196 63 86, -49 -30 -291 74 78,
    -54 -170 -311 77 74, -83 -304 -328 69 55, -106 -395 -370 26 32,
    -107 -415 -390 1 1
  `);
  lock(neck, mane, 16, 0.54, knots`
    0 214 263 41 43, 0 316 279 105 88, 0 506 337 132 107,
    0 687 431 135 119, 0 789 543 121 95, 0 818 683 76 69,
    0 808 738 2 2
  `);
  lock(neck, 0x562630, 14, 0.57, knots`
    6 696 471 31 47, 26 637 322 99 82, 46 529 243 97 79,
    64 396 195 75 67, 90 281 115 5 6
  `);
  lock(neck, mane, 14, 0.56, knots`
    0 797 598 51 64, 21 800 473 111 97, 47 725 347 112 92,
    79 616 288 84 87, 125 518 225 14 16, 132 511 214 1 1
  `);
  lock(head, mane, 16, 0.57, knots`
    -51 783 612 48 42, -54 862 726 103 72, 12 849 830 97 66,
    96 800 903 65 50, 164 734 929 2 2
  `);
  lock(head, 0x552530, 12, 0.59, knots`
    -48 817 677 17 15, -97 836 766 71 57, -114 808 848 65 45,
    -104 757 915 39 29, -72 719 944 2 2
  `);
}
// Roll the edges of the band against the skin underneath.
const leather = 0x50272a,
  spruce = 0x17796c;
function band(r, b, rows, frame, mid, width, lift) {
  const edge = mirror(knots`-1 -6 .72, -1 5 .85, -.79 11 1`).map(([f, k, shade]) => {
    const z = mid + (f * width) / 2;
    const [w, h, y, n] = section(rows, z);
    return [z, w + lift + k, h + 0.61 * lift + k, y + 0.45 * lift, 0, n, shade];
  });
  r.loft(b, leather, LEATHER, edge, frame, 32, 1, true);
}
// Keep eight buckle corners even at the coarsest mesh setting.
function clasp(r, b, side, x, y, z, size) {
  const rows = rings(knots`
    -.45 .94 1 .81, .2 .94 1 1, .37 .73 .77 1.08, .37 0 0 1.06
  `, 0, 0, 0, size, size, size, 0.54);
  r.loft(b, trim, GOLD, rows, ([u, v, l, k]) => [side * (x + v), y + u, z + l, k], 24, 1, side > 0);
}

function bridle(r, head) {
  band(r, head, brow, face, 388, 54, 4);
  const [, y, z] = face([0, 32, -75]);
  const rows = knots`
    0 -124 162 17 8, 0 -102 110 19 9, 0 -59 43 22 10, 0 -19 -49 22 10,
    0 32 -75 23 10, 0 166 -58 22 10, 0 260 -45 20 10, 0 390 -24 20 10
  `;
  for (const s of both) {
    r.stroke(head, leather, LEATHER, rows, [1, 0, 0], ([u, d, h]) => {
      const x = cheek(d, h);
      return face([s * (x + 7 - 16 * smooth(99, 154, h)) - u, d, h]);
    }, 10, 2, 0.49);
    clasp(r, head, s, 260, y, z, 38);
  }
}

function harness(r, body) {
  // A folded saddle cloth with a wide gold binding.
  const cloth = knots`
    -.411 .82 .82 .68, -.376 1.016 .97 .81, -.324 1.058 1 .95,
    .064 1.061 1 1, .51 1.014 1 1.03, .83 .87 1 .98,
    1.02 .572 .99 1.04, 1.09 .312 .976 1, 1.11 .001 .84 1
  `;
  function blanket(c, pad, border) {
    const rows = rings(cloth, 0, 0, -124, 303, 1, 216 - border * 249, 0.37);
    for (const row of rows) if (row[0] < 0) row[0] += border;
    r.loft(body, c, TEXTILE, rows, ([x, f, z, k]) => {
      const [w, h, y] = section(barrel, z);
      return [Math.abs(x) < 1 ? 0 : (x * (w + pad)) / 303, y + f * (h + pad), z, k];
    }, 32, 1);
  }
  blanket(0xfbb345, 5, 0);
  blanket(spruce, 16, 0.097);
  band(r, body, barrel, ([x, z, y, k]) => [
    x * (1 - 0.1 * smooth(828, 670, y) - 0.014 * smooth(992, 1087, y)), y, z, k,
  ], 11, 94, 39);
  const strap = (rows, sides, n) => r.stroke(body, leather, LEATHER, rows, [0, 1, 0], null, sides, 2, n);
  strap(mirror(knots`
    -1 1102 138 18 26, -215 1066 173 25 45, -292 952 266 29 52,
    -310 865 366 31 56, -289 819 503 31 57, -212 796 612 31 59
  `, [0, 781, 668, 34, 62]), 24, 0.54);
  for (const s of both) {
    strap(placed(knots`
      316 833 11 8 24, 332 833 60 12 29, 322 839 177 12 29, 330 852 344 14 29
    `, s), 8, 0.45);
    clasp(r, body, s, ...collar, 63);
    clasp(r, body, s, ...girth, 43);
  }
}

export function horse(root, material) {
  const r = rig(root, material);
  const body = r.bone('Barrel', null, 0, hip, 0);
  const neck = r.bone('Withers', body, 0, 974, 360);
  const head = r.bone('Poll', neck, 0, 1450, 705);
  const tail = r.bone('Dock', body, 0, 968, -600);
  trunk(r, body, neck);
  const legs = both.flatMap((s) => both.map((f) => leg(r, body, s, f)));
  const look = headShape(r, head);
  hair(r, body, neck, head, tail);
  harness(r, body);
  bridle(r, head);
  const skin = r.finish('Chestnut');
  const torso = r.bones[body], withers = r.bones[neck].rotation,
    poll = r.bones[head].rotation, dock = r.bones[tail].rotation;
  // Include the lowered nose and full tail swing in the bounds.
  skin.geometry.userData.skySlot = 16;
  skin.onBeforeRender = actorDetail;
  skin.boundingSphere.center.set(0, 0.91, 0.16);
  skin.boundingSphere.radius = 1.62;
  return (t, distance, moving, turn = 0) => {
    const phase = distance / stride,
      beat = TAU * phase;
    const breath = Math.sin(t * 2.514);
    const y = mix(0.814 + breath * 0.003, 0.788 - 0.02 * Math.cos(2 * beat), moving);
    torso.position.y = y;
    const nod = 0.044 * breath + 0.39 * smooth(0.68, 0.99, Math.sin(t * 0.76));
    withers.set(
      mix(nod, 0.051 * Math.sin(beat * 2), moving),
      0.186 * Math.sin(t * 1.374) * (1 - moving) + turn * 0.62, 0,
    );
    poll.set(0.047 * Math.sin(t * 3.14) + 0.028 * moving * Math.cos(beat), 0.38 * turn, 0);
    dock.set(
      -0.05 + moving * (0.112 + 0.079 * Math.sin(beat)), 0,
      0.112 * Math.sin(4.14 * t) + 0.228 * Math.sin(1.68 * t),
    );
    for (const step of legs) step(phase, moving, y);
    look(t);
    return y - hip / 1000;
  };
}
