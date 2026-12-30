import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { compile } from './layouts.mjs';
import { finalists, districts } from './league.mjs';
import { model, cap, step } from './studies/strategy/rules.mjs';
import { production } from './baseline/economy.js';

const dir = fileURLToPath(new URL('.', import.meta.url));
const root = dirname(dir.slice(0, -1));
const read = (path) => readFileSync(join(dir, path), 'utf8');
const json = (path) => JSON.parse(read(path + '.json'));
function node(...args) {
  execFileSync(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CHECK_FIELDS: '1', CHECK: '1' },
  });
}
for (const path of readdirSync(dir, { recursive: true })) {
  if (path.endsWith('.json')) JSON.parse(read(path));
  if (path.endsWith('.md')) {
    for (const [, target] of read(path).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|#)/.test(target)) continue;
      assert.ok(existsSync(join(dir, dirname(path), target.split('#')[0])), path + ' broken link ' + target);
    }
  }
}
const fields = json('results/fields');
assert.equal(fields.trials, 100000);
const [live, test] = ['live-budgets', 'budgets'].map((k) => json('results/' + k));
for (const summary of [live, test])
  for (const b of summary.byBudget) {
    for (const r of b.eligible) assert.ok(r.upper >= r.median && r.spent <= r.budget);
  }
const layouts = finalists.map(compile);
const all = [...layouts, ...districts().map(compile)];
for (const [file, boards] of [
  ['league', layouts],
  ['expanded', all],
])
  for (const factor of [130, 131]) {
    const d = json('results/' + file + '-' + factor);
    assert.equal(d.rows.length, boards.length);
    for (const b of boards) {
      const r = d.rows.find((v) => v.id === b.id);
      assert.deepEqual(r.counts, b.counts);
      for (const [t, s] of r.stages.entries()) {
        assert.ok(s.median >= (r.stages[t - 1]?.median || 0));
        assert.ok(Math.abs(Object.values(s.share).reduce((a, b) => a + b, 0) - 1) < 1e-5);
        assert.ok(Math.abs((s.room * s.median * 3600) / (512 * cap(t)) - 1) < 1e-6);
      }
    }
    for (const [t, v] of d.leaders.entries()) {
      const rank = d.rows.slice().sort((a, b) => b.stages[t].median - a.stages[t].median);
      assert.equal(rank[0].id, v.top);
      assert.equal(rank.find((x) => x.counts.tower === 64).id, v.rival);
    }
  }
for (const k of ['press', 'tower', 'market', 'factory', 'coffee', 'pizza', 'news']) {
  for (let t = 0; t <= 959; t += 5) {
    const n = model.unlocked(k, 0, t);
    assert.ok(Number.isFinite(model.gain(n)));
    assert.ok(model.price(k, 0, n) < cap(t) * (1 + 1e-9));
    assert.ok(model.price(k, 0, n + 1) > cap(t));
  }
}
assert.ok(Math.abs(step ** 5 - 8) < 1e-10);
console.log('Ordinary Tower at 1000:', production('tower', 40).rate * model.gain(960));
node('--test', 'balance/studies/check.mjs');
node('balance/studies/adaptive/replay.mjs');
node('balance/studies/adaptive/bounds.mjs');
node('balance/studies/share/check.mjs');
node('balance/studies/strategy/verify.mjs');
node('balance/studies/districts/verify.mjs');
node('balance/studies/districts/starter.mjs');
node('balance/studies/original/check.mjs');
node('balance/studies/cycles/check.mjs');
node('balance/lab/check.mjs');
node('--check', 'balance/lab/data.js');
node('--check', 'balance/lab/lab.js');
console.log('Checked local links, saved results, legal plots, income bounds and source syntax.');
