import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { finalists } from '../../league.mjs';
import { compile, near } from '../../layouts.mjs';
import { stats, hash, compare } from '../../stats.mjs';
import { sampler } from '../../rolls.mjs';
import { shared, prepare } from '../share/bonus.mjs';
import { model, cap } from '../strategy/rules.mjs';
import { allocator } from '../strategy/spend.mjs';
const read = (f) => JSON.parse(readFileSync(new URL(f + '.json', import.meta.url)));
const write = (name, value) => {
  const path = new URL(name + '.json', import.meta.url);
  const text = JSON.stringify(value, (k, v) => (typeof v === 'number' ? +v.toPrecision(10) : v), 2) + '\n';
  if (process.env.CHECK === '1') assert.equal(readFileSync(path, 'utf8'), text);
  else writeFileSync(path, text);
};
const policy = { q: 1, b: 1.31, units: 160 };
const original = finalists.find((p) => p.id === 'red-split-all-40-spread-16');
const target = read('../../results/league-131')
  .rows.find((x) => x.id === original.id)
  .stages.map((t) => t.median);
const baseline = finalists.filter((x) =>
  [original.id, 'frontier-64', 'pure-64', 'red-row-0-all-40', 'red-row-0-lemon-100'].includes(x.id),
);
const cases = [];
for (const plan of JSON.parse(readFileSync((process.argv[3] || process.cwd()) + '/screen.json', 'utf8'))) {
  const { block, width, mode } = plan;
  const scoring = block.map(([kind, x, y, w]) => ({ kind, plot: [x + w / 2, y + w / 2] }));
  const indices = scoring.flatMap((s, i) => (s.kind === 'press' ? [i] : []));
  // Replace the same few 3-tile Lemonade plots in every copy with newspaper.
  const t = scoring.filter((s) => s.kind === 'tower');
  indices.sort(
    (a, b) => t.filter((v) => near(scoring[b], v)).length - t.filter((v) => near(scoring[a], v)).length,
  );
  for (const add of width === 14 ? [0, 1, 2, 3] : [0, 3, 6, 9]) {
    const replacement = new Set(indices.slice(0, add));
    const sites = [];
    const n = (44 / width) | 0,
      offs = 44 - n * width;
    for (let tx = 0; tx < n; tx++)
      for (let ty = 0; ty < n; ty++) {
        const orientation = mode === 'spin' ? (tx + ty) % 4 : 0;
        for (let [idx, [kind, u, v, w]] of block.entries()) {
          let x = u,
            y = v;
          for (let j = 0; j < orientation; j++) [x, y] = [width - y - w, x];
          if (mode === 'mirror') {
            if (tx % 2 === 1) x = width - w - x;
            if (ty % 2 === 1) y = width - w - y;
          }
          x += tx * width + offs;
          y += ty * width + offs;
          if (x < 4 && y < 4) continue;
          sites.push({ kind: replacement.has(idx) ? 'news' : kind, plot: [x + w / 2 - 22, y + w / 2 - 22] });
        }
      }
    if (!add) assert.deepEqual(sites, plan.sites);
    const id = plan.id + '-' + add,
      title = plan.title + ' news ' + add;
    cases.push({
      id,
      title,
      sites,
      mode,
      width,
      block: block.map((v, i) => (replacement.has(i) ? ['news', ...v.slice(1)] : v)),
    });
  }
}
const cache = new Map();
const trial = (p, N, phases, offset) => {
  const b = cache.get(p.id) ?? compile(p);
  cache.set(p.id, b);
  const { q, b: factor, units } = policy;
  const run = sampler(b, hash('districts:1:' + offset + ':' + b.id)),
    offers = prepare(b),
    alloc = allocator(model, [units]);
  const logs = Array.from({ length: phases }, () => []),
    clipping = Array(phases).fill(0);
  for (let j = 0; j < N; j++) {
    run.draw(q, factor);
    const s = shared(b, run, offers, factor);
    const st = { cost: s.construction, total: s.total, level: b.nodes.map(() => 1), rates: [...s.rate] };
    for (let i = 0; i < phases; i++) {
      alloc.advance(b, s, i, units, st);
      assert.ok(st.cost <= units * cap(i));
      logs[i].push(st.total);
      clipping[i] += +(st.total * 28800 > cap(i) * 512);
    }
  }
  const metrics = logs.map((v, i) => ({ ...stats(v), clip8: clipping[i] / N }));
  const ratios = metrics.map((m, i) => m.median / target[i]);
  return {
    id: p.id,
    width: p.width,
    mode: p.mode,
    counts: b.counts,
    tiles: b.tiles,
    hist: b.hist,
    metrics,
    logs,
    minimum: Math.min(...ratios),
    gm: Math.exp(ratios.reduce((s, x) => s + Math.log(x), 0) / phases),
  };
};
const candidates = cases.map((p) => trial(p, 48, 5, 'screening')).sort((a, b) => b.gm - a.gm);
const keep = new Set();
for (const width of [14, 22]) {
  const sample = candidates.filter((p) => p.width === width);
  const plain = sample.filter((p) => p.mode === 'repeat');
  console.log(
    'screened',
    width,
    sample.slice(0, 5).map((x) => x.id + ' ' + x.gm.toFixed(3)),
  );
  console.log(
    'plain',
    width,
    plain.slice(0, 5).map((x) => x.id + ' ' + x.gm.toFixed(3)),
  );
  for (const x of sample.slice(0, 4)) keep.add(x.id);
  for (const x of plain.slice(0, 4)) keep.add(x.id);
  for (const method of ['repeat', 'mirror', 'spin']) {
    const f = sample.filter((x) => x.mode === method).sort((x, y) => y.minimum - x.minimum)[0];
    keep.add(f.id);
  }
}
keep.add('district-14-repeat-1-1');
const winners = cases.filter((p) => keep.has(p.id));
write(
  'layouts',
  winners.map(({ id, title, sites }) => ({ id, title, sites })),
);
write(
  'blocks',
  winners.map(({ id, block, width, mode }) => ({ id, block, width, mode })),
);
console.log(cases.length, winners.length);
const N = Number(process.argv[2] || 2048);
const holdout = [...winners, ...baseline].map((p) => trial(p, N, 10, 'validation')).sort((a, b) => b.gm - a.gm);
const ref = holdout.find((x) => x.id === original.id);
for (const p of holdout) {
  const ratios = p.metrics.map((m, i) => m.median / ref.metrics[i].median);
  p.gm = Math.exp(ratios.reduce((s, x) => s + Math.log(x), 0) / 10);
  p.minimum = Math.min(...ratios);
  p.metrics.forEach((m, i) => {
    m.ratio = ratios[i];
    m.win = compare(p.logs[i], ref.logs[i]).win;
  });
  console.log(
    p.id,
    p.gm.toFixed(3),
    p.minimum.toFixed(3),
    p.metrics
      .slice(0, 5)
      .map((m) => Math.round(m.median / 1e9))
      .join('/'),
  );
}
write('results', { policy, samples: N, candidates: cases.length, holdout: holdout.map(({ logs, ...p }) => p) });
