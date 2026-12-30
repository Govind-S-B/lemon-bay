// Live-game control and proposed ten-perk counterfactual. All samples use fixed legal plots before seeing a drop.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { readLayouts, compile, expected } from './layouts.mjs';
import { sampler } from './rolls.mjs';
import { compare, stats, hash } from './stats.mjs';
const trials = Number(process.argv[2] || 100000);
const boards = readLayouts().map(compile);
const set = Object.fromEntries(boards.map((b) => [b.id, b]));
const ranked = boards.slice().sort((a, b) => expected(b).total - expected(a).total);
const winner = ranked[0].id,
  max = ranked.find((b) => b.counts.tower === 64 && b.id !== 'pure-64').id;
const samples = {},
  summaries = [];
const small = [
  'pattern-court',
  'pattern-hub',
  'pattern-nine',
  'alt-core4',
  'missing-news',
  'pattern-first',
  'pattern-two',
];
function simulate(board) {
  const key = board.id;
  const s = sampler(board, hash('lb:fixed:1:' + key)),
    e = expected(board);
  const proposed = new Float64Array(trials),
    current = proposed.slice(),
    cost = proposed.slice();
  for (let i = 0; i < trials; i++) {
    proposed[i] = s.draw();
    current[i] = s.current;
    cost[i] = s.construction;
  }
  const old = stats(current),
    now = stats(proposed);
  for (const [data, truth] of [
    [now, e.total],
    [old, e.current],
  ])
    assert.ok(Math.abs(data.mean - truth) < 7 * data.se + 1e-4, key + ' mean');
  samples[key] = { current, proposed };
  const p = expected(board, 0).total;
  const rush = (w) => e.total + ((w * 9) / (22 * board.nodes.length)) * (10 * e.total + 2 * e.covered);
  summaries.push({
    id: key,
    title: board.title,
    n: board.nodes.length,
    counts: board.counts,
    tiles: board.tiles,
    hist: board.hist,
    staffed: board.gross,
    cost: stats(cost),
    legendary: board.legendary,
    exact: e,
    lunchOnly: p,
    halfVisits: rush(0.5),
    allVisits: rush(1),
    towerShare: e.tower / e.total,
    current: old,
    proposed: now,
  });
}
for (const b of boards) simulate(b);
for (const row of summaries) {
  const base = ['pattern-first', 'pattern-two'].includes(row.id)
    ? 'pattern-two'
    : small.includes(row.id)
      ? 'pattern-nine'
      : 'pure-64';
  const control = small.includes(row.id) ? base : max;
  row.base = base;
  row.control = control;
  const a = samples[row.id];
  row.vsPure = compare(a.proposed, samples[base].proposed);
  row.vsLivePure = compare(a.current, samples[base].current);
  row.vsMax = compare(a.proposed, samples[control].proposed);
  row.meanRatio = row.exact.total / expected(set[base]).total;
  row.change = compare(a.proposed, a.current);
}
const sweep = [];
for (const q of [0, 0.1, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.8, 1])
  for (const b of [1, 1.1, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6]) {
    const scores = boards
      .filter((c) => !small.includes(c.id))
      .map((c) => ({ id: c.id, value: expected(c, q, b).total }));
    scores.sort((a, b) => b.value - a.value);
    const pure = scores.find((x) => x.id === 'pure-64').value,
      rival = scores.find((x) => set[x.id].counts.tower === 64);
    sweep.push({
      q,
      b,
      winner: scores[0].id,
      vsPure: scores[0].value / pure,
      max: rival.id,
      vsMax: scores[0].value / rival.value,
      ratio: Object.fromEntries(scores.map((x) => [x.id, x.value / pure])),
    });
  }
const moves = [];
for (const [before, after] of [['missing-news', 'alt-core4']]) {
  const x = set[before],
    y = set[after],
    a = sampler(x, 2139),
    b = sampler(y, 2139);
  assert.deepEqual(
    x.nodes.map((n) => [n.kind, n.chance]),
    y.nodes.map((n) => [n.kind, n.chance]),
  );
  const from = new Float64Array(trials),
    to = from.slice();
  for (let i = 0; i < trials; i++) {
    from[i] = a.draw();
    to[i] = b.draw();
  }
  moves.push({ before, after, ...compare(to, from) });
}
const result = { trials, winner, max, layouts: summaries, sweep, moves };
writeFileSync(
  new URL('./results/fields.json', import.meta.url),
  JSON.stringify(result, (k, v) => (typeof v === 'number' ? +v.toPrecision(11) : v), 2) + '\n',
);
for (const r of summaries)
  console.log(
    r.id,
    r.counts.tower,
    r.meanRatio.toFixed(3),
    r.vsPure.median.toFixed(3),
    r.vsMax.median.toFixed(3),
    r.vsMax.win.toFixed(4),
    r.towerShare.toFixed(3),
  );
console.log('winner', winner, 'vs', max, 'move', moves);
