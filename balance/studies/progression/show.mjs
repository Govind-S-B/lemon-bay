import { readFileSync } from 'node:fs';
for (const file of process.argv.slice(2)) {
  const t = JSON.parse(readFileSync(file));
  console.log(file, t.samples, t.cadence, t.p, t.diversity, t.actionLimit);
  console.log('Plan \tTowers   first T / first Sponsor  / 100m / 1bn minutes; Median $m/s at each time');
  console.log(' '.repeat(44), t.times.map((x) => String(x).padStart(6)).join(''));
  for (const [k, v] of Object.entries(t.summary)) {
    console.log(
      [
        k.padEnd(12),
        v.availableTowers,
        ...[v.minutesToTower, v.minutesToSponsor, ...v.minutesToIncomeGoals.slice(3)].map((x) =>
          String(x[1] ?? '-').padStart(6),
        ),
      ].join(' '),
      ' ',
      v.at.map((x) => String(Math.round(x.rate[1] / 1e6)).padStart(6)).join(''),
    );
  }
  for (const [k, rows] of Object.entries(t.comparisons)) {
    console.log(
      k.padEnd(24),
      'Median ratio'.padEnd(19),
      rows.map((x) => x.ratio[1].toFixed(2).padStart(6)).join(''),
    );
    console.log(
      ' '.repeat(24),
      'Win percentage'.padEnd(19),
      rows.map((x) => x.wins.toFixed(1).padStart(6)).join(''),
    );
  }
}
