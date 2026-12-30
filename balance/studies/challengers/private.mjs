import { readFileSync } from 'node:fs';
import { compile, readLayouts } from '../../layouts.mjs';
import { layouts } from '../strategy/rules.mjs';
import { evaluate, write, output } from './model.mjs';
const read = (f) => JSON.parse(readFileSync(new URL(f + '.json', import.meta.url)));
const all = read('layouts');
const plans = [
  ...all.filter(
    (x) => x.id.startsWith('red-row-0-') || x.id.startsWith('red-court-') || x.id === 'red-row-1-all-40',
  ),
  ...read('mixes'),
  ...layouts.filter((x) =>
    ['blend-1', 'blend-2', 'blend-3', 'frontier-45', 'frontier-46', 'frontier-47'].includes(x.id),
  ),
  ...readLayouts().filter((x) => x.id === 'frontier-64'),
].map(compile);
const samples = 2048;
const results = output
  .filter((a) => !a.policy[3])
  .map(({ policy }) => {
    const data = plans.map((p) => evaluate(p, policy, samples, 10, 'priv:')).sort((a, b) => b.gm - a.gm);
    const leaders = Array.from(
      { length: 10 },
      (_, i) => data.slice().sort((a, b) => b.metrics[i].income - a.metrics[i].income)[0],
    );
    console.log(
      policy[0],
      leaders.slice(0, 5).map((r, t) => r.id + ' ' + Math.round(r.metrics[t].income / 1e9)),
    );
    console.log(
      'GM',
      data.slice(0, 8).map((r) => r.id + ' ' + r.gm.toFixed(3)),
    );
    return { policy, leaders: leaders.map((x) => x.id), data };
  });
write('private', { samples, results });
