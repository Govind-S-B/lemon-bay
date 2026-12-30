// Extra max-Tower villages selected for putting small shops into cross streets.
import { writeFileSync, readFileSync } from 'node:fs';
import { finalists, districts } from '../../league.mjs';
import { extraLanes } from '../original/lanes.mjs';
import { run } from './test.mjs';
const code = process.argv[2] || '654';
const controls = finalists.filter((f) => f.sites.filter((n) => n.kind === 'tower').length === 64);
const main = JSON.parse(readFileSync(new URL('./final-' + code + '-160.json', import.meta.url)));
const menus = [...controls, ...extraLanes()];
const winners = new Set(main.leaders.map((x) => x.top));
const contenders = [...finalists, ...districts()].filter((p) => winners.has(p.id));
const challenge = run(code, 1024, 160, 60, 'final', [...menus, ...contenders]);
const byTier = main.leaders.map(({ top, rival }, t) => {
  const lead = main.rows.find((x) => x.id === top).stages[t].median;
  const best = challenge.rows
    .filter((x) => x.counts.tower === 64)
    .sort((x, y) => y.stages[t].median - x.stages[t].median)[0];
  const old = main.rows.find((x) => x.id === rival).stages[t].median;
  const m = challenge.leaders[t];
  if (m.top !== top || m.rival !== best.id) throw Error('The extra plans changed the leading mixed village');
  return {
    towerLimit: t + 41,
    top,
    best64: best.id,
    uplift: best.stages[t].median / old,
    ratio: lead / best.stages[t].median,
    median64: best.stages[t].median,
    paired: m.ratio,
    win: m.win,
  };
});
console.log(
  code,
  'max layouts',
  menus.length,
  'peak uplift',
  Math.max(...byTier.map((x) => x.uplift)),
  'leaders',
  [...new Set(byTier.map((x) => x.best64))],
  'floor',
  Math.min(...byTier.map((x) => x.paired)),
);
writeFileSync(
  new URL('./challenge-' + code + '.json', import.meta.url),
  JSON.stringify(
    { trials: 1024, roster: menus.map((x) => x.id), byTier },
    (k, v) => (typeof v === 'number' ? +v.toPrecision(7) : v),
    2,
  ) + '\n',
);
