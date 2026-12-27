import { Shape, random, rgb, blend, tint, smooth, mix, rad, noise, TAU, vec, cylinder } from './core.js';
import { tuft, bloom, fern } from './plants.js';

// All three shelves, the feeder spring, water and plantings follow the same
// local cross sections. U runs across the stream, V follows it downhill.
export function cascade(o) {
  const angle = rad(o.rotation),
    a = Math.cos(angle),
    b = Math.sin(angle);
  const world = (u, v) => [o.x + a * u + b * v, o.z - b * u + a * v];
  const local = (x, z) => [a * (x - o.x) - b * (z - o.z), b * (x - o.x) + a * (z - o.z)];
  const center = (v) =>
    3.58 * (smooth(-13.73, -9.22, v) - smooth(-7.33, -2.85, v)) +
    0.14 * Math.sin(v * 1.03) -
    0.43 * (1 - smooth(-22, -19, v));
  const extent = (v) => mix(7.6, 3.16, smooth(-12, 1.9, v));
  const falls = [-14.44, -8.18, -2.24],
    source = -21.73;
  const steps = [{ v: source, run: 0.38, drop: 0.87 }, ...falls.map((v) => ({ v, run: 0.52, drop: 3.74 }))];
  const level = (v) =>
    0.54 + o.height * steps.reduce((y, s) => y + s.drop * (1 - smooth(s.v - s.run, s.v + s.run, v)), 0);
  const width = (v) => {
    let w = 1.033 + 0.05 * Math.sin(v * 1.17) + 0.035 * Math.sin(v * 2.65);
    w += 0.68 * Math.exp(-((v + 19.97) ** 2) * 0.58);
    w *= 0.47 + 0.53 * smooth(-21.56, -20.28, v);
    for (const d of falls) w += 0.235 * Math.exp(-((v - d - 1.03) ** 2) * 2.47);
    w = mix(w, 2.16, smooth(-1.95, -0.04, v));
    if (v > 0.22) w *= Math.sqrt(Math.max(0.0003, 1 - ((v - 0.22) / 2.08) ** 2));
    return o.width * w;
  };
  return { local, world, center, extent, level, width, falls, source, steps, trees: [] };
}

// Follow the front of the stone until gravity takes over. A runner can
// drape outward over the lip, but cannot turn back under an overhang.
function ivy(s, r, river, surface, u, y, length) {
  const count = Math.ceil(length / 0.097);
  let xx = u,
    zz = surface.front(u, y);
  for (let i = 0; i < 7 && zz === null; i++) {
    y -= 0.058;
    zz = surface.front(u, y);
  }
  const c = blend(rgb(0x578e1f), rgb(0x9dc73d), r());
  const curl = r(-0.22, 0.22);
  const hang = length * (0.88 + 0.183 * Math.sin(1.53 * u + 2.1 * y) + 0.089 * Math.cos(6.09 * u));
  let previous;
  if (zz !== null) {
    const [rx, rz] = river.world(u, zz - 0.095);
    previous = vec(rx, y - 0.023, rz);
  }
  for (let i = 0; i < count; i++) {
    const t = i / count,
      dy = y - t * hang;
    xx += r(-0.047, 0.047) + curl / count;
    const w = r(0.063, 0.102) * (1.09 - 0.38 * t);
    // Keep the seeded sequence stable even if the rock has no face here.
    if (zz === null) continue;
    zz = Math.max(zz, surface.front(xx, dy) ?? zz);
    const trail = zz + 0.022 + 0.072 * Math.sin(Math.PI * t);
    const [cx, cz] = river.world(xx, trail);
    const node = vec(cx, dy, cz);
    cylinder(s, previous, node, 0.007, 0.006, tint(c, 0.64), 4);
    previous = node;
    const sign = i % 2 === 0 ? 1 : -1;
    const tilt = 1.27 + 0.46 * Math.sin(i * 1.93 + u * 4.61);
    for (let j = 0; j < 7; j++) {
      const a = [0, 0.104, 0.284, 0.48, 0.703, 0.87, 1][j],
        side = [0.04, 0.749, 1, 0.979, 0.674, 0.345, 0.037][j] * w;
      for (const k of [-1, 0, 1]) {
        const [x, z] = river.world(
          xx + sign * (a * w * tilt + k * side * 0.83),
          trail + w * (a + 0.59 * Math.sin(2.74 * a)) + side * (k === 0 ? 0.39 : 0.11 * k),
        );
        const light =
          (0.621 + 0.434 * smooth(0.09, 0.61, a) + 0.117 * k + (k === 0 ? 0.156 : 0)) * (1 - 0.115 * t);
        const idx = s.point(x, dy - a * w * 2.13 + k * side * 0.68, z, tint(c, light));
        if (j && k > -1) s.quad(idx - 4, idx - 3, idx, idx - 1);
      }
    }
  }
}

// Stacked stone shelves. Widths and heights are radii and rises of the same
// plane-cut granite used on the shore, with a little reflected sky in shade.
export function ravine(group, pal, stone, river, o, grass) {
  const { world, center, extent, level, width, falls, source, steps, trees } = river;
  const r = random(o.seed),
    detail = random(o.seed + 812),
    foliage = random(o.seed + 1337);
  const moss = new Shape(),
    core = new Shape(),
    plants = new Shape();
  const beds = [],
    stones = [],
    fronds = random(o.seed + 7043);
  const granite = (light = 1) => tint(blend(rgb(0x8a8082), rgb(0xb7a79b), r()), light);
  function outcrop(u, v, y, rx, h, rz, turn, block = false, light = 1) {
    const [x, z] = world(u, v);
    const surface = stone.put(r, x, y, z, rx, h, rz, rad(o.rotation + turn), granite(light), block, true);
    stones.push({
      x,
      z,
      low: y - 0.28 * h,
      high: y + 1.16 * h,
      surface,
      radiusSq: 1.32 * (rx * rx + rz * rz),
    });
    return surface;
  }
  function shrub(u, v, y, w) {
    const [x, z] = world(u, v);
    // A break in the foreground canopy opens a sight line to the second pool.
    const opening =
      smooth(-7.9, -6.18, v) * smooth(-3.41, -4.45, v) * smooth(3.11, 0.98, Math.abs(u - center(falls[1])));
    trees.push([x, y, z, w * (1 - 0.51 * opening)]);
  }
  function herbs(u, v, y, scale, flower = false) {
    const [x, z] = world(u, v);
    beds.push({ x, y, z, scale, flower });
  }
  // Work from the rooted position before the clumps are instanced. Use a
  // little extra clearance at the sides for the leaves fanning out.
  function buried(x, y, z, scale) {
    const spread = scale * 0.32;
    for (const b of stones) {
      if (y > b.high || y + scale < b.low) continue;
      const dx = b.x - x,
        dz = b.z - z,
        d = dx * dx + dz * dz;
      if (d > b.radiusSq) continue;
      const base = b.surface.top(x, z);
      if (base !== null && base > y + 0.036) return true;
      if (base !== null || d === 0) continue;
      const offset = spread / Math.sqrt(d);
      const side = b.surface.top(x + offset * dx, z + offset * dz);
      if (side !== null && side > y + 0.057) return true;
    }
    return false;
  }
  function plant({ x, y, z, scale, flower }) {
    if (buried(x, y, z, scale)) return;
    const tone = blend(rgb(0x6ea12d), rgb(0x9dc43b), foliage());
    tuft(plants, foliage, x, y - 0.028, z, scale, tone);
    if (flower) bloom(plants, foliage, x, y, z, scale * 0.92, rgb(0xffda6b));
  }
  // Turf mats follow the cut facets, including the bevel that folds over
  // the front of a ledge. The same sampled surface anchors each blade.
  const rug = random(o.seed + 8291);
  function carpet({ top: surface }, u, v, rx, rz) {
    const high = surface(...world(u, v));
    if (high === null) return;
    const cols = Math.ceil((2 * rx) / 0.11),
      rows = Math.ceil((2 * rz) / 0.11);
    const strip = new Array(cols + 1);
    for (let j = 0; j <= rows; j++) {
      let left, corner;
      for (let i = 0; i <= cols; i++) {
        const du = (i * 2) / cols - 1,
          dv = (j * 2) / rows - 1;
        const [x, z] = world(u + rx * du, v + rz * dv);
        const y = surface(x, z);
        const cushion = 1 - Math.hypot(du, dv) + 0.31 * (noise(x * 3, z * 3) - 0.5);
        const eligible = y !== null && y > high - 0.43 && cushion > -0.12;
        const above = strip[i];
        let k;
        if (eligible) {
          const length = smooth(-0.06, 0.32, cushion) * smooth(high - 0.43, high - 0.17, y);
          const height = y - 0.033 + 0.102 * length;
          const tone = blend(rgb(0x658e28), rgb(0x92b139), noise(x * 1.74, z * 1.74));
          k = moss.point(x, height, z, tone, 1, 0);
          if (left !== undefined && corner !== undefined && above !== undefined)
            moss.quad(corner, left, k, above);
          if (cushion > 0) {
            const [px, pz] = world(u + rx * du + rug(-0.054, 0.054), v + rz * dv + rug(-0.054, 0.054));
            const base = surface(px, pz);
            if (base !== null && Math.abs(y - base) < 0.15) {
              const h = rug(0.117, 0.214) * (0.76 + 0.24 * length);
              const color = blend(rgb(0x77a933), rgb(0xa9c83e), rug());
              grass.put(rug, px, base + 0.044 * length, pz, h, color);
            }
          }
        }
        corner = above;
        strip[i] = k;
        left = k;
      }
    }
  }
  // The bank profile has a narrow damp margin, a soft turf roll and a
  // broader uphill shoulder. Sample it again for planting so roots meet it.
  function bank(side, v, d) {
    const u = center(v) + side * (width(v) + d),
      [x, z] = world(u, v);
    const b = noise(x * 2.64, z * 2.64) - 0.5;
    const height =
      -0.094 +
      (0.298 + 0.079 * b) * smooth(-0.06, 0.34, d + b * 0.109) +
      0.06 * b +
      0.18 * noise(x, z) * smooth(0.23, 1.06, d) +
      0.114 * smooth(1.4, 4.4, d);
    const y = level(v) + height;
    return { x, y, z, u };
  }
  const rockColor = rgb(0x8c8079);
  for (const side of [-1, 1]) {
    const span = (v) =>
      Math.max(
        0.43,
        extent(v) * (0.683 + 0.072 * Math.sin(v * 1.4 + side) + 0.041 * Math.cos(3 * v)) - width(v),
      );
    const n = 24;
    for (let j = 0; j <= 300; j++) {
      const v = -23.5 + (25.8 * j) / 300;
      // Pull the bank back as the sheet comes free of the lip. A small
      // overlap remains beneath the stream on the horizontal sections.
      const air = steps.reduce((a, s) => Math.max(a, 1 - smooth(0.36, 0.87, Math.abs(v - s.v))), 0);
      for (let i = 0; i <= n; i++) {
        const d = mix(-0.17 + 0.235 * air, span(v), (i / n) ** 1.55);
        const { x, y, z } = bank(side, v, d);
        const c = blend(rgb(0x578824), rgb(0x96b83c), noise(x * 1.72, z * 1.72));
        const k = moss.point(x, y, z, c, d, v);
        if (j && i) {
          if (side === 1) moss.quad(k - n - 2, k - 1, k, k - n - 1);
          else moss.quad(k - n - 2, k - n - 1, k, k - 1);
        }
        if (!i || i === n) {
          const a = core.point(x, y, z, rockColor);
          core.point(x, -0.44, z, rgb(0x655e5d));
          if (j) core.quad(a - 4, a - 3, a + 1, a);
        }
      }
    }

    // Angled masses define the whole outside silhouette. Stagger the lower
    // buttresses, then bring a few bushy crowns up through the breaks.
    for (let i = 0; i < 18; i++) {
      const v = -22.6 + 1.28 * i;
      const y = level(v);
      const edge = width(v) + span(v);
      for (let j = 0; j < 2; j++) {
        const u = center(v) + side * (Math.max(edge - 0.89, width(v) + 1.65) + j * 1.45);
        const rise = y * (j === 0 ? 1 : r(0.58, 0.96)) + r(0.04, 0.65);
        const w = r(1.03, 1.58);
        const terrace = outcrop(
          u,
          v,
          -0.27,
          w,
          rise + 0.23,
          r(1.12, 1.56),
          r(-27, 24),
          true,
          j === 0 ? 0.95 : 0.87,
        );
        if (!j && i % 3 === 0) carpet(terrace, u - side * 0.21, v + 0.12, w * 0.98, 1.22);
        if (j === 1 || i % 3 !== 0) {
          const crown = r(0.62, 1.04);
          const step = steps.find((s) => Math.abs(v - s.v) < s.run + 0.065);
          // At a drop this row supports the cliff face. Roots belong on
          // its upper ledge, never halfway up the exposed vertical face.
          if (step) shrub(u + side * 0.34, step.v - 0.49, level(step.v - step.run) - 0.31, crown * 0.79);
          else shrub(u + side * 0.18, v, rise - 0.38, crown);
        }
        if (j && y > 3) {
          outcrop(u + side * 1.33, v, -0.12, w, rise * 0.61, w * 1.1, r(-24, 30), true, 0.92);
          if (i % 2) shrub(u + side * 1.6, v, rise * 0.59 - 0.32, r(0.58, 0.98));
        }
      }
    }
    // Small stones seated into the wet bank, with occasional loose groups
    // half submerged. Gaps between groups leave the channel readable.
    for (let i = 0; i < 23; i++) {
      const v = r(-21.05, -0.63);
      if (steps.some((s) => Math.abs(s.v - v) < 0.81)) continue;
      const d = r(0.09, 0.71);
      for (let j = 0; j < 3; j++) {
        const w = j ? r(0.061, 0.15) : r(0.13, 0.37);
        const vv = v + (j === 0 ? 0 : j === 1 ? 0.28 : -0.24),
          { u, y } = bank(side, vv, d + r(-0.08, 0.09));
        outcrop(u, vv, y - w * 0.29, w, w * r(0.88, 1.18), w * r(0.71, 1.32), r(-53, 56), false, 0.96);
      }
    }
    for (let v = -22.8; v < 1.85; v += 0.111) {
      const up = steps.find((s) => Math.abs(v - s.v) < s.run + 0.03);
      if (up) continue;
      for (let i = 0.064; i < Math.min(3.7, span(v)); i += 0.111) {
        const d = i + foliage(-0.055, 0.055),
          vv = v + foliage(-0.055, 0.055);
        const { x, y, z, u } = bank(side, vv, d);
        const c = blend(rgb(0x71a335), rgb(0xaac73d), noise(x * 1.36, z * 1.36));
        grass.put(foliage, x, y, z, foliage(0.127, 0.196), tint(c, foliage(0.91, 1.07)));
        if (foliage() < 0.018 && d > 0.18) herbs(u, vv, y, foliage(0.24, 0.4), foliage() < 0.16);
      }
    }
  }

  // The sheet pulls away from the rock. Close the channel behind it so
  // changing the current never exposes the meadow through the narrow gap.
  for (const step of steps) {
    for (let j = 0; j <= 26; j++) {
      const v = step.v + step.run * (j / 10 - 1.3);
      const tone = blend(rgb(0x514f58), rgb(0x434a57), j / 26);
      for (let i = 0; i <= 6; i++) {
        const t = i / 3 - 1;
        const u = center(v) + t * (width(v) + 0.31);
        const [x, z] = world(u, v - 0.187 + 0.061 * t * t);
        const k = core.point(x, level(v) - 0.222, z, tone);
        if (i && j) core.quad(k - 8, k - 1, k, k - 7);
      }
    }
  }

  // From the near side each ledge reads as a series of split, sloping
  // shoulders, with a few broken-off granite pieces at its waterline.
  for (const [index, drop] of falls.entries()) {
    const upper = level(drop - 0.65),
      lower = level(drop + 0.65);
    const rise = upper - lower,
      run = width(drop);
    for (const side of [-1, 1]) {
      const offset = (side > 0 ? 1 : 0) + index * 2;
      const edge = (distance) => center(drop) + side * (run + distance);
      const hand = offset % 3 === 1;
      const shoulder = hand ? 0.89 : 1.16;
      const ledge = upper - (hand ? 0.77 : 0.39) * o.height;
      const inset = r(0.03, 0.16);
      outcrop(
        edge(shoulder + inset - 0.069),
        drop - 0.036,
        lower - 0.37,
        shoulder * 1.044,
        ledge - lower + 0.26,
        0.839,
        r(-11, 11),
        true,
        0.98,
      );
      outcrop(
        edge(0.707 + inset),
        drop + 0.41,
        lower - 0.21,
        0.731,
        r(0.39, 0.66) * rise,
        0.67,
        r(-10, 10),
        false,
        0.99,
      );
      const ledgeTop = outcrop(
        edge(shoulder + 0.12),
        drop - 0.18,
        ledge - 0.52,
        shoulder + 0.09,
        upper - ledge + 0.59,
        1.17,
        r(-11, 11),
        false,
      );
      carpet(ledgeTop, edge(shoulder + 0.04), drop - 0.049, shoulder * 1.04, 1.05);
      if (side === (index === 1 ? -1 : 1)) {
        // A few longer arching stems grow out over the front casing.
        const [x, z] = world(edge(shoulder - 0.21), drop + 0.281);
        const y = ledgeTop.top(x, z);
        if (y !== null) fern(plants, fronds, x, y + 0.039, z, index === 1 ? 0.678 : 0.541, rad(o.rotation));
      }
      let distance = shoulder * 1.46;
      for (let i = 0; i < (index === 2 ? 2 : 3); i++) {
        const w = r(0.79, 1.44),
          u = edge(distance + w * 0.81);
        const front = drop + r(0.62, 1.55);
        const peak = upper + r(-1.34, 0.37) * o.height;
        const depth = r(0.88, 1.39);
        outcrop(u, front - depth, lower - 0.47, w, peak - lower + 0.38, depth, r(-18, 18), true, 0.926);
        const top = outcrop(
          u + side * 0.12,
          front - depth * 0.69,
          peak - 1.14,
          w * 1.15,
          1.29,
          depth * 0.96,
          r(-26, 20),
          false,
          1.02,
        );
        carpet(top, u, front - depth * 0.51, w * 0.947, depth * 0.89);
        if (i === 0 || r() < 0.63) shrub(u, front - 0.74, peak - 0.27, r(0.4, 0.74));
        else shrub(u, front + 0.44, lower + 0.07, r(0.58, 0.92));
        const len = detail(0.71, 1.5);
        for (let j = 0; j < 6; j++) {
          const dx = detail(-w * 0.55, w * 0.55);
          ivy(plants, detail, river, top, u + dx, peak - 0.057, len * detail(0.46, 1.15));
        }
        distance += w * 1.5;
      }
      for (let i = 0; i < 8; i++) {
        const w = i === 0 ? 0.47 : detail(0.116, 0.345);
        const u = edge(detail(0.21, 1.65));
        const v = drop + detail(0.74, 1.48);
        outcrop(u, v, lower - 0.09, w, w * r(0.94, 1.53), w * 1.18, r(-61, 57), false, 0.94);
      }
      // Cushion of grass rolls over the lip into short ivy runners.
      for (let j = 0; j < 127; j++) {
        const angle = detail(0, TAU),
          radius = Math.sqrt(detail());
        const dx = shoulder * 0.84 * radius * Math.cos(angle),
          dv = 0.79 * radius * Math.sin(angle);
        const u = edge(shoulder + 0.07 + dx),
          v = drop - 0.36 + dv;
        const [x, z] = world(u, v);
        const y = ledgeTop.top(x, z);
        const height = detail(0.14, 0.218),
          color = tint(rgb(0x90b83c), detail(0.91, 1.12));
        grass.put(detail, x, (y ?? upper) + 0.032, z, height, color);
        if (j % 29 === 0) herbs(u, v, (y ?? upper) + 0.034, detail(0.215, 0.365));
      }
      for (let j = 0; j < 7; j++) {
        const off = detail(-0.49, 0.49);
        ivy(plants, detail, river, ledgeTop, edge(shoulder + off + 0.04), upper + 0.085, detail(0.41, 1.18));
      }
    }
  }

  // A shallow plunge basin. Leave the center foreground low enough that
  // the rings are visible past the forest when looking down the valley.
  for (let i = 0; i < 20; i++) {
    const a = (Math.PI * (i + 0.3)) / 20;
    const u = (2.27 + detail(-0.07, 0.128)) * o.width * Math.cos(a),
      v = 0.22 + 2.14 * Math.sin(a);
    const w = detail(0.33, 0.57);
    outcrop(u, v, 0.06, w, detail(0.62, 0.96), w * detail(0.71, 1.13), detail(-60, 60), false, 1);
    if (i % 3 === 0) shrub(u * 1.16, v + 0.33, 0.3, detail(0.29, 0.55));
    else herbs(u + Math.cos(a) * w * 0.92, v + Math.sin(a) * w * 0.92, 0.49, 0.202);
  }

  // Split the headwall around a narrow feeder, then bridge the cleft with
  // a stone whose underside sits above the water. The small fall beneath
  // this overhang fills a scalloped spring pool before the main descent.
  const high = level(source - 0.41),
    spring = level(source + 0.41);
  const mouth = center(source);
  for (let row = 0; row < 4; row++) {
    for (let j = -4; j <= 4; j++) {
      const u = j * 1.74 + r(-0.32, 0.32),
        v = -25.42 - row * 1.48 + r(-0.23, 0.29);
      const peak = (high + r(1.48, 3.38) - 0.26 * Math.abs(j)) * [1, 0.87, 0.64, 0.38][row];
      outcrop(u, v, -0.24, r(1.33, 1.91), peak + 0.23, 1.73, r(-11, 12), true, 0.91);
      shrub(u, v + 0.36, peak - 0.39, r(0.66, 1.06));
    }
  }
  outcrop(mouth, -24.03, high - 1.6, 2.66, 3, 1.32, -5, true, 0.68);
  for (const side of [-1, 1]) {
    outcrop(mouth + side * 1.68, -22.76, high - 1.41, 1.27, 2.85, 1.26, side * 9, true, 0.92);
    const flank = outcrop(mouth + side * 1.52, -22.07, spring - 0.56, 0.96, 2.56, 0.91, side * 6, false, 1);
    carpet(flank, mouth + side * 1.55, -21.93, 0.96, 0.89);
    outcrop(mouth + side * 0.99, -21.47, spring - 0.26, 0.56, 1.08, 0.51, side * 24, false);
    outcrop(mouth + side * 2.72, -21.92, spring - 0.64, 1.4, 3.36, 1.43, side * 17, false, 0.92);
    shrub(mouth + side * 3.08, -21.89, high + 1.06, 0.94);
    shrub(mouth + side * 2.11, -22.53, high + 1.58, 0.53);
    shrub(mouth + side * 2.86, -19.48, spring + 0.05, 0.67);
    for (let i = 0; i < 8; i++) {
      const u = mouth + side * detail(0.72, 1.3),
        v = detail(-21.43, -21.07),
        w = detail(0.095, 0.27);
      outcrop(u, v, spring - 0.085, w, w * 1.36, w * 1.28, detail(-41, 32), false, 0.95);
    }
    for (let j = 0; j < 9; j++) {
      const u = mouth + side * detail(1.06, 2.19);
      ivy(plants, detail, river, flank, u, high + 0.984, detail(0.51, 1.28));
      const v = -21.73 + 0.134 * Math.sin(j * 2.1);
      const y = flank.top(...world(u, v)),
        size = detail(0.23, 0.39);
      if (y !== null) herbs(u, v, y + 0.048, size);
    }
  }
  const arch = outcrop(mouth - 0.13, -22.61, high + 0.97, 1.66, 1.13, 0.83, 7, false, 1.02);
  carpet(arch, mouth - 0.24, -22.47, 1.43, 0.84);
  outcrop(mouth + 0.37, -23.57, high + 1.74, 1.62, 0.94, 1.33, -13, false, 0.9);
  shrub(mouth + 0.49, -23.26, high + 2.07, 0.72);
  for (let i = 0; i < 19; i++) {
    const u = mouth + detail(-1.14, 1.09);
    ivy(plants, detail, river, arch, u, high + 1.99, detail(0.36, 1.24));
    herbs(u, -22.24, high + 1.9, detail(0.18, 0.36));
  }

  // Toe and intermediate shelves on the high back wall break the abrupt
  // transition between the spring and the far forest.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const u = side * r(4.75, 6.95),
        v = -23.91 - j * 1.16;
      const y = (high + 1.28) * (1 - j * 0.107);
      outcrop(u, v, -0.22, 1.49, y, 1.81, r(-30, 30), true, 0.89);
      shrub(u, v + 0.63, y - 0.51, r(0.91, 1.39));
      outcrop(u + side * 1.92, v, -0.33, 1.78, y * 0.71, 1.58, r(-32, 32), false, 0.93);
      shrub(u + side * 1.82, v + 0.58, y * 0.67 - 0.41, r(0.83, 1.33));
      shrub(u + side * 2.83, v + 0.53, y * 0.38, r(0.92, 1.55));
    }
    shrub(mouth + side * 1.39, -23.45, high + 1.76, 0.76);
    outcrop(
      mouth + side * 0.71,
      -21.91,
      high + 0.125,
      0.31,
      side === 1 ? 0.94 : 0.67,
      0.42,
      side * 17,
      false,
      0.86,
    );
  }
  grass.trim(buried);
  beds.forEach(plant);

  // Hero fronds live in sheltered clefts, with an open view of the
  // current between them. Keep the foreground of the plunge pool low.
  for (const [side, v, d, size] of [
    [-1, -20.38, 0.31, 0.59],
    [1, -20.12, 0.28, 0.39],
    [-1, -17.69, 0.55, 0.46],
    [1, -15.75, 0.52, 0.55],
    [-1, -12.97, 0.39, 0.49],
    [1, -11.28, 0.34, 0.445],
    [-1, -9.68, 0.31, 0.51],
    [1, -6.9, 0.41, 0.48],
    [-1, -5.18, 0.42, 0.47],
    [1, -3.43, 0.33, 0.446],
    [-1, -0.45, 0.37, 0.52],
    [1, -0.03, 0.39, 0.428],
  ]) {
    // Move a fern along its bank if a loose boulder covers its root.
    for (const offset of [0, 0.26, -0.26, 0.52, -0.52, 0.79, -0.79]) {
      const vv = v + offset;
      if (steps.some((s) => Math.abs(vv - s.v) < s.run + 0.22)) continue;
      const { x, y, z } = bank(side, vv, d);
      if (buried(x, y, z, size)) continue;
      fern(plants, fronds, x, y - 0.028, z, size * 1.21, fronds(0, TAU));
      break;
    }
  }
  moss.add(
    group,
    pal.paint(
      `
    uniform sampler2D blades;
    void main(){
    vec4 f=noise4(P.xz*.17);
    vec3 n=normalize(N);
    vec2 grassUV=vec2(P.x-P.z,-P.x-P.z)*.15;
    float nap=texture2D(blades,grassUV,-.76).r-.44;
    vec3 turf=C*(1.+dot(f,vec4(.27,.19,.095,.08))+.82*nap);
    vec3 granite=vec3(.586,.539,.512)+f.b*.056;
    float green=smoothstep(.28,.79,n.y+f.b*.19)*smoothstep(-.09,.13,U.x+f.b*.094);
    vec3 material=mix(granite,turf,green);
    vec3 lit=mix(shade(material,n,.69),material,.26);
    gl_FragColor=vec4(lit,1.-.74*green);
  }`,
      { blades: pal.blades },
    ),
    'Cascade • turf shoulders and damp margins',
  );
  const bedrock = pal.paint(`
    void main(){
      vec3 lithic=shade(C,normalize(N),.43);
      // Scattered blue light reaches the cleft behind the falling water.
      vec3 reflected=vec3(.148,.21,.292)+noise4(P.xz*.068+P.y*.021).b*.039;
      gl_FragColor=vec4(lithic*.58+reflected*.69,.416);
    }`);
  core.add(group, bedrock, 'Cascade • bedrock', true);
  plants.add(group, pal.plants, 'Cascade • hanging vines and bank plants');
}
