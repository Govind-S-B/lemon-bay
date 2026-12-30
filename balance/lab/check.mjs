import { readFileSync } from 'node:fs';
import { run } from './field.mjs';
import assert from 'node:assert/strict';
import { sampler } from '../rolls.mjs';
import { inventory, roller, board } from '../studies/original/rules.mjs';
import { hash } from '../stats.mjs';
import { prepare } from '../studies/share/bonus.mjs';
import { catalog } from '../baseline/economy.js';
const src = readFileSync(new URL('data.js', import.meta.url), 'utf8');
const study = JSON.parse(src.split('const study=').pop().trim().slice(0, -1));
const list = inventory();
for (const id of ['cross-23-5', 'cross-64-5', 'grocer-4-0', 'frontier-47', 'frontier-64']) {
  const x = study.plans[id],
    b = board(list.find((p) => p.id === id)),
    ref = roller(b, 'check');
  const a = [false, true].map(() => sampler(x, hash('original-v1:check:' + id)));
  const offers = prepare(x);
  for (let r = 0; r < 96; r++) {
    ref.draw();
    for (const [i, s] of a.entries()) {
      const boost = [1.5, 5, 10, 25][r % 4],
        scope = i ? 'all' : 'small';
      const example = ref.apply({ scope, boost });
      const got = run(x, s, offers, { q: 0.4, b: boost, literal: true, factories: !!i });
      assert.ok(Math.abs(example.total / got.total - 1) < 1e-11);
      for (let j = 0; j < b.nodes.length; j++) {
        assert.equal(got.discount[j], example.discount[j]);
        assert.ok(Math.abs(got.rate[j] / example.rate[j] - 1) < 1e-11);
      }
    }
  }
}
for (const [id, b] of Object.entries(study.plans)) {
  const roll = sampler(b, 90),
    offers = prepare(b);
  for (const m of [
    { q: 1, b: 1.31, share: true },
    { q: 0.4, b: 1.5, live: true },
    { q: 0.4, b: 1.5 },
  ]) {
    const s = run(b, roll, offers, m);
    assert.ok(Number.isFinite(s.total));
    assert.equal(
      s.rate.reduce((a, b) => a + b, 0),
      s.total,
    );
    if (m.live) assert.equal(s.total, s.current);
    for (const n of b.nodes) assert.equal(n.size, catalog[n.kind].size);
  }
}
for (const [code, d] of Object.entries(study.cycles)) {
  const file = (path) => JSON.parse(readFileSync(new URL('../studies/cycles/' + path + '.json', import.meta.url)));
  const raw = file('final-' + code + '-160');
  const bench = file('challenge-' + code);
  for (const [i, x] of d.leaders.entries()) {
    assert.equal(x.top, raw.leaders[i].top);
    assert.ok(d.rows.some((r) => r.id === x.top));
    assert.ok(study.named[x.top]);
    assert.ok(study.plans[x.top]);
    assert.ok(d.rows.find((v) => v.id === x.top).stages[i].median > 0);
    assert.equal(bench.byTier[i].top, x.top);
  }
  const records = file('journey-' + code);
  for (const y of records.results) {
    for (const [j, r] of y.rows.entries()) {
      assert.deepEqual(
        d.finishes[y.policy][j].stage,
        r.stage.map((x) => x.median),
      );
      assert.ok(study.plans[r.id]);
    }
  }
}
console.log('Browser data matched all plans, 960 original-policy draws, 120 unlocks and the complete time study.');
