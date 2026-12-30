// Run with node --test balance/studies/check.mjs. Never reads saved villages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, catalog, combos, newCompany, production, saleStats, totals } from '../baseline/economy.js';
import { compile, expected, readLayouts } from '../layouts.mjs';
import { randomStream, sampler } from '../rolls.mjs';
import { compare, hash, stats } from '../stats.mjs';

const layouts = new Map(readLayouts().map((layout) => [layout.id, compile(layout)]));
const close = (a, b, context) =>
  assert.ok(Math.abs(a - b) <= Math.max(1, Math.abs(b)) * 1e-11, context + ' ' + a + ' vs ' + b);

// Independent check of adjacency using plot endpoints. Do not reuse the simulator graph.
function adjacent(a, b) {
  const gaps = a.plot.map((coordinate, d) => {
    const x = catalog[a.kind].size / 2,
      y = catalog[b.kind].size / 2;
    const lower = Math.max(coordinate - x, b.plot[d] - y);
    const upper = Math.min(coordinate + x, b.plot[d] + y);
    return Math.max(0, lower - upper);
  });
  return a !== b && Math.hypot(...gaps) <= 5;
}

function replay(board, seed) {
  const source = randomStream(seed);
  const raw = board.nodes.map(() => [source(), source(), source()]);
  const live = sampler(board, seed),
    proposal = sampler(board, seed);
  live.draw(0.4, 1.5, true);
  proposal.draw();
  const village = newCompany(0);
  const capital = (village.coins = 1e13);
  assert.ok(act(village, 'place', 'vault', board.hall));
  const ids = board.nodes.map(({ kind, plot }, i) => {
    let index = 0;
    // The actual engine skips unused draws. The simulator reserves three per site.
    const id = act(village, 'build', kind, plot, { random: () => raw[i][index++] });
    assert.ok(id, board.id + ' blocked plot ' + plot);
    assert.ok(index <= 3);
    assert.ok(act(village, 'hire', id));
    return id;
  });
  assert.equal(capital - village.coins, live.construction);
  assert.equal(live.construction, board.gross);
  close(live.total, totals(village).bankedRate, board.id + ' live');
  close(live.total, proposal.current, board.id + ' control');
  const sites = ids.map((id) => village.sites[id]);
  let covered = 0;
  for (const [i, site] of sites.entries()) {
    const id = ids[i],
      context = board.id + '/' + id;
    const rate = saleStats(village, id).rate;
    close(live.rate[i], rate, context);
    assert.equal(live.discount[i], combos(village).get(id).upgrade);
    assert.equal(proposal.legendary[i], site.perks.legendary || 1);
    const others = sites.filter((s) => adjacent(site, s));
    const variety = new Set(others.filter((s) => s.kind !== 'tower').map((s) => s.kind));
    const hot = ['factory', 'tower'].includes(site.kind) && others.some((s) => s.perks.lunchRush);
    const sponsor = site.kind === 'tower' && raw[i][2] < 0.4;
    const projected = rate * (hot ? 1.25 : 1) * (sponsor ? 1.5 ** variety.size : 1);
    close(proposal.rate[i], projected, context + ' projection');
    if (site.kind === 'tower' && others.some((s) => s.kind === 'coffee' && raw[sites.indexOf(s)][2] < 0.3))
      covered += projected;
    const suppliers = others.filter(
      (s) =>
        (s.kind === 'factory' && raw[sites.indexOf(s)][2] < 0.3) ||
        (s.kind === 'market' && raw[sites.indexOf(s)][2] < 0.2),
    );
    const before = suppliers.some((s) => sites.indexOf(s) < i);
    const price = board.nodes[i].price;
    assert.equal(proposal.build[i], before ? Math.ceil(price * 0.9) : price);
    const morning = ['news', 'tower'].includes(site.kind) && live.discount[i] === 15;
    assert.equal(proposal.discount[i], (morning ? 15 : 0) + (suppliers.length ? 10 : 0));
  }
  close(proposal.covered, covered, board.id + ' overtime');
}

test('Frozen v4 engine roll, price and production replay, plus independent ten-perk geometry on every candidate', () => {
  for (const board of layouts.values()) replay(board, hash('engine-replay:' + board.id));
});

test('Pure control, Lucky Lemon and repeat odds match the game fixtures', () => {
  const towers = layouts.get('pure-64');
  assert.equal(towers.gross, 2_152_825_600);
  assert.equal(
    towers.nodes.reduce((s, v) => s + v.rate, 0),
    352000,
  );
  close(towers.legendary, 0.02025, 'expected legendaries');
  close(expected(towers).total, 353252.96875, 'pure mean');
  close(layouts.get('suggested').legendary, 2.569, 'menu cycle');
  for (const board of layouts.values()) {
    assert.ok(board.counts.tower + board.counts.factory <= 64);
    close(expected(board, 0, 1.5, false).total, expected(board).current, board.id + ' disabling new production');
    const free = board.nodes.find((n) => n.kind === 'press');
    if (free) assert.deepEqual([free.chance, free.price, free.primary], [0, 0, 0]);
  }
});

test('Court expectations include an independent 40% sponsor roll per Tower and one shared Lunch Rush', () => {
  const court = layouts.get('pattern-court'),
    nine = layouts.get('pattern-nine');
  assert.deepEqual(court.hist, [0, 0, 0, 0, 0, 4, 0]);
  close(expected(nine).total, 50056.875, 'nine towers');
  close(expected(court).total, 93023.01087890625, 'courtyard');
  const a = sampler(court, 730161);
  let allAndLunch = 0,
    none = 0;
  const trials = 100000;
  for (let t = 0; t < trials; t++) {
    a.draw();
    const n = a.sponsors.reduce((s, v) => s + v, 0);
    if (n === 4 && a.active[court.nodes.find((n) => n.kind === 'tower').i]) allAndLunch++;
    if (!n) none++;
  }
  for (const [n, p] of [
    [allAndLunch, 0.4 ** 4 * (1 - 0.65 * 0.75)],
    [none, 0.6 ** 4],
  ])
    assert.ok(Math.abs(n / trials - p) < 6 * Math.sqrt((p * (1 - p)) / trials));
});

test('A move keeps original roll chances and all owned perks', () => {
  const from = layouts.get('missing-news'),
    to = layouts.get('alt-core4');
  assert.deepEqual(
    from.nodes.map((n) => [n.kind, n.chance]),
    to.nodes.map((n) => [n.kind, n.chance]),
  );
  const a = sampler(from, 2139),
    b = sampler(to, 2139);
  for (let i = 0; i < 100; i++) {
    a.draw();
    b.draw();
    for (const flags of ['primary', 'extra', 'legendary']) assert.deepEqual(a[flags], b[flags]);
    assert.ok(b.total >= a.total);
  }
});

test('The common level factor does not change equal-level income ratios', () => {
  for (let level = 1; level <= 40; level++) {
    const factor = production('tower', level).rate / 5500;
    for (const kind in catalog)
      if (kind !== 'vault') close(production(kind, level).rate / production(kind).rate, factor, kind);
  }
});

test('Statistics use nearest ranks and strict wins against the paired run', () => {
  const a = [3, 5, 1, 1, 2],
    b = [1, 1, 1, 2, 1];
  assert.equal(stats(a).median, 2);
  const result = compare(a, b);
  close(result.win, 0.6, 'wins');
  close(result.tie, 0.2, 'ties');
  close(result.over2, 0.4, 'strict 2x');
  assert.equal(result.median, 2);
});

test('Whole upgrade plans stay feasible and their upper bound brackets exhaustive choices', async () => {
  const { allocate } = await import('../budget.mjs');
  const { investment } = await import('../baseline/economy.js');
  const board = compile({
    id: 'tiny',
    sites: [
      { kind: 'news', plot: [-3.5, 0.5] },
      { kind: 'tower', plot: [0.5, 0.5] },
      { kind: 'market', plot: [5, 0] },
    ],
  });
  const cap = 8;
  const state = sampler(board, 257);
  for (let draw = 0; draw < 20; draw++) {
    state.draw();
    const cash = [0, 7200, 100000, 248000, 850000, 3000000, 20000000].map((n) => state.construction + n);
    const plans = allocate(board, state, cash, cap);
    const value = (levels) => {
      let cost = state.construction,
        rate = 0;
      for (const { kind, i } of board.nodes) {
        cost += investment(kind, 1, levels[i] - 1, state.discount[i]).cost;
        rate += (state.rate[i] * production(kind, levels[i]).rate) / production(kind).rate;
      }
      return { cost, rate };
    };
    const best = cash.map(() => -Infinity);
    for (let a = 1; a <= cap; a++)
      for (let b = 1; b <= cap; b++)
        for (let c = 1; c <= cap; c++) {
          const { cost, rate } = value([a, b, c]);
          cash.forEach((budget, j) => {
            if (cost <= budget) best[j] = Math.max(best[j], rate);
          });
        }
    plans.forEach(({ rate, cost, ub, levels }, j) => {
      const checked = value(levels);
      assert.equal(cost, checked.cost);
      assert.ok(cost <= cash[j]);
      close(rate, checked.rate, 'upgrade replay');
      assert.ok(rate <= best[j] + 1e-6 && best[j] <= ub + 1e-6);
    });
  }
});

// Optional after a fresh run, catches changed layouts and stale result summaries.
if (process.env.CHECK_FIELDS)
  test('Saved field results use the current set of legal layouts', async () => {
    const { readFileSync } = await import('node:fs');
    const fields = JSON.parse(readFileSync(new URL('../results/fields.json', import.meta.url)));
    assert.deepEqual(fields.layouts.map((r) => r.id).sort(), [...layouts.keys()].sort());
    for (const row of fields.layouts) {
      const board = layouts.get(row.id);
      assert.deepEqual(row.counts, board.counts);
      assert.deepEqual(row.hist, board.hist);
      assert.equal(row.staffed, board.gross);
      for (const [metric, v] of Object.entries(expected(board))) {
        assert.ok(Math.abs(row.exact[metric] - v) < 1e-9 * Math.max(1, v), row.id + ' ' + metric);
      }
    }
  });
