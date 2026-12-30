import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { model, cap } from '../strategy/rules.mjs';
import { allocator } from '../strategy/spend.mjs';
import { shared, prepare } from '../share/bonus.mjs';
import { hash, stats } from '../../stats.mjs';
import { sampler } from '../../rolls.mjs';
import { shops } from '../../baseline/economy.js';
export const output = JSON.parse(readFileSync(new URL('../../results/continuity.json', import.meta.url))).output;
export function write(file, data) {
  const url = new URL(file + '.json', import.meta.url);
  const json = JSON.stringify(data, (k, v) => (typeof v === 'number' ? +v.toPrecision(8) : v), 2) + '\n';
  if (process.env.CHECK === '1') assert.equal(readFileSync(url, 'utf8'), json, file + ' changed');
  else writeFileSync(url, json);
}
const units = 160;
export function evaluate(board, policy, n, stages, seed) {
  const [name, q, b, share] = policy;
  const alloc = allocator(model, [units]),
    offers = prepare(board);
  const sample = sampler(board, hash(seed + board.id));
  const phase = Array.from({ length: stages }, () => ({
    income: [],
    share: Object.fromEntries(shops.map((k) => [k, 0])),
  }));
  for (let r = 0; r < n; r++) {
    sample.draw(q, b);
    const s = share ? shared(board, sample, offers, b) : sample;
    const state = { cost: s.construction, total: s.total, level: board.nodes.map(() => 1), rates: [...s.rate] };
    for (let t = 0; t < phase.length; t++) {
      const m = phase[t],
        old = state.total;
      alloc.advance(board, s, t, units, state);
      assert.ok(state.cost <= cap(t) * units && state.total >= old);
      m.income.push(state.total);
      for (const a of board.nodes) m.share[a.kind] += state.rates[a.i] / state.total;
    }
  }
  const selected = output.find((x) => x.policy[0] === name);
  const top = selected.leaders.map((id, t) => selected.results.find((x) => x.id === id).metrics[t].income);
  const metrics = phase.map((m, t) => {
    const { median, p10, p90 } = stats(m.income);
    return {
      income: median,
      p10,
      p90,
      ratio: median / top[t],
      hours: (cap(t) * 256) / median / 3600,
      share: Object.fromEntries(shops.map((k) => [k, m.share[k] / n])),
    };
  });
  return {
    id: board.id,
    counts: board.counts,
    hist: board.hist,
    metrics,
    gm: Math.exp(metrics.reduce((s, v) => s + Math.log(v.ratio), 0) / stages),
  };
}
