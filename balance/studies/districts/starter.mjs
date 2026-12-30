// Disentangle land and spending in one small, reusable district.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { compile } from '../../layouts.mjs';
import { sampler } from '../../rolls.mjs';
import { shared, prepare } from '../share/bonus.mjs';
import { stats, compare } from '../../stats.mjs';
import { optimalPure } from '../pure.mjs';
import { allocate } from '../../budget.mjs';
import { newCompany, act } from '../../baseline/economy.js';
const block = JSON.parse(readFileSync(new URL('./blocks.json', import.meta.url))).find(
  (x) => x.id === 'district-14-repeat-6-2',
).block;
export const starter = {
  id: 'starter',
  sites: block.map(([kind, x, y, w]) => ({ kind, plot: [x + w / 2 - 7, y + w / 2 - 7] })),
};
export const four = {
  id: 'four',
  sites: [-2.5, 2.5].flatMap((x) => [-2.5, 2.5].map((y) => ({ kind: 'tower', plot: [x, y] }))),
};
export const outside = {
  id: 'outside',
  sites: starter.sites.map((n) => (n.kind === 'factory' ? { kind: 'factory', plot: [15.5, 4.5] } : n)),
};
if (import.meta.main) {
  const b = compile(starter),
    bare = compile(four);
  const old = compile(outside);
  const g = newCompany(0);
  g.coins = 1e12;
  assert.ok(act(g, 'place', 'vault', [-20, -20]));
  for (const n of b.nodes) assert.equal(act(g, 'build', n.kind, n.plot, { random: () => 0.99 }), n.id);
  const f = b.nodes.find((n) => n.kind === 'factory');
  assert.ok(act(g, 'place', f.id, old.nodes[f.i].plot));
  assert.ok(act(g, 'place', f.id, f.plot));
  // Make the move after placement. Every perk roll and acquisition chance is preserved.
  old.nodes.forEach((n, i) => {
    assert.equal(n.kind, b.nodes[i].kind);
    n.chance = b.nodes[i].chance;
  });
  const a = sampler(b, 29473),
    r = sampler(bare, 9482),
    o = sampler(old, 29473);
  const offers = prepare(b),
    before = prepare(old),
    trials = 100000,
    times = 8192;
  const after = [],
    moved = [],
    against = [],
    budget = [],
    price = [],
    live = [],
    baseline = optimalPure(bare.gross);
  for (let t = 0; t < trials; t++) {
    a.draw(1, 1.31);
    r.draw(1, 1.31);
    o.draw(1, 1.31);
    const s = shared(b, a, offers, 1.31);
    after.push(s.total);
    against.push(r.total);
    live.push(a.current);
    moved.push(shared(old, o, before, 1.31).total);
    price.push(s.construction);
    if (t < times) budget.push(allocate(b, s, [bare.gross])[0].rate / baseline.rate);
  }
  const data = {
    trials,
    counts: b.counts,
    spend: stats(price),
    gross: b.gross,
    baseline,
    original: compare(live, against),
    revised: compare(after, against),
    oneMove: compare(after, moved),
    equalBudget: stats(budget),
    before: stats(moved),
    after: stats(after),
  };
  const out = JSON.stringify(data, null, 2) + '\n',
    path = new URL('./starter.json', import.meta.url);
  if (process.env.CHECK) assert.equal(out, readFileSync(path, 'utf8'));
  else writeFileSync(path, out);
  console.log(data);
}
