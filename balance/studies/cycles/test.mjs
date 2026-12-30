// Longer-run matched budgets. The three digits give milestone spacings by footprint.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { catalog, shops, production } from '../../baseline/economy.js';
import { compile } from '../../layouts.mjs';
import { finalists, districts } from '../../league.mjs';
import { sampler } from '../../rolls.mjs';
import { shared, prepare } from '../share/bonus.mjs';
import { model, step, cap } from '../strategy/rules.mjs';
import { allocator } from '../strategy/spend.mjs';
import { hash, stats, compare } from '../../stats.mjs';

export function regime(code) {
  const period = (k) => +code[catalog[k].size - 3];
  const gain = (n, k) => {
    const extra = n % period(k);
    return 8 ** ((n - extra) / 5) * (1 + extra / 40);
  };
  for (const k of shops)
    for (let i = 0; i <= 960; i++) {
      if (code === '555') assert.equal(gain(i, k), model.gain(i));
      assert.ok(Number.isFinite(gain(i + 60, k)));
      assert.ok(gain(i + 1, k) > gain(i, k));
      assert.ok(Math.abs(gain(i + 60, k) / gain(i, k) / 8 ** 12 - 1) < 1e-11);
    }
  return { ...model, gain };
}
function family(c) {
  if (c.tower === 64) return 'Max';
  if (c.tower >= 40) return 'Towers';
  if (c.news >= 45) return 'Newspaper';
  if (c.factory >= 18) return 'Industry';
  if (c.press >= 60) return 'Lemonade';
  if (c.news >= 30) return 'News + stands';
  return 'Mixed';
}
function histogram(items) {
  const bins = {};
  for (const v of items) bins[v] = (bins[v] || 0) + 1;
  return bins;
}
const gm = (values) => Math.exp(values.reduce((s, x) => s + Math.log(x), 0) / values.length);
const make = () => Object.fromEntries(shops.map((k) => [k, 0]));
const topKey = (x) => Object.entries(x).sort((a, b) => b[1] - a[1])[0][0];
export function run(code, trials = 64, units = 160, steps = 60, tag = 'screen', plans = finalists) {
  const setup = regime(code),
    alloc = allocator(setup, [units]),
    rows = [],
    samples = {};
  for (const l of plans) {
    const b = compile(l),
      offers = prepare(b),
      s = sampler(b, hash('cycles:3:' + tag + ':' + l.id));
    const metrics = Array.from({ length: steps }, () => ({
      rates: new Float64Array(trials),
      spend: make(),
      share: make(),
      clip: 0,
    }));
    for (let n = 0; n < trials; n++) {
      s.draw(1, 1.31);
      const roll = shared(b, s, offers, 1.31);
      const state = {
        total: roll.total,
        rates: [...roll.rate],
        cost: roll.construction,
        level: b.nodes.map(() => 1),
      };
      for (let t = 0; t < steps; t++) {
        const m = metrics[t],
          last = state.total,
          prior = state.cost;
        const { spending } = alloc.advance(b, roll, t, units, state);
        assert.ok(state.total >= last && state.cost <= units * cap(t));
        m.rates[n] = state.total;
        if (n < 3) {
          let check = 0;
          for (const { i, kind } of b.nodes) {
            const level = state.level[i];
            assert.ok(level >= 1 && level <= 40 + setup.unlocked(kind, roll.discount[i], t));
            check +=
              roll.rate[i] *
              (level < 40
                ? production(kind, level).rate / production(kind).rate
                : setup.factor * setup.gain(level - 40, kind));
          }
          assert.ok(Math.abs(state.total / check - 1) < 1e-8);
        }
        for (const k of shops) if (spending[k]) m.spend[k] += spending[k] / (state.cost - prior) / trials;
        for (const { i, kind } of b.nodes) m.share[kind] += state.rates[i] / state.total / trials;
        if (state.total * 28800 > 512 * cap(t)) m.clip++;
      }
    }
    samples[l.id] = metrics.map((x) => x.rates);
    const stages = metrics.map((m, t) => {
      const x = stats(m.rates);
      const income = topKey(m.share),
        money = topKey(m.spend);
      return {
        median: x.median,
        spend: money,
        spendShare: m.spend[money],
        income,
        incomeShare: m.share[income],
        clip: m.clip / trials,
        room: (512 * cap(t)) / x.median / 3600,
        p90Room: (512 * cap(t)) / x.p90 / 3600,
      };
    });
    rows.push({ id: l.id, counts: b.counts, family: family(b.counts), stages });
  }
  const leaders = Array.from({ length: steps }, (_, t) => {
    const rank = rows.slice().sort((a, b) => b.stages[t].median - a.stages[t].median),
      best = rank[0];
    const tower = rank.find((x) => x.counts.tower === 64),
      runner = rank.find((x) => x.family !== best.family);
    const match = compare(samples[best.id][t], samples[tower.id][t]);
    const edge = best.stages[t].median / runner.stages[t].median;
    return {
      t: t + 41,
      top: best.id,
      family: best.family,
      rival: tower.id,
      ratio: match.median,
      win: match.win,
      edge,
      runner: runner.id,
    };
  });
  for (const r of rows) {
    const rel = r.stages.map((v, t) => v.median / rows.find((x) => x.id === leaders[t].top).stages[t].median);
    r.gm = gm(rel);
    r.floor = Math.min(...rel);
  }
  rows.sort((a, b) => b.gm - a.gm);
  const core = rows[0],
    bestShares = core.stages.map((m) => m.income);
  const summary = {
    code,
    units,
    trials,
    steps,
    tag,
    counts: histogram(leaders.map((m) => m.family)),
    clear: histogram(leaders.filter((m) => m.edge >= 1.05).map((m) => m.family)),
    core: core.id,
    gm: core.gm,
    floor: core.floor,
    earners: histogram(bestShares),
    spend: histogram(core.stages.map((m) => m.spend)),
    min: Math.min(...leaders.map((x) => x.ratio)),
    max: Math.max(...leaders.map((x) => x.ratio)),
    maxClip: Math.max(...rows.flatMap((x) => x.stages.map((s) => s.clip))),
    minHours: Math.min(...rows.flatMap((x) => x.stages.map((s) => s.p90Room))),
  };
  return { summary, leaders, rows };
}
if (import.meta.main) {
  const [code = '555', trials = '64', units = '160', steps = '60', tag = 'screen'] = process.argv.slice(2);
  const r = run(
    code,
    +trials,
    +units,
    +steps,
    tag,
    ['final', 'robust'].includes(tag) ? [...finalists, ...districts()] : finalists,
  );
  const encode = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toPrecision(7) : v));
  console.log(encode(r.summary));
  writeFileSync(
    new URL('./' + tag + '-' + code + '-' + units + '.json', import.meta.url),
    encode(tag === 'screen' ? r.summary : r) + '\n',
  );
}
