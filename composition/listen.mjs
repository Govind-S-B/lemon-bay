// Produce short, anonymous comparisons for the composer. Each pair changes
// one written decision. Open key.json only after recording an impression.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomInt } from 'node:crypto';
import { decisions } from './inspect.js';
import { renderTrack, rate, rms } from './render.js';
import { simulate } from './sessions.js';
import { score } from '../src/audio/score.js';

if (process.argv.length !== 3) throw Error('Usage: node composition/listen.mjs NEW_FOLDER');
const folder = resolve(process.argv[2]);
mkdirSync(folder);
const session = decisions(simulate(120, 7), 25);
const key = {};
const seed = 29501;

// Uncompressed 16-bit mono. No codec differences between conditions.
function wave(samples, gain) {
  const bytes = Buffer.alloc(44 + 2 * samples.length);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  for (const [i, x] of samples.entries()) bytes.writeInt16LE(Math.round(32767 * gain * x), 44 + i * 2);
  return bytes;
}

function compare(name, start, control, change) {
  // Clone each phrase separately, even when they share a quotation.
  const lines = session.slice(start, start + 4).map((row) => ({ args: structuredClone(row.args) }));
  const release = renderTrack(lines, seed).out;
  change(lines);
  const altered = renderTrack(lines, seed).out;
  if (release.every((v, i) => v === altered[i])) throw Error('No audible difference for ' + name);
  const takes = [
    ['release', release],
    [control, altered],
  ].map(([label, data]) => {
    let peak = 0;
    for (const x of data) peak = Math.max(peak, Math.abs(x));
    return { label, data, peak, level: rms(data) };
  });
  // Match RMS while retaining at least 3 dB of peak headroom. No compression.
  const target = Math.min(0.1, ...takes.map((t) => (0.7 * t.level) / t.peak));
  if (randomInt(2)) takes.reverse();
  for (const [i, take] of takes.entries()) {
    const file = name + '-' + 'AB'[i] + '.wav';
    const gain = target / take.level;
    writeFileSync(join(folder, file), wave(take.data, gain));
    key[file] = { treatment: take.label, first: session[start].phrase, seed, gain };
  }
}

// Same pitches, register, durations, breath, chords and backing. Reverse
// only the second appearance of F#–A. Preserve the resolution above it.
compare('01', 0, 'reversed second pickup', (lines) => {
  const line = lines[0].args[0],
    indices = [];
  for (let i = 4; i < line.length; i += 2) if (line[i]) indices.push(i);
  const [, , a, b] = indices;
  [line[a], line[b]] = [line[b], line[a]];
});
const reply = session.findIndex((row) => row.reason === 'linked_shops_trade');
if (reply < 1 || session[reply].phrase !== 'Home.3')
  throw Error('Select a new linked answer for the comparison');
compare('02', reply - 1, 'flute retains the line', (lines) => {
  lines[1].args[4] = false;
});
compare('03', reply - 1, 'middle string doubled', (lines) => {
  lines[1].args[2] = Array(2).fill(Object.keys(score.patterns).indexOf('spare'));
});
writeFileSync(join(folder, 'key.json'), JSON.stringify(key, null, 2) + '\n');
