import { Shape, Scatter, visibleInstances, TAU, blend, rgb, tint, random } from '../../scenery/core.js';
import { blade, plantGeometry, drawPlantDetail } from '../../scenery/plants.js';
import { graniteTone } from '../../scenery/stone.js';

// Grow each pad out from the petiole. The two ends of the fan leave a
// narrow slit, and the last ring curls under the surface of the lake.
function pad(r) {
  const s = new Shape();
  s.far = [];
  const base = rgb(0x81ba49), lip = rgb(0xb3d466);
  const heart = s.point(0, 0, 0, rgb(0x49782a));
  const slit = r(0.021, 0.153), phase = r(0, TAU);
  for (let i = 0; i <= 64; i++) {
    const a = slit + (TAU - 2 * slit) * i / 64;
    const lobe = 0.957 + 0.053 * Math.cos(3 * a + phase) + 0.023 * Math.sin(7 * a)
      - 0.14 * Math.exp(-35 * Math.min(a, TAU - a) ** 2);
    const dx = Math.cos(a) * lobe, dz = Math.sin(a) * lobe * 0.94;
    const roll = 0.069 + 0.043 * Math.sin(4 * a - phase) + 0.021 * Math.cos(a);
    const vein = i % 8 === 0 ? 0.092 : 0;
    const k = s.point(dx * 0.27, 0.031, dz * 0.27, tint(base, 0.82 + vein));
    s.point(dx * 0.74, 0.045 + roll * 0.27, dz * 0.74, tint(base, 1 + vein));
    s.point(dx * 0.95, 0.04 + roll, dz * 0.95, base);
    s.point(dx, 0.058 + roll, dz, lip);
    s.point(dx * 1.014, -0.14, dz * 1.014, rgb(0x2a6850));
    if (i) {
      s.tri(heart, k, k - 5);
      for (let j = k; j < k + 4; j++) s.quad(j - 5, j, j + 1, j - 4);
      if (i % 4 === 0) s.far.push(heart, k + 2, k - 18);
    }
  }
  return plantGeometry(s);
}

// A tapered stem with changes of girth and colour along its length.
// Used for the velvet heads of the rushes and the golden centre of a lily.
function spike(s, dx, dz, profile) {
  for (const [row, [y, radius, color]] of profile.entries()) {
    const start = s.p.length / 3;
    if (!radius) {
      const tip = s.point(dx * y, y, dz * y, rgb(color));
      for (let j = 0; j < 10; j++) {
        s.tri(start - 10 + j, tip, start - 10 + (j + 1) % 10);
        if (j % 2 === 0) s.far.push(start - 10 + j, tip, start - 10 + (j + 2) % 10);
      }
      break;
    }
    for (let j = 0; j < 10; j++) {
      const a = j * TAU / 10;
      const k = s.point(dx * y + radius * Math.cos(a), y, dz * y + radius * Math.sin(a), rgb(color));
      if (!row) continue;
      const next = start + (j + 1) % 10;
      s.quad(k - 10, k, next, next - 10);
      if (j % 2 === 0) {
        const end = start + (j + 2) % 10;
        s.far.push(k - 10, k, end, k - 10, end, end - 10);
      }
    }
  }
}

function lily(r, pink) {
  const s = new Shape();
  s.far = [];
  // The inside whorl stands up, while the outer petals lie almost flat.
  const seed = rgb(0xffac34);
  for (const [layer, count] of [9, 8, 6].entries()) {
    const blush = rgb(pink ? 0xf05293 : 0xffbb92);
    const petal = blend(blush, rgb(0xfffdf0), 0.19 + 0.32 * layer);
    for (let i = 0; i < count; i++) {
      const a = TAU * i / count + layer * 2.4 + r(-0.064, 0.064);
      const dx = Math.cos(a), dz = Math.sin(a);
      const length = (1 - 0.227 * layer) * r(0.91, 1.08);
      // Keep the leading petals below the golden heart at the fixed pitch.
      const lift = Math.min(0.91 * length, r(0.291, 0.46) + 0.15 * layer);
      const b = s.p.length / 3;
      for (const t of [0, 0.24, 0.53, 0.77, 0.94, 1]) {
        const w = (0.253 - 0.036 * layer) * (0.043 + Math.sin(Math.PI * t) ** 0.78);
        const h = t * lift + (layer - 1) * 0.28 * t * (1 - t);
        const c = blend(blend(seed, petal, Math.min(1, 3 * t)), [1.12, 1.07, 1.04], 0.75 * t);
        for (let j = -2; j <= 2; j++) {
          const side = j * 0.5;
          const y = h + w * (0.31 * side * side + 0.14 * side);
          const k = s.point(t * length * dx - w * side * dz, y, t * length * dz + w * side * dx,
            tint(c, 0.87 + 0.13 * t + 0.074 * side));
          if (j > -2 && t) s.quad(k - 6, k - 5, k, k - 1);
        }
      }
      s.far.push(b + 2, b + 10, b + 14, b + 10, b + 27, b + 14);
    }
  }
  spike(s, 0, 0, [[0, 0.09, 0xd46321], [0.3, 0.235, 0xf89f22],
    [0.43, 0.176, 0xffcb2b], [0.48, 0, 0xffed70]]);
  for (let i = 0; i < 11; i++) {
    const angle = TAU * i / 11, lift = 0.49 + 0.036 * Math.sin(3 * angle);
    spike(s, 0.45 * Math.cos(angle), 0.45 * Math.sin(angle), [
      [0.21, 0.018, 0xe17b17], [lift - 0.043, 0.034, 0xffb42e], [lift, 0, 0xffef8a],
    ]);
  }
  return plantGeometry(s);
}

function sedge(r, tall, wide) {
  const s = new Shape();
  s.far = [];
  const spin = r(0, TAU);
  for (let i = 0; i < 10; i++) {
    const a = spin + i * 2.4, t = i / 10;
    const c = blend(rgb(0x44894a), rgb(0xb6cf3d), r(0.18, 0.95));
    const reach = (wide ? 0.46 : 0.16) + t * r(0.41, 0.76);
    const h = (tall ? 0.96 : 1.12) * r(0.7, 1.06);
    blade(s, 0, -0.045, 0, a, h, reach, wide ? 0.123 : r(0.034, 0.081),
      0.29 + 0.54 * reach, c);
  }
  if (tall) spike(s, 0.19 * Math.cos(spin), 0.19 * Math.sin(spin), [
    [-0.09, 0.021, 0x4b672d], [0.93, 0.014, 0xb9b553], [0.955, 0.047, 0x663722],
    [0.99, 0.057, 0x803e27], [1.21, 0.049, 0xa85229], [1.242, 0.034, 0xc27e38],
    [1.25, 0.009, 0xcc9455], [1.33, 0, 0xf1ce83],
  ]);
  return plantGeometry(s);
}

export function marsh(model, pal, land, rock) {
  const plants = new Scatter(model, pal.plants, 'Lake • rushes and water lilies');
  const art = random(31148);
  const pads = Array.from({ length: 4 }, () => pad(art));
  const blooms = [lily(art, false), lily(art, true)];
  const reeds = Array.from({ length: 6 }, (_, i) => sedge(art, i < 3, i === 5));
  const banks = [];
  function free(x, z, radius) {
    return banks.every(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 >= (radius + r) ** 2);
  }

  // A shelf of overlapping, worn blocks. Let a scatter of smaller chips
  // continue out past the waterline, where the deep ones disappear.
  const cut = random(27117);
  function shelf(t, w, step) {
    const origin = land.rim(t);
    function place(x, z, size, height) {
      const h = size * height;
      const y = land.ground(x, z) - 0.22 * h;
      if (y + h < land.level - 0.32) return;
      const color = tint(graniteTone(cut(0.25, 0.92)), cut(0.91, 1.08));
      rock.put(cut, x, y, z, size, h, size * cut(0.69, 0.94), cut(0, TAU), color);
      land.shade(x, z, size * 1.56, 0.61);
      if (size > 0.18) banks.push([x, z, size * 0.89]);
    }
    for (const [along, across, radius, height] of [
      [0, 0.41, 1, 1.29], [-1.1, 0.04, 0.64, 0.79], [0.85, -0.38, 0.54, 1.05],
      [1.35, 0.21, 0.58, 0.91], [-1.5, 0.74, 0.4, 0.78], [0.13, -0.71, 0.38, 1.15],
    ]) {
      place(...land.rim(t + along * w * step, across * w), radius * w, height);
    }
    for (let i = 0; i < 38; i++) {
      const a = cut(0, TAU), d = w * cut(0.86, 2.735);
      const x = origin[0] + d * Math.cos(a), z = origin[1] + d * Math.sin(a);
      if (free(x, z, 0)) place(x, z, w * cut(0.047, 0.214), cut(0.54, 1.29));
    }
  }
  shelf(0.17, 0.88, -0.0095);
  shelf(0.406, 0.64, 0.0135);
  shelf(0.855, 0.77, -0.015);

  // Short, spreading leaves at the feet of the tall ochre spikes.
  const r = random(81793);
  for (const [t, length, number] of [
    [0.15, 0.012, 3], [0.245, 0.025, 7], [0.386, 0.021, 4], [0.53, 0.01, 3],
    [0.629, 0.013, 5], [0.736, 0.016, 3], [0.807, 0.033, 9], [0.883, 0.012, 4],
  ]) {
    for (let i = 0; i < number * 5; i++) {
      const at = t + (r() + r() - 1) * length * 1.4;
      const [x, z] = land.rim(at, r(-0.52, 0.48));
      if (!free(x, z, 0.04)) continue;
      const y = land.ground(x, z);
      const tall = i < number;
      const size = tall ? r(0.78, 1.24) : r(0.24, 0.66);
      const g = reeds[Math.floor(r(0, 3)) + (tall ? 0 : 3)];
      plants.put(g, x, y - 0.045, z, size, size * r(0.87, 1.09), size, r(0, TAU),
        [r(0.81, 1), r(0.86, 1), r(0.71, 1)]);
      land.shade(x, z, size * 0.425, 0.42);
      if (tall) banks.push([x, z, 0.105]);
    }
  }

  // Seat the flowers first. Loose rafts of smaller, paler pads trail off
  // on either side. The leaf lip clears the small swell of the water.
  for (const [t, spread, radius, count, flowers] of [
    [0.78, 0.054, 0.385, 20, 2], [0.24, 0.025, 0.331, 12, 1], [0.5, 0.019, 0.281, 8, 1],
  ]) {
    let n = 0;
    for (let i = 0; i < count * 12 && n < count; i++) {
      const blossom = n < flowers;
      const at = t + (i ? (r() + r() - 1) * spread : 0);
      const [x, z] = land.rim(at, -radius * (i ? r(2.09, 7.12) : 4.77));
      const w = radius * (n === 0 ? 1 : blossom ? 0.855 : r(0.36, 0.905));
      if (land.shore(x, z) > -w - 0.33 || !free(x, z, w)) continue;
      banks.push([x, z, w]);
      const y = land.level + 0.014;
      plants.put(pads[Math.floor(r(0, 4))], x, y, z, w, w, w, r(0, TAU),
        [r(0.61, 1), r(0.79, 1), r(0.78, 1)]);
      if (blossom) {
        const d = w * 0.737;
        plants.put(blooms[n ? 0 : 1], x, y + w * 0.043, z, d, d, d, r(0, TAU));
      }
      n++;
    }
  }

  // Low, water-worn stones gather in the lee of the headlands. Set the
  // flatter ones just below the water so the lake tints their upper faces.
  const drift = random(32974);
  for (const [t, across, width, height, count] of [
    [0.076, -0.18, 0.28, 0.22, 12], [0.177, -0.66, 0.36, 0.29, 10],
    [0.222, 0.07, 0.16, 0.14, 7], [0.308, -0.24, 0.43, 0.29, 12],
    [0.344, 0.03, 0.22, 0.21, 8], [0.419, -0.47, 0.49, 0.38, 14],
    [0.462, -0.16, 0.33, 0.21, 11], [0.487, -0.33, 0.434, 0.3, 14],
    [0.502, 0.14, 0.243, 0.17, 7], [0.561, -0.08, 0.185, 0.16, 8],
    [0.58, -0.09, 0.58, 0.61, 21], [0.586, -0.69, 0.47, 0.396, 11],
    [0.605, -0.47, 0.27, 0.242, 8], [0.694, -0.077, 0.21, 0.214, 9],
    [0.764, -0.03, 0.183, 0.13, 6], [0.841, -0.62, 0.31, 0.32, 14],
    [0.919, -0.39, 0.26, 0.21, 7],
  ]) {
    for (let i = 0; i <= count; i++) {
      const f = i === 0 ? 1 : drift(0.09, 0.68) * (i < count * 0.31 ? 1 : 0.48);
      const w = width * f, d = w * drift(0.55, 0.92), h = height * f * drift(0.78, 1.18);
      const along = i ? drift(-1, 1) * (0.011 + width * 0.026) * (1.04 - f) : 0;
      const offset = i ? across * 0.5 + drift(-0.64, 0.43) * (0.73 + width) : across;
      const [x, z] = land.rim(t + along, offset);
      if (!free(x, z, w * 0.59)) continue;
      const y = land.ground(x, z) - h * 0.21;
      if (y + h < land.level - 0.34) continue;
      const c = blend(rgb(0x686979), rgb(0xddc39e), drift(0.08, 0.91));
      rock.put(drift, x, y, z, w, h, d, drift(0, TAU), tint(c, offset < 0 ? 0.86 : 0.97));
      land.shade(x, z, w * 1.52, 0.47);
      banks.push([x, z, w * 0.68]);
    }
  }
  const meshes = plants.build();
  return { cull: visibleInstances(meshes), update: (zoom) => drawPlantDetail(meshes, zoom) };
}
