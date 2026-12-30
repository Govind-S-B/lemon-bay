// Convert the final improvements, recompute independently, and replay placements.
import { readFileSync, writeFileSync } from 'node:fs';
import { act, newCompany, catalog, shops } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';
import assert from 'node:assert/strict';

const layouts = [];
assert.equal(COMBO_RANGE, 5);
assert.deepEqual(shops, ['press', 'news', 'pizza', 'coffee', 'market', 'factory', 'tower']);
const gap = (a, b, i) =>
  Math.max(0, Math.abs(a.plot[i] - b.plot[i]) - (catalog[a.kind].size + catalog[b.kind].size) / 2);
const near = (a, b) => a !== b && Math.hypot(gap(a, b, 0), gap(a, b, 1)) <= COMBO_RANGE;

for (let nf = 0; nf <= 4; nf++) {
  const raw = readFileSync(`${process.argv[2]}-${nf}.ndjson`, 'utf8').trim().split('\n').at(-1);
  const { score, large, small } = JSON.parse(raw);
  const sites = small.concat(large).map(([k, x, z]) => {
    const kind = shops[k],
      half = catalog[kind].size / 2;
    return { kind, plot: [x + half - 22, z + half - 22] };
  });
  const towers = sites.filter((s) => s.kind === 'tower');
  assert.equal(towers.length, 64 - nf);
  const hist = Array(7).fill(0);
  const values = new Map();
  let evalScore = 0;
  for (const s of sites) {
    const around = sites.filter((s2) => s2.kind !== 'tower' && near(s, s2)).map((s2) => s2.kind);
    const n = (key) => around.filter((a) => a === key).length;
    const d = new Set(around).size;
    const lunch = 1 + 0.25 * (1 - 0.65 ** n('pizza') * 0.75 ** n('coffee'));
    const market = n('market');
    const v =
      s.kind === 'tower'
        ? (0.6 + 0.4 * 1.5 ** d) * lunch
        : s.kind === 'factory'
          ? (28000 / 26 / 5500) * lunch * (market ? 1 + 0.2 * (1 - 0.8 * 0.7 ** market) : 1)
          : 0;
    if (s.kind === 'tower') hist[d]++;
    evalScore += v;
    values.set(s, v);
  }
  assert(Math.abs(evalScore - score) < 1e-7, `Failed score ${score} vs ${evalScore}`);
  // Put the free stand where it covers the best tower neighbourhood.
  const tier = ['press', 'market', 'factory', 'news', 'pizza', 'coffee', 'tower'];
  const local = (s) => towers.filter((t) => near(s, t)).reduce((sum, t) => sum + values.get(t), 0);
  const order = new Map(sites.map((s) => [s, s.kind === 'tower' ? values.get(s) : local(s)]));
  sites.sort((a, b) => tier.indexOf(a.kind) - tier.indexOf(b.kind) || order.get(b) - order.get(a));
  assert.equal(sites[0].kind, 'press');
  const state = newCompany(0);
  state.coins = 1e15;
  assert(act(state, 'place', 'vault', [-20, -20]));
  for (const s of sites) assert(act(state, 'build', s.kind, s.plot, { random: () => 0.99 }), JSON.stringify(s));
  const title = nf
    ? `${64 - nf} Towers + ${nf} ${nf === 1 ? 'Factory' : 'Factories'} + shops`
    : '64 Towers + shops';
  layouts.push({ id: `max-${64 - nf}`, title, sites });
  console.log(
    `${64 - nf}T, ${small.length} supports, ${evalScore.toFixed(4)} tower equivalents, ${(evalScore / 64).toFixed(3)}×, [${hist.join(', ')}]`,
  );
}
writeFileSync(
  new URL('layouts.json', import.meta.url),
  '[\n' + layouts.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n',
);
