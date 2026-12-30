// Turn the named late-game fields into legal, incremental purchase orders.
// All geometric choices are made before observing any drops.
import assert from 'node:assert/strict';
import { catalog, act, newCompany } from '../../baseline/economy.js';
import { finalists, districts } from '../../league.mjs';
import { compile, near } from '../../layouts.mjs';
import { orderField, relocate } from '../progression/ordered-fields.mjs';

export const keys = {
  district19: 'district-22-repeat-4-3',
  district23: 'district-22-repeat-1-6',
  streets: 'red-split-all-40-spread-16',
  stands: 'red-split-all-40-spread-8',
  lemonade: 'red-row-0-lemon-100',
  news: 'red-split-lemon-100-spread-32',
  mixed47: 'frontier-47',
  lanes64: 'frontier-64',
  clustered64: 'adaptive-max-64',
};
const point = (kind, x, z) => ({ kind, plot: [x + catalog[kind].size / 2, z + catalog[kind].size / 2] });
const initial = [
  point('press', -4, -16),
  point('news', -1, -16),
  point('pizza', 4, -12),
  point('coffee', 4, -8),
  point('market', -5, -3),
  point('factory', -1, -3),
  point('tower', -6, -13),
  point('tower', -1, -13),
  point('tower', -6, -8),
  point('tower', -1, -8),
];

function coverageOrder(ordered, k) {
  const active = ordered.slice(0, k);
  const remaining = new Set(ordered.slice(k).filter((s) => s.kind !== 'tower'));
  const towers = ordered.filter((s) => s.kind === 'tower');
  // Give the first four Towers any missing type before the fifth Tower.
  // Then build only the support shops needed per Tower, favoring spots
  // that will also reach other Towers.
  for (const t of towers) {
    const known = new Set(active.filter((s) => s.kind !== 'tower' && near(t, s)).map((s) => s.kind));
    for (const kind of ['market', 'factory', 'pizza', 'coffee', 'news', 'press']) {
      if (known.has(kind)) continue;
      let best = -1,
        winner;
      for (const s of remaining)
        if (s.kind === kind && near(t, s)) {
          const uses = towers.filter((a) => near(s, a)).length;
          if (uses > best) {
            best = uses;
            winner = s;
          }
        }
      if (winner) {
        active.push(winner);
        remaining.delete(winner);
      }
    }
    if (!active.includes(t)) active.push(t);
  }
  active.push(...[...remaining].sort((a, b) => catalog[b.kind].batch - catalog[a.kind].batch));
  assert.equal(active.length, ordered.length);
  assert.equal(new Set(active).size, ordered.length);
  return active;
}

// Precompute changed neighbourhoods for each prefix. Each list includes
// only visible owners. An active Lemonade Row can include an end shop
// that cannot see the owner directly, through the middle stand.
function preparePlan(id, sites, opening) {
  const board = compile({ id, sites, asIs: true }),
    nodes = board.nodes;
  board.opening = opening;
  const adjacency = nodes.map((n) => nodes.filter((x) => n.i !== x.i && near(n, x)));
  board.stages = [[]];
  const previous = [];
  for (let count = 1; count <= nodes.length; count++) {
    const visible = nodes.slice(0, count);
    const radius = adjacency.slice(0, count).map((x) => x.filter((s) => s.i < count));
    const d = new Uint8Array(count);
    const row = Array.from({ length: count }, () => new Set());
    for (const { kind, i } of visible) {
      if (kind === 'tower') d[i] = new Set(radius[i].map((s) => s.kind).filter((k) => k !== 'tower')).size;
      if (kind === 'press') {
        const g = [i, ...radius[i].filter((s) => s.kind === 'press').map((s) => s.i)];
        if (g.length >= 3) for (const a of g) for (const b of g) row[a].add(b);
      }
    }
    const updates = [];
    for (const n of visible) {
      const { kind: k, i } = n,
        pair = n.pair.filter((j) => j < count);
      const owners = pair.length ? [...pair, i] : [];
      if (k !== 'tower') for (const t of radius[i]) if (t.kind === 'tower') d[i] = Math.max(d[i], d[t.i]);
      const descriptor = {
        i,
        distinct: d[i],
        industrial: n.supply.filter((j) => j < count),
        speed:
          k === 'press'
            ? [...row[i]]
            : k === 'coffee' || k === 'pizza'
              ? owners
              : k === 'tower' || k === 'factory'
                ? n.food.filter((j) => j < count)
                : [],
        sale: k === 'market' || k === 'factory' ? owners : [],
        morning: k === 'tower' || k === 'news' ? owners : [],
      };
      const key = JSON.stringify(descriptor);
      if (previous[i] !== key) updates.push(descriptor);
      previous[i] = key;
    }
    board.stages.push(updates);
  }
  return board;
}

export function makePlans() {
  const result = {},
    pool = [...finalists, ...districts()];
  const common = preparePlan('common', initial, 10);
  for (const [key, id] of Object.entries(keys)) {
    const layout = pool.find((b) => b.id === id);
    assert(layout, id);
    const { ordered, initial: k } = orderField(layout, near);
    const essential = preparePlan(id, coverageOrder(ordered, k), k);
    const full = preparePlan(id, ordered, k);
    // Confirm the shared-start route with a legal parking position for each move.
    const s = newCompany(0);
    s.coins = 1e14;
    assert(act(s, 'place', 'vault', [-20, -20]));
    for (const x of initial) assert(act(s, 'build', x.kind, x.plot, { random: () => 0.99999 }));
    const mapping = relocate(s, essential.nodes.slice(0, k), initial).map((s) => s.from);
    for (const n of essential.nodes.slice(k))
      assert(act(s, 'build', n.kind, n.plot, { random: () => 0.99999 }));
    result[key] = { essential, full, common, mapping };
  }
  return result;
}
