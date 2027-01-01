// Reach each listening checkpoint by running the game economy and director once,
// in order. Synthesize only the selected windows and their incoming room tails.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { decisions, walk, work } from './inspect.js';
import { simulate } from './sessions.js';
import { renderTrack, stride, rate } from './render.js';
import { wave } from './wave.js';

if (process.argv.length !== 3) throw Error('Usage: node composition/horizons.mjs NEW_FOLDER');
const dir = resolve(process.argv[2]);
mkdirSync(dir);
const ages = [0, 1, 10, 50, 100, 1000];
const bars = 16,
  count = 750 * ages.at(-1) + bars / 2;
const windows = ages.map((hours) => ({ hours, start: hours * 750, rows: [] }));
const storage = {},
  seed = 92361;
let cursor = 0,
  town;
walk(
  simulate(count * 4.8, 7),
  count,
  (row) => {
    const w = windows[cursor];
    if (row.plan.i < w.start - 1) return;
    w.rows.push(row);
    if (row.plan.i === w.start + bars / 2 - 1) cursor++;
    town = row.inputs.town;
  },
  0,
  { storage },
);

const takes = [];
for (const w of windows) {
  // Retain the previous 400 ms decay at later checkpoints. Do not
  // introduce a new startup fade every time the editor samples the score.
  const skip = +!!w.hours;
  const { out } = renderTrack(w.rows, seed - skip, { entrance: !skip });
  const rows = w.rows.slice(skip);
  takes.push({
    name: w.hours + 'h',
    sections: rows.map((r) => work.labels[r.plan.section] + '.' + (r.plan.p + 1)),
    performed: rows.map((r) => (r.plan.rest ? 'thumb' : (r.plan.play ? 'guitar ' : 'flute ') + r.index)),
    town: rows[0].inputs.town.reading,
    shift: rows[0].plan.shift,
    audio: out.slice(skip * stride),
  });
}

// Reopen that same town eight times without advancing the economy. Share
// the saved memory across visits and let the actual entrance picker decide.
const reopened = [{ ...town, time: 0, action: 'initial' }];
for (let i = 1; i <= 8; i++) {
  const rows = decisions(reopened, 2, 0, { storage });
  const { out } = renderTrack(rows, seed);
  takes.push({
    name: 'visit-' + i,
    sections: rows.map((r) => r.slot),
    performed: rows.map((r) => r.instrument + ' ' + r.index),
    audio: out,
  });
}

// Use the same playback gain for every cut and keep at least 2 dB headroom.
let peak = 0;
for (const { audio } of takes) for (const x of audio) peak = Math.max(peak, Math.abs(x));
const gain = Math.min(10 ** (31 / 20), 0.79 / peak);
for (const { name, sections, performed, audio } of takes) {
  const edge = Math.floor(rate * 0.012);
  for (let i = 0; i < edge; i++) audio[i] *= i / edge;
  writeFileSync(join(dir, name + '.wav'), wave(audio, gain));
  console.log(name, sections[0], performed.join(' / '));
}
writeFileSync(
  join(dir, 'tracklist.json'),
  JSON.stringify({ gain, seed, takes: takes.map(({ audio, ...summary }) => summary) }, null, 2) + '\n',
);
