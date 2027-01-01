// Usage: node composition/audit.mjs [new-results-folder] [100|1000]
// No sound, saved town or browser storage is opened. The HTML is self-contained.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { batch, longevity } from './checks.js';
import { stages, simulate, fixed } from './sessions.js';
import { decisions } from './inspect.js';
import { renderTrack } from './render.js';

const folder = fileURLToPath(new URL('./lab/', import.meta.url));
const round = (x) => +x.toFixed(3);
const hours = Number(process.argv[3] ?? 100);
if (![100, 1000].includes(hours)) throw Error('Choose 100 or 1000 hours');
const report = { batch: batch(), long: longevity(7, hours), comparison: [] };
let baseline;
for (const scenario of [...Object.keys(stages), 'watching', 'expanding']) {
  const action = scenario === 'watching' ? 'watch' : scenario === 'expanding' ? 'burst' : 'quiet';
  const scene = action === 'quiet' ? scenario : 'mature';
  const score = decisions(fixed(scene, 120, action), 25),
    { level } = renderTrack(score);
  const times = score.flatMap((row) => row.melody.map((n) => Math.round(20 * row.time) + n.at));
  baseline ??= new Set(times);
  const common = times.filter((time) => baseline.has(time)).length;
  report.comparison.push({
    scenario,
    dBFS: round(level),
    attacks: times.length,
    onsetJaccard: round(common / new Set([...baseline, ...times]).size),
    guitar: score.filter((n) => n.instrument === 'guitar').length,
    sections: score
      .filter((_, i) => i % 4 === 0)
      .map((n) => n.section)
      .join(' '),
  });
}
console.table(report.comparison);
console.table(report.batch.metrics);
console.table(
  Object.entries(report.long)
    .slice(1)
    .map(([town, x]) => ({
      town,
      hours: x.length / 3600,
      arrangements: x.arrangements,
      recentPartsPercent: round((100 * x.partsReturns.recent) / x.partsReturns.count),
      recentTunePercent: round((100 * x.tuneReturns.recent) / x.tuneReturns.count),
      samePartsSeconds: x.longestRepeat.seconds,
      sameTuneSeconds: x.longestMelody.seconds,
      sameFormSeconds: x.longestSectionRun.seconds,
      unseenForms: x.unexploredForms.length,
      missingSlots: x.unvisited.length,
      invalid: x.invalid,
      lastNewAtHours: round(x.lastNewArrangement / 3600),
    })),
);
if (process.argv[2]) {
  const dir = resolve(process.argv[2]);
  mkdirSync(dir);
  const session = decisions(simulate(600, 7));
  const json = (key, data) => writeFileSync(join(dir, key + '.json'), JSON.stringify(data, null, 2));
  json('report', report);
  json(
    'decisions',
    session.map(({ args, ...entry }) => entry),
  );
  const result = await build({
    entryPoints: [join(folder, 'view.js')],
    write: false,
    bundle: true,
    format: 'iife',
    minify: true,
    define: { __REPORT__: JSON.stringify(report) },
  });
  const template = readFileSync(join(folder, 'index.html'), 'utf8');
  writeFileSync(
    join(dir, 'index.html'),
    template
      .replace('3 × 100 hours', '3 × ' + hours.toLocaleString('en-US') + ' hours')
      .replace('/* BUNDLE */', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')),
  );
  console.log(dir);
}
