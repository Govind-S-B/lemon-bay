// Swap one sponsored and one ordinary Tower before buying the final Tower. Use its empty plot
// for a legal three-move exchange. Select using only the current L1 shop roster and drops.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../../layouts.mjs';
import { allocate } from '../../budget.mjs';
import { sampler } from '../../rolls.mjs';
import { stats, hash } from '../../stats.mjs';
import { prepare, shared } from './bonus.mjs';
import { newCompany, act } from '../../baseline/economy.js';
const raw = JSON.parse(readFileSync(new URL('./layouts.json', import.meta.url)));
const budgets = [1e9, 3e9, 1e11];
const trials = 2048;
function test(id) {
  const b = compile(raw.find((l) => l.id === id)),
    offers = prepare(b),
    s = sampler(b, hash('lb:share-moves:' + id));
  const last = b.nodes.length - 1;
  const ts = b.nodes.filter((n) => n.kind === 'tower' && n.i !== last);
  assert.ok(b.nodes[last].kind === 'tower' && b.gross <= budgets[0]);
  const byTower = ts.map((t) => b.nodes.filter((n) => offers[n.i].includes(t)));
  const gains = [],
    fixed = budgets.map(() => []),
    moved = budgets.map(() => []);
  let example;
  for (let j = 0; j < trials; j++) {
    s.draw();
    const a = shared(b, s, offers);
    const x = allocate(b, a, budgets);
    const power = (t) => 1.5 ** t.types.length;
    const own = (t, w) => (s.base[t.i] / s.legendary[t.i]) * s.legendary[w.i] * (s.sponsors[w.i] ? power(t) : 1);
    function val(i, from, to) {
      let d = 0;
      for (const t of offers[i])
        if (t.i !== last && t !== from && (s.sponsors[t.i] || t === to)) d = Math.max(d, t.types.length);
      return s.rate[i] * 1.5 ** d;
    }
    const now = b.nodes.map((n) => val(n.i, null, null));
    const total = now.reduce((sum, v) => sum + v, 0) - now[last];
    let best = 0,
      from,
      to;
    for (let p = 0; p < ts.length; p++) {
      const u = ts[p];
      if (!s.sponsors[u.i]) continue;
      for (let q = 0; q < ts.length; q++) {
        const v = ts[q];
        if (s.sponsors[v.i]) continue;
        let diff = own(u, v) + own(v, u) - own(u, u) - own(v, v);
        for (const n of byTower[p]) diff += val(n.i, u, v) - now[n.i];
        for (const n of byTower[q]) if (!offers[n.i].includes(u)) diff += val(n.i, u, v) - now[n.i];
        if (diff > best + 1e-6) {
          best = diff;
          from = u;
          to = v;
        }
      }
    }
    gains.push(best / total);
    let y = x;
    if (from) {
      if (!example) {
        const g = newCompany(0);
        g.coins = 1e15;
        assert.ok(act(g, 'place', 'vault', b.hall));
        const ids = b.nodes.slice(0, last).map((n) => act(g, 'build', n.kind, n.plot, { random: () => 0.99 }));
        assert.ok(ids.every(Boolean));
        assert.ok(act(g, 'place', ids[from.i], b.nodes[last].plot));
        assert.ok(act(g, 'place', ids[to.i], from.plot));
        assert.ok(act(g, 'place', ids[from.i], to.plot));
        assert.ok(act(g, 'build', 'tower', b.nodes[last].plot, { random: () => 0.99 }));
        example = { from: from.plot, to: to.plot, buffer: b.nodes[last].plot };
      }
      const u = from.i,
        v = to.i;
      [s.rate[u], s.rate[v]] = [own(from, to), own(to, from)];
      for (const vec of [s.primary, s.legendary, s.sponsors, s.extra]) [vec[u], vec[v]] = [vec[v], vec[u]];
      for (const n of b.nodes)
        if (n.kind === 'tower' || n.kind === 'news') {
          const morning = n.pair.length && (s.primary[n.i] || n.pair.some((i) => s.primary[i]));
          s.discount[n.i] = (morning ? 15 : 0) + (n.supply.some((i) => s.extra[i]) ? 10 : 0);
        }
      y = allocate(b, shared(b, s, offers), budgets);
    }
    for (let i = 0; i < budgets.length; i++) {
      fixed[i].push(x[i].rate);
      moved[i].push(y[i].rate);
    }
  }
  return {
    id,
    example,
    shareImproved: gains.filter((x) => x > 0).length / trials,
    beforeLast: stats(gains),
    budgets: budgets.map((budget, i) => ({
      budget,
      fixed: stats(fixed[i]).median,
      moved: stats(moved[i]).median,
      relative: stats(moved[i].map((v, j) => v / fixed[i][j] - 1)),
    })),
  };
}
const rows = ['f36-9', 'f36-18', 'f36-27', 'convert-46-factory-24'].map(test);
console.log(rows.map((r) => [r.id, r.shareImproved, r.beforeLast.median, r.budgets[0].relative.median]));
writeFileSync(new URL('./moves.json', import.meta.url), JSON.stringify({ trials, rows }, null, 2) + '\n');
