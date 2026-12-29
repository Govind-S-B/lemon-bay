import { Shape, random, rgb, blend, tint, smooth, mix, rad, noise, TAU, vec, cylinder } from './core.js';
import { tuft, bloom, fern, plantFamily, plantGeometry } from './plants.js';
import { graniteTone } from './stone.js';
import { escarpments } from './uplands.js';

// All three shelves, the feeder spring, water and plantings follow the same
// local cross sections. U runs across the stream, V follows it downhill.
export function cascade(o) {
  const angle = rad(o.rotation),
    a = Math.cos(angle),
    b = Math.sin(angle);
  const world = (u, v) => [o.x + a * u + b * v, o.z - b * u + a * v];
  const across = (x, z) => a * (x - o.x) - b * (z - o.z);
  const downstream = (x, z) => b * (x - o.x) + a * (z - o.z);
  const local = (x, z) => [across(x, z), downstream(x, z)];
  // A short, skewed feeder winds out between the boulders at the head.
  // Each shelf has its own crest length and height. Their total rise
  // leaves the spring in the same clearing above the third drop.
  const steps = [
    { v: -21.73, run: 0.49, drop: 1.17 },
    { v: -14.44, run: 0.62, drop: 3.54 },
    { v: -8.18, run: 0.51, drop: 3.93 },
    { v: -2.24, run: 0.594, drop: 3.75 },
  ];
  const source = steps[0].v,
    falls = steps.slice(1).map((s) => s.v);
  const center = (v) =>
    3.58 * (smooth(-13.73, -9.22, v) - smooth(-7.33, -2.85, v)) +
    0.14 * Math.sin(v * 1.03) -
    0.43 * (1 - smooth(-22, -19, v)) -
    0.894 * (1 - smooth(-23.69, -22.05, v)) +
    0.253 * Math.exp(-(((v + 21.7) * 0.94) ** 2));
  const extent = (v) => mix(7.6, 3.16, smooth(-12, 1.9, v));
  // Water rolls over a flat lip, then falls freely into the shelf below.
  // Use this same profile for the bed, the vegetation and the wet line.
  const descent = (s, v) => {
    const t = Math.max(0, Math.min(1, (v - s.v + s.run) / (2 * s.run)));
    return t * t;
  };
  const level = (v) => {
    let y = 0;
    for (const s of steps) y += s.drop * (1 - descent(s, v));
    return 0.54 + o.height * y;
  };
  const width = (v) => {
    let w = 1.033 + 0.05 * Math.sin(v * 1.17) + 0.035 * Math.sin(v * 2.65);
    w += 0.715 * Math.exp(-((v + 19.96) ** 2) * 0.55);
    w *= 0.615 + 0.385 * smooth(-21.41, -20.33, v);
    for (const d of falls) w += 0.235 * Math.exp(-((v - d - 1.03) ** 2) * 2.47);
    w = mix(w, 2.27, smooth(-1.95, -0.04, v));
    if (v > 0.22) w *= Math.sqrt(Math.max(0.0003, 1 - ((v - 0.22) / 2.08) ** 2));
    return o.width * w;
  };
  return {
    local,
    across,
    downstream,
    world,
    center,
    extent,
    level,
    width,
    falls,
    source,
    steps,
    descent,
    trees: [],
    saplings: [],
  };
}

// Keep complete runners and turf mats together in local batches so that
// their packed coordinates retain fine detail and each index fits in 16 bits.
function patch(chunks, x, z) {
  const key = Math.floor(x / 8) * 256 + Math.floor(z / 8);
  if (!chunks.has(key)) chunks.set(key, new Shape(1024));
  return chunks.get(key);
}

// The middle vein and two curled edges move linearly with the tilt.
// Share the fold, and let the shader restore each runner's exact tilt.
function ivyLeaf(sign, open) {
  const s = new Shape();
  const tilt = 0.81 + 0.92 * open;
  for (let j = 0; j < 7; j++) {
    const a = [0, 0.104, 0.284, 0.48, 0.703, 0.87, 1][j],
      side = [0.04, 0.749, 1, 0.979, 0.674, 0.345, 0.037][j];
    for (const k of [-1, 0, 1]) {
      const light = 0.621 + 0.434 * smooth(0.09, 0.61, a) + 0.117 * k + (k === 0 ? 0.156 : 0);
      const idx = s.point(
        sign * (a * tilt + k * side * 0.83),
        -a * 2.13 + k * side * 0.68,
        a + 0.59 * Math.sin(2.74 * a) + side * (k === 0 ? 0.39 : 0.11 * k),
        [light, light, light],
      );
      if (j && k > -1) s.quad(idx - 4, idx - 3, idx, idx - 1);
    }
  }
  s.far = [1, 5, 3, 3, 5, 9, 5, 11, 9, 9, 11, 19];
  return plantGeometry(s);
}

// Follow the front of the stone until gravity takes over. A runner can
// drape outward over the lip, but cannot turn back under an overhang.
function ivy({ plants, leaves, river, angle }, r, surface, u, y, length) {
  const count = Math.ceil(length / 0.097);
  let xx = u,
    zz = surface.front(u, y);
  for (let i = 0; i < 7 && zz === null; i++) {
    y -= 0.058;
    zz = surface.front(u, y);
  }
  const c = blend(rgb(0x578e1f), rgb(0x9dc73d), r());
  const stem = tint(c, 0.64),
    curl = r(-0.22, 0.22);
  const hang = length * (0.88 + 0.183 * Math.sin(1.53 * u + 2.1 * y) + 0.089 * Math.cos(6.09 * u));
  let previous, s;
  if (zz !== null) {
    const [rx, rz] = river.world(u, zz - 0.095);
    previous = vec(rx, y - 0.023, rz);
    s = patch(plants, rx, rz);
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
    cylinder(s, previous, node, 0.007, 0.006, stem, 4);
    previous = node;
    const open = 0.5 + 0.5 * Math.sin(i * 1.93 + u * 4.61);
    const tile = Math.floor(cx / 12) * 256 + Math.floor(cz / 12);
    leaves[i % 2].put(cx, dy, cz, w, angle, tint(c, 1 - 0.115 * t), open, tile);
  }
}

// Stacked stone shelves. Widths and heights are radii and rises of the same
// plane-cut granite used on the shore, with a little reflected sky in shade.
export function ravine(group, pal, stone, river, o, grass, land) {
  const { world, center, extent, level, width, falls, source, steps, trees } = river;
  const r = random(o.seed),
    detail = random(o.seed + 812),
    foliage = random(o.seed + 1337);
  const moss = new Shape(16384),
    carpets = new Map(),
    core = new Shape(4096),
    plants = new Map();
  const vines = {
    plants,
    river,
    angle: rad(o.rotation),
    leaves: [1, -1].map((side) => plantFamily(group, pal, 'Cascade • ivy', 4, (t) => ivyLeaf(side, t))),
  };
  const beds = [],
    stones = new Map(),
    ledgeShrubs = [],
    fronds = random(o.seed + 7043);
  const granite = (light = 1) => tint(graniteTone(r()), light * 1.018);
  function outcrop(u, v, y, rx, h, rz, turn, block = false, light = 1) {
    const [x, z] = world(u, v);
    const surface = stone.put(r, x, y, z, rx, h, rz, rad(o.rotation + turn), granite(light), block, true);
    const rock = {
      x,
      z,
      low: y - 0.49 * h,
      high: y + 1.16 * h,
      surface,
      radiusSq: 1.32 * (rx * rx + rz * rz),
    };
    // Index every cell touched by the same clearance radius used below.
    // Preserve placement order so a tied top still chooses the same rock.
    const radius = Math.sqrt(rock.radiusSq);
    for (let i = Math.floor(x - radius); i <= x + radius; i++) {
      for (let j = Math.floor(z - radius); j <= z + radius; j++) {
        const key = i * 256 + j;
        if (!stones.has(key)) stones.set(key, []);
        stones.get(key).push(rock);
      }
    }
    return surface;
  }
  function shrub(u, v, y, w, onLedge = false) {
    const [x, z] = world(u, v);
    // A break in the foreground canopy opens a sight line to the second pool.
    const opening =
      smooth(-7.9, -6.18, v) * smooth(-3.41, -4.45, v) * smooth(3.11, 0.98, Math.abs(u - center(falls[1])));
    const root = [x, y, z, w * (1 - 0.51 * opening)];
    trees.push(root);
    if (onLedge) ledgeShrubs.push(root);
  }
  function herbs(u, v, y, scale, flower = false) {
    const [x, z] = world(u, v);
    beds.push({ x, y, z, scale, flower });
  }
  // Work from the rooted position before the clumps are instanced. Use a
  // little extra clearance at the sides for the leaves fanning out.
  const nearby = (x, z) => stones.get(Math.floor(x) * 256 + Math.floor(z)) ?? [];
  function buried(x, y, z, scale) {
    const candidates = nearby(x, z),
      tip = y + scale;
    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (y > b.high || tip < b.low) continue;
      const dx = b.x - x,
        dz = b.z - z,
        d = dx * dx + dz * dz;
      if (d > b.radiusSq) continue;
      const base = b.surface.top(x, z);
      if (base !== null && base > y + 0.036) return true;
      if (base !== null || d === 0) continue;
      const offset = (scale * 0.32) / Math.sqrt(d);
      const side = b.surface.top(x + offset * dx, z + offset * dz);
      if (side !== null && side > y + 0.057) return true;
    }
    return false;
  }
  function plant({ x, y, z, scale, flower }) {
    if (buried(x, y, z, scale)) return;
    const tone = blend(rgb(0x6ea12d), rgb(0x9dc43b), foliage());
    const s = patch(plants, x, z);
    tuft(s, foliage, x, y - 0.028, z, scale, tone);
    if (flower) bloom(s, foliage, x, y, z, scale * 0.92, rgb(0xffda6b));
  }
  // Turf mats follow the cut facets, including the bevel that folds over
  // the front of a ledge. The same sampled surface anchors each blade.
  const peat = rgb(0x658e28),
    turf = rgb(0x92b139);
  const green = rgb(0x77a933),
    sun = rgb(0xa9c83e);
  const rug = random(o.seed + 8291);
  function carpet({ top: surface }, u, v, rx, rz) {
    const at = world(u, v);
    const high = surface(...at);
    if (high === null) return;
    const moss = patch(carpets, ...at);
    const cols = Math.ceil((2 * rx) / 0.11),
      rows = Math.ceil((2 * rz) / 0.11);
    const strip = new Array(cols + 1);
    for (let j = 0; j <= rows; j++) {
      const dv = (j * 2) / rows - 1;
      let left, corner;
      for (let i = 0; i <= cols; i++) {
        const du = (i * 2) / cols - 1;
        const [x, z] = world(u + rx * du, v + rz * dv);
        const y = surface(x, z);
        const cushion =
          y !== null && y > high - 0.43 ? 1 - Math.hypot(du, dv) + 0.31 * (noise(x * 3, z * 3) - 0.5) : -1;
        const above = strip[i];
        let k;
        if (cushion > -0.12) {
          const length = smooth(-0.06, 0.32, cushion) * smooth(high - 0.43, high - 0.17, y);
          const height = y - 0.033 + 0.102 * length;
          const tone = blend(peat, turf, noise(x * 1.74, z * 1.74));
          k = moss.point(x, height, z, tone);
          if (left !== undefined && corner !== undefined && above !== undefined)
            moss.quad(corner, left, k, above);
          if (cushion > 0) {
            const [px, pz] = world(u + rx * du + rug(-0.054, 0.054), v + rz * dv + rug(-0.054, 0.054));
            const base = surface(px, pz);
            if (base !== null && Math.abs(y - base) < 0.15) {
              const h = rug(0.117, 0.214) * (0.76 + 0.24 * length);
              const color = blend(green, sun, rug());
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
  function bank(side, v, d, middle = center(v), half = width(v), water = level(v)) {
    const u = middle + side * (half + d),
      [x, z] = world(u, v);
    const b = noise(x * 2.64, z * 2.64) - 0.5;
    const height =
      -0.094 -
      0.49 * smooth(-0.105, -0.36, d) +
      (0.298 + 0.079 * b) * smooth(-0.06, 0.34, d + b * 0.109) +
      0.06 * b +
      0.18 * noise(x, z) * smooth(0.23, 1.06, d) +
      0.114 * smooth(1.4, 4.4, d);
    const y = water + height - smooth(0.34, 1.94, v) * 0.943;
    return { x, y, z, u };
  }
  const n = 24;
  const curve = Array.from({ length: n + 1 }, (_, i) => (i / n) ** 1.55);
  const darkMoss = rgb(0x578824),
    mossTip = rgb(0x96b83c);
  const blade = rgb(0x71a335),
    shoot = rgb(0xaac73d);
  const rockColor = rgb(0x8c8079),
    runners = random(o.seed + 4379);
  for (const side of [-1, 1]) {
    const span = (v) =>
      Math.max(
        0.43,
        extent(v) * (0.683 + 0.072 * Math.sin(v * 1.4 + side) + 0.041 * Math.cos(3 * v)) - width(v),
      );

    for (let j = 0; j <= 300; j++) {
      const v = -23.5 + (25.8 * j) / 300;
      // Pull the bank back as the sheet comes free of the lip. A small
      // overlap remains beneath the stream on the horizontal sections.
      const air = steps.reduce((a, s) => Math.max(a, 1 - smooth(0.36, 0.87, Math.abs(v - s.v))), 0);
      const middle = center(v),
        half = width(v),
        water = level(v),
        reach = span(v);
      for (let i = 0; i <= n; i++) {
        const d = mix(-0.424 + 0.425 * air, reach, curve[i]);
        const { x, y, z, u } = bank(side, v, d, middle, half, water);
        const c = blend(darkMoss, mossTip, noise(x * 1.72, z * 1.72));
        const [px, pz] = world(u, v - 0.27 * air);
        const k = moss.point(px, y - 0.105 * air, pz, c, d, v);
        if (j && i) {
          if (side === 1) moss.quad(k - n - 2, k - 1, k, k - n - 1);
          else moss.quad(k - n - 2, k - n - 1, k, k - 1);
        }
        if (!i || i === n) {
          const a = core.point(px, y - 0.105 * air, pz, rockColor);
          core.point(px, -0.44, pz, rgb(0x655e5d));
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
        // Give the roots of each upper shrub a little soil above the
        // supporting slab. Exposed shelves keep their full height.
        const seat = !j && i % 3 ? Math.min(0.48, rise * 0.105) : 0;
        const terrace = outcrop(
          u,
          v,
          -0.27,
          w,
          rise + 0.23 - seat,
          r(1.12, 1.56),
          r(-27, 24),
          j !== 0 || i % 3 !== 0,
          j === 0 ? 0.95 : 0.87,
        );
        if (!j && i % 3 === 0) {
          carpet(terrace, u - side * 0.21, v + 0.12, w * 0.907, 1.22);
          for (let k = 0; k < 5; k++) {
            const stem = u + side * w * runners(-0.665, 0.236);
            const start = terrace.top(...world(stem, v + 0.19));
            if (start !== null) ivy(vines, runners, terrace, stem, start - 0.065, runners(0.397, 0.841));
          }
        }
        if (j === 1 || i % 3 !== 0) {
          const crown = r(0.62, 1.04);
          const step = steps.find((s) => Math.abs(v - s.v) < s.run + 0.065);
          // At a drop this row supports the cliff face. Roots belong on
          // its upper ledge, never halfway up the exposed vertical face.
          if (step)
            shrub(u + side * 0.34, step.v - 0.49, level(step.v - step.run) - 0.31, crown * 0.79, true);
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
      const stop = Math.min(3.7, span(v));
      for (let i = 0.064; i < stop; i += 0.111) {
        const d = i + foliage(-0.055, 0.055),
          vv = v + foliage(-0.055, 0.055);
        const { x, y, z, u } = bank(side, vv, d);
        const c = blend(blade, shoot, noise(x * 1.36, z * 1.36));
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
        const u = center(v) + t * (width(v) + 0.65);
        const [x, z] = world(u, v - 0.187 + 0.061 * t * t);
        const k = core.point(x, level(v) - 0.49, z, tone);
        if (i && j) core.quad(k - 8, k - 1, k, k - 7);
      }
    }
  }

  // Broad faces carry the cliff. Offsets are measured from the edge of
  // each fall so the silhouettes follow changes to the width of the water.
  // One pair per drop, left bank then right. Each tuple locates a rock
  // by offset from the water, downstream offset, height above the foot,
  // radius across, rise, radius downstream and rotation in degrees.
  const ledges = [
    [
      {
        cap: [0.918, -0.261, 2.278, 0.969, 1.52, 0.96, -24],
        spur: [0.851, 0.287, -0.28, 0.938, 2.44, 0.861, 28],
        foot: [0.74, 0.91, -0.22, 0.71, 1.15, 0.58, 19],
        moss: 0.89,
      },
      {
        cap: [0.78, -0.28, 2.53, 0.792, 1.21, 0.93, 29],
        spur: [0.976, 0.381, -0.28, 1.074, 2.468, 0.822, -18],
        foot: [0.46, 0.68, -0.15, 0.43, 0.68, 0.58, -33],
        moss: 0.55,
      },
    ],
    [
      {
        cap: [0.9, -0.36, 2.41, 0.91, 1.58, 0.92, -23],
        spur: [0.844, 0.359, -0.311, 0.986, 2.476, 0.82, -32],
        foot: [0.82, 1.09, -0.17, 0.7, 1.48, 0.59, 22],
        moss: 0.58,
      },
      {
        cap: [0.946, -0.285, 2.573, 0.924, 1.417, 0.974, -13],
        spur: [0.831, 0.224, -0.223, 0.91, 2.814, 0.846, 18],
        foot: [0.71, 0.79, -0.13, 0.63, 0.84, 0.58, -27],
        moss: 0.94,
      },
    ],
    [
      {
        cap: [1.06, -0.23, 2.63, 1.07, 1.191, 0.913, -23],
        spur: [1.01, 0.47, -0.26, 1.141, 2.514, 0.856, 24],
        foot: [0.41, 1.12, -0.19, 0.57, 0.98, 0.62, 7],
        moss: 0.67,
      },
      {
        cap: [0.87, -0.31, 2.21, 0.88, 1.67, 0.86, 21],
        spur: [0.706, 0.25, -0.29, 0.778, 2.53, 0.9, -17],
        foot: [1.09, 1.23, -0.21, 0.84, 1.4, 0.74, -24],
        moss: 0.76,
      },
    ],
  ];
  function plantLedge(surface, u, v, w, d, length, trail = 0) {
    carpet(surface, u, v, w, d);
    if (!trail) return;
    for (let j = 0; j < trail; j++) {
      const across = u + w * detail(-0.65, 0.71);
      const y = surface.top(...world(across, v));
      if (y !== null) ivy(vines, detail, surface, across, y - 0.047, length * detail(0.43, 1.06));
    }
  }
  for (const [index, drop] of falls.entries()) {
    const step = steps[index + 1];
    const upper = level(drop - step.run),
      lower = level(drop + step.run);
    const rise = upper - lower,
      run = width(drop);
    for (const side of [-1, 1]) {
      const { cap, spur, foot, moss: cover } = ledges[index][side > 0 ? 1 : 0];
      const edge = (distance) => center(drop) + side * (run + distance);
      const set = ([u, v, base, rx, h, rz, turn], tone) =>
        outcrop(edge(u), drop + v, lower + base * o.height, rx, h * o.height, rz, turn, false, tone);

      // A recessed slab behind the broken face carries the overhang.
      outcrop(edge(0.82), drop - 0.56, lower - 0.54, 0.91, rise - 0.47, 0.77, side * 7, true, 0.934);
      const above = set(cap, 1.026);
      const main = set(spur, 1.048);
      set(foot, 1.029);
      const [x, z] = world(edge(cap[0] + 0.18), drop + cap[1] + 0.05);
      const y = above.top(x, z);
      plantLedge(
        above,
        edge(cap[0] + 0.09),
        drop + cap[1] + 0.055,
        cap[3] * cover,
        0.84 * cover,
        index === 0 ? 0.99 : 0.76,
        cover > 0.7 ? 6 : 3,
      );
      if (side === (index === 1 ? -1 : 1) && y !== null)
        fern(patch(plants, x, z), fronds, x, y + 0.043, z, index === 1 ? 0.635 : 0.53, rad(o.rotation));
      if (cover < 0.66) plantLedge(main, edge(spur[0] + 0.19), drop + spur[1] + 0.29, 0.62, 0.39, 0.63, 3);
      // Shoulder masses step back and out. Vary the width of the border
      // of green to leave an open granite face beside every cascade.
      let distance = 1.44;
      for (let i = 0; i < (index === 2 ? 2 : 3); i++) {
        const w = r(0.85, 1.39),
          u = edge(distance + w * 0.84);
        const front = drop + r(0.84, 1.66);
        const peak = upper + r(-1.14, 0.51) * o.height;
        const depth = r(0.81, 1.26);
        const h = r(1.27, 2.05) * o.height;
        outcrop(u, front - depth, lower - 0.44, w, peak - lower + 0.19, depth, r(-36, 39), i > 0, 0.955);
        const top = outcrop(
          u + side * 0.14,
          front - depth * 0.71,
          peak - h + 0.09,
          w * 1.1,
          h,
          depth * 0.98,
          r(-39, 27),
          false,
          1.05,
        );
        plantLedge(
          top,
          u + side * 0.22,
          front - depth * 0.67,
          w * 0.714,
          depth * 0.79,
          detail(0.68, 1.28),
          i === 1 ? 3 : 6,
        );
        if (i === 0 || r() < 0.66) shrub(u + side * 0.22, front - 0.99, peak - 0.29, r(0.39, 0.7), true);
        else shrub(u, front + 0.63, lower + 0.03, r(0.59, 0.89));
        distance += w * 1.49;
      }
      // Broken fragments at the base are placed by the same method as
      // the small shore groups. Let the current reach a few of their toes.
      for (let j = 0; j < 11; j++) {
        const d = foot[0] + detail(-0.62, 0.66),
          v = foot[1] + detail(0.02, 0.61);
        const w = j === 0 ? 0.329 : detail(0.084, 0.279);
        outcrop(
          edge(Math.max(0.2, d)),
          drop + v,
          lower - w * 0.24,
          w,
          w * detail(0.7, 1.48),
          w * detail(0.68, 1.26),
          detail(-55, 69),
          false,
          1.017,
        );
      }
    }
  }

  // A shallow plunge basin. Leave the center foreground low enough that
  // the rings are visible past the forest when looking down the valley.
  for (let i = 0; i < 20; i++) {
    const a = (Math.PI * (i + 0.3)) / 20;
    const u = (2.27 + detail(-0.07, 0.128)) * o.width * Math.cos(a),
      v = 0.22 + 2.14 * Math.sin(a);
    const coves = 0.5 + 0.5 * Math.cos(3.39 * a - 0.97);
    const w = detail(0.29, 0.67) * (0.72 + 0.594 * coves);
    outcrop(
      u,
      v + 0.21 * Math.sin(7.57 * a),
      -0.104,
      w,
      detail(0.729, 1.316) * (0.65 + 0.5 * coves),
      w * detail(0.71, 1.13),
      detail(-60, 60),
      false,
      1,
    );
    if (i % 3 === 0) shrub(u * 1.16, v + 0.33, 0.3, detail(0.29, 0.55));
    else herbs(u + Math.cos(a) * w * 0.92, v + Math.sin(a) * w * 0.92, 0.49, 0.202);
  }

  // The stream disappears into the canopy behind a pair of granite
  // outcrops. A tilted seam opens up into a sunny catchment below.
  const high = level(source - steps[0].run),
    spring = level(source + steps[0].run);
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
  // Offsets are relative to the head of the spring and its pool.
  const springRock = (u, v, base, rx, h, rz, a, light = 1) =>
    outcrop(mouth + u, source + v, spring + base * o.height, rx, h * o.height, rz, a, false, light);
  springRock(-1.49, -2.95, -0.82, 1.46, 3.1, 1.02, 19, 0.88);
  const peak = springRock(0.51, -2.35, -0.41, 1.48, 3.26, 1.07, 26, 0.986);
  plantLedge(peak, mouth + 0.64, source - 2.34, 1.11, 0.9, 1.07, 5);
  const left = springRock(-1.82, -0.86, -0.55, 1.14, 2.97, 1.18, 19, 1.07);
  springRock(-1.51, -1.42, -0.27, 0.72, 2.29, 0.72, -28, 0.943);
  const right = springRock(1.71, -1.45, -0.22, 1.21, 2.32, 1.12, -24, 1.073);
  plantLedge(left, mouth - 1.98, source - 0.84, 0.74, 0.71, 0.71, 4);
  plantLedge(right, mouth + 2.13, source - 1.52, 0.84, 0.66, 0.87, 5);
  springRock(0.86, -1.22, 0.24, 1.01, 1.27, 0.71, 17, 1.068);
  springRock(-1.09, -0.04, -0.27, 0.69, 1.34, 0.79, 38, 1.07);
  springRock(1.45, -0.021, -0.33, 0.9, 1.79, 0.74, -33, 1.035);
  springRock(0.964, 0.242, -0.248, 0.619, 1.342, 0.551, -38, 1.034);
  springRock(-0.76, -0.393, -0.186, 0.356, 1.58, 0.386, -19, 1.027);
  for (const side of [-1, 1]) {
    const top = springRock(side * 2.91, -0.27, -0.67, 1.59, 3.04, 1.49, 21 * side, 0.971);
    plantLedge(top, mouth + side * 3.02, source - 0.17, 1.39, 1.21, 1.03, 6);
    shrub(mouth + side * 3.39, source - 0.34, high + 1, 0.87, true);
    shrub(mouth + side * 2.46, source - 1.72, high + 1.43, 0.56, true);
    shrub(mouth + side * 3.16, source + 2.03, spring + 0.09, 0.56, true);
    const u = side < 0 ? -1.52 : 1.74;
    const major = springRock(
      u,
      side < 0 ? 0.95 : 1.39,
      -0.21,
      0.76,
      side < 0 ? 1.17 : 1.38,
      0.72,
      side * 31,
      1.018,
    );
    if (side > 0) plantLedge(major, mouth + u + 0.18, source + 1.37, 0.39, 0.47, 0.32, 0);
    for (let i = 0; i < 12; i++) {
      const w = i < 2 ? detail(0.304, 0.431) : detail(0.084, 0.255);
      springRock(
        u + detail(-0.55, 0.47),
        detail(0.41, 1.73),
        -0.38 * w,
        w,
        w * detail(0.91, 1.43),
        w * detail(0.78, 1.39),
        detail(-45, 59),
        1.06,
      );
    }
  }
  shrub(mouth - 1.49, source - 2.87, high + 1.22, 0.83, true);
  shrub(mouth + 1.03, source - 2.57, high + 1.34, 0.77, true);

  const brow = springRock(-0.233, -2.221, 0.542, 0.821, 1.87, 0.898, 13, 0.972);
  plantLedge(brow, mouth - 0.083, source - 2.099, 0.73, 0.66, 0.79, 5);
  const crown = springRock(-1.821, -1.84, 0.39, 0.716, 1.741, 0.862, 34, 1.06);
  plantLedge(crown, mouth - 1.742, source - 1.73, 0.55, 0.579, 0.56, 4);
  shrub(mouth - 1.568, source - 2.236, high + 0.834, 0.61);
  shrub(mouth + 0.375, source - 2.58, high + 1.16, 0.433);
  const shelf = springRock(1.068, -0.515, -0.075, 0.638, 1.574, 0.772, -27, 1.043);
  plantLedge(shelf, mouth + 1.32, source - 0.59, 0.423, 0.489, 0.571, 3);
  for (const [side, along, size] of [
    [-1, -22.19, 0.193],
    [-1, -22.55, 0.184],
    [1, -22.25, 0.198],
    [1, -22.02, 0.126],
    [1, -21.69, 0.175],
  ]) {
    const a = center(along) + side * (width(along) + 0.137);
    outcrop(a, along, level(along) - size * 0.38, size, size * 1.18, size * 0.855, side * 32, false, 1.11);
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
  }
  // An overhanging garden grows in the diagonal split at the
  // back of the spring. Leave an open notch just inside the bend.
  const spur = springRock(0.414, -1.69, 0.24, 0.679, 1.779, 0.613, -8, 1.125);
  plantLedge(spur, mouth + 0.558, source - 1.78, 0.47, 0.392, 0.76, 4);
  const garden = springRock(-1.37, -2.11, 1.74, 1.243, 1.118, 0.846, -41, 1.051);
  plantLedge(garden, mouth - 1.36, source - 1.96, 0.887, 0.611, 1.16, 7);
  const frondX = mouth + 0.29,
    frondV = source - 1.26;
  const [fx, fz] = world(frondX, frondV),
    fy = spur.top(fx, fz);
  if (fy !== null) fern(patch(plants, fx, fz), fronds, fx, fy, fz, 0.582, rad(-12));
  // Groups of small worn stones at the waterline, with the occasional
  // toe just under the water. The far side of each shelf stays open.
  const pebbles = random(o.seed + 99);
  const shore = (side, v, reach, w, h) => {
    const u = center(v) + side * (width(v) + reach);
    outcrop(
      u,
      v,
      level(v) - 0.16 * w,
      w,
      h,
      w * pebbles(0.716, 1.02),
      pebbles(-40, 44),
      false,
      pebbles(0.96, 1.09),
    );
  };
  for (const [side, v, w] of [
    [1, -19.56, 0.39],
    [-1, -19.97, 0.31],
    [-1, -17.71, 0.277],
    [1, -16.48, 0.31],
    [1, -13.12, 0.286],
    [-1, -11.52, 0.41],
    [1, -9.979, 0.27],
    [1, -7.012, 0.37],
    [-1, -5.49, 0.29],
    [1, -3.69, 0.319],
    [-1, -0.514, 0.44],
    [1, -0.038, 0.471],
  ]) {
    shore(side, v, w * 0.54, w, w * 1.136);
    for (let i = 0; i < 6; i++) {
      const offset = w * pebbles(-1.22, 1.44);
      const size = w * pebbles(0.154, 0.53);
      shore(side, v + offset, pebbles(-0.39, 0.54) * w, size, size * pebbles(0.61, 1.37));
    }
  }
  // Place exposed sills on the clefts in the bank, using the same
  // granite as the clusters on the beach. Leave the open faces quiet.
  const sill = (index, side, d, v, base, w, h, rz, turn, green = false) => {
    const step = steps[index],
      y = level(step.v + step.run);
    const u = center(step.v) + side * (width(step.v) + d);
    const face = outcrop(u, step.v + v, y + base * o.height, w, h * o.height, rz, turn, false, 1.029);
    if (green) plantLedge(face, u + 0.11 * side, step.v + v - 0.05, 0.67 * w, 0.714 * rz, 0.596, 3);
  };
  sill(1, 1, 0.374, 0.235, 0.419, 0.451, 1.562, 0.554, -21);
  sill(1, -1, 0.397, 0.114, 1.36, 0.424, 1.032, 0.51, -30);
  sill(1, -1, 2.479, 1.172, 0.821, 0.581, 1.227, 0.59, 37);
  sill(2, -1, 0.482, 0.226, 0.507, 0.509, 1.61, 0.568, 32);
  sill(2, 1, 0.937, 0.942, -0.118, 0.861, 1.971, 0.741, 11, true);
  sill(2, 1, 0.642, 0.397, 1.556, 0.581, 1.223, 0.447, -38);
  sill(3, -1, 0.471, 0.203, 0.38, 0.581, 1.774, 0.703, 13);
  sill(3, 1, 0.445, 0.758, -0.25, 0.414, 1.348, 0.476, -18);

  // Loose wedges in the spring notch and at the foot of the taller blocks.
  const toe = springRock(-1.182, -0.16, 0.665, 0.51, 0.787, 0.434, 36, 1.03);
  plantLedge(toe, mouth - 1.313, source - 0.127, 0.333, 0.296, 0.452, 2);
  springRock(-0.874, 0.014, 0.05, 0.297, 0.611, 0.317, 16, 1.04);
  springRock(1.1, -0.246, 0.531, 0.21, 0.519, 0.274, -31, 1.01);
  springRock(0.393, -1.061, 0.451, 0.327, 0.924, 0.307, 7, 1.182);
  springRock(-0.223, -1.557, 0.613, 0.281, 0.821, 0.269, -6, 0.986);
  for (const [u, n] of [
    [-0.465, 0.791],
    [-0.378, 1.083],
    [-0.27, 0.763],
  ]) {
    const y = brow.top(...world(mouth + u, source - 2.13));
    if (y !== null) ivy(vines, detail, brow, mouth + u, y - 0.148, n);
  }
  for (const [v, side, w] of [
    [-10.247, 1, 0.545],
    [-10.05, 1, 0.356],
    [-9.735, 1, 0.397],
  ]) {
    const u = center(v) + side * (width(v) + 1.17);
    const a = outcrop(u, v, level(v) + 0.013, w, w * 1.281, w * 0.93, pebbles(-41, 41), false, 1.04);
    if (w > 0.5) plantLedge(a, u + 0.201, v, 0.402, 0.319, 0.379, 2);
  }
  // Gradations of partly submerged pebbles at the base of each large
  // stone. Attach them to the bank so they also follow a wider channel.
  for (const [side, v, d, w] of [
    [-1, -20.461, -0.51, 0.279],
    [1, -20.794, -0.136, 0.215],
    [1, -19.911, -0.757, 0.182],
    [-1, -13.272, -0.271, 0.25],
    [1, -13.127, -0.176, 0.152],
    [1, -7.07, -0.146, 0.239],
    [-1, -6.747, -0.218, 0.182],
    [-1, -0.372, -0.782, 0.232],
    [1, -0.601, -0.558, 0.311],
  ]) {
    for (let j = 0; j < 5; j++) {
      const size = w * (j === 0 ? 1 : pebbles(0.274, 0.651));
      shore(
        side,
        v + (j === 0 ? 0 : pebbles(-0.89, 1.31) * w),
        d + (j === 0 ? 0 : w * pebbles(-1.22, 0.69)),
        size,
        size * pebbles(0.63, 1.284),
      );
    }
  }
  // Partly submerged stones catch broken reflections at the pool edges.
  // The third value places the crown relative to the surface of the pool.
  for (const [u, v, top, w] of [
    [-1.026, -20.35, 0.156, 0.241],
    [-1.21, -20.1, -0.02, 0.196],
    [-0.93, -20.05, -0.087, 0.113],
    [0.739, -20.91, 0.221, 0.235],
    [0.565, -20.66, 0.071, 0.193],
    [0.521, -20.34, -0.05, 0.111],
    [0.776, -19.77, -0.028, 0.167],
    [0.919, -19.576, 0.131, 0.183],
    [1.117, -19.681, 0.236, 0.271],
    [-1.144, -0.159, 0.105, 0.183],
    [-1.006, -0.033, -0.062, 0.148],
    [-1.426, -0.107, 0.048, 0.122],
    [1.287, -0.403, 0.181, 0.256],
    [1.169, -0.491, -0.053, 0.179],
    [1.454, -0.222, 0.032, 0.144],
    [1.593, -0.343, 0.067, 0.156],
    [1.837, 0.62, 0.135, 0.171],
    [1.523, 0.844, -0.092, 0.139],
    [1.676, 0.76, -0.017, 0.099],
  ]) {
    const h = 0.881 * w + Math.abs(top);
    outcrop(
      u * o.width,
      v,
      level(v) + top - h,
      w,
      h,
      pebbles(0.761, 1.273) * w,
      pebbles(-51, 56),
      false,
      1.071,
    );
  }
  // A small crown of ivy hangs into the shaded part of the inlet.
  for (const [u, n] of [
    [-0.927, 0.82],
    [-0.788, 1.123],
    [-0.682, 0.628],
  ]) {
    const y = garden.top(...world(mouth + u, source - 2.11));
    if (y !== null) ivy(vines, detail, garden, mouth + u, y - 0.226, n);
  }
  // Lower, weathered caps soften the outer banks where the trees
  // open a sight line to the tall rock supporting a shelf.
  for (const [u, v, height, w, h, turn] of [
    [-6.27, -20.634, 0.116, 1.194, 1.873, 28],
    [-7.925, -18.268, -2.652, 1.103, 1.789, -21],
    [-5.051, -10.573, -0.912, 1.26, 1.914, 15],
    [-4.614, -7.39, 0.459, 1.117, 1.537, -18],
    [7.742, -13.446, 0.026, 1.365, 1.542, 24],
    [7.326, -6.163, -0.53, 1.071, 1.762, -27],
  ]) {
    const y = level(v) + height * o.height;
    const face = outcrop(u, v, y - h, w, h, 0.885 * w, turn, false, 1.06);
    plantLedge(face, u, v, w * 0.698, w * 0.712, w * 0.916, 5);
    shrub(u + 0.104, v - 0.21, y - 0.33, 0.657 * w, true);
  }
  // A few smaller planted pieces interrupt the steeper banks. They
  // overlap the cut faces, leaving the middle of each lip exposed.
  sill(1, 1, 1.41, -0.514, 2.593, 0.908, 1.118, 0.858, -24, true);
  sill(1, -1, 1.832, 0.52, 1.419, 0.815, 1.034, 0.89, -21, true);
  sill(2, -1, 0.568, -0.421, 3.123, 0.638, 0.872, 0.553, 34, true);
  sill(3, 1, 1.376, 0.533, 2.342, 0.754, 0.758, 0.618, -31, true);
  sill(3, 1, 2.707, 1.273, 1.311, 0.739, 1.146, 0.637, -17, true);

  escarpments(land, river, o, outcrop, plantLedge, herbs);
  // Rock and fern groups interrupt the grass rim at each end of the cove.
  function dressPool() {
    const fringe = random(o.seed + 27634);
    function fringeAt(u, v, w, h) {
      const base = land.ground(...world(u, v));
      return outcrop(u, v, base - 0.286 * w, w, h, 0.919 * w, fringe(-58, 60), false, fringe(0.958, 1.05));
    }
    for (const [a, size] of [
      [0.537, 0.744],
      [1.31, 0.312],
      [2.206, 0.572],
      [2.753, 0.491],
    ]) {
      const u = (2.32 * o.width + 0.123) * Math.cos(a),
        v = 0.25 + 2.157 * Math.sin(a);
      const main = fringeAt(u, v, size, size * 1.206);
      if (size > 0.56) plantLedge(main, u + size * 0.13, v, 0.68 * size, 0.496 * size, 0.362, 1);
      for (let j = 0; j < 6; j++) {
        const angle = a + fringe(-0.221, 0.221),
          d = fringe(2.16, 2.746);
        const w = fringe(0.134, 0.336);
        fringeAt(d * o.width * Math.cos(angle), 0.228 + d * Math.sin(angle), w, w * fringe(0.72, 1.18));
      }
    }
    for (let i = 0; i < 366; i++) {
      const a = fringe(0.16, 3.07),
        d = fringe(2.423, 3.943);
      const [x, z] = world(o.width * d * Math.cos(a), 0.226 + d * Math.sin(a));
      const y = land.ground(x, z);
      if (i % 43 === 0) {
        const h = fringe(0.317, 0.707);
        if (!buried(x, y, z, h)) fern(patch(plants, x, z), fringe, x, y - 0.016, z, h, fringe(0, TAU));
      } else if (i % 13 === 0) beds.push({ x, y, z, scale: fringe(0.18, 0.379), flower: i % 5 === 0 });
      else grass.put(fringe, x, y, z, fringe(0.127, 0.243), blend(rgb(0x679426), rgb(0xaec934), fringe()));
    }
  }

  dressPool();

  // Once all the shelves are in place, take the highest surface under
  // the root, including stones that might overlap the original planting.
  function surfaceAt(x, z) {
    let y = land.ground(x, z),
      rock = null;
    for (const b of nearby(x, z)) {
      if (b.high < y || (b.x - x) ** 2 + (b.z - z) ** 2 > b.radiusSq) continue;
      const top = b.surface.top(x, z);
      if (top !== null && top >= y) {
        y = top;
        rock = b.surface;
      }
    }
    return { y, rock };
  }
  for (const root of ledgeShrubs) {
    const [x, y, z, size] = root;
    const support = surfaceAt(x, z).y;
    root[1] = Math.min(support - size * 0.11, Math.max(y, support - size * 1.11));
  }
  // A sapling needs footing across its entire root spread. Search around
  // the intended position as the cut of each stone changes with the seed.
  function foothold(u, v, w) {
    for (let i = 0; i <= 28; i++) {
      const d = 0.152 * Math.sqrt(i),
        a = i * 2.4;
      const [x, z] = world(u + Math.cos(a) * d, v + Math.sin(a) * d);
      const hit = surfaceAt(x, z);
      let supported = true;
      for (let j = 0; j < 10; j++) {
        const theta = (TAU * j) / 10;
        const under = surfaceAt(x + w * 0.682 * Math.cos(theta), z + w * 0.682 * Math.sin(theta)).y;
        if (Math.abs(under - hit.y) > 0.403 * w) {
          supported = false;
          break;
        }
      }
      if (supported) return { x, z, ...hit };
    }
  }
  for (const [across, along, w, h, kind, a] of [
    [-4.347, -25.028, 0.971, 1.088, 6, 0.941],
    [-1.09, -23.949, 0.643, 0.711, 7, 4.13],
    [3.188, -24.61, 0.862, 0.948, 0, 3.97],
    [-4.34, -17.488, 0.743, 0.801, 7, 1.054],
    [3.68, -15.923, 0.72, 0.754, 1, 0.983],
    [8.712, -12.393, 0.74, 0.839, 1, 3.41],
    [-2.509, -9.351, 0.762, 0.84, 6, 0.439],
    [7.831, -8.352, 0.703, 0.704, 3, 0.574],
    [-3.491, -3.137, 0.694, 0.841, 7, 4.063],
  ]) {
    const spot = foothold(across, along, w);
    if (!spot) continue;
    const { x, y, z, rock } = spot;
    const [u, v] = river.local(x, z);
    if (rock) carpet(rock, u, v, w * 1.509, w * 1.338);
    river.saplings.push({ x, z, y: y - 0.117, w, h, kind, a });
    for (const root of trees) {
      const d = Math.hypot(x - root[0], z - root[2], (y - root[1]) * 0.648);
      root[3] *= 0.433 + 0.567 * smooth(0.781, 2.118, d);
    }
  }

  grass.trim(buried);
  beds.forEach(plant);

  // Larger ferns live in sheltered clefts, with an open view of the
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
      fern(patch(plants, x, z), fronds, x, y - 0.028, z, size * 1.21, fronds(0, TAU));
      break;
    }
  }
  const margin = pal.paint(
    `
    uniform sampler2D blades;
    void main(){
    vec4 f=noise4(P.xz*.17);
    vec3 n=normalize(N);
    vec2 grassUV=vec2(P.x-P.z,-P.x-P.z)*.15;
    float nap=texture2D(blades,grassUV,-.76).r-.44;
    float distant=smoothstep(.017,.039,fwidth(P.x));
    vec3 turf=C*(1.+dot(f,vec4(.2,.12,.095,.08))+(.52+.62*distant)*nap);
    turf+=distant*(vec3(.041,.031,.003)+vec3(.071,.055,.031)*noise4(P.xz*.043).r);
    vec3 granite=vec3(.586,.539,.512)+f.b*.056;
    float green=smoothstep(.28,.79,n.y+f.b*.19)*smoothstep(-.08,.12,U.x+f.b*.094);
    vec3 material=mix(granite,turf,green);
    vec3 lit=mix(shade(material,n,.69),material,.26);
    gl_FragColor=vec4(lit,1.-.74*green);
  }`,
    { blades: pal.blades },
  );
  // The river margin shader reads only the signed distance in U.x.
  // Each carpet has distance one, leaving just the banks to sample.
  margin.defaultAttributeValues.uv = [1024, 0];
  const name = 'Cascade • turf shoulders and damp margins';
  const { uv } = moss.add(group, margin, name).geometry.attributes;
  const distance = new Int16Array(uv.count);
  for (let i = 0; i < uv.count; i++) distance[i] = uv.array[2 * i];
  uv.array = distance;
  uv.itemSize = 1;
  for (const s of carpets.values()) s.add(group, margin, name);
  const bedrock = pal.paint(`
    void main(){
      vec3 lithic=shade(C,normalize(N),.43);
      // Scattered blue light reaches the cleft behind the falling water.
      vec3 reflected=vec3(.216,.262,.334)+noise4(P.xz*.068+P.y*.021).b*.039;
      gl_FragColor=vec4(lithic*.68+reflected*.77,.74);
    }`);
  core.add(group, bedrock, 'Cascade • bedrock', true);
  for (const s of plants.values()) s.add(group, pal.plants, 'Cascade • hanging vines and bank plants');
  // The forest keeps buried() during its build. Release completed
  // batches before that closure leaves this scope.
  carpets.clear();
  plants.clear();
  for (const side of vines.leaves) side.build();
  return buried;
}
