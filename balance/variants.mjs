// Cross the Vault with the private and shared forms of Sponsorship.
// Only five-level reinvestment after the late economy has settled. Today's game ends at 40.
import { readFileSync, writeFileSync } from 'node:fs';
import { catalog, investment, production } from './baseline/economy.js';
import { near, compile, readLayouts } from './layouts.mjs';
import { sampler } from './rolls.mjs';
import { stats, hash } from './stats.mjs';
import assert from 'node:assert/strict';

const unitMinutes = investment('tower', 30).cost / production('tower', 30).rate / 60;
const ref = production('tower', 1).rate;
const trials = Number(process.argv[2] || 4096);
const fees = [4, 16, 64];
const base = readLayouts().filter((b) => b.sites.length > 35);
const factory = JSON.parse(readFileSync(new URL('./studies/share/layouts.json', import.meta.url)));
const policies = [
  ['private', 0.4, 1.5, false],
  ['shared', 0.4, 1.5, true],
  ['common', 0.65, 1.38, true],
  ['guaranteed', 1, 1.31, true],
];
// For a fixed repeating cohort, paying the fee before the first upgrade and
// doubling each member in order takes fee/sum(r) + sum[5*c_i/(sum(r)+prior r)].
// At high L the intermediate linear gains tend to zero. No demolition or free respec.
function evaluate(board) {
  const towers = board.nodes.filter((n) => n.kind === 'tower');
  const donors = board.nodes.map((n) => (n.kind === 'tower' ? [] : towers.filter((t) => near(n, t))));
  const policiesOut = [];
  for (const [name, p, b, share] of policies) {
    const s = sampler(board, hash('vault:combo:' + board.id));
    const obs = fees.map(() => ({
      minutes: [],
      towerShare: [],
      members: [],
      activeTowers: [],
      activeFactories: [],
      otherMajority: [],
      topNonTower: [],
    }));
    const multipliers = Array.from({ length: 7 }, (_, i) => b ** i);
    const rows = board.nodes.map((n) => ({ n, r: 0, c: 0, roi: 0 }));
    for (let trial = 0; trial < trials; trial++) {
      s.draw(p, b);
      for (const row of rows) {
        const n = row.n;
        let count = 0;
        if (share) for (const t of donors[n.i]) if (s.sponsors[t.i]) count = Math.max(count, t.types.length);
        row.r = (s.rate[n.i] * multipliers[count]) / ref;
        row.c = (catalog[n.kind].cost / catalog.tower.cost) * (1 - s.discount[n.i] / 100);
        row.roi = row.r / row.c;
      }
      rows.sort((x, y) => y.roi - x.roi || x.n.i - y.n.i);
      const wins = fees.map(() => ({ minutes: Infinity }));
      let tower = 0,
        t = 0,
        f = 0,
        total = 0;
      for (let k = 0; k < rows.length; k++) {
        const row = rows[k];
        total += row.r;
        if (row.n.kind === 'tower') {
          tower += row.r;
          t++;
        }
        if (row.n.kind === 'factory') f++;
        let time = 0,
          levelled = 0;
        for (let i = 0; i <= k; i++) {
          const r = rows[i];
          time += (5 * r.c) / (total + levelled);
          levelled += r.r;
        }
        for (let j = 0; j < fees.length; j++) {
          const minutes = (fees[j] / total + time) * unitMinutes;
          if (minutes < wins[j].minutes)
            wins[j] = {
              minutes,
              towerShare: tower / total,
              members: k + 1,
              activeTowers: t,
              activeFactories: f,
              otherMajority: +(total > tower * 2),
              topNonTower: +(rows[0].n.kind !== 'tower'),
            };
        }
      }
      wins.forEach((w, i) => {
        for (const k in w) obs[i][k].push(w[k]);
      });
    }
    obs.forEach((o, i) => {
      const m = stats(o.minutes);
      policiesOut.push({
        policy: name,
        fee: fees[i],
        id: board.id,
        minutes: m.median,
        p10: m.p10,
        p90: m.p90,
        towerShare: stats(o.towerShare).median,
        members: stats(o.members).median,
        towers: stats(o.activeTowers).median,
        factories: stats(o.activeFactories).median,
        pOtherMajority: stats(o.otherMajority).mean,
        pFirstNonTower: stats(o.topNonTower).mean,
      });
    });
  }
  return policiesOut;
}
const results = [...base, ...factory].flatMap((b) => evaluate(compile(b)));
for (const [name] of policies)
  for (const fee of fees) {
    const list = results.filter((r) => r.policy === name && r.fee === fee).sort((a, b) => a.minutes - b.minutes);
    const standard = list.find((x) => x.id === 'pure-64');
    if (fee === 16) assert.ok(Math.abs(standard.minutes - 230.4) < 0.1);
    console.log(
      name,
      fee,
      list
        .slice(0, 2)
        .map((x) => x.id + ' ' + x.minutes.toFixed(2) + ' min ' + (x.towerShare * 100).toFixed(0) + '% Tower')
        .join(', '),
      'best industry',
      list.find((x) => x.id === 'f36-18').minutes.toFixed(2),
    );
  }
writeFileSync(
  new URL('./results/variants.json', import.meta.url),
  JSON.stringify(
    { trials, fees, policies, results },
    (k, v) => (typeof v === 'number' ? +v.toPrecision(8) : v),
    2,
  ) + '\n',
);
