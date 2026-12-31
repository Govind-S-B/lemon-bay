// Count repeated eight-cue sequences in continuous, effect-free village walks.
// Optionally supply a previous director module to compare on these same seeds.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { director } from '../../audio/director.js';
import { ticks } from '../../audio/score.js';
import { flute } from '../../audio/flute.js';
import { lines, quiet, routes } from '../../audio/music.js';
import { readFileSync } from 'node:fs';

// Measure how far the actual synth advances each deterministic stream.
// Precompute the step for a cue once, with its player already in motion.
const device = {
  createBuffer(_, n) {
    const data = new Float32Array(n);
    return { getChannelData: () => data };
  },
};
const advance = (seed) => (seed * 16807) % 2147483647;
const stride = lines.map((line, i) => {
  let state = 1;
  const draw = () => (state = advance(state)) / 2147483647;
  flute(device, line, quiet.includes(i) ? 0.78 : 1, draw, [0]);
  return BigInt(state);
});

function study(make, recorded) {
  let repeated = 0,
    missed = 0,
    early = 0;
  const edges = new Set();
  const walks = 500;
  for (let trial = 0; trial < walks; trial++) {
    let seed = trial ? ((34217 + 1132543 * trial) % 2147483646) + 1 : 528;
    const random = () => (seed = advance(seed)) / 2147483647;
    const next = make(random, () => true);
    let i = next(-1);
    random(); // The first note chooses a phase for the player's breath.
    const path = [],
      groups = new Set();
    let duplicate = false;
    for (let time = 0; time < 7200;) {
      if (path.slice(-4).includes(i)) early++;
      path.push(i);
      if (path.length >= 8) {
        const key = path.slice(-8).join(',');
        if (groups.has(key)) duplicate = true;
        groups.add(key);
      }
      time += ticks[i];
      seed = Number((BigInt(seed) * stride[i]) % 2147483647n);
      const j = next(i);
      assert.ok(routes[i].includes(j));
      edges.add(i + ',' + j);
      i = j;
    }
    if (!trial && recorded) assert.deepEqual(path, recorded);
    if (duplicate) repeated++;
    missed += lines.length - new Set(path).size;
  }
  return { walks, repeated, early, edges: edges.size, meanUnheard: missed / walks };
}

const [file, compare] = process.argv.slice(2);
if (compare) {
  const { director: previous } = await import(pathToFileURL(resolve(compare)));
  console.log('Comparison', study(previous));
}
const recorded = file
  ? JSON.parse(readFileSync(file))
      .plans.filter((p) => p[1] < 360)
      .map((p) => p[0])
  : undefined;
const stats = study(director, recorded);
console.log('Current', stats);
assert.equal(stats.edges, routes.flat().length);
assert.ok(stats.repeated < 25);
