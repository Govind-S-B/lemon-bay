import { inventory, board, cases, exact } from './rules.mjs';
import { writeFileSync } from 'node:fs';
import { production } from '../../baseline/economy.js';
const all = inventory().map(board);
const rows = cases.map((c) => {
  const fields = all
    .map((b) => ({
      id: b.id,
      n: b.nodes.length,
      t: b.counts.tower,
      f: b.counts.factory,
      m: b.counts.market,
      p: b.counts.pizza,
      ...exact(b, c),
    }))
    .sort((x, y) => y.total - x.total);
  const rival = fields.find((x) => x.t === 64),
    mixed = fields.find((x) => x.t < 64),
    pure = fields.find((x) => x.id === 'pure-64');
  console.log(
    c.id,
    fields.length,
    'mixed',
    mixed.id,
    mixed.t,
    mixed.f,
    Math.round(mixed.total),
    'max',
    rival.id,
    Math.round(rival.total),
    'vs64',
    (mixed.total / rival.total).toFixed(3),
    'vsPure',
    (mixed.total / pure.total).toFixed(3),
  );
  return {
    id: c.id,
    rival: rival.id,
    mixed: mixed.id,
    vsMax: mixed.total / rival.total,
    vsPure: mixed.total / pure.total,
    fields,
  };
});
const levels = [1, 5, 10, 20, 30, 40].map((level) => ({
  level,
  multiple: production('tower', level).rate / 5500,
}));
writeFileSync(
  new URL('./fields.json', import.meta.url),
  JSON.stringify({ levels, rows }, (k, v) => (typeof v === 'number' ? +v.toPrecision(9) : v)) + '\n',
);
