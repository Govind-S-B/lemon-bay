import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { model, cap } from '../strategy/rules.mjs';
import { allocator } from '../strategy/spend.mjs';
import { stats, compare } from '../../stats.mjs';
import { inventory, board, cases, roller } from './rules.mjs';
import { finalists } from '../../league.mjs';
import { extraLanes } from './lanes.mjs';
const trials = Number(process.argv[2] || 256);
const ids = new Set([
  ...finalists.map((l) => l.id),
  'cross-64-5',
  'cross-64-15',
  'cross-64-20',
  'cross-23-5',
  'cross-44-5',
  'cross-32-5',
  'grocer-3-0',
  'grocer-5-0',
  'grocer-7-0',
]);
const group = inventory()
  .filter((l) => ids.has(l.id))
  .map(board);
assert.equal(group.length, ids.size);
group.push(...extraLanes().map(board));
const units = 160,
  spans = 5;
const rows = cases.map((c) => ({ id: c.id, entries: [] }));
for (const b of group) {
  const s = roller(b, 'vault');
  const alloc = allocator(model, [units]);
  const scores = cases.map(() => Array.from({ length: spans }, () => []));
  for (let j = 0; j < trials; j++) {
    s.draw();
    for (const [a, c] of cases.entries()) {
      const r = s.apply(c);
      const state = { level: b.nodes.map(() => 1), cost: r.construction, total: r.total, rates: [...r.rate] };
      for (let t = 0; t < spans; t++) {
        const before = state.total;
        alloc.advance(b, r, t, units, state);
        assert.ok(state.total >= before && state.cost <= units * cap(t));
        scores[a][t].push(state.total);
      }
    }
  }
  for (const [i, row] of rows.entries()) {
    const h = scores[i];
    row.entries.push({
      id: b.id,
      t: b.counts.tower,
      f: b.counts.factory,
      history: h,
      median: h.map((x) => stats(x).median),
    });
  }
}
for (const r of rows) {
  r.stages = [];
  for (let t = 0; t < spans; t++) {
    const order = [...r.entries].sort((a, b) => b.median[t] - a.median[t]);
    const top = order[0],
      rival = order.find((x) => x.t === 64),
      block = order.find((x) => x.id === 'red-split-all-40-spread-16');
    const vsMax = compare(top.history[t], rival.history[t]),
      street = compare(block.history[t], rival.history[t]);
    r.stages.push({ level: t + 41, top: top.id, rival: rival.id, rate: top.median[t], vsMax, street });
  }
  for (const e of r.entries) {
    delete e.history;
  }
  console.log(
    r.id,
    r.stages
      .map((s) => s.top + ' ' + s.vsMax.median.toFixed(2) + ' (' + s.street.median.toFixed(2) + ')')
      .join(' | '),
  );
}
writeFileSync(
  new URL('./vault.json', import.meta.url),
  JSON.stringify({ trials, units, boards: group.length, rows }, (k, v) =>
    typeof v === 'number' ? +v.toPrecision(9) : v,
  ) + '\n',
);
