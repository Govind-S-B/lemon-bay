// Each 2×2 Tower block uses its two centre lines to share distant neighbours.
// Set the Town Hall to [-20, -20] before building either layout.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { catalog, newCompany, act, shops } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';

const shop = (kind, x, z) => ({ kind, plot: [x, z] });
const towers = (x, z) => [-2.5, 2.5].flatMap((dx) => [-2.5, 2.5].map((dz) => shop('tower', x + dx, z + dz)));
const stands = (x, z) => [shop('press', x, z - 1.5), shop('news', x, z + 1.5)];
const food = (x, z) => [shop('pizza', x, z - 2), shop('coffee', x, z + 2)];
const cluster = [
  ...stands(-6.5, 0),
  ...food(7, 0),
  shop('market', -2, 7),
  shop('factory', 2.5, 7.5),
  ...towers(0, 0),
];
const xs = [-14, 0, 13];
const zs = [-13, 2, 17];
const field = [
  ...zs.flatMap((z) => [...stands(-20.5, z), ...food(-7, z), ...stands(6.5, z), ...food(20, z)]),
  ...xs.flatMap((x) => [
    shop('market', x + 2, -20),
    ...[-8, 7].flatMap((z) => [shop('market', x - 2, z + 3), shop('factory', x + 2.5, z + 2.5)]),
  ]),
  ...xs.flatMap((x) => zs.flatMap((z) => towers(x, z))),
];
export const layouts = [
  { id: 'alt-core4', title: 'Four Towers, six supporting shops', sites: cluster },
  { id: 'alt-core36', title: 'Nine blocks with all six neighbours', sites: field },
];

export function near(a, b) {
  const half = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  const [dx, dz] = a.plot.map((v, i) => Math.max(0, Math.abs(v - b.plot[i]) - half));
  return dx * dx + dz * dz <= COMBO_RANGE ** 2;
}

for (const { sites } of layouts) {
  const state = newCompany(0);
  state.coins = 1e14;
  assert.ok(act(state, 'place', 'vault', [-20, -20]));
  for (const { kind, plot } of sites) {
    assert.ok(act(state, 'build', kind, plot, { random: () => 0.99 }), [kind, ...plot].join(' '));
  }
  for (const tower of sites.filter((s) => s.kind === 'tower')) {
    const neighbours = sites.filter((s) => near(tower, s) && s.kind !== 'tower');
    assert.deepEqual(new Set(neighbours.map((s) => s.kind)), new Set(shops.filter((k) => k !== 'tower')));
  }
}
if (import.meta.main)
  writeFileSync(new URL('./layouts.json', import.meta.url), JSON.stringify(layouts, null, 2) + '\n');
