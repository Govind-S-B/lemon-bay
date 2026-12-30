import { catalog, LIMIT, starterLot } from './economy.js';

import { population } from './actors/neighbours.js';

// Footprints are measured from the centre of each plot. A doorstep is a
// preferred direction, never a condition for being allowed to build there.
// Across the lane from each product, in multiples of the half-plot.
// The press serves the +X side. The oven, mill and farm cart load on +Z.
const doors = {
  press: [1.4, -0.117],
  news: [-0.18, 1.4],
  pizza: [0.242, 1.3],
  coffee: [1.32, -0.18],
  market: [-0.513, 1.4],
  factory: [0.361, 1.3],
  tower: [1.3, -0.1],
  mine: [0.361, 1.1],
  drill: [-0.513, 1.4],
  works: [0.242, 1.3],
};
const desk = { mine: [-0.776, 1.331], press: [0.219, 1.351], drill: [1.323, -0.675], works: [1.367, 0.239] };
const verge = LIMIT + 1.28;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const between = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const translated = (p, d, x = 1) => [p[0] + x * d[0], p[1] + x * d[1]];
export function layoutKey(state) {
  let key = '';
  for (const id in state.sites) {
    const { plot, owned } = state.sites[id];
    key += id + (plot ? ':' + plot[0] + ',' + plot[1] : owned ? '-' : '?') + '|';
  }
  return key;
}

// Slab intersection on the open interior. A route may graze a padded
// corner, but can never cut across a building.
function crosses(a, b, { center, half }, extra = 0) {
  let start = 0,
    end = 1;
  for (let axis = 0; axis < 2; axis++) {
    const d = b[axis] - a[axis],
      e = center[axis] - a[axis],
      r = half + extra - 0.00001;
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
function navigation(plots, margin) {
  const safe = (p, extra = margin) =>
    p.every((v) => Math.abs(v) <= verge) && !plots.some((box) => crosses(p, p, box, extra));
  const clear = (a, b, extra = margin) => !plots.some((box) => crosses(a, b, box, extra));
  const nodes = [];
  for (const { center, half } of plots) {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const p = translated(center, [x, z], half + margin);
        if (safe(p)) nodes.push(p);
      }
  }
  // Cache sight lines between fixed corners while planning the streets.
  // The endpoints of each walk are the only two nodes that change.
  const links = new Map();
  function visible(pool, a, b) {
    if (a === 0 || b === pool.length - 1) return clear(pool[a], pool[b]);
    const key = Math.min(a, b) * pool.length + Math.max(a, b);
    if (!links.has(key)) links.set(key, clear(pool[a], pool[b]));
    return links.get(key);
  }
  function connect(from, to) {
    if (clear(from, to)) return [from, to];
    const pool = [from, ...nodes, to];
    const n = pool.length;
    // Euclidean distance is a lower bound on the distance still to walk.
    // Expand the most promising corners first on a long shop-to-shop path.
    const remaining = pool.map((p) => dist(p, to));
    const cost = new Float64Array(n).fill(Infinity),
      done = new Uint8Array(n),
      prev = [];
    cost[0] = 0;
    for (let k = 0; k < n; k++) {
      let j = -1,
        best = Infinity;
      for (let i = 0; i < n; i++) {
        const estimate = cost[i] + remaining[i];
        if (!done[i] && estimate < best) {
          best = estimate;
          j = i;
        }
      }
      if (j === -1) return null;
      if (j === n - 1) break;
      done[j] = 1;
      for (let i = 1; i < n; i++) {
        if (done[i]) continue;
        const total = cost[j] + dist(pool[j], pool[i]);
        if (total < cost[i] && visible(pool, j, i)) {
          cost[i] = total;
          prev[i] = j;
        }
      }
    }
    const chain = [];
    for (let j = n - 1; j !== undefined; j = prev[j]) chain.push(pool[j]);
    return chain.reverse();
  }

  function landing(place, preferred, busy, reachable) {
    const { center, half } = place;
    const ideal = translated(center, preferred, half);
    const opts = [ideal];
    for (const side of [-1, 1])
      for (const length of [half + 0.74, half + margin]) {
        for (const v of [0, -0.54, 0.54, -0.93, 0.93]) {
          opts.push(
            translated(center, [side * length, v * half]),
            translated(center, [v * half, side * length]),
          );
        }
      }
    const rank = (p) => dist(ideal, p) + busy.reduce((s, b) => s + Math.max(0, 1.172 - dist(b, p)) * 5.2, 0);
    return opts
      .filter((p) => safe(p))
      .sort((a, b) => rank(a) - rank(b))
      .find(reachable);
  }
  function contour(points, bend = 0) {
    if (!points) return;
    const chain = [points[0]];
    const roomy = (a, b) => safe(b, 0.315) && clear(a, b, 0.315);
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1],
        b = points[k],
        d = dist(a, b);
      if (d < 0.0001) continue;
      const n = Math.max(1, Math.ceil(d / 6));
      for (let j = 0; j < n; j++) {
        let s = between(a, b, j / n),
          t = between(a, b, (j + 1) / n);
        const away = [(a[1] - b[1]) / d, (b[0] - a[0]) / d];
        const mid = translated(
          between(s, t, 0.493),
          away,
          bend * Math.cos(k * 2.614 + j * 2.11) * Math.min(1, d / 4),
        );
        if (roomy(s, mid) && roomy(mid, t)) chain.push(mid);
        chain.push(t);
      }
    }
    let pts = chain;
    for (let i = 0; i < 3; i++) {
      const result = [pts[0]];
      for (let k = 1; k < pts.length - 1; k++) {
        const f = between(pts[k], pts[k - 1], Math.min(0.289, 0.624 / dist(pts[k], pts[k - 1])));
        const g = between(pts[k], pts[k + 1], Math.min(0.289, 0.624 / dist(pts[k], pts[k + 1])));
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

export function walkPath(points) {
  const line = [];
  let length = 0;
  for (const p of points) {
    const prev = line[line.length - 1];
    if (prev) {
      const d = dist(prev.p, p);
      if (d < 0.0002) continue;
      length += d;
    }
    line.push({ p, at: length });
  }
  function at(t) {
    if (t <= 0) return line[0].p;
    if (t >= length) return line[line.length - 1].p;
    let lo = 0,
      hi = line.length - 1;
    while (hi - lo > 1) {
      const k = (hi + lo) >> 1;
      if (line[k].at < t) lo = k;
      else hi = k;
    }
    const a = line[lo],
      b = line[hi];
    const f = (t - a.at) / (b.at - a.at);
    const p = between(a.p, b.p, f);
    if (a.p.length > 2) p.push(a.p[2] + (b.p[2] - a.p[2]) * f);
    return p;
  }
  function sample(distance) {
    const [x, z, height] = at(distance),
      p = at(distance - 0.164),
      q = at(distance + 0.164);
    const pose = { x, z, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) };
    if (height != null) pose.height = height;
    return pose;
  }
  return { points: line.map((x) => x.p), length, sample, pointAt: at };
}

export function streets(state, atWindow = new Map()) {
  const plots = {},
    { exhibit } = state;
  for (const [id, site] of Object.entries(state.sites)) {
    const { plot: center, kind } = site;
    const spec = exhibit ? exhibit[id] : catalog[kind];
    if (center) plots[id] = { center, half: spec.size * 0.5 };
  }
  let lot = null;
  if (exhibit) {
    const p = exhibit.works.plot;
    if (
      !state.sites.works.owned &&
      !Object.values(plots).some(({ center, half }) => p.every((v, i) => Math.abs(v - center[i]) < half + 2))
    )
      lot = p;
  } else lot = starterLot(state);
  if (lot) plots.lot = { center: lot, half: 1.087 };
  const boxes = Object.values(plots);
  const nav = navigation(boxes, 0.59),
    tight = navigation(boxes, 0.386);
  const footpath = navigation(boxes, 0.274);
  const halls = [],
    trails = [],
    routes = {},
    entrances = {};
  // A hard-packed crescent leads around the hall, from its porch to the
  // treasury window. Give residents different destinations along it.
  const reserved = [];
  // An otherwise safe doorstep may be inside a sealed courtyard.
  // All accessible stops share the component connected to the field edge.
  const accessible = (p) => !exhibit || !!tight.connect(p, [verge, verge]);
  const dock = (building, wish) => {
    const p =
      nav.landing(building, wish, reserved, accessible) ||
      tight.landing(building, wish, reserved, accessible);
    if (p) {
      reserved.push(p);
      return p;
    }
    // Shops in an enclosed block can still operate without a footpath.
    if (!exhibit) return;
    // If all four walls are flush with neighbours, deliveries meet at the
    // nearest accessible corner of the block of touching buildings.
    const ideal = translated(building.center, wish, building.half);
    const candidates = [];
    for (const box of boxes) {
      const delta = [ideal[0] - box.center[0], ideal[1] - box.center[1]];
      const k = Math.max(Math.abs(delta[0]), Math.abs(delta[1]), 0.01);
      const c = tight.landing(
        box,
        delta.map((x) => (1.26 * x) / k),
        reserved,
        accessible,
      );
      if (c) candidates.push(c);
    }
    const alternate = candidates.sort((a, b) => dist(ideal, a) - dist(ideal, b))[0];
    if (alternate) reserved.push(alternate);
    return alternate;
  };
  for (const id of ['mine', 'press', 'corner', 'works', 'drill']) {
    halls.push(dock(plots.vault, id === 'corner' ? [1.367, 1.351] : desk[id]));
  }
  function route(a, b, bend) {
    if (!a || !b) return;
    const space = nav.safe(a) && nav.safe(b) ? nav : tight;
    const path = space.connect(a, b) || tight.connect(a, b);
    if (!path) return;
    return walkPath(space.contour(path, bend));
  }
  const promenade = [];
  for (let i = 0; i < 4; i++) {
    const arc = route(halls[i], halls[i + 1], 0.106);
    if (arc) {
      promenade[i] = arc;
      trails.push({ line: arc, width: 0.905 });
    }
  }
  const index = { mine: 0, press: 1, works: 3, drill: 4 };
  const neighbours = halls.filter(Boolean);
  const shops = Object.keys(plots).filter((id) => id !== 'vault' && id !== 'lot');
  if (!exhibit)
    shops.sort(
      (a, b) => dist(plots[a].center, plots.vault.center) - dist(plots[b].center, plots.vault.center),
    );
  for (const id of shops) {
    const kind = state.sites[id].kind || id;
    const start = dock(plots[id], doors[kind] || [0.18, 1.32]);
    if (!start) continue;
    // A flush row can push the hall's front stop behind the whole row.
    // If the oven looks straight onto the open corner, hand over there.
    const counter = halls[index[id]];
    const corner = halls[2];
    // In an expanding village, meet the nearest lane instead of drawing
    // a separate path to Town Hall through every intervening block.
    const end = !exhibit
      ? neighbours.reduce((best, p) => (!best || dist(start, p) < dist(start, best) ? p : best), null)
      : id === 'works' &&
          start &&
          corner &&
          nav.clear(start, corner) &&
          (!counter || !nav.clear(start, counter))
        ? corner
        : counter;
    const road = route(start, end, id === 'mine' ? -0.683 : 0.588);
    if (!exhibit) neighbours.push(start);
    if (!road) continue;
    routes[id] = road;
    entrances[id] = start;
    trails.push({ line: road, width: 0.663 });
    // Short worn approaches continue to the actual doorstep, so the
    // garden path doesn't stop abruptly in the grass.
    const apron = (p, site) => {
      const v = [p[0] - site.center[0], p[1] - site.center[1]];
      const q = translated(site.center, v, (site.half - 0.261) / Math.max(Math.abs(v[0]), Math.abs(v[1])));
      if (dist(p, q) < 1.6 && boxes.every((box) => box === site || !crosses(p, q, box)))
        trails.push({ line: walkPath([p, q]), width: 0.565 });
    };
    apron(start, plots[id]);
    if (exhibit || halls.includes(end)) apron(end, plots.vault);
  }

  // Strollers cross the grass between lanes and the square. These quieter
  // paths don't leave a permanent road.
  const at = (id, dir, gesture) => {
    const lot = plots[id];
    if (!lot) return;
    const position = dock(lot, dir);
    if (!position) return;
    return { position, look: Math.atan2(lot.center[0] - position[0], lot.center[1] - position[1]), gesture };
  };
  const visit = (...stops) => {
    const loop = stops.filter(Boolean);
    return loop
      .map(({ position, gesture, look, shop }, i) => {
        const from = loop[(i + loop.length - 1) % loop.length].position;
        const line = route(from, position, i % 2 ? 0.821 : -0.871);
        return { line, gesture: shop ? 'look' : gesture, look, shop };
      })
      .filter((trip) => trip.line?.length > 0.1);
  };
  // A bend can graze a building more closely than a resting pedestrian
  // can, so check each stop against the walkable space around the block.
  function villageWalks() {
    const gate = translated(plots.vault.center, [2.62, -0.209]);
    // Once a pavement has a route to the edge, any point with a clear
    // line to it can join the same walk without a new full route search.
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
      at('vault', [1.9, 1.5], 'nod'),
      at('vault', [-0.74, 1.76], 'look'),
      at('vault', [1.47, -1.55], 'look'),
      at('vault', [1.68, 1.86], 'wave'),
      at('vault', [-1.54, 0.85], 'look'),
      at('vault', [0.64, 1.65], 'clap'),
      at('vault', [1.83, -0.93], 'look'),
    ].filter((stop) => stop && reachable(stop.position) && dist(stop.position, gate) > 1.2);

    const lanes = [];
    for (const id of shops) {
      const road = routes[id];
      if (!road) continue;
      const { x, z, yaw } = road.sample(Math.min(1.5, road.length / 2));
      const clear = (p) =>
        dist(p, gate) > 1.6 &&
        dist(p, entrances[id]) > 0.85 &&
        lanes.every((s) => dist(s.position, p) > 1.15) &&
        square.every((s) => dist(s.position, p) > 1.15) &&
        reachable(p);
      // A short or crowded street can still have a clear pavement round
      // the corner. Use it only if it joins the same stretch of village.
      const position = clear([x, z]) ? [x, z] : tight.landing(plots[id], [1.52, 0.74], reserved, clear);
      if (position) lanes.push({ position, look: yaw, shop: id });
    }
    // Each outing starts at a different corner of the square, or inside
    // the hall. Never ask for the same shop twice on the same outing.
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
        const available = [...lanes.slice(start), ...lanes.slice(0, start)];
        for (let k = 0; k < count; k++) {
          if (available.every((stop) => recent.has(stop))) recent.clear();
          if (k) {
            const from = stops.at(-1).position;
            available.sort((a, b) => dist(from, a.position) - dist(from, b.position));
          }
          const pick = available.findIndex((stop) => !recent.has(stop));
          const [next] = available.splice(pick, 1);
          recent.add(next);
          stops.push(next);
        }
      }
      return visit(...stops);
    });
    return { walks, entry, stops: lanes.concat(square) };
  }
  const { walks: visits, entry, stops } = exhibit
    ? {
        walks: [
          visit(
            at('mine', [1.53, 0.311], 'nod'),
            at('vault', [0.182, 1.46], 'look'),
            at('works', [-0.428, 1.347], 'clap'),
            at('vault', [1.47, -0.857], 'look'),
            at('drill', [-1.29, 0.039], 'nod'),
            at('vault', [-1.48, -1.41], 'look'),
          ),
          visit(
            at('vault', [-1.44, 0.614], 'look'),
            at('press', [1.569, 0.584], 'nod'),
            at(plots.works ? 'works' : 'lot', [0.794, 1.49], 'look'),
            at('vault', [1.642, 0.318], 'wave'),
          ),
          visit(
            at('drill', [1.58, -0.466], 'look'),
            at('vault', [1.437, -0.703], 'nod'),
            at('press', [1.422, -0.792], 'clap'),
            at('vault', [0.591, 1.485], 'look'),
            at('mine', [-0.386, 1.364], 'look'),
            at('vault', [-0.098, -1.532], 'wave'),
          ),
        ],
      }
    : villageWalks();
  // Leave the shop on its own floor, step out on the public path,
  // then approach the coin window on the south face of Town Hall.
  // Only the first and last few steps can cross a plot boundary.
  const waiting = new Set();
  const quota = Math.min(5, Math.max(2, Math.ceil(shops.length / 4)));
  // Leave room for neighbours using the Town Hall steps. Hiring changes
  // only the employee's schedule, never a villager's walking route.
  const queues = entry ? [{ center: entry.position, half: 0.29 }] : [];
  let cashLane;
  function stillClear(id, line) {
    // Moving an unrelated plot should not send everyone back home.
    const fixed = boxes.filter((b) => b !== plots[id] && b !== plots.vault);
    return line.points.every((p, i, a) => !i || !fixed.some((b) => crosses(a[i - 1], p, b, 0.301)));
  }
  function bankRoute(id, exit, side, book) {
    const shop = plots[id],
      hall = plots.vault;
    if (!shop || !exit?.length) return;
    const scale = shop.half / 2;
    const local = exit.map(([x, y, z]) => [
      shop.center[0] + scale * x,
      shop.center[1] + scale * z,
      scale * y,
    ]);
    const edge = local.at(-1);
    const axis = Math.abs(exit.at(-1)[0]) > Math.abs(exit.at(-1)[2]) ? 0 : 1;
    const lane = edge.slice(0, 2);
    lane[axis] = shop.center[axis] + Math.sign(edge[axis] - shop.center[axis]) * (shop.half + 0.641);
    if (!tight.safe(lane) || boxes.some((b) => b !== shop && crosses(edge, lane, b, 0.324))) return;
    // Give opposite approaches their own side of the window, so two
    // couriers never have to cross directly in front of the counter.
    const nearest = Math.sign(lane[0] - hall.center[0]) || side;
    for (const slot of [nearest, -nearest]) {
      const x = -0.19 + slot * 0.391;
      const approach = translated(hall.center, [x, 2.652]);
      const counter = translated(hall.center, [x, 1.712]);
      if (!tight.safe(approach) || boxes.some((b) => b !== hall && crosses(approach, counter, b, 0.33)))
        continue;
      cashLane ??= navigation(boxes.concat(queues), 0.386);
      const path = cashLane.safe(lane) && cashLane.safe(approach) && cashLane.connect(lane, approach);
      const street = path
        ? walkPath(cashLane.contour(path, slot * 0.427))
        : route(lane, approach, slot * 0.427);
      if (!street) continue;
      // Keep the last free place for the oldest outstanding request.
      // Long shifts get their turn even next to a row of faster ones.
      waiting.add(id);
      if (atWindow.size >= quota || (atWindow.size === quota - 1 && waiting.values().next().value !== id))
        return;
      const points = street.points.map(([x, z]) => [x, z, 0.034]);
      const line = walkPath([
        ...local,
        ...points,
        [counter[0], hall.center[1] + 2.056, 0.034],
        [...counter, slot === 1 ? 0.174 : 0.191],
      ]);
      const trip = book({ line, slot, release: () => atWindow.delete(id) }, atWindow);
      if (!trip) continue;
      waiting.delete(id);
      atWindow.set(id, trip);
      return trip;
    }
  }
  // Traffic can push a walker a little outside a bend. Rejoin the
  // route via the nearest visible corner on the way to the next step.
  function guide(from, to) {
    if (footpath.clear(from, to)) return to;
    return footpath.connect(from, to)?.[1] ?? from;
  }
  return {
    routes,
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
