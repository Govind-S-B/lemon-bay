// Candidate cities are ordered purchases. Validation uses the current game, including the actual free-stand and luck checks.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  act,
  catalog,
  shops,
  newCompany,
  production,
  placementQuote,
  comboPreview,
  townLot,
  LIMIT,
} from './baseline/economy.js';
import { COMBO_RANGE } from './baseline/combos.js';
import { perks, legendaryTiers } from './baseline/perks.js';
export const hall = [-20, -20];
export const order = ['press', 'market', 'factory', 'news', 'pizza', 'coffee', 'tower'];
export function near(a, b) {
  const reach = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  const dx = Math.max(0, Math.abs(a.plot[0] - b.plot[0]) - reach),
    dz = Math.max(0, Math.abs(a.plot[1] - b.plot[1]) - reach);
  return dx * dx + dz * dz <= COMBO_RANGE ** 2;
}
function setup(plot) {
  const s = newCompany(0);
  s.coins = 1e14;
  assert.ok(act(s, 'place', 'vault', plot));
  return s;
}
export function pure(n = 64) {
  return {
    id: 'pure-' + n,
    title: n + ' Towers only',
    sites: Array.from({ length: n }, (_, i) => ({
      kind: 'tower',
      plot: [-15.5 + 5 * (i % 8), -15.5 + 5 * Math.floor(i / 8)],
    })),
  };
}
function suggested() {
  const s = setup(catalog.vault.plot),
    sites = [];
  for (let i = 0, miss = 0; miss < shops.length; i++) {
    const kind = shops[i % shops.length],
      plot = townLot(s, kind);
    if (!plot) {
      miss++;
      continue;
    }
    miss = 0;
    sites.push({ kind, plot });
    assert.ok(act(s, 'build', kind, plot, { random: () => 0.99 }));
  }
  return { id: 'suggested', title: 'Cycle the shop menu', hall: catalog.vault.plot, sites, asIs: true };
}
export function readLayouts() {
  const all = [pure(), suggested()];
  for (const folder of ['patterns', 'alternatives', 'frontier', 'maxxing', 'adaptive']) {
    all.push(...JSON.parse(readFileSync(new URL('./studies/' + folder + '/layouts.json', import.meta.url))));
  }
  const core = all.find((l) => l.id === 'alt-core4');
  if (core)
    all.push({
      ...core,
      id: 'missing-news',
      title: 'Newspaper outside the block',
      sites: core.sites.map((s) => (s.kind === 'news' ? { kind: s.kind, plot: [-14.5, -1.5] } : s)),
    });
  assert.equal(all.length, new Set(all.map((l) => l.id)).size);
  return all;
}
const primary = {
  press: 'lemonadeRow',
  news: 'morningEdition',
  pizza: 'lunchRush',
  coffee: 'lunchRush',
  market: 'localSupply',
  factory: 'localSupply',
  tower: 'morningEdition',
};
export function compile(layout) {
  const hallPlot = layout.hall || hall,
    state = setup(hallPlot);
  const sites = [...layout.sites];
  if (!layout.asIs) sites.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  const nodes = sites.map(({ kind, plot }, i) => {
    assert.ok(shops.includes(kind));
    const { price, chance } = placementQuote(state, kind, 1, comboPreview(state, kind, plot));
    const id = act(state, 'build', kind, plot, { random: () => 0.99999 });
    assert.ok(id, [layout.id, kind, plot].join(' '));
    const spec = catalog[kind];
    return {
      kind,
      plot,
      i,
      price,
      chance,
      id,
      size: spec.size,
      rate: production(kind).rate,
      hire: spec.hire,
      primary: price ? perks[primary[kind]].odds[kind] / 100 : 0,
      secondary: (perks.sharedSpace.odds[kind] || 0) / 100,
    };
  });
  const counts = Object.fromEntries(shops.map((k) => [k, 0]));
  for (const a of nodes) {
    counts[a.kind]++;
    const nearBy = nodes.filter((b) => a !== b && near(a, b));
    const which = (...kinds) => nearBy.filter((b) => kinds.includes(b.kind)).map((b) => b.i);
    a.types = [...new Set(nearBy.map((b) => b.kind).filter((k) => k !== 'tower'))];
    a.food = which('pizza', 'coffee');
    a.supply = which('market', 'factory');
    a.cafe = which('coffee');
    a.pair = which(
      {
        news: 'tower',
        tower: 'news',
        pizza: 'coffee',
        coffee: 'pizza',
        market: 'factory',
        factory: 'market',
        press: 'press',
      }[a.kind],
    );
    a.shared = which(a.kind === 'market' ? 'coffee' : a.kind === 'coffee' ? 'market' : 'none');
    a.rows = [];
  }
  for (const a of nodes)
    if (a.kind === 'press' && a.pair.length >= 2) {
      const g = [a.i, ...a.pair];
      for (const i of g) nodes[i].rows = [...new Set([...nodes[i].rows, ...g])];
    }
  const towers = nodes.filter((n) => n.kind === 'tower');
  const hist = Array(7).fill(0);
  towers.forEach((n) => hist[n.types.length]++);
  return {
    id: layout.id,
    title: layout.title,
    nodes,
    counts,
    hall: hallPlot,
    hist,
    tiles: nodes.reduce((s, n) => s + n.size ** 2, 0),
    gross: nodes.reduce((s, n) => s + n.price + n.hire, 0),
    side: 2 * LIMIT,
    legendary: nodes.reduce((s, n) => s + n.chance, 0),
  };
}
export const expectedExtra = legendaryTiers.reduce((s, t) => s + ((t.multiplier - 1) * t.percent) / 100, 0);
export function expected(board, q = 0.4, b = 1.5, expanded = true) {
  let tower = 0,
    other = 0,
    current = 0,
    covered = 0;
  const any = (ids) => 1 - ids.reduce((p, i) => p * (1 - board.nodes[i].primary), 1);
  for (const n of board.nodes) {
    const legendary = 1 + expectedExtra * n.chance;
    const base = n.rate * legendary;
    const pair = n.pair.length ? 1 - (1 - n.primary) * (1 - any(n.pair)) : 0;
    const lunch = expanded ? 1 + 0.25 * any(n.food) : 1;
    let old = base;
    if (n.kind === 'press') old *= 1 + 0.5 * any(n.rows);
    if (n.kind === 'pizza' || n.kind === 'coffee') old *= 1 + 0.25 * pair;
    if (n.kind === 'market' || n.kind === 'factory') old *= 1 + 0.2 * pair;
    current += old;
    if (n.kind === 'tower') {
      const value = base * lunch * (1 + q * (b ** n.types.length - 1));
      tower += value;
      covered += value * (1 - 0.7 ** n.cafe.length);
    } else other += old * (n.kind === 'factory' ? lunch : 1);
  }
  return { tower, other, total: tower + other, current, covered };
}
