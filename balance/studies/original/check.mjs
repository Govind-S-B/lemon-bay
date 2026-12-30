import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { board, cases, inventory, roller } from './rules.mjs';
import { hash } from '../../stats.mjs';
import { randomStream } from '../../rolls.mjs';
import { newCompany, act, saleStats } from '../../baseline/economy.js';
const read = (k) => JSON.parse(readFileSync(new URL('./' + k + '.json', import.meta.url)));
const close = (x, y) => assert.ok(Math.abs(x - y) <= Math.max(1, Math.abs(x)) * 1e-8, x + ' and ' + y);
const layouts = inventory();
const near = (s, t) =>
  s !== t &&
  Math.hypot(...s.plot.map((v, i) => Math.max(0, Math.abs(t.plot[i] - v) - (s.size + t.size) / 2))) <= 5;
const counts = { coffee: 0, pizza: 0, market: 0, factory: 0, tower: 0 };
for (const id of [
  'pure-64',
  'cross-23-5',
  'frontier-64',
  'red-split-all-40-spread-16',
  'grocer-3-0',
  'convert-47-factory-24',
]) {
  const b = board(layouts.find((l) => l.id === id));
  const r = roller(b, 'check');
  const stream = randomStream(hash('original-v1:check:' + id));
  const adjacent = b.nodes.map((s) => b.nodes.filter((t) => near(s, t)));
  for (let run = 0; run < 6; run++) {
    r.draw();
    const live = newCompany(0);
    live.coins = 1e14;
    assert.ok(act(live, 'place', 'vault', b.hall));
    const flags = [];
    for (const n of b.nodes) {
      const draws = [stream(), stream(), stream()];
      flags.push(draws[2]);
      assert.equal(act(live, 'build', n.kind, n.plot, { random: () => draws.shift() }), n.id);
      const eligible = adjacent[n.i].filter((t) => t.kind === 'factory' && t.i < n.i && flags[t.i] < 0.3);
      assert.equal(r.build[n.i], eligible.length ? Math.ceil((n.price * 90) / 100) : n.price);
      if (eligible.length) counts.factory++;
      if (adjacent[n.i].some((t) => t.kind === 'market' && t.i < n.i && flags[t.i] < 0.2) && !eligible.length)
        counts.market++;
    }
    for (const n of b.nodes) {
      const eligible = adjacent[n.i].some(
        (t) =>
          t.kind === (n.kind === 'tower' ? 'news' : 'tower') &&
          (live.sites[t.id].perks.morningEdition || live.sites[n.id].perks.morningEdition),
      );
      assert.equal(r.discount[n.i], (n.kind === 'news' || n.kind === 'tower') && eligible ? 15 : 0);
    }
    for (const c of cases) {
      r.apply(c);
      for (const n of b.nodes) {
        let rate = saleStats(live, n.id, 1).rate;
        const linked = adjacent[n.i];
        if (n.kind === 'tower' || n.kind === 'factory') {
          if (linked.some((t) => t.kind === 'pizza' && live.sites[t.id].perks.lunchRush)) {
            rate *= 1.15;
            counts.pizza++;
          } else if (linked.some((t) => t.kind === 'coffee' && live.sites[t.id].perks.lunchRush)) counts.coffee++;
        }
        if (n.kind !== 'tower' && (c.scope === 'all' || n.size <= 4)) {
          let best = 1;
          for (const t of linked.filter((t) => t.kind === 'tower' && flags[t.i] < 0.4)) {
            const count = new Set(adjacent[t.i].map((m) => m.kind).filter((k) => k !== 'tower')).size;
            best = Math.max(best, c.boost === 'variety' ? 1.5 ** count : c.boost);
            counts.tower++;
          }
          rate *= best;
        }
        close(r.rate[n.i], rate);
      }
    }
  }
}
assert.ok(Object.values(counts).every((n) => n > 0));
const fields = read('fields'),
  spend = read('spend'),
  thresholds = read('thresholds'),
  vault = read('vault');
for (const e of fields.rows) {
  const p = e.fields.find((v) => v.id === 'pure-64');
  close(p.total, 353252.96875);
  close(p.cost, 2152825600);
  const row = spend.data.find((x) => x.id === e.id);
  for (const b of row.rows) {
    const v = e.fields.find((v) => v.id === b.id);
    assert.ok(Math.abs(b.fixed.mean - v.total) < 8 * b.fixed.se + 0.01);
    close(b.levels.at(-1).medianRate, b.levels[0].medianRate * 20480);
    for (const t of b.spending) assert.ok(t.spent <= t.budget && t.median <= t.medianUpper * 1.000001);
  }
}
assert.ok(thresholds.small[0].first.lo > 10 && thresholds.all[0].first.lo < 5);
for (const r of vault.rows) for (const e of r.entries) assert.ok(e.median.every((v, i, a) => !i || v >= a[i - 1]));
console.log(
  'Verified',
  fields.rows.length,
  'policies,',
  layouts.length,
  'legal fields,',
  spend.boards,
  'budget cases,',
  vault.boards,
  'Vault layouts and six independent live-engine replay controls.',
);
