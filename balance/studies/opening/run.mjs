import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { simulate, minutes, fee } from './clock.mjs';
import { makePlans, keys } from './plans.mjs';

const trials = Number(process.argv[2] ?? 2048);
const checks = Number(process.argv[3] ?? 256);
assert(Number.isInteger(trials) && Number.isInteger(checks) && checks > 0 && trials >= checks);
const plans = makePlans(),
  names = Object.keys(plans);
const output = (file, data) => {
  const path = new URL(file + '.json', import.meta.url);
  const text =
    JSON.stringify(data, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(10) : v)) +
    '\n';
  if (process.env.CHECK) assert(readFileSync(path, 'utf8') === text, file + ' differs on replay');
  else writeFileSync(path, text);
};
const map = (list, fn) => Object.fromEntries(list.map((k) => [k, fn(k)]));
const orders = map(names, (k) => ({
  id: keys[k],
  hall: plans[k].essential.hall,
  first: plans[k].essential.opening,
  sequence: plans[k].essential.nodes.map((n) => [n.kind, ...n.plot]),
}));
output('orders', orders);

const metrics = [
  'firstTower',
  'firstBillion',
  'staffed',
  'first40',
  'all40',
  'save',
  'feeAfter40',
  'firstFee',
  'savingRate',
  'maxedWhenSaving',
  'bankAtSave',
  'actions',
  'finalRate',
  'finalShare',
];
const quant = (xs) => {
  assert(xs.every(Number.isFinite));
  xs.sort((a, b) => a - b);
  return [0.1, 0.5, 0.9].map((f) => xs[Math.floor(f * xs.length)]);
};
const probability = (arr) => (100 * arr.filter(Boolean).length) / arr.length;
function summarize(runs) {
  return {
    ...map(metrics, (k) => quant(runs.map((r) => r[k]))),
    at: map(minutes, (t) =>
      map(['rate', 'sites', 'towers', 'share'], (k) => quant(runs.map((r) => r.snap[minutes.indexOf(t)][k]))),
    ),
  };
}
function compare(A, B) {
  function matrix(metric, faster) {
    const values = A.map((r, i) => metric(r) / metric(B[i]));
    return {
      ratio: quant(values),
      wins: probability(values.map((x) => (faster ? x < 1 - 1e-8 : x > 1 + 1e-8))),
      ties: probability(values.map((x) => Math.abs(x - 1) < 1e-8)),
    };
  }
  return {
    save: matrix((r) => r.save, true),
    feeAfter40: matrix((r) => r.feeAfter40, true),
    all40: matrix((r) => r.all40, true),
    finalRate: matrix((r) => r.finalRate, false),
    income: map(minutes, (t) => matrix((r) => r.snap[minutes.indexOf(t)].rate, false)),
  };
}
function batch(n, options) {
  const data = map(names, (k) => []);
  for (let seed = 1; seed <= n; seed++) {
    for (const name of names) data[name].push(simulate(plans[name], seed, options));
    if (options.mode === 'common') assert.equal(new Set(names.map((k) => data[k].at(-1).firstTower)).size, 1);
  }
  return data;
}
const main = batch(trials, {});
const reports = map(names, (k) => ({
  id: keys[k],
  counts: plans[k].essential.counts,
  ...summarize(main[k]),
}));
const matchups = {};
for (const k of names)
  for (const b of ['lanes64', 'mixed47', 'streets', 'district23'])
    if (k !== b) {
      matchups[k + '/' + b] = compare(main[k], main[b]);
    }
for (const [k, x] of Object.entries(reports))
  console.log(
    k,
    'first T',
    x.firstTower[1] / 60,
    '$1B/s',
    x.firstBillion[1] / 60,
    'staffed',
    x.staffed[1] / 60,
    'max',
    x.all40[1] / 3600,
    'save',
    x.save[1] / 3600,
    'all+fee',
    x.feeAfter40[1] / 3600,
    '1h',
    x.at[60].rate[1] / 1e9,
  );
output('results', { trials, fee, minutes, reports, matchups });

const variants = {
  essential: {},
  full: { mode: 'full' },
  common: { mode: 'common' },
  capital: { capital: true },
  growth: { growth: true },
  growthPrivate: { growth: true, share: false },
  slow: { limit: 1 },
  unlimited: { limit: 0 },
  private: { share: false },
  factor130: { base: 1.3 },
};
const variantsData = {};
for (const [label, opts] of Object.entries(variants)) {
  const rows = label === 'essential' ? map(names, (k) => main[k].slice(0, checks)) : batch(checks, opts);
  const conditions = map(names, (k) => {
    const rs = rows[k],
      base = main[k];
    return {
      firstTower: quant(rs.map((r) => r.firstTower)),
      staffed: quant(rs.map((r) => r.staffed)),
      firstBillion: quant(rs.map((r) => r.firstBillion)),
      save: quant(rs.map((r) => r.save)),
      feeAfter40: quant(rs.map((r) => r.feeAfter40)),
      atHour: quant(rs.map((r) => r.snap[5].rate)),
      hourRelativeToMain: quant(rs.map((r, j) => r.snap[5].rate / base[j].snap[5].rate)),
      saveRelativeToMain: quant(rs.map((r, j) => r.save / base[j].save)),
      hourRelativeToLanes64: quant(rs.map((r, j) => r.snap[5].rate / rows.lanes64[j].snap[5].rate)),
      saveRelativeToLanes64: quant(rs.map((r, j) => r.save / rows.lanes64[j].save)),
    };
  });
  variantsData[label] = { opts, conditions };
  console.log(
    label,
    '23T first fee',
    conditions.streets.save[1] / 3600,
    '19T',
    conditions.district19.save[1] / 3600,
    '64T',
    conditions.lanes64.save[1] / 3600,
  );
}
output('sensitivity', { checks, variants: variantsData });
