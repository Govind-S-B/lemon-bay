import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { simulate } from './clock.mjs';
import { makePlans } from './plans.mjs';
const trials = Number(process.argv[2] ?? 512);
const plans = makePlans();
const variants = {
  hour: { seconds: 3600, limit: 60 },
  eight: { seconds: 28800, limit: 60 },
  eightFast: { seconds: 28800, limit: 0 },
};
const quant = (xs) => {
  assert(xs.every(Number.isFinite));
  xs.sort((a, b) => a - b);
  return [0.1, 0.5, 0.9].map((f) => xs[Math.floor(xs.length * f)]);
};
const out = {};
for (const [visit, later] of Object.entries(variants)) {
  out[visit] = { later, rows: {} };
  for (const [name, plan] of Object.entries(plans)) {
    const rows = [];
    for (let seed = 1; seed <= trials; seed++) {
      const r = simulate(plan, seed, { later });
      for (const key of ['save', 'all40', 'feeAfter40']) assert.equal((r[key] - 3600) % later.seconds, 0);
      if (later.limit)
        assert(r.actions - r.actionsBeforeVisits <= ((r.all40 - 3600) / later.seconds) * later.limit);
      rows.push(r);
    }
    const fields = ['save', 'all40', 'feeAfter40', 'actionsBeforeVisits', 'maxedWhenSaving', 'firstFee'];
    out[visit].rows[name] = Object.fromEntries(fields.map((k) => [k, quant(rows.map((r) => r[k]))]));
  }
  console.log(
    visit,
    Object.entries(out[visit].rows).map(([name, d]) => [
      name,
      d.save[1] / 3600,
      d.all40[1] / 3600,
      d.feeAfter40[1] / 3600,
      d.maxedWhenSaving[1],
    ]),
  );
}
const path = new URL('visits.json', import.meta.url);
const text = JSON.stringify({ trials, variants: out }) + '\n';
if (process.env.CHECK) assert(readFileSync(path, 'utf8') === text, 'Check-in replay changed');
else writeFileSync(path, text);
