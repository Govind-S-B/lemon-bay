// Offline study viewer. Bundle the same scoring functions used by the simulation.
import { writeFileSync, readFileSync } from 'node:fs';
import { run } from './field.mjs';
import { extraLanes } from '../studies/original/lanes.mjs';
import { starter, four, outside } from '../studies/districts/starter.mjs';
import { readLayouts, compile, near } from '../layouts.mjs';
import { sampler, randomStream } from '../rolls.mjs';
import { hash, stats, compare } from '../stats.mjs';
import { shared, prepare } from '../studies/share/bonus.mjs';
import { inventory } from '../studies/original/rules.mjs';
import { catalog } from '../baseline/economy.js';
import { COMBO_RANGE } from '../baseline/combos.js';
const data = (path) => JSON.parse(readFileSync(new URL('../' + path + '.json', import.meta.url)));
const test = data('studies/share/results'),
  pure = data('studies/pure');
const raw = [
  ...readLayouts(),
  starter,
  four,
  outside,
  ...extraLanes(),
  ...data('studies/share/layouts'),
  ...data('studies/strategy/blends'),
  ...data('studies/challengers/layouts'),
  ...data('studies/challengers/mixes'),
  ...data('studies/districts/layouts'),
  ...inventory().filter((x) => x.id.startsWith('cross-') || x.id.startsWith('grocer-')),
];
const named = {
  'frontier-47': '47 Towers · six-type districts',
  starter: '2 Towers · build a 14×14 neighbourhood',
  outside: '2 Towers · Factory outside',
  four: '4 Towers · bare block',
  'frontier-64': '64 Towers · support lanes',
  'stress-press-spread': '64 Towers · Lemonade lanes',
  'cross-64-5': '64 Towers · market cross',
  'cross-23-5': '23 Towers · 41 Factories',
  'grocer-4-0': '32 Towers · market streets',
  'pure-64': '64 Towers · bare field',
  'pattern-rows': '46 Towers · mirrored streets',
  'adaptive-59': '59 Towers · clustered shops',
  'alt-core36': '36 Towers · nine courtyards',
  suggested: '98 shops · menu order',
  'convert-47-factory-24': '24 Towers · 28 Factories',
  'convert-46-factory-35': '35 Towers · 16 Factories',
  'f36-18': '18 Towers · industrial courtyards',
  'blend-2': '24 Towers · 73 Lemonades',
  'alt-core4': '4 Towers · move a Newspaper',
  'missing-news': '4 Towers · Newspaper outside',
  'pattern-court': '4 Towers · five shop types',
  'pattern-nine': '9 Towers · all Towers',
  'pattern-first': '1 Tower · six neighbours',
  'pattern-two': '2 Towers · no support',
};
const league = data('results/expanded-131');
const cycles = Object.fromEntries(
  ['555', '654'].map((code) => {
    const d = data('studies/cycles/final-' + code + '-160');
    const wins = new Set(d.leaders.map((l) => l.top));
    const examples = [
      'district-22-repeat-4-3',
      'district-22-repeat-6-6',
      'district-14-repeat-6-2',
      'red-row-0-lemon-100',
      'frontier-64',
      'frontier-47',
    ];
    for (const k of examples) wins.add(k);
    const journeys = data('studies/cycles/journey-' + code);
    const saving = data('studies/cycles/saving-' + code);
    const pack = (study) =>
      Object.fromEntries(
        study.results.map((m) => [
          m.policy,
          m.rows.map((r) => ({
            id: r.id,
            oneHour: r.oneHour,
            all40: r.all40,
            firstFee: r.firstFee,
            stage: r.stage.map((x) => x.median),
          })),
        ]),
      );
    const challenge = data('studies/cycles/challenge-' + code);
    const leaders = d.leaders.map((l, i) => {
      const extra = challenge.byTier[i];
      if (!extra.paired || extra.top !== l.top) throw Error('Rebuild the 64-Tower control');
      return { ...l, rival: extra.best64, ratio: extra.paired, median64: extra.median64 };
    });
    return [
      code,
      {
        leaders,
        examples,
        rows: d.rows.filter((x) => wins.has(x.id)),
        finishes: pack(journeys),
        saving: pack(saving),
      },
    ];
  }),
);
const leagueNames = {
  'red-row-0-pizza-100': 'News and pizza',
  'district-22-repeat-4-3': 'Lemonade quadrants',
  'district-22-spin-2-6': 'Rotating blocks',
  'district-22-repeat-6-6': 'Mixed quadrants',
  'district-14-repeat-6-2': 'Nine neighbourhoods',
};
const planLabels = {
  ...leagueNames,
  'district-22-repeat-1-6': 'Newspaper quadrants',
  'district-23-mirror-4-3': 'Mirrored quadrants',
  'district-14-mirror-5-2': 'Mirrored neighbourhoods',
  'district-14-repeat-1-3': 'News neighbourhoods',
  'red-court-1-press': 'Lemonade courtyards',
  'red-split-all-100-concentrate-12': 'Factory streets',
  'red-split-all-40-spread-8': 'Stand streets',
  'adaptive-max-64': 'Clustered lanes',
  'red-split-all-40-spread-16': 'Balanced streets',
  'red-row-0-pizza-40': 'Newspaper district',
  'red-split-lemon-100-spread-32': 'News and lemonade',
  'red-row-0-lemon-100': 'Lemonade district',
  'red-row-0-all-40': 'Mixed streets',
};
for (const [id, name] of Object.entries(planLabels))
  named[id] = league.rows.find((x) => x.id === id).counts.tower + ' Towers · ' + name;
for (const d of Object.values(cycles)) {
  for (const x of [...d.rows, ...d.finishes.patient]) {
    if (!named[x.id]) throw Error('Missing map ' + x.id);
  }
}
const plans = Object.fromEntries(
  Object.keys(named).map((id) => {
    const b = compile(raw.find((l) => l.id === id));
    for (const n of b.nodes) {
      delete n.id;
      delete n.hire;
    }
    return [id, b];
  }),
);
plans.outside.nodes.forEach((n, i) => (n.chance = plans.starter.nodes[i].chance));
const field = data('studies/progression/fields');
const clock = [
  'pure-64',
  'frontier-64',
  'frontier-47',
  'adaptive-max-64',
  'adaptive-59',
  'adaptive-57',
  'live-adaptive-59',
].map((id) => ({
  id,
  at: field.summary[id].at.map((x) => [x.rate[1], x.towers[1]]),
  billion: field.summary[id].minutesToIncomeGoals.at(-1)[1],
}));
const rows = test.budgets.map((b, i) => {
  const proto = data('results/guaranteed-131');
  const businesses = test.saved
    .filter((x) => x.budgets.some((y) => y.budget === b))
    .map((x) => {
      const r = x.budgets.find((y) => y.budget === b),
        g = proto.table.find((y) => y.id === x.id).budgets.find((y) => y.budget === b);
      const c = x.counts;
      return [
        x.id,
        c.tower,
        c.factory,
        Object.values(c).reduce((a, v) => a + v, 0) - c.tower - c.factory,
        r.normal.rate,
        r.normal.shopRevenue,
        r.shared.rate,
        r.shared.shopRevenue,
        g.median,
        g.shopShare,
      ];
    });
  return { b, ref: test.pure[i].rate, businesses };
});
const career = data('studies/strategy/career').results;
const path = career.map((r) => ({
  id: r.id,
  towers: r.counts.tower,
  stands: r.counts.press,
  metrics: r.metrics.map((m) => [
    m.median,
    m.incomeShare.press,
    m.incomeShare.tower,
    m.newMoneyShare.press,
    m.newMoneyShare.tower,
  ]),
}));
const vault = data('studies/vault/results');
const payload = {
  cycles,
  named,
  plans,
  clock,
  times: field.times,
  rows,
  path,
  unit: vault.simulation['pure-64'].fillHours200.p50,
  rate: vault.simulation,
};
const source = [randomStream, sampler, hash, stats, compare, near, prepare, shared, run]
  .map((fn) => fn.toString())
  .join('\n');
writeFileSync(
  new URL('./data.js', import.meta.url),
  '// Generated by node balance/lab/build.mjs\nconst COMBO_RANGE=' +
    COMBO_RANGE +
    ',catalog=' +
    JSON.stringify(catalog) +
    ';\n' +
    source +
    '\nconst study=' +
    JSON.stringify(payload) +
    ';\n',
);
