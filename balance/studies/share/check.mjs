// Independent invariants. The second offer must never compound the first.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from '../../layouts.mjs';
import { sampler } from '../../rolls.mjs';
import { prepare, shared } from './bonus.mjs';
const layouts = JSON.parse(readFileSync(new URL('./layouts.json', import.meta.url)));
let multiple = 0;
for (const l of layouts) {
  const b = compile(l),
    offers = prepare(b),
    s = sampler(b, 128);
  s.draw(0);
  assert.deepEqual(shared(b, s, offers).rate, s.rate);
  s.draw(1);
  const a = shared(b, s, offers);
  for (const n of b.nodes) {
    if (n.kind === 'tower') {
      assert.equal(a.rate[n.i], s.rate[n.i]);
      continue;
    }
    const candidates = b.nodes.filter(
      (t) =>
        t.kind === 'tower' &&
        Math.hypot(...t.plot.map((x, d) => Math.max(0, Math.abs(x - n.plot[d]) - (t.size + n.size) / 2))) <= 5,
    );
    if (candidates.length > 1) multiple++;
    const expected = 1.5 ** Math.max(0, ...candidates.map((t) => t.types.length));
    assert.ok(Math.abs(a.rate[n.i] / s.rate[n.i] - expected) < 1e-10);
  }
}
assert.ok(multiple > 0);
console.log(
  layouts.length,
  'layouts checked.',
  multiple,
  'shops had multiple offers when every Tower owned Sponsorship.',
);
