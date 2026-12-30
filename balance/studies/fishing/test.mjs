// Paired study of the same field, once with its first drops, then with paid
// demolition and replacement. No seed or final roll is selected for performance.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { act, catalog, investment, newCompany, placementQuote, comboPreview } from '../../baseline/economy.js';
import { legendaryChance, rollPerks, MAX_HALVINGS, ODDS_STEP } from '../../baseline/perks.js';
import { compile, near } from '../../layouts.mjs';
import { randomStream, sampler } from '../../rolls.mjs';
import { hash, stats, compare } from '../../stats.mjs';
import { shared, prepare } from '../share/bonus.mjs';
import { allocator } from '../strategy/spend.mjs';
import { model, cap, factor } from '../strategy/rules.mjs';
import { timer, clock } from '../../clock.mjs';
const read = (f) => JSON.parse(readFileSync(new URL(f + '.json', import.meta.url)));
const boards = [
  read('../challengers/mixes').find((l) => l.id === 'red-split-all-40-spread-16'),
  read('../districts/layouts').find((l) => l.id === 'district-22-repeat-4-3'),
  read('../districts/layouts').find((l) => l.id === 'district-14-repeat-6-2'),
].map(compile);
const trials = Number(process.argv[2] || 1024),
  B = 1.31,
  units = 160,
  steps = 5,
  gates = 10,
  fee = 64;
const kinds = ['press', 'news', 'pizza', 'coffee'];
const key = { press: 'lemonadeRow', news: 'morningEdition', pizza: 'lunchRush', coffee: 'lunchRush' };
const plans = [
  { mode: 'none', count: 0 },
  { mode: 'late', count: 0 },
  ...['draft', 'late'].flatMap((mode) => [20, 100, 400, 2000].map((count) => ({ mode, count }))),
  ...['draft', 'late'].flatMap((mode) => [400, 2000].map((count) => ({ mode, count, tail: true }))),
  { mode: 'late', count: 400, locked: true },
];
const nearEq = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), a + ' ≠ ' + b);
const byKind = (b, k) => b.nodes.filter((n) => n.kind === k && n.price);
const any = (nodes, flags) => nodes.some((i) => flags[i]);
const supply = (b, n, extra) =>
  b.nodes.some((p) => ['market', 'factory'].includes(p.kind) && extra[p.i] && near(n, p));
const charged = (price, discount) => (discount ? Math.ceil((price * 90) / 100) : price);
function setup(b) {
  const stage = b.nodes.find((x) => x.kind === 'tower' && near(x, b.nodes[0]));
  const inventory = {};
  for (const kind of kinds) {
    const paid = byKind(b, kind);
    const plot = stage.plot.map((x) => x + (catalog[kind].size === 4 ? 0.5 : 0));
    const lot = { kind, plot };
    assert.ok(near(lot, b.nodes[0]));
    const close = (n) => +near(n, b.nodes[0]);
    inventory[kind] = { lot, price: paid.at(-1).price, paid: paid.sort((a, b) => close(b) - close(a)) };
  }
  return { inventory, offers: prepare(b) };
}
function fish(b, env, first, plan, rep, trace) {
  const { mode, count, tail, locked } = plan,
    draft = mode === 'draft';
  const legend = first.legendary.slice(),
    primary = first.primary.slice(),
    extra = first.extra.slice();
  let cash = 0,
    raw = 0,
    tries = 0,
    kept = 0,
    top = 0,
    moves = 0,
    staff = 0,
    restore = 0,
    reset = 0;
  const touched = [],
    replay = [];
  for (const k of kinds) {
    const { paid, lot, price } = env.inventory[k];
    const rng = randomStream(hash('fishB:2:' + b.id + ':' + rep + ':' + k));
    const limit = count / 4;
    let pull = 0;
    for (const n of paid) {
      if (pull === limit) break;
      if (legend[n.i] > 1) continue; // never sell a Legendary
      const location = draft ? lot : n;
      const discounted = supply(b, location, extra);
      const boost = near(location, b.nodes[0]) ? 1.5 : 1;
      const attempts = [];
      while (pull < limit) {
        const index = paid.length + pull;
        const live = legendaryChance(k, index, boost);
        const p = tail ? live / 2 ** Math.max(0, Math.floor(index / ODDS_STEP) - MAX_HALVINGS) : live;
        const u = rng(),
          v = rng(),
          w = rng();
        let j = 0;
        // The restoration policy reopens the same ordinary plot with the same permanent perks.
        const perk = locked
          ? { [key[k]]: primary[n.i], sharedSpace: extra[n.i] }
          : rollPerks(k, p, () => [u, v, w][j++]);
        tries++;
        pull++;
        cash += charged(price, discounted);
        raw += price;
        if (trace) attempts.push({ live, price, draws: [u, v, w] });
        if (perk.legendary || pull === limit) {
          legend[n.i] = perk.legendary || 1;
          primary[n.i] = +!!perk[key[k]];
          // The proposal repurposes the 30% Shared Space draw as Overtime.
          if (k === 'coffee') extra[n.i] = +!!perk.sharedSpace;
          kept += +(legend[n.i] > 1);
          top += +(legend[n.i] === 100);
          if (draft) moves++;
          else staff += n.hire;
          touched.push(n);
          if (trace) replay.push({ n, location, attempts });
          break;
        }
      }
    }
  }
  const discount = first.discount.slice(),
    rate = first.rate.slice();
  let total = 0;
  for (const n of b.nodes) {
    const { kind: k, i } = n;
    const linked = n.pair.length && (primary[i] || any(n.pair, primary));
    const isHot = (k === 'tower' || k === 'factory') && any(n.food, primary);
    const speed =
      k === 'press' && any(n.rows, primary)
        ? 1.5
        : ((k === 'pizza' || k === 'coffee') && linked) || isHot
          ? 1.25
          : 1;
    const local = (k === 'market' || k === 'factory') && linked ? 1.2 : 1;
    const d = k === 'tower' ? n.types.length : Math.max(0, ...env.offers[i].map((t) => t.types.length));
    rate[i] = n.rate * legend[i] * speed * local * B ** d;
    total += rate[i];
    discount[i] = ((k === 'news' || k === 'tower') && linked ? 15 : 0) + (any(n.supply, extra) ? 10 : 0);
    if (!count || locked) {
      nearEq(rate[i], first.rate[i]);
      assert.equal(discount[i], first.discount[i]);
    }
  }
  if (mode === 'late')
    for (const n of touched) {
      restore += investment(n.kind, 1, 39, discount[n.i]).cost;
      reset += investment(n.kind, 1, 39, first.discount[n.i]).cost;
    }
  return {
    total,
    rate,
    discount,
    construction: first.construction + cash,
    legend,
    tries,
    kept,
    top,
    moves,
    plots: touched.length,
    cash,
    raw,
    staff,
    restore,
    reset,
    replay,
  };
}

// Execute representative purchase histories through the real action API.
// The proposed 10% construction discount is a separate accounting adjustment.
function verify(b, first, s, plan) {
  const sim = newCompany(0);
  sim.coins = 5e15;
  assert.ok(act(sim, 'place', 'vault', b.hall));
  const ids = [];
  const make = (n, plot, draws) => {
    let j = 0;
    const id = act(sim, 'build', n.kind, plot, { random: () => draws[j++] });
    assert.ok(id, n.kind + ' at ' + plot);
    return id;
  };
  const employ = (n) => {
    const id = ids[n.i];
    assert.ok(act(sim, 'hire', id));
    for (let l = 0; l < 8; l++) assert.ok(act(sim, 'invest', id, 5));
    assert.equal(sim.sites[id].level, 40);
  };
  const base = (n) => (ids[n.i] = make(n, n.plot, [first.u1[n.i], first.u2[n.i], first.u3[n.i]]));
  const draft = plan.mode === 'draft';
  for (const n of b.nodes) if (!draft || n.kind !== 'tower') base(n);
  if (!draft) for (const n of b.nodes) employ(n);
  let cost = 0;
  for (const { n, location, attempts } of s.replay) {
    for (const t of attempts) {
      const was = sim.coins;
      assert.ok(act(sim, 'demolish', ids[n.i]));
      assert.equal(sim.coins, was);
      const live = placementQuote(sim, n.kind, 1, comboPreview(sim, n.kind, location.plot));
      nearEq(live.chance, t.live);
      assert.equal(live.price, t.price);
      ids[n.i] = make(n, location.plot, t.draws);
      cost += was - sim.coins;
    }
    if (draft) assert.ok(act(sim, 'place', ids[n.i], n.plot));
    else employ(n);
  }
  assert.equal(cost, s.raw);
  if (draft) {
    for (const n of b.nodes) if (n.kind === 'tower') base(n);
    for (const n of b.nodes) employ(n);
  }
  for (const n of b.nodes) {
    const actual = sim.sites[ids[n.i]];
    assert.deepEqual(actual.plot, n.plot);
    assert.ok(actual.auto && actual.level === 40);
    assert.equal(actual.perks.legendary || 1, s.legend[n.i]);
  }
  assert.equal(
    Object.values(sim.purchases).reduce((x, y) => x + y),
    b.nodes.length - 1 + s.tries,
  );
}

function reserve(b, env, plan) {
  // Save enough to restore every potentially touched plot even without discounts.
  let cost = 0;
  for (const k of kinds) {
    const { paid, price } = env.inventory[k];
    cost +=
      (price * plan.count) / 4 +
      Math.min(plan.count / 4, paid.length) * (catalog[k].hire + investment(k, 1, 39).cost);
  }
  assert.ok(cost < cap(-1) * fee);
  return cost;
}

function evaluate(b) {
  const env = setup(b);
  const base = sampler(b, hash('fishB:2:initial:' + b.id), true);
  const alloc = allocator(model, [units]),
    purchases = timer(model);
  const logs = plans.map((plan) => ({
    plan,
    buffer: reserve(b, env, plan),
    rows: [],
    rates: Array.from({ length: steps }, () => []),
  }));
  for (let rep = 0; rep < trials; rep++) {
    base.draw(1, B);
    const first = shared(b, base, env.offers, B);
    const at40 =
      first.construction +
      b.nodes.reduce((sum, n) => sum + investment(n.kind, 1, 39, first.discount[n.i]).cost, 0);
    for (const log of logs) {
      const { plan, buffer } = log,
        late = plan.mode === 'late';
      const trace = rep === 0 && !plan.tail && plan.count === 100;
      const s = fish(b, env, first, plan, rep, trace);
      if (trace) verify(b, first, s, plan);
      const totalCharges = s.cash + s.staff + s.restore;
      const state = {
        cost: late ? at40 + totalCharges : s.construction,
        total: s.total * (late ? factor : 1),
        level: b.nodes.map(() => (late ? 40 : 1)),
        rates: Array.from(s.rate, (x) => x * (late ? factor : 1)),
      };
      const entry = {
        any: +(s.kept > 0),
        cash: s.cash,
        extraRolls: s.tries,
        extraLeg: s.kept,
        extra100: +(s.top > 0),
        raw: s.raw,
        plots: s.plots,
        moves: s.moves,
        staff: s.staff,
        rebuild: s.restore,
        sunk: s.reset,
        totalCharges,
        pre40Rate: s.total,
        overheadSeconds: 5 * s.tries + 3 * s.moves + 20 * (late ? s.plots : 0),
      };
      if (late || !plan.count) {
        // Both clock branches begin with a staffed level-40 field, no cash.
        // Do not credit any production during demolitions and rehiring.
        const wait = buffer / (first.total * factor);
        assert.ok(totalCharges <= buffer);
        const events = purchases(b, s, fee, 1, gates);
        assert.ok(events[0][2] && events[0][1] === fee);
        events[0][1] -= (buffer - totalCharges) / cap(-1);
        const time = clock(events, 0, 512).hours + wait / 3600;
        entry.waitSeconds = wait;
        entry.clockHours = time + entry.overheadSeconds / 3600;
        entry.savedHours = (plan.count ? logs[0].rows[rep].clockHours : time) - entry.clockHours;
        entry.savedSlow = entry.savedHours - (5 * s.tries) / 3600;
        entry.faster = +(entry.savedHours > 1e-9);
      }
      for (let t = 0; t < steps; t++) {
        alloc.advance(b, s, t, units, state);
        assert.ok(state.cost <= units * cap(t));
        log.rates[t].push(state.total);
      }
      log.rows.push(entry);
    }
  }
  const controls = { draft: logs[0], late: logs.find((x) => x.plan.mode === 'late' && !x.plan.count) };
  const info = logs.map(({ plan, rows, rates, buffer }) => {
    const baseLog = controls[plan.mode] || logs[0];
    const aggregate = rows.map((_, i) =>
      Math.exp(rates.reduce((sum, x, t) => sum + Math.log(x[i] / baseLog.rates[t][i]), 0) / steps),
    );
    const fields = Object.fromEntries(
      Object.keys(rows[0]).map((key) => [key, stats(rows.map((x) => x[key]))]),
    );
    return {
      ...plan,
      buffer,
      fields,
      GM: stats(aggregate),
      p10pct: aggregate.filter((x) => x > 1.1).length / trials,
      clips: rates.map((a, t) => a.filter((x) => x * 28800 > cap(t) * 512).length / trials),
      byStage: rates.map((a, t) => compare(a, baseLog.rates[t])),
    };
  });
  for (const v of info) {
    const x = v.fields;
    console.log(
      b.id,
      v.mode,
      v.count,
      v.locked ? 'locked' : v.tail ? 'continued' : 'floor',
      'kept',
      x.extraLeg.mean.toFixed(2),
      'cash',
      Math.round(x.cash.median),
      'total',
      +x.totalCharges.median.toPrecision(4),
      'GM',
      v.GM.median.toFixed(3),
      '90%',
      v.GM.p90.toFixed(3),
      'hours',
      x.clockHours?.median.toFixed(2),
      'saved',
      x.savedHours?.median.toFixed(2),
    );
  }
  return { id: b.id, counts: b.counts, info };
}
const report = { trials, steps, gates, units, fee, B, boards: boards.map(evaluate) };
const output = JSON.stringify(report, (_, v) => (typeof v === 'number' ? +v.toPrecision(9) : v), 2) + '\n';
const path = new URL('results.json', import.meta.url);
if (process.env.CHECK) assert.equal(readFileSync(path, 'utf8'), output);
else if (!process.env.DRY) writeFileSync(path, output);
