import { readFileSync } from 'node:fs';
import { compile, near } from '../../layouts.mjs';
import { randomStream } from '../../rolls.mjs';
import { evaluate, write, output } from './model.mjs';
const all = JSON.parse(readFileSync(new URL('layouts.json', import.meta.url)));
const policies = output.filter((a) => ['shared', 'guaranteed'].includes(a.policy[0]));
const random = randomStream(3171);
const mixed = [];
for (const stem of ['all-40', 'all-100', 'lemon-100']) {
  const base = all.find((l) => l.id === 'red-row-0-' + stem);
  for (const sequence of ['spread', 'concentrate']) {
    const sites = base.sites.map((x) => ({ ...x }));
    const towers = sites.filter((s) => s.kind === 'tower');
    for (let i = 1; i <= 32; i++) {
      const press = sites.filter((s) => s.kind === 'press');
      const candidates = press.flatMap((s) => {
        const reach = towers.filter((t) => near(s, t));
        if (!reach.length || reach.some((t) => press.filter((p) => near(t, p)).length < 2)) return [];
        const contacts = press.filter((p) => s !== p && near(s, p)).length;
        if (contacts < 2) return [];
        const local = sites.filter((p) => p.kind === 'news' && near(s, p)).length;
        const rank = reach.length + random() * 0.4 + (sequence === 'spread' ? -1 : 1) * local * 0.9;
        return [{ s, rank }];
      });
      if (!candidates.length) break;
      candidates.sort((a, b) => b.rank - a.rank)[0].s.kind = 'news';
      if (i % 4 === 0)
        mixed.push({
          id: 'red-split-' + stem + '-' + sequence + '-' + i,
          title: 'Extra news stands (' + i + ')',
          sites: sites.map((x) => ({ ...x })),
        });
    }
  }
}
const plans = mixed.map(compile);
const ids = new Set();
for (const { policy } of policies) {
  const results = plans.map((b) => evaluate(b, policy, 80, 5, 'split-screen:'));
  results.sort((a, b) => b.gm - a.gm);
  for (const r of results.slice(0, 3)) ids.add(r.id);
  console.log(
    policy[0],
    results.slice(0, 3).map((r) => [r.id, r.gm]),
  );
}
const base = all.filter((l) =>
  ['red-row-0-all-40', 'red-row-0-pizza-40', 'red-row-0-lemon-100', 'red-row-0-pizza-100'].includes(l.id),
);
const selected = mixed.filter((p) => ids.has(p.id));
write('mixes', selected);
const holdout = [...base, ...selected].map(compile);
const samples = 2048;
const results = policies.map(({ policy }) => {
  const data = holdout.map((p) => evaluate(p, policy, samples, 10, 'split-hold:')).sort((a, b) => b.gm - a.gm);
  console.log(
    policy[0],
    data.map(
      (r) =>
        r.id +
        ' ' +
        r.gm.toFixed(3) +
        ' ' +
        r.metrics
          .slice(0, 5)
          .map((m) => Math.round(m.income / 1e9))
          .join('/'),
    ),
  );
  return { policy, data };
});
write('split', { samples, screened: plans.length, chosen: selected.length, results });
