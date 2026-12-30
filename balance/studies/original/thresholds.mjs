// Each candidate has an affine expected income in a flat multiplier x, so intersect the
// constraints against *every* 64-Tower candidate, independently of which one leads at x.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { rows } = JSON.parse(readFileSync(new URL('./fields.json', import.meta.url)));
const out = {};
for (const scope of ['small', 'all']) {
  const find = (p) => rows.find((x) => x.id === scope + '-' + p).fields;
  const ten = find(10),
    five = find(5);
  const curves = find(1.5).map((a) => {
    const v = ten.find((n) => n.id === a.id).total;
    const slope = (v - a.total) / 8.5;
    const base = a.total - 1.5 * slope;
    assert.ok(Math.abs(base + 5 * slope - five.find((y) => y.id === a.id).total) < 0.01);
    return { id: a.id, t: a.t, f: a.f, slope, base };
  });
  const rivals = curves.filter((x) => x.t === 64);
  out[scope] = [1, 1.25, 1.5, 2, 3, 4].map((goal) => {
    const intervals = [];
    for (const x of curves.filter((x) => x.t < 64)) {
      let lo = 1,
        hi = Infinity;
      for (const y of rivals) {
        const rhs = goal * y.base - x.base,
          coef = x.slope - goal * y.slope;
        if (Math.abs(coef) < 1e-8) {
          if (rhs > 0) hi = 0;
        } else if (coef > 0) lo = Math.max(lo, rhs / coef);
        else hi = Math.min(hi, rhs / coef);
      }
      if (lo <= hi) intervals.push({ id: x.id, t: x.t, f: x.f, lo });
    }
    intervals.sort((a, b) => a.lo - b.lo);
    return { goal, first: intervals[0] || null };
  });
  console.log(scope, out[scope]);
}
writeFileSync(new URL('./thresholds.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
