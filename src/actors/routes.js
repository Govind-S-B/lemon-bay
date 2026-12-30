import { catalog, LIMIT, starterLot } from '../simulation/economy.js';
import { population } from './neighbours.js';

// Preferred doorsteps in half-plot units, measured from the centre.
const doors = {
  press: [1.4, -0.117],
  news: [-0.18, 1.4],
  pizza: [0.242, 1.3],
  coffee: [1.32, -0.18],
  market: [-0.513, 1.4],
  factory: [0.361, 1.3],
  tower: [1.3, -0.1],
};
const hallStops = [[-0.776, 1.331], [0.219, 1.351], [1.367, 1.351], [1.367, 0.239], [1.323, -0.675]];
const verge = LIMIT + 1.28;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// Axis separation bounds distance. Keep exact hypot for close calls and ties.
const span = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const apart = (a, b, r) => span(a, b) > r || dist(a, b) > r;
function between(a, b, f, p = [0, 0]) {
  p[0] = a[0] + (b[0] - a[0]) * f;
  p[1] = a[1] + (b[1] - a[1]) * f;
  return p;
}
const translated = (p, d, x = 1) => [p[0] + x * d[0], p[1] + x * d[1]];
export function layoutKey(state) {
  let key = '';
  for (const id in state.sites) {
    const { plot } = state.sites[id];
    key += id + (plot ? ':' + plot[0] + ',' + plot[1] : '?') + '|';
  }
  return key;
}

// Slab intersection on the open interior lets paths graze a corner.
function crosses(a, b, { center, half }, extra = 0) {
  const r = half + extra - 0.00001;
  let start = 0, end = 1;
  for (let axis = 0; axis < 2; axis++) {
    const d = b[axis] - a[axis],
      e = center[axis] - a[axis];
    if (Math.abs(d) < 0.00001) {
      if (Math.abs(e) >= r) return false;
      continue;
    }
    const left = (e - r) / d,
      right = (e + r) / d;
    start = Math.max(start, Math.min(left, right));
    end = Math.min(end, Math.max(left, right));
    if (end <= start) return false;
  }
  return true;
}
// Spatial bins are shared across clearances. Every plot gets its widest
// clearance, then each candidate still goes through the exact slab test.
function partition(plots) {
  const full = (a, b, extra) => !plots.some((box) => crosses(a, b, box, extra));
  if (plots.length < 8) return full;
  // Twelve four-tile bins cover [-24, 24]. An outlying coach gate
  // starts in the outer bin, which also contains the verge.
  const cells = Array.from({ length: 144 }, () => []);
  const bin = (x) => Math.min(11, Math.max(0, (x + 24) >> 2));
  for (const box of plots) {
    const [x, z] = box.center, r = box.half + 0.59;
    for (let j = bin(z - r); j <= bin(z + r); j++)
      for (let i = bin(x - r); i <= bin(x + r); i++) cells[j * 12 + i].push(box);
  }
  return (a, b, extra) => {
    if (extra > 0.59) return full(a, b, extra);
    let x = bin(a[0]), z = bin(a[1]);
    const u = bin(b[0]), v = bin(b[1]);
    const sx = u > x ? 1 : -1, sz = v > z ? 1 : -1;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    while (true) {
      const cell = cells[z * 12 + x];
      for (let i = 0; i < cell.length; i++) if (crosses(a, b, cell[i], extra)) return false;
      if (x === u && z === v) return true;
      // Step across the first bin boundary hit by the segment.
      if (z === v || (x !== u &&
          (4 * x - 22 + 2 * sx - a[0]) / dx < (4 * z - 22 + 2 * sz - a[1]) / dz)) x += sx;
      else z += sz;
    }
  };
}
function navigation(plots, margin, test = partition(plots)) {
  const clear = (a, b, extra = margin) => test(a, b, extra);
  const safe = (p, extra = margin) => p.every((v) => Math.abs(v) <= verge) && test(p, p, extra);
  const pool = [null];
  for (const { center, half } of plots) {
    const r = half + margin;
    for (const x of [-r, r])
      for (const z of [-r, r]) {
        const p = [center[0] + x, center[1] + z];
        if (safe(p)) pool.push(p);
      }
  }
  // One bit per corner pair. Expand a row only when A* reaches it.
  // Each undirected edge is tested once. Slots 0 and n are per trip.
  const n = pool.length;
  const words = (n + 31) >> 5;
  const arcs = new Uint32Array(n * words);
  const searched = new Uint8Array(n), prev = new Uint16Array(n + 1);
  const cost = new Float64Array(n + 1), bound = new Float64Array(n + 1);
  function connect(from, to) {
    if (clear(from, to)) return [from, to];
    pool[0] = from;
    pool[n] = to;
    cost.fill(Infinity);
    bound.fill(Infinity);
    cost[0] = 0;
    let j = 0;
    function relax(i) {
      if (cost[j] >= cost[i] || cost[j] + span(pool[j], pool[i]) >= cost[i]) return;
      const d = cost[j] + dist(pool[j], pool[i]);
      if (d < cost[i]) {
        cost[i] = d;
        bound[i] = d + dist(pool[i], to);
        prev[i] = j;
      }
    }
    for (let i = 1; i < n; i++) if (clear(from, pool[i])) relax(i);
    for (;;) {
      // Keep original corner order on equal estimated distances.
      let best = Infinity;
      for (let i = 1; i <= n; i++)
        if (bound[i] < best) {
          best = bound[i];
          j = i;
        }
      if (best === Infinity) return null;
      if (j === n) break;
      if (!searched[j]) {
        searched[j] = 1;
        for (let i = 1; i < n; i++) {
          if (!searched[i] && clear(pool[j], pool[i])) {
            arcs[j * words + (i >> 5)] |= 1 << i;
            arcs[i * words + (j >> 5)] |= 1 << j;
          }
        }
      }
      for (let k = 0; k < words; k++)
        for (let r = arcs[j * words + k]; r; r &= r - 1)
          relax((k << 5) + 31 - Math.clz32(r & -r));
      if (best < cost[n] && clear(pool[j], to)) relax(n);
      // Settled corners cannot be relaxed or selected again.
      cost[j] = -1;
      bound[j] = Infinity;
    }
    const chain = [];
    for (let j = n; j; j = prev[j]) chain.push(pool[j]);
    chain.push(from);
    return chain.reverse();
  }

  function landing({ center, half }, preferred, busy, reachable) {
    const ideal = translated(center, preferred, half);
    // Only constrained stops need to try the rest in ranked order.
    const ranked = reachable && [];
    let best, score = Infinity;
    function consider(p) {
      if (span(p, ideal) >= score || !safe(p)) return;
      let crowd = 0;
      for (const b of busy)
        if (span(p, b) < 1.172)
          crowd += Math.max(0, 1.172 - dist(b, p)) * 5.2;
      const cost = dist(ideal, p) + crowd;
      if (cost === 0 && p === ideal) return !reachable || reachable(p);
      if (reachable) ranked.push({ p, cost });
      else if (cost < score) {
        score = cost;
        best = p;
      }
    }
    if (consider(ideal)) return ideal;
    for (const side of [-1, 1])
      for (const length of [half + 0.74, half + margin])
        for (const v of [0, -0.54, 0.54, -0.93, 0.93]) {
          const a = side * length, b = v * half;
          consider([center[0] + a, center[1] + b]);
          consider([center[0] + b, center[1] + a]);
        }
    return reachable ? ranked.sort((a, b) => a.cost - b.cost).find(({ p }) => reachable(p))?.p : best;
  }
  function contour(points, bend = 0) {
    const chain = [points[0]];
    const roomy = (a, b) => safe(b, 0.315) && clear(a, b, 0.315);
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1],
        b = points[k],
        d = dist(a, b);
      if (d < 0.0001) continue;
      const n = Math.ceil(d / 6), away = [(a[1] - b[1]) / d, (b[0] - a[0]) / d];
      let s = a;
      for (let j = 0; j < n; j++) {
        const t = between(a, b, (j + 1) / n);
        const mid = translated(
          between(s, t, 0.493),
          away,
          bend * Math.cos(k * 2.614 + j * 2.11) * Math.min(1, d / 4),
        );
        if (roomy(s, mid) && roomy(mid, t)) chain.push(mid);
        chain.push(t);
        s = t;
      }
    }
    // The diagonal of a 1.5-tile square is shorter than 0.624 / 0.289.
    const inset = (p, q) => between(p, q, span(p, q) <= 1.5 ? 0.289 : Math.min(0.289, 0.624 / dist(p, q)));
    let pts = chain;
    for (let i = 0; i < 3; i++) {
      const result = [pts[0]];
      for (let k = 1; k < pts.length - 1; k++) {
        const f = inset(pts[k], pts[k - 1]), g = inset(pts[k], pts[k + 1]);
        if (roomy(f, g)) result.push(f, g);
        else result.push(pts[k]);
      }
      result.push(pts[pts.length - 1]);
      pts = result;
    }
    return pts;
  }
  return { safe, landing, connect, contour, clear };
}

// Only pointAt exposes a coordinate tuple. Reuse scratch points
// for the position and the two samples that estimate a heading.
const before = [0, 0], middle = [0, 0], after = [0, 0];
export function walkPath(input) {
  const points = [], offsets = [];
  let length = 0;
  for (const p of input) {
    if (points.length) {
      const d = dist(points[points.length - 1], p);
      if (d < 0.0002) continue;
      length += d;
    }
    points.push(p);
    offsets.push(length);
  }
  function at(t, scratch) {
    if (t <= 0) return points[0];
    if (t >= length) return points[points.length - 1];
    let lo = 0, hi = points.length - 1;
    while (hi - lo > 1) {
      const k = (hi + lo) >> 1;
      if (offsets[k] < t) lo = k;
      else hi = k;
    }
    const a = points[lo], b = points[hi];
    const f = (t - offsets[lo]) / (offsets[hi] - offsets[lo]);
    const p = between(a, b, f, scratch);
    if (a.length > 2) p[2] = a[2] + (b[2] - a[2]) * f;
    else if (p.length > 2) p.pop();
    return p;
  }
  function sample(distance) {
    const p = at(distance, middle),
      a = at(distance - 0.164, before),
      b = at(distance + 0.164, after);
    const pose = { x: p[0], z: p[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    if (p[2] != null) pose.height = p[2];
    return pose;
  }
  return { points, length, sample, pointAt: t => at(t) };
}

export function streets(state, atWindow = new Map()) {
  const plots = {};
  for (const [id, { plot: center, kind }] of Object.entries(state.sites))
    if (center) plots[id] = { center, half: catalog[kind].size / 2 };
  const lot = starterLot(state);
  if (lot) plots.lot = { center: lot, half: 1.087 };
  const boxes = Object.values(plots);
  const test = partition(boxes);
  const nav = navigation(boxes, 0.59, test),
    tight = navigation(boxes, 0.386, test);
  let footpath;
  const hall = plots.vault;
  const trails = [], roads = [], entrances = {};
  // The first stops form a crescent around the hall.
  const reserved = [];
  function dock(building, wish) {
    const p = nav.landing(building, wish, reserved) || tight.landing(building, wish, reserved);
    if (p) reserved.push(p);
    return p;
  }
  const halls = hallStops.map((wish) => dock(hall, wish));
  function route(a, b, bend) {
    if (!a || !b) return;
    const space = nav.safe(a) && nav.safe(b) ? nav : tight;
    const path = space.connect(a, b) || (space !== tight && tight.connect(a, b));
    if (!path) return;
    return walkPath(space.contour(path, bend));
  }
  for (let i = 0; i < 4; i++) {
    const arc = route(halls[i], halls[i + 1], 0.106);
    if (arc) trails.push({ line: arc, width: 0.905 });
  }
  // Extend the lane to the doorstep without crossing any other plot.
  const open = (a, b, site, extra, other) => {
    for (const box of boxes)
      if (box !== site && box !== other && crosses(a, b, box, extra)) return false;
    return true;
  };
  function apron(p, site) {
    const v = [p[0] - site.center[0], p[1] - site.center[1]];
    const q = translated(site.center, v, (site.half - 0.261) / span(site.center, p));
    if (dist(p, q) < 1.6 && open(p, q, site))
      trails.push({ line: walkPath([p, q]), width: 0.565 });
  }
  const shops = Object.keys(plots).filter((id) => id !== 'vault' && id !== 'lot');
  shops.sort((a, b) => dist(plots[a].center, hall.center) - dist(plots[b].center, hall.center));
  for (const id of shops) {
    const start = dock(plots[id], doors[state.sites[id].kind]);
    if (!start) continue;
    // dock just reserved the last stop. Join it to the closest earlier stop.
    let end, nearest = Infinity;
    for (let i = 0; i < reserved.length - 1; i++) {
      const p = reserved[i];
      if (span(start, p) >= nearest) continue;
      const d = dist(start, p);
      if (d < nearest) {
        nearest = d;
        end = p;
      }
    }
    const road = route(start, end, 0.588);
    if (!road) continue;
    roads.push([id, road]);
    entrances[id] = start;
    trails.push({ line: road, width: 0.663 });
    apron(start, plots[id]);
    if (halls.includes(end)) apron(end, hall);
  }

  // Strollers cross the grass between lanes and the square. These quieter
  // paths don't leave a permanent road.
  function at(dir, gesture = 'look') {
    const p = dock(hall, dir);
    if (p) return { position: p, look: Math.atan2(hall.center[0] - p[0], hall.center[1] - p[1]), gesture };
  }
  const visit = (loop) => loop.map(({ position, gesture, look, shop }, i) => {
    const line = route(loop.at(i - 1).position, position, i % 2 ? 0.821 : -0.871);
    return { line, gesture: shop ? 'look' : gesture, look, shop };
  }).filter((trip) => trip.line?.length > 0.1);
  // A bend can graze a building more closely than a resting pedestrian
  // can, so check each stop against the walkable space around the block.
  function villageWalks() {
    const gate = translated(hall.center, [2.62, -0.209]);
    // A clear line to any known exit path avoids another search.
    const outside = [[verge, verge]];
    function reachable(p) {
      if (!tight.safe(p)) return false;
      if (!outside.some((q) => tight.clear(p, q))) {
        const path = tight.connect(p, outside[0]);
        if (!path) return false;
        outside.push(...path.slice(1, -1));
      }
      outside.push(p);
      return true;
    }
    const entry = reachable(gate) ? { position: gate, look: -Math.PI / 2, gesture: 'door' } : null;
    const square = [
      at([1.9, 1.5], 'nod'),
      at([-0.74, 1.76]),
      at([1.47, -1.55]),
      at([1.68, 1.86], 'wave'),
      at([-1.54, 0.85]),
      at([0.64, 1.65], 'clap'),
      at([1.83, -0.93]),
    ].filter((stop) => stop && reachable(stop.position) && apart(stop.position, gate, 1.2));

    const lanes = [];
    for (const [id, road] of roads) {
      const { x, z, yaw } = road.sample(Math.min(1.5, road.length / 2));
      const clear = (p) =>
        apart(p, gate, 1.6) &&
        apart(p, entrances[id], 0.85) &&
        lanes.every((s) => apart(s.position, p, 1.15)) &&
        square.every((s) => apart(s.position, p, 1.15)) &&
        reachable(p);
      // A short or crowded street can still have a clear pavement round
      // the corner. Use it only if it joins the same stretch of village.
      const stop = [x, z];
      const position = clear(stop) ? stop : tight.landing(plots[id], [1.52, 0.74], reserved, clear);
      if (position) lanes.push({ position, look: yaw, shop: id });
    }
    // Rotate the start corner, avoiding repeat visits on an outing.
    const lengths = [[0], [1, 0, 0], [1, 2, 1], [1, 2, 3]][Math.min(lanes.length, 3)];
    const size = population(shops.length);
    const walks = Array.from({ length: size }, (_, i) => {
      const stops = [];
      const recent = new Set();
      for (let round = 0; round < lengths.length; round++) {
        const count = lengths[(round + i) % lengths.length];
        const corner = i * 2 + round;
        const inside = entry && (round === 0 || (round === 2 && (size < 5 || i % 4 === 0)));
        if (!count && !square.length) continue;
        if (inside) stops.push(entry);
        else if (square.length) stops.push(square[corner % square.length]);
        if (!count) {
          // Even a village with one stand has other places to stroll.
          stops.push(square[(corner + 1) % square.length]);
          if (inside && square.length > 1) stops.push(square[corner % square.length]);
          continue;
        }

        // Spread starting points around the village. Then walk to a
        // nearby shop, favouring streets this neighbour hasn't seen yet.
        const start = Math.floor(((i / size + round / lengths.length) % 1) * lanes.length);
        let from, prior;
        for (let k = 0; k < count; k++) {
          if (recent.size === lanes.length) recent.clear();
          // At most three shops. Distance ties prefer the previous stop's
          // ranking, then the original rotation, as in two stable sorts.
          let next, best = Infinity;
          for (let j = 0; j < lanes.length; j++) {
            const stop = lanes[(start + j) % lanes.length];
            if (stop === from || stop === prior || recent.has(stop)) continue;
            if (!from) {
              next = stop;
              break;
            }
            if (span(from.position, stop.position) > best) continue;
            const d = dist(from.position, stop.position);
            if (d < best || (d === best && prior &&
                dist(prior.position, stop.position) < dist(prior.position, next.position))) {
              next = stop;
              best = d;
            }
          }
          prior = from;
          from = next;
          recent.add(next);
          stops.push(next);
        }
      }
      return visit(stops);
    });
    return { walks, entry, stops: lanes.concat(square) };
  }
  const { walks: visits, entry, stops } = villageWalks();
  // Only the exit and the coin window can cross a plot boundary.
  const waiting = new Set();
  const quota = Math.min(5, Math.max(2, Math.ceil(shops.length / 4)));
  // Couriers go around neighbours on the Town Hall steps.
  let cashLane = entry ? null : tight;
  function stillClear(id, line) {
    // Moving an unrelated plot should not send everyone back home.
    return line.points.every((p, i, a) => !i || test(a[i - 1], p, 0.301) ||
      open(a[i - 1], p, plots[id], 0.301, hall));
  }
  function busy(id) {
    return atWindow.size >= quota || (atWindow.size === quota - 1 && waiting.values().next().value !== id);
  }
  function bankRoute(id, exit, side, book) {
    // Queue membership already proves a route exists in this layout.
    if (waiting.has(id) && busy(id)) return;
    const shop = plots[id];
    if (!shop || !exit?.length) return;
    const scale = shop.half / 2;
    const project = ([x, y, z]) => [
      shop.center[0] + scale * x,
      shop.center[1] + scale * z,
      scale * y,
    ];
    const door = exit.at(-1), edge = project(door);
    const axis = Math.abs(door[0]) > Math.abs(door[2]) ? 0 : 1;
    const lane = edge.slice(0, 2);
    lane[axis] = shop.center[axis] + Math.sign(edge[axis] - shop.center[axis]) * (shop.half + 0.641);
    if (!tight.safe(lane) || !open(edge, lane, shop, 0.324)) return;
    // Give opposite approaches their own side of the window.
    const nearest = Math.sign(lane[0] - hall.center[0]) || side;
    for (const slot of [nearest, -nearest]) {
      const x = -0.19 + slot * 0.391;
      const approach = translated(hall.center, [x, 2.652]);
      const counter = translated(hall.center, [x, 1.712]);
      if (!tight.safe(approach) || !open(approach, counter, hall, 0.33))
        continue;
      cashLane ??= navigation([...boxes, { center: entry.position, half: 0.29 }], 0.386);
      const path = cashLane.safe(lane) && cashLane.safe(approach) && cashLane.connect(lane, approach);
      const street = path
        ? walkPath(cashLane.contour(path, slot * 0.427))
        : route(lane, approach, slot * 0.427);
      if (!street) continue;
      // Reserve the last spot for the oldest outstanding request.
      waiting.add(id);
      if (busy(id)) return;
      const points = exit.map(project);
      for (const [x, z] of street.points) points.push([x, z, 0.034]);
      points.push(
        [counter[0], hall.center[1] + 2.056, 0.034],
        [...counter, slot === 1 ? 0.174 : 0.191],
      );
      const trip = book({ line: walkPath(points), slot, release: () => atWindow.delete(id) }, atWindow);
      if (!trip) continue;
      waiting.delete(id);
      atWindow.set(id, trip);
      return trip;
    }
  }
  // After yielding, rejoin via the nearest visible corner.
  function guide(from, to) {
    if (test(from, to, 0.274)) return to;
    footpath ??= navigation(boxes, 0.274, test);
    return footpath.connect(from, to)?.[1] ?? from;
  }
  return {
    trails,
    visits,
    stops,
    route,
    bankRoute,
    stillClear,
    withdraw: (id) => waiting.delete(id),
    halls,
    entrances,
    plots,
    clear: tight.clear,
    safe: tight.safe,
    guide,
  };
}
