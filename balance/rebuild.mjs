// Late-game stress test. No drag staging or free redraws. Try again on the same tile,
// paying again after each demolition. Never discard a Legendary or burn money
// needed for remaining purchases. No live actions or saves are modified.
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { legendaryChance, rollPerks } from './baseline/perks.js';
import { readLayouts, compile, near } from './layouts.mjs';
import { prepare, shared } from './studies/share/bonus.mjs';
import { sampler, randomStream } from './rolls.mjs';
import { stats, hash } from './stats.mjs';
import { allocate } from './budget.mjs';
const layouts = [
  ...readLayouts(),
  ...JSON.parse(readFileSync(new URL('./studies/share/layouts.json', import.meta.url))),
];
const trials = Number(process.argv[2] || 2048),
  budgets = [1e10, 1e12];
const ids = [
  'frontier-47',
  'frontier-64',
  'frontier-46',
  'frontier-49',
  'adaptive-59',
  'alt-core36',
  'convert-46-factory-35',
  'convert-47-factory-24',
  'f36-9',
];
const rules = [
  ['original', 0.4, 1.5, false],
  ['shared', 0.4, 1.5, true],
  ['guaranteed', 1, 1.31, true],
];
function run(board, [policy, p, b, apply], fish) {
  const s = sampler(board, hash(board.id + '-base-reroll'), true),
    random = randomStream(hash(board.id + '-tower-reroll'));
  const offers = prepare(board),
    first = board.nodes.find((n) => n.kind === 'press');
  const towers = board.nodes.filter((t) => t.kind === 'tower');
  const flags = new Uint8Array(board.nodes.length);
  const boost = towers.map((t) => (first && near(t, first) ? 1.5 : 1));
  const count = [],
    gross = [],
    rate = [],
    incomes = budgets.map(() => []),
    hitLimit = [];
  assert.ok(board.gross < budgets[0]);
  for (let k = 0; k < trials; k++) {
    s.draw(p, b);
    let attempts = 0,
      cost = 0,
      limit = false;
    // First-attempt random numbers shared across policies. Later attempts use
    // a separate stream. Lifetime purchases include every failed Tower.
    for (let j = 0; j < towers.length; j++) {
      const n = towers[j],
        i = n.i;
      let sponsor, legend, morning;
      for (let retry = 0; ; retry++) {
        const chance = legendaryChance('tower', attempts, boost[j]);
        if (!fish) assert.equal(n.chance, chance);
        const rk = random(),
          rm = random(),
          rs = random();
        const r = retry ? [rk, rm, rs] : [s.u1[i], s.u2[i], s.u3[i]];
        const result = rollPerks('tower', chance, () => r.shift());
        attempts++;
        sponsor = r[0] < p;
        legend = result.legendary || 1;
        morning = !!result.morningEdition;
        if (!fish || sponsor || legend > 1) break;
        if (board.gross + cost + s.build[i] > budgets[0]) {
          limit = true;
          break;
        }
        cost += s.build[i];
      }
      flags[i] = morning;
      const value = n.rate * legend * (s.active[i] ? 1.25 : 1) * (sponsor ? b ** n.types.length : 1);
      if (!fish) assert.ok(Math.abs(s.rate[i] - value) < 1e-6);
      s.total += value - s.rate[i];
      s.rate[i] = value;
      s.sponsors[i] = sponsor;
    }
    for (const n of board.nodes)
      if (n.kind === 'news' || n.kind === 'tower') {
        const morning =
          n.pair.length &&
          (n.kind === 'tower'
            ? flags[n.i] || n.pair.some((i) => s.primary[i])
            : s.primary[n.i] || n.pair.some((i) => flags[i]));
        s.discount[n.i] = (s.discount[n.i] % 15) + (morning ? 15 : 0);
      }
    s.construction += cost;
    const model = apply ? shared(board, s, offers, b) : s;
    gross.push(model.construction);
    count.push(attempts - towers.length);
    rate.push(model.total);
    hitLimit.push(+limit);
    allocate(board, model, budgets).forEach((x, j) => incomes[j].push(x.rate));
  }
  return {
    id: board.id,
    policy,
    fish,
    extraTowers: stats(count).median,
    staffed: stats(gross).median,
    capped: stats(hitLimit).mean,
    level1: stats(rate).median,
    income: incomes.map((a) => stats(a).median),
  };
}
const result = [];
for (const id of ids) {
  const b = compile(layouts.find((l) => l.id === id));
  for (const r of rules) for (const fish of r[1] === 1 ? [false] : [false, true]) result.push(run(b, r, fish));
}
for (const r of result.filter((x) => ['frontier-47', 'frontier-64', 'convert-47-factory-24'].includes(x.id)))
  console.log(
    r.id,
    r.policy,
    r.fish,
    r.extraTowers,
    Math.round(r.staffed / 1e6),
    r.income.map((x) => Math.round(x / 1e6)),
  );
writeFileSync(
  new URL('./results/rebuild.json', import.meta.url),
  JSON.stringify({ trials, budgets, result }, (k, v) => (typeof v === 'number' ? +v.toPrecision(9) : v), 2) + '\n',
);
