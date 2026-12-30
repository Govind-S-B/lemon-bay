// Optional rule experiment only. No runtime or save changes.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import {
  production,
  investment,
  catalog,
  newCompany,
  act,
  advance,
  businesses,
  upgradeQuote,
} from '../../baseline/economy.js';
import { readLayouts, compile } from '../../layouts.mjs';
import { sampler } from '../../rolls.mjs';

const samples = Number(process.argv[2] || 4096);
assert(Number.isSafeInteger(samples) && samples > 0);
const A = 30,
  fee = 16,
  capacity = 200,
  anchor = investment('tower', A).cost;
const r1 = production('tower').rate,
  rateA = production('tower', A).rate;
const unitHours = anchor / rateA / 3600;
const logF = (n) =>
  Math.log10(n) + Math.floor(n / 5) * Math.log10(2) - Math.log10(1 - Math.min(0.5, 0.05 * Math.floor(n / 3)));
const logRate = (n) => Math.log10(r1) + logF(n);
const logCurrent = (n) => Math.log10(catalog.tower.cost) + (n - 1) * Math.log10(1.54);
const logUnit = (n) => (n < A ? Math.log10(investment('tower', n).cost) : Math.log10(anchor) + logF(n) - logF(A));
const sci = (x) => +(10 ** (x - Math.floor(x))).toFixed(3) + 'e' + Math.floor(x);
for (let l = 1; l <= 40; l++) assert(Math.abs(Math.log10(production('tower', l).rate) - logRate(l)) < 1e-12);
let blocked = 1;
while (10 ** logCurrent(blocked) <= Number.MAX_SAFE_INTEGER) blocked++;
const curve = [5, 10, 15, 20, 25, 30, 35, 40, 50, 100, 1000, 10000, 100000].map((level) => {
  const unit = logUnit(level),
    price = Math.log10(fee) + unit;
  const old = logCurrent(level) + Math.log10((1.54 ** 5 - 1) / 0.54) - logRate(level) - Math.log10(3600);
  let newCostHours = 0;
  for (let l = level; l < level + 5; l++) newCostHours += 10 ** (logUnit(l) - logRate(level)) / 3600;
  assert(logUnit(level - 1) < price + Math.log10(capacity));
  assert(logUnit(level + 5) > unit);
  return {
    level,
    towerPerSec: sci(logRate(level)),
    oldBundleHours: sci(old),
    newBundleHours: +newCostHours.toFixed(4),
    expand: sci(price),
    cap: sci(price + Math.log10(capacity)),
    hoursToFull64: +(10 ** (price + Math.log10(capacity) - logRate(level)) / 64 / 3600).toFixed(4),
  };
});
// Practice from $0 using the live game for a no-drop control. Open and upgrade a shop to 5,
// hire, then the next. Inspect/collect every 10s. Stop after saving the first expansion.
const layouts = readLayouts();
function early(towers) {
  const state = newCompany(0),
    target = investment('tower', 5).cost * fee;
  const take = layouts.find((b) => b.id === 'alt-core4').sites.slice(0, 6 + towers);
  const todo = take.flatMap(({ kind, plot }) => [
    { kind, plot, action: 'build' },
    ...Array.from({ length: 4 }, () => ({ action: 'invest' })),
    { action: 'hire' },
  ]);
  let id,
    ready = null,
    peak = 0;
  for (let t = 0; t < 3600 * 24; t += 10) {
    advance(state, t * 1000);
    for (const k of businesses(state)) if (!state.sites[k].auto) act(state, 'collect', k);
    peak = Math.max(peak, state.coins);
    while (todo.length) {
      const { kind, plot, action } = todo[0];
      if (action === 'invest') assert(upgradeQuote(state, id).cost < target * capacity);
      const done = act(state, action, kind ?? id, plot ?? 1, { random: () => 0.999999 });
      if (!done) break;
      if (kind) id = done;
      todo.shift();
    }
    if (!todo.length) {
      ready ??= t;
      if (state.coins >= target) {
        assert(peak < target * capacity);
        return { towers, readySeconds: ready, unlockedSeconds: t, gateWaitSeconds: t - ready, peak };
      }
    }
  }
  throw new Error('early gate stalled');
}
// Simulate with dollars divided by the ordinary Tower price of one upgrade at the current
// gate. At and beyond 30, all rates and all upgrade costs use a common scale factor.
// For an asymptotic five-level band, this factor is 1 until the last step, then 2.
// No advance knowledge of drops is needed once the fixed board is built.
function roster(board, roll) {
  return board.nodes
    .map((n) => ({
      kind: n.kind,
      tower: n.kind === 'tower',
      r: roll.rate[n.i] / r1,
      c: (catalog[n.kind].cost / catalog.tower.cost) * (1 - roll.discount[n.i] / 100),
    }))
    .sort((a, b) => b.r / b.c - a.r / a.c);
}
const sum = (rows) => rows.reduce((t, x) => t + x.r, 0);
function band(rows, k, level = Infinity) {
  let start = 0;
  for (let j = 0; j < k; j++) start += rows[j].r;
  let r = start,
    time = 0;
  for (let j = 0; j < k; j++) {
    const row = rows[j];
    for (let n = 0; n < 5; n++) {
      time += (row.c * (1 + n / level)) / r;
      r += row.r * ((n === 4 ? 2 : 1) * (1 + (n + 1) / level) - (1 + n / level));
    }
  }
  return { start, hours: time * unitHours };
}
const withFee = (b, f = fee) => b.hours + (f / b.start) * unitHours;
function stat(arr) {
  arr.sort((a, b) => a - b);
  const q = (p) => +arr[Math.floor((arr.length - 1) * p)].toFixed(5);
  return { p10: q(0.1), p50: q(0.5), p90: q(0.9) };
}
// Fixed cadence stress test. Upgrade each chosen shop five times, highest return first.
// Cash can buy multiple gates at a visit. All shops start at 30 and unselected shops stay there.
// Denominations change at every Vault unlock, allowing arbitrarily large balances.
function schedule(rows, k, target, checkHours = 0, multiple = capacity) {
  let l = A,
    r = sum(rows),
    cash = 0,
    hours = 0;
  function spend(cost, max) {
    assert(max >= cost);
    if (cash < cost) {
      const t = ((cost - cash) / r) * unitHours;
      const wait = checkHours > 0 ? Math.ceil(t / checkHours) * checkHours : t;
      hours += wait;
      cash = Math.min(max, cash + (wait * r) / unitHours);
    }
    cash = Math.max(0, cash - cost);
  }

  for (; l < target; l += 5) {
    const jump = 2 * (1 + 5 / l);
    spend(fee, multiple * fee);
    for (let j = 0; j < k; j++) {
      const row = rows[j];
      for (let n = 0; n < 5; n++) {
        spend(row.c * (1 + n / l), multiple * fee * jump);
        r += row.r * ((n === 4 ? 2 : 1) * (1 + (n + 1) / l) - (1 + n / l));
      }
    }
    r /= jump;
    cash /= jump;
  }
  return hours / 24;
}
// A single ordinary Tower takes (16+5) hours in units of the L30 payback time.
// Replaying the same decision via two code paths catches a wrong denomination at a gate.
const test = [{ c: 1, r: 1 }];
assert(Math.abs(schedule(test, 1, 35) * 24 - 21 * unitHours) < 1e-8);
assert(Math.abs(schedule(test, 1, 1000) * 24 - 194 * 21 * unitHours) < 1e-8);
const pair = [
  { c: 0.75, r: 12 },
  { c: 1, r: 1 },
];
assert(Math.abs(schedule(pair, 2, 35) * 24 - withFee(band(pair, 2, 30))) < 1e-8);
assert(schedule(pair, 2, 1000, 8) >= schedule(pair, 2, 1000));
assert.equal(blocked, 57);
// Independent cross-check. Spend in unscaled dollars, tick exactly one visit at a time,
// and recompute the rate from all levels. Target 1,000 stays inside floating-point range.
function explicitCalendar(rows, k, target, check, multiple) {
  const factor = (n) => n * 2 ** (1 + Math.floor(n / 5));
  const towerCost = (n) => (anchor * factor(n)) / factor(A);
  const levels = rows.map(() => A);
  let limit = A,
    shop = k,
    cash = 0,
    visits = 0;
  while (levels[k - 1] < target) {
    const income = rows.reduce((sum, row, i) => sum + row.r * r1 * factor(levels[i]), 0);
    cash = Math.min(cash + income * 3600 * check, towerCost(limit) * fee * multiple);
    visits++;
    assert(visits < 100000, 'calendar stalled');
    while (levels[k - 1] < target) {
      if (shop === k) {
        const cost = fee * towerCost(limit);
        if (cash < cost) break;
        cash -= cost;
        limit += 5;
        shop = 0;
      } else {
        const cost = rows[shop].c * towerCost(levels[shop]);
        if (cash < cost) break;
        cash -= cost;
        if (++levels[shop] === limit) shop++;
      }
    }
  }
  return (visits * check) / 24;
}
const postMove = [32, 96, 200].map((multiple) => {
  const rateVsOrdinary = 5.4;
  const fillHours = (multiple * fee * unitHours) / (64 * rateVsOrdinary);
  const after = (hours, startingFraction = 0) => Math.min(1, (fillHours * (1 - startingFraction)) / hours);
  return {
    multiple,
    rateVsOrdinary,
    fillHours,
    kept8h: after(8),
    kept12h: after(12),
    kept24h: after(24),
    kept8hStarting20Pct: after(8, 0.2),
    maxStartingFraction8h: fillHours >= 8 ? 1 - 8 / fillHours : null,
  };
});
const cases = ['pure-64', 'suggested', 'alt-core36', 'frontier-64', 'frontier-47'];
const boards = cases.map((id) => compile(layouts.find((b) => b.id === id)));
const simulation = {};
for (const board of boards) {
  const roll = sampler(board, 0xcab005e);
  const record = {};
  const save = (key, val) => (record[key] ??= []).push(val);
  for (let trial = 0; trial < samples; trial++) {
    roll.draw();
    const all = roster(board, roll),
      towers = all.filter((x) => x.tower);
    const bands = Array.from(all, (_, i) => band(all, i + 1));
    const best = (f) => bands.reduce((a, b, i) => (withFee(bands[a], f) <= withFee(b, f) ? a : i), 0);
    const k = best(fee) + 1,
      strong = bands[k - 1];
    save('allHours', withFee(bands.at(-1)));
    save('towersHours', withFee(band(towers, towers.length)));
    save('onlyBestTowerHours', withFee(band(towers, 1)));
    save('fastestPrefixHours', withFee(strong));
    save('fastestPrefixTowers', all.slice(0, k).filter((x) => x.tower).length);
    save('fastestPrefixShops', k);
    save('keptRevenueShare', strong.start / bands.at(-1).start);
    save('L30GateWaitMin', ((fee * unitHours) / sum(all)) * 60);
    save('earningsAtL1000Log10', Math.log10(strong.start) + logRate(1000));
    save('bestPrefixDailySteps', (k * 5 * 24) / withFee(strong));
    save(
      'hoursIfAllCostsSavedUpfront',
      unitHours * (fee / strong.start + (5 * all.slice(0, k).reduce((a, b) => a + b.c, 0)) / strong.start),
    );
    for (const f of [4, 64]) {
      const j = best(f);
      save('fee' + f + 'Hours', withFee(bands[j], f));
      save('fee' + f + 'Shops', j + 1);
    }
    for (const a of [32, 96, 200]) {
      const hours = (a * fee * unitHours) / sum(all);
      save('fillHours' + a, hours);
      save('overnightOutputVs64_' + a, (Math.min(8, hours) * sum(all)) / (64 * 8));
    }
    if (trial < 3) {
      for (const [check, multiple] of [
        [8, 32],
        [8, 96],
        [8, capacity],
        [1, capacity],
      ]) {
        const predicted = schedule(all, k, 1000, check, multiple);
        const explicit = explicitCalendar(all, k, 1000, check, multiple);
        assert.equal(predicted, explicit, board.id + ' visit mismatch');
      }
    }
    if (trial < 256) {
      save('days30to1000active', schedule(all, k, 1000));
      save('days30to1000oneHour', schedule(all, k, 1000, 1));
      save('days30to1000eightHours', schedule(all, k, 1000, 8));
      save('days30to1000eightHoursSmallCap', schedule(all, k, 1000, 8, 32));
      save('days30to1000activeAll', schedule(all, all.length, 1000));
    }
  }
  simulation[board.id] = Object.fromEntries(Object.entries(record).map(([key, a]) => [key, stat(a)]));
}
const out = {
  samples,
  scheduleSamples: Math.min(256, samples),
  fee,
  capacity,
  unitHours,
  blocked,
  curve,
  postMove,
  early: [1, 2, 3, 4].map(early),
  simulation,
};
writeFileSync(new URL('results.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.table(curve);
console.table(out.early);
console.table(
  Object.fromEntries(
    Object.entries(simulation).map(([id, record]) => [
      id,
      Object.fromEntries(Object.entries(record).map(([k, v]) => [k, v.p50])),
    ]),
  ),
);
