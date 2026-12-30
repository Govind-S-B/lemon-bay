import { alternatives as all } from './build.mjs';
import { compile } from '../../layouts.mjs';
import { layouts } from '../strategy/rules.mjs';
import { evaluate, write, output } from './model.mjs';
const plans = all.map(compile);
const baselines = layouts
  .filter((x) => ['blend-3', 'blend-2', 'frontier-46', 'frontier-47', 'frontier-40'].includes(x.id))
  .map(compile);
const policies = output.filter((a) => ['shared', 'guaranteed'].includes(a.policy[0]));
const shortlist = new Set();
function ranks(data, stages, screen) {
  const leaders = Array.from({ length: stages }, (_, t) =>
    data.slice().sort((x, y) => y.metrics[t].income - x.metrics[t].income),
  );
  const bygm = data.slice().sort((x, y) => y.gm - x.gm);
  if (screen) {
    for (const row of bygm.slice(0, 3)) shortlist.add(row.id);
    for (const list of leaders) for (const row of list.slice(0, 2)) shortlist.add(row.id);
    const simple = bygm.filter((x) => !x.id.includes('-row-'));
    for (const row of simple.slice(0, 2)) shortlist.add(row.id);
  }
  console.log(
    'GM',
    bygm.slice(0, 4).map((x) => x.id + ' ' + x.gm.toFixed(3)),
  );
  for (let t = 0; t < 5; t++) {
    const r = leaders[t][0];
    console.log(
      t + 41,
      r.id,
      r.counts.tower,
      (r.metrics[t].income / 1e9).toFixed(1) + 'B',
      r.metrics[t].ratio.toFixed(2),
    );
  }
  return { leaders: leaders.map((x) => x[0].id), bygm };
}
for (const { policy } of policies) {
  console.log(policy[0], 'screening');
  const data = plans.map((p) => evaluate(p, policy, 64, 5, 'screen:1179:'));
  ranks(data, 5, true);
}
const chosen = all.filter((x) => shortlist.has(x.id));
write('layouts', chosen);
console.log('Holdout', chosen.length, 'plus', baselines.length, 'baselines');
const samples = Number(process.argv[2] || 2048);
const results = policies.map(({ policy }) => {
  console.log(policy[0], 'holdout');
  const data = [...plans.filter((p) => shortlist.has(p.id)), ...baselines].map((p) =>
    evaluate(p, policy, samples, 10, 'hold:92737:'),
  );
  return { policy, ...ranks(data, 10, false) };
});
write('results', { samples, screened: plans.length, chosen: chosen.length, results });
