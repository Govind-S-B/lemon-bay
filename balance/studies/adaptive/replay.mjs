// Check the example action logs independently of the optimizer.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { act, businesses, catalog, newCompany, saleStats } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';

const examples = JSON.parse(readFileSync(new URL('moves.json', import.meta.url)));
function run({ steps, perType, actions }, rearrange) {
  const state = newCompany(0),
    sponsors = new Set();
  state.coins = 1e15;
  let moves = 0;
  for (const event of steps) {
    if (event.build) {
      const draws = event.gameDraws.slice();
      const id = act(state, 'build', event.build, event.plot, { random: () => draws.shift() });
      assert.equal(id, event.id);
      assert.equal(draws.length, 0);
      if (event.sponsor) sponsors.add(id);
    } else if (event.move === 'vault' || rearrange) {
      assert(act(state, 'place', event.move, event.to));
      if (event.move !== 'vault') moves++;
    }
  }
  assert.equal(moves, rearrange ? actions : 0);
  for (const id of businesses(state)) assert(act(state, 'hire', id));
  let rate = 0;
  for (const id of businesses(state)) {
    const s = state.sites[id];
    let amount = saleStats(state, id).rate;
    if (['factory', 'tower'].includes(s.kind)) {
      const kinds = new Set();
      let lunch = false;
      for (const other of businesses(state)) {
        const t = state.sites[other];
        if (t === s || t.kind === 'tower') continue;
        const reach = (catalog[s.kind].size + catalog[t.kind].size) / 2;
        const distance = Math.hypot(...t.plot.map((v, i) => Math.max(0, Math.abs(v - s.plot[i]) - reach)));
        if (distance > COMBO_RANGE) continue;
        kinds.add(t.kind);
        lunch ||= Boolean(t.perks.lunchRush);
      }
      if (lunch) amount *= 1.25;
      if (sponsors.has(id)) amount *= perType ** kinds.size;
    }
    rate += amount;
  }
  return rate;
}
for (const ex of examples) {
  const unchanged = run(ex, false),
    moved = run(ex, true);
  assert(Math.abs(ex.fixed - unchanged) < 1e-6);
  assert(Math.abs(ex.adaptive - moved) < 1e-6);
  console.log(
    ex.layout,
    ex.sponsorOdds,
    ex.perType,
    ex.actions,
    'moves',
    Math.round(unchanged),
    '→',
    Math.round(moved),
  );
}
