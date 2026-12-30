// node balance/studies/adaptive/study.mjs [held-out trials per layout] [optional layout ID filter]
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import {
  act,
  catalog,
  production,
  newCompany,
  comboPreview,
  placementQuote,
  saleStats,
  shops,
  snap,
} from '../../baseline/economy.js';
import { perks, rollPerks, starterPerks } from '../../baseline/perks.js';
import { COMBO_RANGE } from '../../baseline/combos.js';

const N = Number(process.argv[2] ?? 20000);
const towerRate = production('tower').rate;
let sponsorOdds, perType;
const policies = [
  [0.4, 1.5],
  [0.65, 1.38],
  [1, 1.31],
];
const traces = [];
const rng = (seed) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const near = (a, b) => {
  const margin = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  const [dx, dy] = a.plot.map((x, i) => Math.max(0, Math.abs(x - b.plot[i]) - margin));
  return dx * dx + dy * dy <= COMBO_RANGE ** 2;
};
function empty() {
  const s = newCompany(0);
  s.coins = 1e15;
  assert(act(s, 'place', 'vault', [-20, -20]));
  return s;
}
const siteRate = (t) => t.base * (t.drop.legendary || 1);
const hasLunch = (list) => list.some((s) => s.drop.lunchRush);
const speed = (t) => (t.hit ? 1.25 : 1);
const factor = (p, t) => (p.sponsor ? t.factor : 1);
const score = (p, t) => siteRate(p) * factor(p, t) * speed(t);
const gain = (t) => (t.factor - 1) * speed(t);
const swap = (a, i, j) => {
  const tmp = a[i];
  a[i] = a[j];
  a[j] = tmp;
};
const swapOwners = (a, b) => {
  const tmp = a.drop;
  a.drop = b.drop;
  b.drop = tmp;
};
const sum = (a) => a.reduce((s, x) => s + x, 0);

function plan(layout) {
  // Within-kind purchase order is unchanged. Build all support first.
  const sites = layout.sites.map((s) => ({ ...s, base: production(s.kind).rate }));
  const support = sites.filter((t) => t.kind !== 'tower'),
    all = sites.filter((t) => t.kind === 'tower');
  const towers = all.slice(0, -1),
    last = all.at(-1),
    field = empty();
  for (const s of [...support, ...all]) {
    s.near = support.filter((t) => t !== s && near(t, s));
    s.lunch = s.near.filter((t) => ['pizza', 'coffee'].includes(t.kind));
    const q = placementQuote(field, s.kind, 1, comboPreview(field, s.kind, s.plot));
    s.chance = q.chance;
    s.free = q.price === 0;
    assert(act(field, 'build', s.kind, s.plot, { random: () => 0.99 }));
    s.factor = perType ** new Set(s.near.map((t) => t.kind)).size;
  }
  const pairs = { market: 'factory', factory: 'market', coffee: 'pizza', pizza: 'coffee' };
  for (const s of support) {
    s.pair = s.near.filter((t) => t.kind === pairs[s.kind]);
    s.row = s.near.filter((t) => t.kind === 'press');
    s.cover = all.filter((t) => t.lunch.includes(s));
  }
  for (const s of support.filter((s) => s.kind === 'press')) {
    const centers = [s, ...s.row].filter((t) => t.row.length >= 2);
    s.rowOwners = [...new Set(centers.flatMap((t) => [t, ...t.row]))];
  }
  const trades = [];
  for (const s of support)
    if (['pizza', 'coffee'].includes(s.kind))
      for (const t of support) {
        if (s.kind !== t.kind || s === t) continue;
        trades.push([
          s,
          t,
          t.cover.filter((p) => !s.cover.includes(p)),
          s.cover.filter((p) => !t.cover.includes(p)),
        ]);
      }
  // Last Tower is unseen during the move decision. Estimate its marginal Lunch value.
  const meanLegend =
    1 + sum(perks.legendary.tiers.map((t) => (t.percent * (t.multiplier - 1)) / 100)) * last.chance;
  last.expected = towerRate * meanLegend * (1 + sponsorOdds * (last.factor - 1));
  return { support, towers, all, last, trades };
}
function supportRate(s) {
  let v = siteRate(s);
  switch (s.kind) {
    case 'press':
      return v * (s.rowOwners.some((t) => t.drop.lemonadeRow) ? 1.5 : 1);
    case 'pizza':
    case 'coffee':
      return v * (s.pair.length && (s.drop.lunchRush || hasLunch(s.pair)) ? 1.25 : 1);
    case 'factory':
    case 'market':
      if (s.pair.length && (s.drop.localSupply || s.pair.some((t) => t.drop.localSupply))) v *= 1.2;
      return v * (s.kind === 'factory' && hasLunch(s.lunch) ? 1.25 : 1);
    default:
      return v;
  }
}
const slotScore = (slots, owners) => slots.reduce((v, t, i) => v + score(owners[i], t), 0);
function settle(slots, support) {
  for (const t of slots) t.hit = t.lunch.reduce((n, p) => n + (p.drop.lunchRush ? 1 : 0), 0);
  return sum(support.map(supportRate));
}

// Exact best assignment of all KNOWN towers at a fixed layout and Lunch coverage.
// Without legendary Towers, simply match sponsorships to the largest absolute gains.
function assign(slots) {
  if (slots.some((t) => t.drop.legendary)) return withLegendary(slots);
  const dest = slots.slice().sort((a, b) => gain(b) - gain(a) || b.sponsor - a.sponsor);
  const k = slots.reduce((v, t) => v + t.sponsor, 0);
  const wants = dest.slice(0, k).filter((t) => !t.sponsor);
  const gives = dest
    .slice(k)
    .reverse()
    .filter((t) => t.sponsor);
  const owners = slots.slice();
  for (let i = 0; i < wants.length; i++) swap(owners, wants[i].index, gives[i].index);
  const single = k && wants.length ? (gain(wants[0]) - gain(gives[0])) * towerRate : 0;
  return { owners, single, rate: slotScore(slots, owners) };
}
function withLegendary(slots) {
  // For each possible number of sponsors receiving Lunch, use the highest
  // diversity plots within each speed class. Assign largest Legendary to
  // largest resulting multiplier within each ownership class.
  const faster = slots.filter((t) => t.hit).sort((a, b) => b.factor - a.factor);
  const normal = slots.filter((t) => !t.hit).sort((a, b) => b.factor - a.factor);
  const high = slots.filter((p) => p.sponsor).sort((a, b) => siteRate(b) - siteRate(a));
  const low = slots.filter((p) => !p.sponsor).sort((a, b) => siteRate(b) - siteRate(a));
  let owners,
    rate = -1,
    single = 0;
  for (let k = Math.max(0, high.length - normal.length); k <= Math.min(high.length, faster.length); k++) {
    const a = faster.slice(0, k).concat(normal.slice(0, high.length - k));
    const b = faster.slice(k).concat(normal.slice(high.length - k));
    a.sort((x, y) => y.factor * speed(y) - x.factor * speed(x));
    const next = [];
    a.forEach((t, j) => (next[t.index] = high[j]));
    b.forEach((t, j) => (next[t.index] = low[j]));
    const r = slotScore(slots, next);
    if (r > rate) {
      rate = r;
      owners = next;
    }
  }
  for (const a of slots)
    for (const b of slots)
      if (a.index < b.index) single = Math.max(single, score(a, b) + score(b, a) - score(a, a) - score(b, b));
  return { owners, rate, single };
}

// Find one same-kind Lunch owner trade with largest Tower gain at the current
// assignment, re-optimize Towers, then keep the trade only for positive expected
// total revenue including supporting businesses and the unbuilt final Tower.
function improve(field, initial) {
  const { all, last, towers, support, trades } = field;
  for (const t of towers) {
    const p = initial.owners[t.index];
    t.weight = siteRate(p) * factor(p, t);
  }
  last.weight = last.expected;
  let best = 0,
    chosen;
  for (const [from, to, gets, loses] of trades)
    if (from.drop.lunchRush && !to.drop.lunchRush) {
      let diff = 0;
      for (const t of gets) if (!t.hit) diff += t.weight;
      for (const t of loses) if (t.hit === 1) diff -= t.weight;
      if (diff > best) {
        best = diff;
        chosen = [from, to];
      }
    }
  if (!chosen) return initial;
  swapOwners(...chosen);
  const shops = settle(all, support),
    moved = assign(towers);
  const rate = moved.rate + shops;
  if (rate + last.expected * speed(last) > initial.rate + last.expected * initial.lastSpeed)
    return { owners: moved.owners, rate, lastSpeed: speed(last), chosen };
  swapOwners(...chosen);
  settle(all, support);
  return initial;
}

// Real move trace for the validation sample. The last plot remains available as
// a buffer, no swaps rely on drag-through, overlapping lots or hidden drops.
function swaps(slots, owners) {
  const list = slots.slice(),
    moves = [];
  for (let i = 0; i < list.length; i++)
    if (list[i] !== owners[i]) {
      const j = list.indexOf(owners[i], i + 1);
      assert(j > i);
      moves.push([list[i], list[j]]);
      swap(list, i, j);
    }
  return moves;
}
function replay(field, result, moves, rate, trace) {
  const { support, towers, all, last } = field,
    state = empty();
  function build(t) {
    const a = t.samples.slice();
    t.id = act(state, 'build', t.kind, t.plot, { random: () => a.shift() });
    assert(t.id);
    assert.equal(a.length, 0);
    assert.deepEqual(state.sites[t.id].perks, t.built);
    trace?.steps.push({ build: t.kind, plot: t.plot, id: t.id, gameDraws: t.samples, sponsor: t.sponsor });
  }
  for (const s of [...support, ...towers]) build(s);
  function exchange(a, b) {
    const left = state.sites[a.id].plot,
      right = state.sites[b.id].plot;
    const hole = snap(a.kind, ...last.plot);
    trace?.steps.push({ move: a.id, to: hole }, { move: b.id, to: left }, { move: a.id, to: right });
    assert(act(state, 'place', a.id, hole));
    assert(act(state, 'place', b.id, left));
    assert(act(state, 'place', a.id, right));
  }
  if (result.chosen) exchange(...result.chosen);
  for (const m of moves) exchange(...m);
  build(last);
  const list = Object.entries(state.sites).filter(([k]) => k !== 'vault');
  const placed = (site) => list.find(([, p]) => site.plot.every((x, i) => x === p.plot[i]));
  for (const s of support) assert.deepEqual(placed(s)[1].perks, s.drop);
  const assigned = result.owners.concat(last);
  for (const t of all) assert.equal(placed(t)[0], assigned[t.index].id);
  let total = 0;
  for (const [id, site] of list) {
    let v = saleStats(state, id).rate;
    if (['tower', 'factory'].includes(site.kind)) {
      const adjacent = list.map(([, a]) => a).filter((a) => a.kind !== 'tower' && near(a, site));
      if (adjacent.some((a) => a.perks.lunchRush)) v *= 1.25;
      if (site.kind === 'tower' && all.find((t) => t.id === id).sponsor)
        v *= perType ** new Set(adjacent.map((t) => t.kind)).size;
    }
    total += v;
  }
  assert(Math.abs(total - rate) < 1e-6, [total, rate]);
}
function testAssignment() {
  const u = rng(38574);
  for (let j = 0; j < 28; j++) {
    const slots = Array.from({ length: 6 }, (_, i) => ({
      index: i,
      base: towerRate,
      drop: { legendary: j % 2 && u() < 0.4 ? 10 : undefined },
      hit: u() < 0.5,
      sponsor: u() < 0.4,
      factor: perType ** Math.floor(u() * 7),
    }));
    const r = assign(slots),
      arr = slots.slice();
    function brute(k) {
      if (k === arr.length) return slotScore(slots, arr);
      let high = 0;
      for (let j = k; j < arr.length; j++) {
        swap(arr, k, j);
        high = Math.max(high, brute(k + 1));
        swap(arr, k, j);
      }
      return high;
    }
    assert(Math.abs(brute(0) - r.rate) < 1e-6);
    let one = 0;
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < i; j++) {
        swap(arr, i, j);
        one = Math.max(one, slotScore(slots, arr));
        swap(arr, i, j);
      }
    assert(Math.abs(one - slotScore(slots, slots) - r.single) < 1e-6);
  }
}

function summarize(a) {
  const b = a.slice().sort((x, y) => x - y),
    n = b.length;
  const mean = sum(a) / n;
  return {
    mean,
    p10: b[Math.floor(0.1 * n)],
    median: (b[(n - 1) >> 1] + b[n >> 1]) / 2,
    p90: b[Math.floor(0.9 * n)],
  };
}
function study(layout, count, offset, capture = false) {
  const field = plan(layout),
    { support, towers, all, last } = field;
  all.forEach((t, i) => (t.index = i));
  const metrics = { fixed: [], one: [], sorted: [], adaptive: [], actions: [], oneGain: [], gain: [] };
  const known = [...support, ...towers];
  let legendaryChecked = false;
  for (let n = 0; n < count; n++) {
    const randoms = Object.fromEntries(
      shops.map((k, i) => [
        k,
        rng(0x34c85a7d ^ Math.imul(offset + n + 1, 0x99c28a3b) ^ Math.imul(i + 1, 0x15ff51e3)),
      ]),
    );
    const record = n < 3 || !legendaryChecked;
    function draw(s) {
      let random = randoms[s.kind];
      if (record) s.samples = [];
      s.built = s.drop = s.free
        ? starterPerks(s.kind)
        : rollPerks(
            s.kind,
            s.chance,
            record
              ? () => {
                  const x = random();
                  s.samples.push(x);
                  return x;
                }
              : random,
          );
      if (s.kind === 'tower') s.sponsor = random() < sponsorOdds;
    }
    for (const t of known) draw(t);
    const rest = settle(all, support),
      lastSpeed = speed(last);
    const fixed = slotScore(towers, towers) + rest;
    const best = assign(towers);
    best.rate += rest;
    best.lastSpeed = lastSpeed;
    assert(best.rate + 1e-6 >= fixed + best.single);
    const adj = improve(field, best);
    const moves = swaps(towers, adj.owners);
    draw(last); // Deliberately wait until after every decision.
    const lastBase = siteRate(last) * factor(last, last);
    const kept = fixed + lastBase * lastSpeed,
      after = adj.rate + lastBase * adj.lastSpeed;
    if (record && (n < 3 || towers.some((t) => t.drop.legendary))) {
      const trace =
        capture && n === 0
          ? {
              layout: layout.id,
              sponsorOdds,
              perType,
              seedOffset: offset,
              fixed: kept,
              bestSingleSwap: kept + best.single,
              sorted: best.rate + lastBase * lastSpeed,
              adaptive: after,
              actions: 3 * (moves.length + Number(!!adj.chosen)),
              steps: [{ move: 'vault', to: [-20, -20] }],
            }
          : null;
      replay(field, adj, moves, after, trace);
      if (trace) traces.push(trace);
      if (towers.some((t) => t.drop.legendary)) legendaryChecked = true;
    }
    metrics.fixed.push(kept);
    metrics.one.push(kept + best.single);
    metrics.sorted.push(best.rate + lastBase * lastSpeed);
    metrics.adaptive.push(after);
    metrics.oneGain.push(1 + best.single / kept);
    metrics.gain.push(after / kept);
    metrics.actions.push(3 * (moves.length + Number(!!adj.chosen)));
  }
  const summary = Object.fromEntries(Object.entries(metrics).map(([k, a]) => [k, summarize(a)]));
  const row = { id: layout.id, towers: all.length, shops: layout.sites.length, ...summary };
  return { row, samples: metrics.adaptive, fixed: metrics.fixed };
}
const read = (folder, name = 'layouts.json') =>
  JSON.parse(readFileSync(new URL(folder + '/' + name, import.meta.url)));
const pure = {
  id: 'pure',
  sites: Array.from({ length: 64 }, (_, i) => ({
    kind: 'tower',
    plot: [-15.5 + 5 * (i % 8), -15.5 + 5 * Math.floor(i / 8)],
  })),
};
const allLayouts = [
  pure,
  ...read('.'),
  ...read('.', 'policy-layouts.json'),
  ...read('../maxxing'),
  ...read('../patterns'),
  ...read('../frontier'),
];
function compare(a, b) {
  const ratios = a.map((v, i) => v / b[i]),
    win = ratios.filter((v) => v > 1).length / N;
  return { ratioOfMeans: sum(a) / sum(b), ...summarize(ratios), win };
}
function experiments() {
  testAssignment();
  const filter = process.argv[3];
  const panel = allLayouts.filter((l) =>
    filter ? new RegExp(filter).test(l.id) : l.sites.filter((x) => x.kind === 'tower').length >= 35,
  );
  if (filter) {
    for (const l of panel) {
      const t = study(l, N, 100_000);
      console.log(l.id, t.row.fixed.mean, t.row.adaptive.mean);
    }
    return;
  }
  const train = 2000;
  const screen = panel.map((l) => study(l, train, 0).row);
  const ranked = (full, key) =>
    screen.filter((r) => (r.towers === 64) === full).sort((a, b) => b[key].mean - a[key].mean);
  const pick = (full, key) => ranked(full, key)[0].id;
  const mixed = pick(false, 'adaptive'),
    full = pick(true, 'adaptive'),
    planned = pick(false, 'fixed'),
    planned64 = pick(true, 'fixed');
  // Pick layouts using an independent screening batch, never the held-out outcomes.
  const keep = new Set([
    'pure',
    'adaptive-max-64',
    'max-64',
    'frontier-64',
    'frontier-47',
    'frontier-46',
    'adaptive-59',
    'adaptive-57',
    'pattern-rows',
    'pattern-mirror',
    planned,
    planned64,
    ...ranked(false, 'adaptive')
      .slice(0, 3)
      .map((x) => x.id),
    ...ranked(true, 'adaptive')
      .slice(0, 3)
      .map((x) => x.id),
  ]);
  const runs = Object.fromEntries(
    panel
      .filter((l) => keep.has(l.id))
      .map((l) => {
        const t = study(l, N, 100_000, [mixed, full].includes(l.id));
        console.log(
          l.id,
          'fixed and moved mean per second',
          Math.round(t.row.fixed.mean),
          Math.round(t.row.adaptive.mean),
        );
        return [l.id, t];
      }),
  );
  const secondary = study(
    panel.find((l) => l.id === full),
    N,
    1_000_000,
  );
  const comparison = {
    mixed,
    full,
    planned,
    planned64,
    paired: compare(runs[mixed].samples, runs[full].samples),
    independent: compare(runs[mixed].samples, secondary.samples),
    versusPure: compare(runs[mixed].samples, runs.pure.samples),
    fixed: compare(runs[planned].fixed, runs[planned64].fixed),
    sameLayouts: compare(runs['adaptive-59'].samples, runs['adaptive-max-64'].samples),
  };
  console.log(comparison);
  return {
    sponsorOdds,
    perType,
    comparison,
    rows: Object.values(runs).map((t) => t.row),
    screen: screen.map((r) => ({ id: r.id, towers: r.towers, fixed: r.fixed.mean, adaptive: r.adaptive.mean })),
  };
}
const results = [];
for ([sponsorOdds, perType] of policies) {
  console.log('Sponsorship', sponsorOdds, perType);
  results.push(experiments());
}
if (!process.argv[3]) {
  const round = (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v);
  writeFileSync(
    new URL('results.json', import.meta.url),
    JSON.stringify({ screenTrials: 2000, heldOutTrials: N, policies: results }, round) + '\n',
  );
  writeFileSync(new URL('moves.json', import.meta.url), JSON.stringify(traces) + '\n');
}
