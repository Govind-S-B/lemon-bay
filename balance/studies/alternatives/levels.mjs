// Isolate level matching on the full rate model, including Legendary and Lunch Rush.
// With uniform support level h <= t the bonus only covers earnings up to h.
// This experiment evaluates specific layouts, not a claim of global optima.
import assert from 'node:assert/strict';
import { production } from '../../baseline/economy.js';
import { readLayouts, compile, expected } from '../../layouts.mjs';

const scale = (level) => production('tower', level).rate / production('tower', 1).rate;
const requested = ['pure-64', 'max-64', 'alt-core36', 'frontier-48'];
const layouts = readLayouts();
const boards = requested.map((id) => compile(layouts.find((l) => l.id === id)));

function means(board, t, h) {
  const all = expected(board),
    noSponsor = expected(board, 0);
  assert.ok(h <= t);
  const base = noSponsor.tower * scale(t) + all.other * scale(h);
  const bonus = all.tower - noSponsor.tower;
  return { plain: base + bonus * scale(t), layers: base + bonus * scale(h) };
}
console.table(
  [1, 5, 10, 14, 15, 18, 19, 20].map((h) => {
    const [pure, max, core, front] = boards.map((b) => means(b, 20, h));
    return {
      h,
      '36 plain/pure': core.plain / pure.plain,
      '36 covered/pure': core.layers / pure.layers,
      '48 plain/64+': front.plain / max.plain,
      '48 covered/64+': front.layers / max.layers,
      '48 covered/pure': front.layers / pure.layers,
      '64+ covered/pure': max.layers / pure.layers,
    };
  }),
);
