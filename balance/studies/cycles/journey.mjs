// Connect the discrete opening and the continuous post-40 price-gate simulation.
// Preserve each business, its rolled perks, position, employees, upgrades and bank.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { makePlans, keys } from '../opening/plans.mjs';
import { simulate } from '../opening/clock.mjs';
import { regime } from './test.mjs';
import { timer, clock } from '../../clock.mjs';
import { model, cap } from '../strategy/rules.mjs';
import { stats, compare } from '../../stats.mjs';
import { investment, production } from '../../baseline/economy.js';
const [code = '654', n = '512'] = process.argv.slice(2);
const early = process.argv.includes('--save');
const rule = regime(code);
// The earlier first-fee route can carry unfinished shops across the transition.
const policy = early
  ? {
      ...rule,
      gain: (j, k) => (j >= 0 ? rule.gain(j, k) : production(k, j + 40).rate / production(k, 40).rate),
      price: (k, d, j) => (j > 0 ? rule.price(k, d, j) : investment(k, j + 39, 1, d).cost),
    }
  : rule;
const trials = +n,
  stages = 60,
  plans = makePlans(),
  buy = timer(policy);
const results = [];
const series = () => Array.from({ length: stages }, () => new Float64Array(trials));
const players = Object.fromEntries(
  Object.keys(keys).map((k) => [
    k,
    {
      opening: [],
      oneHour: [],
      regular: series(),
      patient: series(),
      away: series(),
      tight: series(),
    },
  ]),
);
for (const [name, plan] of Object.entries(plans)) {
  const p = players[name];
  for (let j = 0; j < trials; j++) {
    let filled = false;
    const start = simulate(plan, j + 1, {
      [early ? 'onSaving' : 'onForty']: ({ board, shops, rate, time, cash }) => {
        assert.equal(filled, false);
        filled = true;
        const s = { rate: shops.map((x) => x.rate / model.factor), discount: shops.map((x) => x.discount) };
        assert.ok(shops.every((x) => (early || x.level === 40) && x.auto));
        assert.ok(cash >= 0 && (early ? cash >= 64 * cap(-1) : cash < 64 * cap(-1)));
        assert.ok(Math.abs((s.rate.reduce((a, b) => a + b, 0) * model.factor) / rate - 1) < 1e-8);
        if (early) {
          s.startingLevels = shops.map((x) => x.level - 40);
          s.rate = shops.map((x) => {
            const p = production(x.kind, 40, x.legendary);
            return (Math.round((p.batch * (100 + x.sale)) / 100) * x.speed * 1000) / p.period / model.factor;
          });
        }
        p.opening.push(time / 3600);
        for (const h of [1, 3]) {
          const events = buy(board, s, 64, h, stages);
          assert.ok(Math.abs((events[0][0] * cap(-1)) / rate - 1) < (early ? 1e-5 : 1e-8));
          for (const [policy, interval, space] of h === 3
            ? [
                ['patient', 0, 512],
                ['away', 8, 512],
                ['tight', 8, 64],
              ]
            : [['regular', 0, 512]]) {
            let t = 0;
            const res = clock(
              events,
              interval,
              space,
              (hours) => {
                const elapsed = time / 3600 + hours;
                if (t) assert.ok(elapsed >= p[policy][t - 1][j]);
                p[policy][t++][j] = elapsed;
              },
              Math.min(space, cash / cap(-1)),
            );
            assert.equal(t, stages);
            assert.ok(res.hours > 0 && Number.isFinite(res.hours));
          }
        }
        assert.ok(p.patient.at(-1)[j] <= p.away.at(-1)[j] + 1e-7 && p.away.at(-1)[j] <= p.tight.at(-1)[j] + 1e-7);
      },
    });
    assert.ok(filled);
    p.oneHour.push(start.snap[5].rate);
    assert.ok(Math.abs(p.patient[0][j] * 3600 - (early ? start.save : start.feeAfter40)) < (early ? 0.001 : 31));
    assert.equal(p.patient[0][j], p.regular[0][j]);
  }
}
for (const policy of ['patient', 'regular', 'away', 'tight']) {
  const rows = Object.keys(keys).map((k) => {
    const player = players[k];
    const stage = player[policy].map((times, t) => {
      const { p10, median, p90 } = stats(times);
      const head = compare(players.lanes64[policy][t], times),
        race = compare(players.mixed47[policy][t], times);
      return { t: t + 41, p10, median, p90, over64: head.median, faster64: head.win, faster47: race.win };
    });
    return {
      name: k,
      id: keys[k],
      oneHour: stats(player.oneHour).median,
      [early ? 'firstFee' : 'all40']: stats(player.opening).median,
      stage,
    };
  });
  const leaders = Array.from(
    { length: stages },
    (_, t) => rows.slice().sort((a, b) => a.stage[t].median - b.stage[t].median)[0].name,
  );
  console.log(code, policy, 'leaders', leaders.filter((l, i) => leaders[i - 1] !== l).join(' → '));
  for (const x of rows.filter((r) =>
    ['district19', 'district23', 'streets', 'mixed47', 'lanes64'].includes(r.name),
  )) {
    console.log(
      x.name,
      ...[0, 4, 9, 19, 59].map((t) => x.stage[t].median.toFixed(2)),
      x.stage[59].faster64.toFixed(3),
    );
  }
  results.push({ policy, leaders, rows });
}
writeFileSync(
  new URL((early ? './saving-' : './journey-') + code + '.json', import.meta.url),
  JSON.stringify({ code, trials, results }, (k, v) => (typeof v === 'number' ? +v.toPrecision(8) : v)) + '\n',
);
