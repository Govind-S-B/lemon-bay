import { Shape, blend, cylinder, noise, rad, random, rgb, smooth, tint, vec } from '../../scenery/core.js';
import { fern, tuft } from '../../scenery/plants.js';
import { graniteTone } from '../../scenery/stone.js';

// Two exposures of the same bed. Leave the saddle between them grassy.
// Position along the rim, setback, radii, rise above the lake, strike,
// stone tint, extent of turf, and optional rounded face.
const shoulders = [
  [0.105, 1.08, 1.29, 1.06, 1.33, 8, 0.54, 1.12],
  [0.134, 2.15, 1.98, 1.65, 2.45, 12, 0.28, 1.15, true],
  [0.149, 2.32, 2.05, 1.46, 3.05, 36, 0.56, 1.18],
  [0.158, 1.36, 1.72, 1.18, 2.13, -29, 0.63, 1.09],
  [0.131, 0.58, 1.79, 1.03, 1.51, 37, 0.53, 0.89],
  [0.152, 0.46, 1.12, 1.01, 1.35, 21, 0.87],
  [0.164, 0.23, 0.86, 0.7, 0.64, -11, 0.54],
  [0.182, 0.7, 1.27, 1.13, 1.31, 14, 0.54, 0.97],
  [0.185, 0.07, 1.09, 0.68, 0.7, -22, 0.43],
  [0.199, 0.23, 0.63, 0.57, 0.58, 52, 0.61],

  [0.314, 1.2, 1.67, 1.09, 1.65, -24, 0.63, 1.13],
  [0.328, 1.55, 1.84, 1.23, 2.34, -57, 0.34, 1.04, true],
  [0.343, 0.67, 1.61, 1.04, 1.65, -19, 0.47, 0.97],
  [0.33, 0.07, 1.14, 0.95, 1.21, 8, 0.69],
  [0.352, 0.08, 0.87, 0.58, 0.76, 39, 0.52],
  [0.361, 0.81, 1.28, 0.83, 1.21, 5, 0.52, 0.63],
];

const peat = rgb(0x64892b),
  moss = rgb(0x9cb638);
const lower = rgb(0x76a530),
  upper = rgb(0xbad54c);

// A few short runners spill across the bare lips. Find the last piece
// of stone under each node in the direction of the lake. Once the stone
// recedes below a joint the runner hangs free.
function runner(s, top, r, x, z, angle, across, drop) {
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  x += across * cs;
  z -= across * sn;
  const height = top(x, z);
  if (height === null) return;
  const pigment = blend(rgb(0x487720), rgb(0x88b736), r(0.16, 0.93));
  const segments = Math.ceil(drop / 0.085);
  let ahead = 0,
    previous = vec(x, height - 0.045, z);
  for (let i = 0; i < segments; i++) {
    const y = height - 0.07 - i * 0.085;
    x += cs * r(-0.035, 0.035);
    z -= sn * r(-0.035, 0.035);
    let far = 3.75;
    for (let j = 0; j < 10; j++) {
      const d = (ahead + far) * 0.5,
        h = top(x + sn * d, z + cs * d);
      if (h === null || h < y) far = d;
      else ahead = d;
    }
    const node = vec(x + (ahead + 0.016) * sn, y, z + (ahead + 0.016) * cs);
    cylinder(s, previous, node, 0.008, 0.006, tint(pigment, 0.54), 4);
    previous = node;
    const side = i % 2 ? 1 : -1,
      size = r(0.074, 0.104) * (1.12 - (0.39 * i) / segments);
    const lean = side * r(1, 1.78);
    for (const [t, w] of [
      [0, 0.04],
      [0.21, 0.88],
      [0.46, 1],
      [0.77, 0.55],
      [1, 0.035],
    ]) {
      for (let j = -1; j <= 1; j++) {
        const u = size * (lean * t + j * w),
          v = size * (0.9 * t + w * (j === 0 ? 1 : 0.51));
        const c = tint(pigment, 0.78 + t * 0.24 + (j === 0 ? 0.18 : 0.08 * j));
        const k = s.point(
          node.x + u * cs + v * sn,
          y - size * (2.05 * t - j * w * side * 0.62),
          node.z - u * sn + v * cs,
          c,
        );
        if (t && j > -1) s.quad(k - 4, k - 3, k, k - 1);
      }
    }
  }
}

// The grass follows each stone's actual cutting planes. Bury the thin
// edges of the mat in the rock where its top turns down into the lake.
function cap({ top }, turf, plants, sod, r, x, z, rx, rz, a, cover) {
  const high = top(x, z);
  const sx = (top(x + 0.16, z) - top(x - 0.16, z)) / 0.32;
  const sz = (top(x, z + 0.16) - top(x, z - 0.16)) / 0.32;
  const cs = Math.cos(a),
    sn = Math.sin(a);
  const cols = Math.ceil((2 * rx) / 0.099),
    rows = Math.ceil((2 * rz) / 0.099);
  const strip = new Array(cols + 1);
  const skew = r(-0.42, 0.42);
  let sprig = r(0.32, 0.84);
  for (let j = 0; j <= rows; j++) {
    let left, corner;
    const v = (2 * j) / rows - 1;
    for (let i = 0; i <= cols; i++) {
      const u = (2 * i) / cols - 1;
      const px = x + rx * u * cs + rz * v * sn;
      const pz = z - rx * u * sn + rz * v * cs;
      const y = top(px, pz);
      const plane = high + sx * (px - x) + sz * (pz - z);
      const above = strip[i];
      let k;
      if (y !== null && y > plane - 0.305) {
        const rough = noise(2.83 * px, 2.83 * pz);
        const d = cover - Math.hypot(u * 0.98 - skew * 0.41, v + 0.14 + skew * u) + 0.39 * (rough - 0.5);
        const plump = smooth(-0.08, 0.23, d) * smooth(plane - 0.17, plane - 0.019, y);
        const pigment = blend(peat, moss, 0.56 * noise(1.3 * px, 1.3 * pz) + 0.44 * rough);
        k = turf.point(px, y - 0.058 + 0.124 * plump, pz, tint(pigment, 0.78 + 0.22 * plump));
        if (left !== undefined && corner !== undefined && above !== undefined)
          turf.quad(corner, left, k, above);
        if (plump > 0.59) {
          const sx = px + r(-0.048, 0.048),
            sz = pz + r(-0.048, 0.048);
          const base = top(sx, sz);
          if (base !== null && Math.abs(y - base) < 0.12) {
            const h = r(0.118, 0.211) * (0.64 + 0.36 * plump);
            sod.put(r, sx, base - 0.044 + 0.102 * plump, sz, h, blend(lower, upper, r()));
            if (sprig && v > -0.16 && Math.abs(u - sprig + 0.58) < 0.16 && plump > 0.91) {
              if (sprig > 0.52) fern(plants, r, sx, base + 0.058, sz, sprig * 0.72, a);
              else tuft(plants, r, sx, base + 0.048, sz, sprig, lower);
              sprig = 0;
            }
          }
        }
      }
      corner = above;
      strip[i] = left = k;
    }
  }
}

export function headlands(model, pal, land, rock, sod) {
  const stone = random(1664),
    green = random(873),
    vine = random(473);
  const turf = new Shape(),
    plants = new Shape();
  for (const [t, setback, rx, rz, rise, angle, tone, cover, block] of shoulders) {
    const [x, z] = land.rim(t, setback),
      a = rad(angle);
    const y = Math.min(land.level - 0.12, land.ground(x, z) - 0.15);
    const h = land.level + rise - y;
    const slab = rock.put(stone, x, y, z, rx, h, rz, a, graniteTone(tone), block, true);
    land.shade(x, z, 1.38 * rx, 0.61);
    if (cover) cap(slab, turf, plants, sod, green, x, z, rx, rz, a, cover);
    if (t === 0.134 || t === 0.131 || t === 0.158 || t === 0.328 || t === 0.343) {
      const bearing = rad(t > 0.3 ? -12 : 42),
        side = vine(-0.46, 0.29);
      runner(plants, slab.top, vine, x, z, bearing, side, vine(0.69, 0.93));
      runner(plants, slab.top, vine, x, z, bearing, side + 0.29, vine(0.27, 0.52));
    }
  }

  const material = pal.paint(
    `
    uniform sampler2D blades;
    void main(){
      vec2 q=vec2(P.x-P.z,-P.x-P.z)*.15;
      float nap=texture2D(blades,q,-.76).r-.44;
      vec3 growth=C*(1.+.74*nap+dot(noise4(P.xz*.17),vec4(.21,.12,.096,.079)));
      gl_FragColor=vec4(mix(shade(growth,normalize(N),.68),growth,.24),.31);
    }`,
    { blades: pal.blades },
  );
  turf.add(model, material, 'Lake • mossy turf');
  plants.add(model, pal.plants, 'Lake • ferns in the rock clefts');
}
