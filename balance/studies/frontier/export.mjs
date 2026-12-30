import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { catalog, shops, newCompany, act, obstruction, LIMIT, production } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';
import { perks } from '../../baseline/perks.js';

const counts = [30, 40, 44, 45, 46, 47, 48, 49, 50, 51, 52, 56, 60, 64];
const odds = perks.lunchRush.odds;
const check = process.argv.includes('--check');
const shipped = check ? JSON.parse(readFileSync(new URL('layouts.json', import.meta.url))) : [];
const layouts = [];

function readCandidate(path, nt) {
  const lines = readFileSync(path, 'utf8').trim().split('\n');
  const [requested, score, count] = lines.shift().split(' ').map(Number);
  assert.equal(requested, nt);
  assert.equal(count, lines.length);
  const sites = lines.map((line) => {
    const [k, x, z] = line.split(' ').map(Number);
    const kind = shops[k],
      offset = -LIMIT + catalog[kind].size / 2;
    return { kind, plot: [x + offset, z + offset] };
  });
  sites.sort((a, b) => shops.indexOf(a.kind) - shops.indexOf(b.kind));
  return { sites, score };
}

// Replay each building in order with the production engine's purchase validation.
// The fixed random source omits drops here. The main simulator rerolls the same plans.
function validate(sites, nt) {
  const state = newCompany(0);
  state.coins = 1e13;
  assert(act(state, 'place', 'vault', [-20, -20]));
  assert.equal(sites[0].kind, 'press');
  assert.equal(nt, sites.filter((site) => site.kind === 'tower').length);
  for (const { kind, plot } of sites) {
    assert.equal(obstruction(state, kind, plot), '');
    assert(act(state, 'build', kind, plot, { random: () => 0.999 }));
  }
}

function summarize(sites) {
  const diversity = Array(7).fill(0);
  const countsByKind = shops.map((k) => sites.filter((a) => a.kind === k).length);
  let total = 0;
  for (const site of sites) {
    if (site.kind !== 'tower') {
      total += production(site.kind).rate / production('tower').rate;
      continue;
    }
    const near = sites.filter((other) => {
      if (other.kind === 'tower') return false;
      const reach = (catalog.tower.size + catalog[other.kind].size) / 2;
      const [dx, dz] = other.plot.map((x, i) => Math.max(0, Math.abs(x - site.plot[i]) - reach));
      return dx * dx + dz * dz <= COMBO_RANGE * COMBO_RANGE;
    });
    const d = new Set(near.map((a) => a.kind)).size;
    const p = near.filter((a) => a.kind === 'pizza').length;
    const c = near.filter((a) => a.kind === 'coffee').length;
    diversity[d]++;
    const lunch = 1 - (1 - odds.pizza / 100) ** p * (1 - odds.coffee / 100) ** c;
    total += (0.6 + 0.4 * 1.5 ** d) * (1 + 0.25 * lunch);
  }
  return { total, countsByKind, diversity };
}

console.log('Towers | Search score | Counts by shop type | Towers seeing 0 to 6 types');
for (const nt of counts) {
  const id = 'frontier-' + nt;
  const files = ['polish', 'plus'].map((ext) => 'work/' + nt + '.' + ext);
  if (nt === 64) for (const seed of [452, 791, 965]) files.push('work/' + seed + '.dense');
  const candidates = check
    ? [shipped.find((row) => row.id === id)]
    : files.filter((path) => existsSync(path)).map((path) => readCandidate(path, nt));
  const { sites, score } = candidates.sort((a, b) => b.score - a.score)[0];
  validate(sites, nt);
  const { total, countsByKind, diversity } = summarize(sites);
  if (!check) assert(Math.abs(total - score) < 1e-5);
  console.log([nt, total.toFixed(3), countsByKind.join('/'), diversity.join('/')].join(' | '));
  layouts.push({ id, title: nt + ' towers with supporting businesses', sites });
}
if (check) assert.deepEqual(shipped, layouts);
else writeFileSync('layouts.json', '[\n' + layouts.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n');
