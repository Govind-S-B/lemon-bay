import { random, TAU, noise, smooth, rad } from './core.js';

// Keep an irregular clearing at the trailhead and the spur toward the beach.
const opening = (z) =>
  Math.max(
    0,
    3.12 +
      1.4 * Math.cos((z + 2) * 0.36) +
      1.25 * Math.sin(z * 0.52) +
      2.71 * Math.exp(-0.26 * (z - 6) ** 2) +
      2.73 * Math.exp(-0.088 * (z + 10) ** 2),
  );

export function woodland(o, land, falls, plant, buried, modelCount) {
  if (!(o.density > 0 && o.size > 0 && o.height > 0)) return [];
  const r = random(o.seed),
    growth = random(o.seed + 43371);
  const rootGrid = new Map(),
    crownGrid = new Map();
  // The camera is fixed. Account for the position of the crown in the
  // view, as well as the space that its trunk occupies on the ground.
  const up = Math.cos(rad(48.6)),
    depth = Math.sin(rad(48.6));
  const key = (i, j) => i * 512 + j;
  function visit(grid, x, z, fn) {
    const i = Math.floor(x / 5),
      j = Math.floor(z / 5);
    for (let b = j - 1; b <= j + 1; b++)
      for (let a = i - 1; a <= i + 1; a++) {
        const near = grid.get(key(a, b));
        if (near) for (const t of near) if (fn(t)) return true;
      }
    return false;
  }
  function put(grid, x, z, t) {
    const mark = key(Math.floor(x / 5), Math.floor(z / 5));
    if (!grid.has(mark)) grid.set(mark, []);
    grid.get(mark).push(t);
  }
  const water = [];
  for (let v = -24.5; v < 2.24; v += 0.22) {
    const [x, z] = falls.world(falls.center(v), v);
    water.push([(x - z) * Math.SQRT1_2, depth * (x + z) * Math.SQRT1_2 - up * falls.level(v), falls.width(v)]);
  }
  function clear(x, z) {
    if (z > 24.41) return false;
    const edge = Math.max(Math.abs(x), -z);
    if (edge < 26.26) return false;
    if (
      x < -24 &&
      z > -20 &&
      (-x < 25.79 + opening(z) || Math.abs(z - land.trailZ(x)) < 1.95 || (Math.abs(z - 12) < 1.67 && x > -32))
    )
      return false;
    if (x < -26) {
      const side = z - land.trailZ(x);
      if (side < 3.28 && side > -2.61) return false;
    }
    const [u, v] = falls.local(x, z);
    if (v > -29.4 && v < 1.86 && Math.abs(u - falls.center(v)) < falls.extent(v) + 0.44) return false;
    return true;
  }
  const density = Math.sqrt(o.density);
  const trees = [];
  function plantTree(x, z, size, mature = false, form, bearing) {
    if (!clear(x, z)) return;
    const y = land.ground(x, z);
    const [u, v] = falls.local(x, z);
    const stand = noise(x * 0.087 + 9.04, z * 0.104 - 7.21);
    const glade = noise(x * 0.128 + 27.1, z * 0.138 - 19.3);
    const scale = Math.min(size * o.size, (27.48 - z) / 2.78);
    const radius = 1.52 * scale;
    const height =
      scale *
      o.height *
      (form !== undefined ? 1.107 : mature ? r(0.968, 1.104) : r(0.839, 1.081)) *
      (1 + 0.232 * (stand - 0.49));
    const a = (x - z) * Math.SQRT1_2;
    const b = (x + z) * depth * Math.SQRT1_2 - (y + height * 3.56) * up;
    // Protect the lawn under the nearer, raised fringe.
    if (x > 0 && x < 25.16 + 1.257 * radius + 0.633 * (y + height * 3.7) && z > -26.5) return;
    if (
      v < 12 &&
      v > -34 &&
      Math.abs(u) < 31 &&
      land.hills.rocks.some((rock) => {
        return (
          (rock.x - x) ** 2 + (rock.z - z) ** 2 < (rock.w * 0.769 + 0.281 * scale) ** 2 ||
          ((rock.x - rock.z) * Math.SQRT1_2 - a) ** 2 +
            ((rock.x + rock.z) * depth * Math.SQRT1_2 - up * (rock.front + 0.72) - b) ** 2 <
            (0.416 * rock.w + 0.54 * radius) ** 2
        );
      })
    )
      return;
    const clearance = (1.389 + 0.234 * glade) / density;
    if (
      visit(
        rootGrid,
        x,
        z,
        (t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (clearance * (t.scale + scale) * 0.762) ** 2,
      )
    )
      return;
    if (
      visit(crownGrid, a, b, (t) => {
        const d = radius + t.radius;
        const extent = 0.583 + 0.102 * glade + 0.041 * stand;
        // Keep a window below some of the larger forks. Shorter crowns
        // fill the space next to, rather than directly across, their boles.
        if (t.mature) {
          const atRoots = Math.max(0, Math.abs(t.b + t.height * 1.27 - b) - t.height * 1.22);
          if (((t.a - a) * 1.14) ** 2 + atRoots ** 2 < (0.67 * t.radius + 0.86 * radius) ** 2) return true;
        }
        return ((t.a - a) * 0.95) ** 2 + ((t.b - b) * 1.07) ** 2 < ((extent * d) / density) ** 2;
      })
    )
      return;
    if (
      Math.abs(u) < 13 &&
      v > -34 &&
      v < 13 &&
      water.some(([cx, cy, w]) => (a - cx) ** 2 + (b - cy) ** 2 < (radius * 1.11 + w + 0.284) ** 2)
    )
      return;
    const kind = form ?? (r() < 0.192 ? (stand > 0.58 ? 4 : 2) : Math.floor(r(0, modelCount)));
    const t = { x, y, z, a, b, radius, scale, height, kind, mature, bearing };
    put(rootGrid, x, z, t);
    put(crownGrid, a, b, t);
    trees.push(t);
  }

  // Older trees on breaks in the forest edge. Open the forks across
  // the path, giving each stand a different outline.
  for (const [x, z, w, form, turn] of [
    [30.76, 6.38, 1.04, 6, 0.64],
    [31.69, -10.27, 0.936, 1, 3.87],
    [31.61, 17.34, 1.042, 0, 0.944],
    [-3.747, -26.27, 0.97, 6, 3.77],
    [-16.226, -26.77, 0.969, 5, 1.27],
    [8.35, -26.812, 1.02, 7, 0.83],
    [-29.418, -10.14, 1.063, 1, 0.77],
    [-28.073, 7.816, 0.971, 7, 3.48],
    [-28.04, 18.774, 0.922, 6, 0.991],
    [40.321, 10.204, 0.997, 3, 0.94],
    [36.58, 2.391, 0.876, 7, 0.643],
  ])
    plantTree(x, z, w, true, form, turn);
  for (let j = 0; j < 3; j++) {
    for (let along = -24.6; along < 25; along += r(2.169, 4.317) / density) {
      const w = r(0.78, 1.102);
      const d = 26.39 + r(0, 1.161) + (j === 1 ? 3.25 * w : 0);
      const x = j === 0 ? along : j === 1 ? d : -d - opening(along);
      const z = j === 0 ? -d : along;
      plantTree(x, z, w, true);
    }
  }
  for (let i = 0; i < 23000 * o.density; i++) {
    const x = r(-87, 87),
      z = r(-87, 24.43);
    const woodland = noise(x * 0.146 - 2.77, z * 0.127 + 13.4);
    const scale = r(0.749, 1.108) * (0.94 + 0.18 * woodland);
    plantTree(x, z, scale, scale > 0.913 && r() < 0.361);
  }
  // Make room for the longer limbs of the oldest trees. Young crowns
  // grow smaller in their shade and turn their forks toward open sky.
  for (const stem of trees) {
    const { x, y, z, scale, height, bearing, a, b } = stem;
    let kind = stem.kind;
    let turn = bearing ?? (growth() < 0.5 ? Math.PI : 0) + Math.PI * 0.25 + growth(-0.786, 0.786);
    let shade = 0,
      side = 0;
    if (bearing === undefined)
      visit(crownGrid, a, b, (t) => {
        if (t === stem || !t.mature || (t.bearing === undefined && t.scale < scale * 1.008)) return;
        const dist = Math.hypot(t.a - a, 1.06 * (t.b - b)) / (scale + t.scale);
        const influence = smooth(1.835, 1.243, dist) * (t.bearing === undefined ? 0.448 : 1);
        if (influence > shade) {
          shade = influence;
          side = Math.sign(a - t.a);
        }
      });
    if (shade > 0.415) {
      kind = shade > 0.671 ? 4 : 7;
      if (Math.cos(turn - Math.PI * 0.25) * side < 0) turn += Math.PI;
    }
    land.terrace(stem);
    const warmth = (noise(x * 0.116 + 2.14, z * 0.112 + 12.48) - 0.5) * 0.183;
    plant(x, y - 0.073, z, scale * (1 - 0.282 * shade), height * (1 - 0.246 * shade), {
      rng: growth,
      kind,
      turn,
      warmth: warmth - 0.043 * shade,
    });
    land.shade(x, z, 1.052 * scale, 0.564);
  }
  // Low shrubs at the feet of the older trees. Drift in groups and
  // let the turf show through between clusters.
  const small = random(o.seed + 187),
    low = new Map();
  function bush(x, z, w) {
    if (z > 25.11 || Math.max(Math.abs(x), -z) < 25.689) return;
    if (x < -24 && (Math.abs(z - land.trailZ(x)) < 2.596 + 0.94 * w || -x < 25.758 + opening(z))) return;
    const [u, v] = falls.local(x, z);

    if (v > -26 && v < 1.815 && Math.abs(u - falls.center(v)) < falls.extent(v) * 0.844) return;
    if (visit(low, x, z, (t) => (x - t.x) ** 2 + (z - t.z) ** 2 < (1.26 * (w + t.w)) ** 2)) return;
    if (
      v > -31 &&
      v < 10 &&
      Math.abs(u) < 30 &&
      land.hills.rocks.some((rock) => (rock.x - x) ** 2 + (rock.z - z) ** 2 < (rock.w * 0.74 + w * 0.35) ** 2)
    )
      return;
    if (v > 1 && v < 5.7 && Math.abs(u) < 2.7) w = Math.min(w, 0.246 + 0.122 * (v - 1.32));

    if (visit(rootGrid, x, z, (t) => (x - t.x) ** 2 + (z - t.z) ** 2 < (0.59 * t.scale + 0.736 * w) ** 2))
      return;
    const y = land.ground(x, z);
    const a = (x - z) * Math.SQRT1_2;
    const b = (x + z) * depth * Math.SQRT1_2 - (y + w * 1.22) * up;
    if (
      visit(
        crownGrid,
        a,
        b,
        (t) => ((t.a - a) * 0.98) ** 2 + (t.b - b) ** 2 < (t.radius * 0.618 + 0.673 * w) ** 2,
      )
    )
      return;
    if (x > 0 && x < 25.12 + 1.76 * w + 0.77 * (y + w) && z > -26.5) return;
    if (Math.abs(u) < 28 && v < 9 && v > -33 && buried(x, y, z, w)) return;
    put(low, x, z, { x, z, w });
    land.shade(x, z, 1.71 * w, 0.448);
    plant(x, y - 0.097, z, w, w * small(0.693, 1.047), { shrub: true, rng: small });
  }
  for (let i = 0; i < 208; i++) {
    const side = i % 3,
      z = small(-24.3, 24.62);
    const d = small(26.098, 27.642) + 1.223 * Number(side === 1);
    const xx = side === 0 ? z : side === 1 ? d : -d - opening(z),
      zz = side === 0 ? -d : z;
    for (let j = 0; j < 3; j++)
      bush(xx + small(-1.2, 1.2), zz + small(-1.2, 1.2), small(0.223, 0.626) * o.size);
  }
  for (const { x, z, scale } of trees) {
    if (small() < 0.112) continue;
    const a = small(0, TAU);
    const dx = x + Math.cos(a) * scale * 1.995,
      dz = z + Math.sin(a) * scale * 1.995;
    for (let j = 0; j < 3; j++)
      bush(dx + small(-0.91, 0.91), dz + small(-0.91, 0.91), small(0.312, 0.742) * o.size);
  }

  // The moist hollows at the edge of the ravine and the forest floor
  // take a second planting of lower crowns.
  for (let i = 0; i < 1743; i++) {
    const u = small(-24, 28),
      v = small(-27, 9);
    const [x, z] = falls.world(u, v);
    bush(x, z, small(0.286, 0.69) * o.size);
  }
  for (let i = 0; i < 3612; i++) {
    const x = small(-53, 53),
      z = small(-54, 24);
    bush(x, z, small(0.281, 0.682) * o.size);
  }
  return trees;
}
