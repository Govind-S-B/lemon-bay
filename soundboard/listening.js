import { seeded } from './scenes.js';
import { flute } from '../audio/flute.js';
import { lines, quiet } from '../audio/music.js';

// Audition-only files are local exports, never loaded by the village.
export const references = [
  ['Morning by the Bay', '0:00 – 0:18', 'morning', 0, 18],
  ['The Little Ferry', '0:14 – 0:45', 'ferry', 0, 31],
  ['The Little Ferry', '0:45 – 1:00', 'ferry', 31, 15],
  ['Through the Grass · Original', '0:00 – 1:20', 'footpaths', 0, 80],
  ['Mix 27 · Archive', '0:00 – 3:00', 'previous', 0, 180],
  ['Current · Meadow', '0:00 – 0:12', 0, 0, 11.7],
  ['Current · Sunlit', 'Cue 18', 17, 0, 8.1],
  ['Current · Wild oats', 'Cue 9', 8, 0, 5.65],
  ['Current · Footpath', 'Cue 13', 12, 0, 7.4],
];
export const pairs = [
  ['Opening · previous and current', [4, 0], [5, 0], 11.7],
  ['New passages · previous and current', [4, 80], [8, 0], 7.4],
  ['Morning and Sunlit', [0, 0], [6, 0], 8.1],
  ['Ferry and Wild oats', [1, 1.5], [7, 0], 5.65],
  ['Original flute and current opening', [3, 1], [5, 0], 11.7],
];
export async function excerpt(ctx, id, seek = 0, length = references[id][4]) {
  const [title, , key, offset] = references[id];
  let buffer;
  if (typeof key === 'string') {
    const file = await fetch('.listening/' + key + '.wav');
    if (!file.ok) throw new Error('Local listening copy missing. Run soundboard/review/clips.py.');
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } else {
    const random = seeded(528);
    const parts = [flute(ctx, lines[key], quiet.includes(key) ? 0.78 : 1, random)];
    if (!key) parts.push(flute(ctx, lines[1], 1, random));
    buffer = ctx.createBuffer(
      1,
      parts.reduce((n, x) => n + x.length, 0),
      12000,
    );
    let i = 0;
    for (const p of parts) {
      buffer.copyToChannel(p.getChannelData(0), 0, i);
      i += p.length;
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
  const gain = 0.046 / Math.sqrt(power / n);
  for (let i = 0; i < n; i++) x[i] *= gain * Math.min(1, i / (0.008 * r), (n - i - 1) / (0.008 * r));
  return { title, buffer: result };
}
