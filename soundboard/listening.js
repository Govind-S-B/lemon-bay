import { seeded } from './scenes.js';
import { flute } from '../audio/flute.js';
import { lines, quiet } from '../audio/music.js';
import { duration, passageOf } from './score-map.js';
import { phrases, ticks } from '../audio/score.js';

// Audition-only files are local exports, never loaded by the village.
export const references = [
  ['Morning by the Bay', '0:00 – 0:18', 'morning', 0, 18],
  ['The Little Ferry', '0:14 – 0:45', 'ferry', 0, 31],
  ['The Little Ferry', '0:45 – 1:00', 'ferry', 31, 15],
  ['Through the Grass · Original', '0:00 – 1:20', 'footpaths', 0, 80],
  ['Mix 27 · Archive', '0:00 – 3:00', 'previous', 0, 180],
  ...[0, 17, 8, 12].map((i) => {
    const length = duration(passageOf[i]);
    return ['Current · ' + phrases[i][0], length + ' s', i, 0, length];
  }),
  ['Mix 31 · Previous', '0:00 – 3:00', 'mix31', 0, 180],
];
export const pairs = [
  ['Wild oats · Mix 31 and current', [9, 54.065], [7, 0], 26.8],
  ['Footpath · Mix 31 and current', [9, 81.265], [8, 0], 21.8],
  ['Morning and Sunlit', [0, 0], [6, 0], 7.25],
  ['Ferry and Wild oats', [1, 1.5], [7, 0], 12.65],
  ['Original flute and Meadow', [3, 1], [5, 0], 12],
  ['Opening · Mix 27 and current', [4, 0], [5, 0], 12],
];
export async function excerpt(ctx, id, seek = 0, length = references[id][4]) {
  const [title, , key, offset] = references[id];
  let buffer;
  if (typeof key === 'string') {
    const file = await fetch('.listening/' + key + '.wav');
    if (!file.ok) throw new Error('Local listening copy missing. Run soundboard/review/clips.py.');
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } else {
    // Preserve the same breath, oscillator phase, and overlapping tails
    // throughout a comparison, including excerpts longer than one cue.
    const random = seeded(528),
      player = [];
    let cursor = 0;
    for (const i of passageOf[key]) {
      const p = flute(ctx, lines[i], quiet.includes(i) ? 0.78 : 1, random, player);
      buffer ??= ctx.createBuffer(1, Math.round((seek + length) * p.sampleRate), p.sampleRate);
      const out = buffer.getChannelData(0),
        samples = p.getChannelData(0);
      const limit = Math.min(samples.length, out.length - cursor);
      for (let j = 0; j < limit; j++) out[cursor + j] += samples[j];
      cursor += (ticks[i] * p.sampleRate) / 20;
      if (cursor >= out.length) break;
    }
  }
  const r = buffer.sampleRate,
    n = Math.round(length * r);
  const result = ctx.createBuffer(1, n, r),
    x = result.getChannelData(0);
  const start = Math.round((offset + seek) * r);
  buffer.copyFromChannel(x, 0, start);
  let power = 0;
  for (let i = 0; i < n; i++) power += x[i] * x[i];
  if (!power) throw new Error('This listening copy has no audio at that position.');
  const gain = 0.046 / Math.sqrt(power / n);
  for (let i = 0; i < n; i++) x[i] *= gain * Math.min(1, i / (0.008 * r), (n - i - 1) / (0.008 * r));
  return { title, buffer: result };
}
