// Confirm the simplified prototype on fresh rolls. Keep all earlier purchases.
// The Vault's single-upgrade ceiling is independent of its storage capacity.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile, readLayouts } from './layouts.mjs';
import { model, layouts, cap } from './studies/strategy/rules.mjs';
import { allocator } from './studies/strategy/spend.mjs';
import { prepare, shared } from './studies/share/bonus.mjs';
import { sampler } from './rolls.mjs';
import { hash, stats, compare } from './stats.mjs';
import { shops } from './baseline/economy.js';
const read = (k) => JSON.parse(readFileSync(new URL('./studies/' + k + '.json', import.meta.url)));
const pool = [
  ...layouts,
  ...readLayouts(),
  ...read('challengers/layouts'),
  ...read('challengers/mixes'),
  ...read('share/layouts'),
];
export const titles = {
  'pure-64': 'Bare Towers',
  'frontier-64': 'Support lanes',
  'adaptive-max-64': 'Clustered lanes',
  'max-64': 'Side streets',
  'frontier-47': 'Six-type districts',
  'frontier-40': '40-Tower districts',
  'adaptive-59': 'Clustered Towers',
  'convert-47-factory-24': 'Industrial mix',
  'blend-2': 'Stand rows',
  'blend-1': 'Stand expansion',
  'red-row-0-pizza-100': 'News and pizza',
  'red-row-0-pizza-40': 'Newspaper district',
  'red-row-0-lemon-100': 'Lemonade district',
  'red-row-0-all-40': 'Mixed streets',
  'red-split-all-40-spread-8': 'Mixed streets B',
  'red-split-all-40-spread-16': 'Balanced streets',
  'red-split-lemon-100-spread-32': 'News and lemonade',
  'red-split-all-100-concentrate-12': 'Central news',
  'red-court-1-press': 'Stand courtyards',
  lemonade: 'Lemonade only',
  newspaper: 'Newspaper only',
};
// A stronger, cheap-shop-heavy challenger, using 3-tile shops in a 4-tile cross.
function lanes(k) {
  const sites = [];
  const c = (i) => -19.5 + i * 5 + (i >= 4 ? 4 : 0);
  for (let i = 0; i < 14; i++)
    for (const sign of [1, -1]) {
      if (sign === -1 && i === 6) continue;
      const u = -20.5 + i * 3;
      // Leave the central 4×4 intersection for the hall.
      if (Math.abs(u) < 3.5) continue;
      const kind = k === 'mixed' ? (i % 2 ? 'news' : 'press') : k;
      sites.push({ kind, plot: sign === 1 ? [u, -0.5] : [-0.5, u] });
    }
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) sites.push({ kind: 'tower', plot: [c(x), c(z)] });
  return { id: 'lane-' + k, title: k + ' cross', hall: [0, 0], sites };
}
for (const k of ['press', 'news', 'mixed']) {
  const l = lanes(k);
  titles[l.id] = { press: 'Stand cross', news: 'Newspaper cross', mixed: 'Two-type cross' }[k];
  pool.push(l);
}
export const finalists = Object.keys(titles)
  .map((id) => pool.find((p) => p.id === id))
  .filter(Boolean);
export function districts() {
  return read('districts/layouts');
}
if (import.meta.main) {
  const trials = Number(process.argv[2] || 2048),
    base = Number(process.argv[3] || 1.31),
    q = 1,
    units = 160;
  const histories = {},
    rows = [];
  const expanded = process.argv.includes('--districts');
  const entries = expanded ? [...finalists, ...districts()] : finalists;
  for (const layout of entries) {
    const b = compile(layout),
      offers = prepare(b),
      s = sampler(b, hash((expanded ? 'confirm:26:' : 'final:21:') + b.id));
    const alloc = allocator(model, [units]);
    const set = () => Object.fromEntries(shops.map((k) => [k, 0]));
    const stages = Array.from({ length: 10 }, () => ({ rates: [], spend: set(), share: set(), peak: 0 }));
    const fixed = [];
    for (let r = 0; r < trials; r++) {
      s.draw(q, base);
      const roll = shared(b, s, offers, base);
      fixed.push(roll.total);
      const state = {
        level: b.nodes.map(() => 1),
        cost: roll.construction,
        total: roll.total,
        rates: [...roll.rate],
      };
      for (let t = 0; t < 10; t++) {
        const before = state.cost,
          prev = state.total,
          m = stages[t];
        const { spending } = alloc.advance(b, roll, t, units, state);
        assert.ok(state.total >= prev && state.cost <= units * cap(t));
        m.rates.push(state.total);
        for (const n of b.nodes) m.share[n.kind] += state.rates[n.i] / state.total / trials;
        if (state.cost > before)
          for (const k of shops) m.spend[k] += (spending[k] || 0) / (state.cost - before) / trials;
        m.peak += +(state.total * 28800 > cap(t) * 512);
      }
    }
    histories[b.id] = stages.map((x) => x.rates);
    rows.push({
      id: b.id,
      title: titles[b.id] || layout.title,
      counts: b.counts,
      fixed: stats(fixed),
      stages: stages.map(({ rates, spend, share, peak }, t) => {
        const r = stats(rates);
        return {
          t: t + 41,
          median: r.median,
          p10: r.p10,
          p90: r.p90,
          share,
          spend,
          clip8: peak / trials,
          room: (512 * cap(t)) / r.median / 3600,
        };
      }),
    });
  }
  const leaders = [];
  for (let t = 0; t < 10; t++) {
    const ranked = rows.slice().sort((x, y) => y.stages[t].median - x.stages[t].median);
    const top = ranked[0],
      rival = ranked.find((x) => x.counts.tower === 64);
    const comp = compare(histories[top.id][t], histories[rival.id][t]);
    leaders.push({ top: top.id, rival: rival.id, comp });
    console.log(
      41 + t,
      top.id,
      Math.round(top.stages[t].median / 1e9),
      rival.id,
      comp.median.toFixed(2),
      comp.win.toFixed(3),
    );
  }
  for (const r of rows) {
    const rel = r.stages.map((m, t) => m.median / rows.find((x) => x.id === leaders[t].top).stages[t].median);
    r.gm = Math.exp(rel.reduce((s, v) => s + Math.log(v), 0) / 10);
    r.floor = Math.min(...rel);
  }
  rows.sort((a, b) => b.gm - a.gm);
  writeFileSync(
    new URL(
      './results/' + (expanded ? 'expanded-' : 'league-') + Math.round(100 * base) + '.json',
      import.meta.url,
    ),
    JSON.stringify(
      { trials, base, units, leaders, rows },
      (k, v) => (typeof v === 'number' ? +v.toPrecision(8) : v),
      2,
    ) + '\n',
  );
}
