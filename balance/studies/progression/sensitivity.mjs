// Reduced output keeps the pacing checks separate from the complete main run.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const n = Number(process.argv[2] ?? 512);
const fields = process.argv[3] === 'fields';
const runs = [
  [40, 1.5, 3],
  [40, 1.5, 0],
  [40, 1.5, 1],
  [40, 1.3, 3],
  [40, 1.4, 3],
  [25, 1.5, 3],
  [60, 1.5, 3],
  [0, 1.5, 3],
];
const out = [];
for (const [odds, factor, actions] of runs) {
  const text = execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL('./study.mjs', import.meta.url)),
      n,
      10,
      odds,
      factor,
      actions,
      fields ? 'fields' : 'blocks',
    ],
    { encoding: 'utf8' },
  );
  const data = JSON.parse(text);
  const at = (name, t) => data.comparisons[name][data.times.indexOf(t)];
  const goal = (name) => data.summary[name].minutesToIncomeGoals.at(-1)[1];
  out.push({
    odds,
    factor,
    actions,
    minutesToBillion: fields
      ? {
          'frontier-47': goal('frontier-47'),
          'frontier-64': goal('frontier-64'),
          'adaptive-59': goal('adaptive-59'),
          'adaptive-max-64': goal('adaptive-max-64'),
          'live-adaptive-59': goal('live-adaptive-59'),
        }
      : {
          one: goal('swap'),
          four: goal('four'),
          six: goal('mixed'),
          liveFour: goal('liveFour'),
        },
    comparisons: Object.fromEntries(
      (fields
        ? ['frontier-47/frontier-64', 'adaptive-59/adaptive-max-64', 'fixed-frontier-47/fixed-frontier-64']
        : ['four/swap', 'mixed/swap', 'four/liveFour']
      ).map((name) => [name, [15, 25, 30, 60, 360].map((min) => ({ min, ...at(name, min) }))]),
    ),
  });
}
console.log(JSON.stringify({ n, runs: out }));
