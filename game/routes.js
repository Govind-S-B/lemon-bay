import { catalog, ids, shops, LIMIT, obstruction } from './economy.js';

// Footprints are measured from the centre of each plot. A doorstep is a
// preferred direction, never a condition for being allowed to build there.
// Across the lane from each product, in multiples of the half-plot.
// The press serves the +X side. The oven, mill and farm cart load on +Z.
const doors = { press: [1.4, -0.117], mine: [0.361, 1.1], drill: [-0.513, 1.4], works: [0.242, 1.3] };
const desk = { mine: [-0.776, 1.331], press: [0.219, 1.351], drill: [1.323, -0.675], works: [1.367, 0.239] };
const verge = LIMIT + 1.28;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const between = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const translated = (p, d, x = 1) => [p[0] + x * d[0], p[1] + x * d[1]];
export function layoutKey(state) {
  return ids.map((id) => state.sites[id].plot?.join(',') || (state.sites[id].owned ? '-' : '?')).join('|');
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
  // There are at most five buildings. A small graph of visible corners
  // is sufficient even when the shop entrances face a different direction.
  function connect(from, to) {
    if (clear(from, to)) return [from, to];
    const pool = [from, ...nodes, to];
    const n = pool.length;
    const cost = new Array(n).fill(Infinity),
      done = new Set(),
      prev = [];
    cost[0] = 0;
    for (let k = 0; k < n; k++) {
      let j = -1;
      for (let i = 0; i < n; i++) {
        if (!done.has(i) && cost[i] < (j < 0 ? Infinity : cost[j])) j = i;
      }
      if (j === -1) return null;
      if (j === n - 1) break;
      done.add(j);
      for (let i = 1; i < n; i++) {
        if (done.has(i)) continue;
        const total = cost[j] + dist(pool[j], pool[i]);
        if (total < cost[i] && clear(pool[j], pool[i])) {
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
    return between(a.p, b.p, (t - a.at) / (b.at - a.at));
  }
  function sample(distance) {
    const [x, z] = at(distance),
      p = at(distance - 0.164),
      q = at(distance + 0.164);
    return { x, z, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) };
  }
  return { points: line.map((x) => x.p), length, sample };
}

export function streets(state) {
  const plots = {};
  for (const id of ids) {
    const center = state.sites[id].plot;
    if (center) plots[id] = { center, half: catalog[id].size * 0.5 };
  }
  if (!state.sites.works.owned && !obstruction(state, 'works', catalog.works.plot))
    plots.lot = { center: catalog.works.plot, half: 1.087 };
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
  const accessible = (p) => !!tight.connect(p, [verge, verge]);
  const dock = (building, wish) => {
    const p =
      nav.landing(building, wish, reserved, accessible) || tight.landing(building, wish, reserved, accessible);
    if (p) {
      reserved.push(p);
      return p;
    }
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
  for (const id of shops) {
    if (!plots[id]) continue;
    const start = dock(plots[id], doors[id]);
    // A flush row can push the hall's front stop behind the whole row.
    // If the oven looks straight onto the open corner, hand over there.
    const counter = halls[index[id]];
    const corner = halls[2];
    const end =
      id === 'works' && start && corner && nav.clear(start, corner) && (!counter || !nav.clear(start, counter))
        ? corner
        : counter;
    const road = route(start, end, id === 'mine' ? -0.683 : 0.588);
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
    apron(end, plots.vault);
  }

  // Strollers have different errands, stopping to look at a counter or
  // crossing the grass. These quieter paths don't leave a permanent road.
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
      .map(({ position, gesture, look }, i) => {
        const from = loop[(i + loop.length - 1) % loop.length].position;
        const line = route(from, position, i % 2 ? 0.821 : -0.871);
        return { line, gesture, look };
      })
      .filter((trip) => trip.line?.length > 0.1);
  };
  const visits = [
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
  ];
  // Traffic can push a walker a little outside a bend. Rejoin the
  // route via the nearest visible corner on the way to the next step.
  function guide(from, to) {
    if (footpath.clear(from, to)) return to;
    return footpath.connect(from, to)?.[1] ?? from;
  }
  return { routes, trails, visits, halls, entrances, plots, clear: tight.clear, safe: tight.safe, guide };
}
