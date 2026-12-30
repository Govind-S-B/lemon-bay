// Elapsed time is an independent check on the matched budget study.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { finalists, districts } from '../../league.mjs';
import { compile } from '../../layouts.mjs';
import { shared, prepare } from '../share/bonus.mjs';
import { sampler } from '../../rolls.mjs';
import { timer, clock } from '../../clock.mjs';
import { hash, stats } from '../../stats.mjs';
import { regime } from './test.mjs';
const [code = '654', n = '256'] = process.argv.slice(2),
  trials = +n,
  stages = 60;
const buy = timer(regime(code));
const summary = [];
const extended = process.argv.includes('--districts');
for (const l of extended ? [...finalists, ...districts()] : finalists) {
  const b = compile(l),
    offers = prepare(b);
  for (const horizon of [1, 3]) {
    const s = sampler(b, hash('calendar:05:' + l.id));
    const record = Array.from({ length: stages }, () => ({ active: [], offline: [], small: [], loss: [] }));
    for (let j = 0; j < trials; j++) {
      s.draw(1, 1.31);
      const events = buy(b, shared(b, s, offers, 1.31), 64, horizon, stages);
      let i = 0;
      const a = clock(events, 0, 512, (h) => record[i++].active.push(h));
      assert.equal(i, stages);
      i = 0;
      const h = clock(events, 8, 512, (h, c, lost) => {
        record[i].offline.push(h);
        record[i++].loss.push(lost);
      });
      assert.equal(i, stages);
      i = 0;
      const z = clock(events, 8, 64, (h) => record[i++].small.push(h));
      assert.equal(i, stages);
      assert.ok(a.hours <= h.hours + 1e-7 && h.hours <= z.hours + 1e-7 && h.waste <= 1);
    }
    const med = (a) => stats(a).median;
    const rows = record.map((r) => ({
      active: med(r.active),
      offline: med(r.offline),
      small: med(r.small),
      loss: med(r.loss),
    }));
    const { p10, p90 } = stats(record.at(-1).active);
    summary.push({ id: b.id, horizon, counts: b.counts, p10, p90, rows });
  }
}
for (const h of [1, 3])
  for (const which of ['active', 'offline', 'small']) {
    const list = summary.filter((r) => r.horizon === h).sort((a, b) => a.rows.at(-1)[which] - b.rows.at(-1)[which]);
    const best = list[0],
      rival = list.find((r) => r.counts.tower === 64),
      values = (r) => r.rows.at(-1)[which];
    console.log(code, h, which, best.id, values(best).toFixed(1), rival.id, values(rival).toFixed(1));
  }
writeFileSync(
  new URL('./timed-' + (extended ? 'full-' : '') + code + '.json', import.meta.url),
  JSON.stringify({ code, trials, stages, summary }, (k, v) => (typeof v === 'number' ? +v.toPrecision(7) : v)) +
    '\n',
);
