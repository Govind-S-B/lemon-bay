import { test, assert } from './fixtures.mjs';
import {
  act,
  advance,
  businesses,
  catalog,
  EARLY_LIMIT,
  freePlot,
  investment,
  LIMIT,
  newCompany,
  obstruction,
  production,
  saleStats,
  quote,
  restore,
  serialize,
  shops,
  snap,
  starterLot,
  totals,
  upgradeQuote,
} from '../game/economy.js';
import { vaultTerms } from '../game/progression.js';

function open(s, kind = 'press', point = freePlot(s, kind, [0, 0])) {
  const id = act(s, 'build', kind, point, { random: () => 0.99 });
  assert.ok(id, kind);
  return id;
}
test('a fresh village contains only Town Hall and a free first placement', () => {
  const s = newCompany(900);
  assert.equal(s.version, 5);
  assert.equal(s.sites.vault.level, 1);
  assert.deepEqual(Object.keys(s.sites), ['vault']);
  assert.equal(s.coins, 0n);
  assert.equal(totals(s).rate, 0);
  for (const kind of shops.slice(1)) assert.equal(act(s, 'build', kind, freePlot(s, kind, [0, 0])), false);
  advance(s, 86400900);
  assert.equal(s.coins, 0n);
  const stand = open(s, 'press', starterLot(s));
  assert.equal(s.sites[stand].till, 0n);
  assert.equal(s.sites[stand].manager, false);
  assert.equal(totals(s).rate, 1 / 3);
  assert.equal(starterLot(s), null);
  assert.equal(quote(s, 'press').price, 5n);
  assert.equal(act(s, 'build', 'press', [0.5, 0.5]), false);
  assert.equal(s.coins, 0n);
});

test('a dollar every 3s, tapping preserves partial progress, full storage blocks the clock', () => {
  const s = newCompany(0);
  const id = open(s);
  const site = s.sites[id];
  advance(s, 2999);
  assert.equal(site.till, 0n);
  advance(s, 3000);
  assert.equal(site.till, 1n);
  assert.equal(s.coins, 0n);
  advance(s, 5999);
  assert.equal(act(s, 'collect', id), 1n);
  assert.equal(act(s, 'collect', id), 0n);
  advance(s, 6000);
  assert.equal(site.till, 1n);
  advance(s, 17999);
  assert.equal(site.till, 4n);
  advance(s, 18000);
  assert.equal(site.till, 5n);
  assert.equal(totals(s).rate, 0);
  advance(s, 23879);
  assert.equal(site.till, 5n);
  assert.equal(site.elapsed, 0);
  assert.equal(act(s, 'collect', id), 5n);
  assert.equal(s.coins, 6n);
  advance(s, 26878);
  assert.equal(site.till, 0n);
  advance(s, 26879);
  assert.equal(site.till, 1n);
});

test('two stands have independent clocks, prices, upgrades, collections and employees', () => {
  const s = newCompany(0);
  const a = open(s);
  advance(s, 16000);
  act(s, 'collect', a);
  advance(s, 17000);
  const b = open(s);
  assert.notEqual(a, b);
  assert.notEqual(s.sites[a].name, s.sites[b].name);
  assert.equal(s.coins, 0n);
  assert.ok(quote(s, 'press').price > 5n);
  advance(s, 19000);
  assert.equal(s.sites[b].till, 0n);
  assert.equal(act(s, 'collect', a), 1n);
  advance(s, 32000);
  act(s, 'collect', b);
  act(s, 'collect', a);
  assert.ok(act(s, 'invest', a, 1));
  assert.equal(s.sites[b].level, 1);
  assert.equal(s.sites[a].level, 2);
  advance(s, 48000);
  assert.equal(s.sites[a].till, 10n);
  assert.equal(s.sites[b].till, 5n);
  s.coins = BigInt(catalog.press.hire);
  assert.ok(act(s, 'hire', a));
  assert.equal(act(s, 'hire', a), false);
  assert.equal(s.coins, 10n);
  assert.equal(s.sites[a].till, 0n);
  assert.equal(s.sites[b].till, 5n);
  advance(s, 48000 + 3600e3);
  assert.equal(s.coins, 2410n);
  assert.equal(s.sites[b].till, 5n);
  assert.equal(totals(s).bankedRate, 2 / 3);
  assert.ok(act(s, 'toggle', a));
  advance(s, s.time + 999999);
  assert.equal(s.sites[a].till, 10n);
  assert.ok(act(s, 'toggle', a));
  assert.equal(s.coins, 2420n);
  assert.equal(s.sites[a].till, 0n);
});

test('demolition permanently removes only the chosen site and can never strand an empty village', () => {
  const s = newCompany(0),
    a = open(s);
  s.coins = 150n;
  const b = open(s);
  act(s, 'hire', a);
  act(s, 'invest', a, 1);
  act(s, 'toggle', a);
  advance(s, 4000);
  const { coins } = s,
    other = structuredClone(s.sites[b]);
  assert.ok(act(s, 'demolish', a));
  assert.equal(s.coins, coins);
  assert.deepEqual(s.sites[b], other);
  assert.equal(act(s, 'demolish', a), false);
  assert.equal(act(s, 'demolish', 'vault'), false);
  assert.ok(act(s, 'demolish', b));
  s.coins = 0n;
  const c = open(s);
  assert.ok(![a, b].includes(c));
  assert.equal(s.sites[c].level, 1);
  assert.equal(s.sites[c].manager, false);
  assert.equal(s.sites[c].till, 0n);
  assert.equal(s.sites[c].elapsed, 0);
});

test('every business can be built repeatedly, filled, collected, staffed, improved and restored', () => {
  assert.deepEqual(
    shops.map((id) => catalog[id].title),
    [
      'Lemonade Stand',
      'Newspaper Stall',
      'Pizza Shop',
      'Coffee Shop',
      'Supermarket',
      'Factory',
      'Corporate Tower',
    ],
  );
  const s = newCompany(0);
  s.sites.vault.level = 8;
  s.coins = 1_000_000_000n;
  for (const kind of shops) {
    const a = open(s, kind);
    const b = open(s, kind);
    // The growing layout can complete a combo before the first sale.
    const spec = saleStats(s, a);
    advance(s, s.time + spec.period - 1);
    assert.equal(s.sites[a].till, 0n);
    advance(s, s.time + 1);
    assert.equal(s.sites[a].till, spec.batch);
    assert.ok(act(s, 'hire', a));
    advance(s, s.time + 22 * spec.period);
    assert.equal(s.sites[a].till, 0n);
    assert.equal(act(s, 'collect', b), saleStats(s, b).capacity);
    assert.equal(s.sites[a].name, catalog[kind].title);
    assert.equal(s.sites[b].name, catalog[kind].title + ' 2');
    assert.ok(act(s, 'invest', b, 5));
    assert.equal(s.sites[b].manager, false);
    assert.equal(s.sites[b].level, 6);
    assert.equal(s.sites[a].level, 1);
    assert.deepEqual(restore(serialize(s), s.time), s);
  }
  assert.equal(totals(s).managers, shops.length);
  assert.equal(businesses(s).length, 14);
});

test('invalid, unaffordable and stale actions cannot mutate the ledger', () => {
  const s = newCompany(0),
    id = open(s);
  const before = structuredClone(s);
  for (const args of [
    ['build', 'press', [10.5, 9.5]],
    ['build', 'news', [0.5, 0.5]],
    ['build', 'vault', [2, 2]],
    ['collect', 'vault'],
    ['demolish', 'vault'],
    ['invest', 'vault', 1],
    ['hire', 'vault'],
    ['hire', id],
    ['toggle', id],
    ['invest', id, 1],
    ['invest', id, -1],
    ['invest', id, 10],
    ['name', id, 'South stand'],
    ['name', 'vault', 'Depot'],
    ['place', id, [0, 0]],
    ['place', id, [99.5, 0.5]],
    ['place', 'press', []],
    ['build', 'toString', [1, 2]],
    ['demolish', '__proto__'],
    ['invest', 'press-999', 1],
  ])
    assert.equal(act(s, ...args), false, args.join(' '));
  assert.deepEqual(s, before);
});

test('single and bulk upgrades agree through the level 40 Vault gate and preserve cycle progress', () => {
  for (const kind of shops) {
    const s = newCompany(0);
    s.sites.vault.level = 8;
    s.coins = vaultTerms(8).capacity;
    const id = open(s, kind),
      single = structuredClone(s);
    advance(s, production(kind).period / 2);
    while (s.sites[id].level < EARLY_LIMIT) {
      const old = s.sites[id].level;
      const { cost, levels } = investment(kind, old, 5, 0, EARLY_LIMIT);
      const before = s.coins;
      assert.ok(act(s, 'invest', id, 5));
      for (let n = 0; n < levels; n++) assert.ok(act(single, 'invest', id, 1));
      assert.equal(before - s.coins, cost);
      assert.equal(s.coins, single.coins);
      assert.equal(s.sites[id].elapsed, production(kind, old + levels).period / 2);
      assert.ok(production(kind, old + levels).rate > production(kind, old).rate);
    }
    assert.equal(s.sites[id].level, EARLY_LIMIT);
    assert.equal(act(s, 'invest', id, 1), false);
    assert.equal(act(s, 'invest', id, 5), false);
  }
});

test('the first price gate above level 40 limits each shop separately, including bulk orders', () => {
  const s = newCompany(0);
  s.sites.vault.level = 8;
  s.coins = vaultTerms(8).capacity;
  const tower = open(s, 'tower', [10.5, 10.5]);
  const pizza = open(s, 'pizza', [-10, -10]);
  s.sites[tower].level = s.sites[pizza].level = EARLY_LIMIT;
  assert.equal(act(s, 'invest', tower, 1), false);
  const saved = s.coins;
  assert.ok(act(s, 'upgrade-vault', 'vault'));
  assert.equal(s.sites.vault.level, 9);
  assert.equal(s.coins, saved - vaultTerms(8).fee);
  const first = upgradeQuote(s, tower, 5);
  assert.deepEqual(first, { cost: 6_488_064_000_000n, levels: 1, limit: 41 });
  const before = s.coins;
  assert.ok(act(s, 'invest', tower, 5));
  assert.equal(s.coins, before - first.cost);
  assert.equal(s.sites[tower].level, 41);
  assert.equal(act(s, 'invest', tower, 1), false);
  assert.deepEqual(upgradeQuote(s, pizza, 5), { ...investment('pizza', 40, 5), limit: 56 });
  assert.ok(act(s, 'invest', pizza, 5));
  assert.equal(s.sites[pizza].level, 45);
  assert.deepEqual(restore(serialize(s), s.time), s);
});

test('large sales and balances round-trip exactly down to the last dollar', () => {
  const s = newCompany(0);
  s.sites.vault.level = 68;
  s.coins = 2n ** 80n + 1n;
  const id = open(s, 'tower');
  s.sites[id].level = 100;
  const batch = 2_252_800_000n * 8n ** 12n;
  const before = s.coins;
  advance(s, 20_000);
  const loaded = restore(serialize(s), s.time);
  assert.deepEqual(loaded, s);
  assert.equal(loaded.sites[id].till, batch);
  assert.equal(act(loaded, 'collect', id), batch);
  assert.equal(loaded.coins, before + batch);
  assert.ok(act(loaded, 'hire', id));
  advance(loaded, 60_000);
  assert.equal(loaded.coins, before + 3n * batch - BigInt(catalog.tower.hire));
  assert.equal(loaded.earned, 3n * batch);
  assert.equal(loaded.overflow, 0n);
  assert.deepEqual(restore(serialize(loaded), loaded.time), loaded);
});

test('snap and collisions respect footprint parity, flush neighbours, map edges and free moves', () => {
  const s = newCompany(0);
  s.sites.vault.level = 8;
  s.coins = 1_000_000_000n;
  for (const kind of shops) {
    const edge = LIMIT - catalog[kind].size / 2;
    const p = snap(kind, edge + 0.4, edge - 0.3);
    assert.deepEqual(p, [edge, edge]);
    assert.equal(obstruction(s, kind, p), '');
    assert.ok(obstruction(s, kind, [edge + 1, edge]));
    const id = open(s, kind, p);
    assert.ok(obstruction(s, kind, p));
    assert.equal(obstruction(s, kind, [edge - catalog[kind].size, edge]), '');
    assert.equal(obstruction(s, id, p), '');
    const before = structuredClone(s.sites[id]),
      balance = s.coins;
    const to = freePlot(s, kind, [3, 3]);
    assert.ok(act(s, 'place', id, to));
    assert.deepEqual(s.sites[id], { ...before, plot: to });
    assert.equal(s.coins, balance);
    assert.ok(act(s, 'demolish', id));
  }
});

test('long absences equal stepped play, including full shops, upgrades, simultaneous cycles and clock rollback', () => {
  const s = newCompany(31);
  s.sites.vault.level = 8;
  s.coins = 1_000_000_000n;
  for (const kind of shops) {
    for (let i = 0; i < 2; i++) {
      const id = open(s, kind);
      if (i) act(s, 'hire', id);
      act(s, 'invest', id, i === 0 ? 1 : 5);
      advance(s, s.time + 785);
    }
  }
  const snapshot = serialize(s),
    end = s.time + 86400e3 * 365 + 124;
  const restored = restore(snapshot, end);
  while (s.time < end) advance(s, Math.min(s.time + 5227313, end));
  assert.deepEqual(s, restored);
  assert.deepEqual(restore(snapshot, end), restored);
  advance(s, end - 12345);
  assert.deepEqual(s, restored);
});

test('a malformed or old save cannot inject plots, ids, employees or extra earnings', () => {
  for (const text of [
    null, '', 'xxx', 'null',
    '{"version":1,"sites":{"vault":{}}}',
    '{"version":4,"coins":200,"sites":{"vault":{}}}',
  ])
    assert.deepEqual(restore(text, 100), newCompany(100));
  const s = newCompany(100),
    id = open(s);
  s.sites.vault.plot = [999, 0];
  Object.assign(s.sites[id], { auto: true, elapsed: -5, till: 1000n, level: 999 });
  s.sites['press-2'] = structuredClone(s.sites[id]);
  s.sites['press-3'] = { ...s.sites[id], plot: [400, 22] };
  s.sites.constructor = { kind: 'news', plot: [4.5, 5.5] };
  s.coins = -8n;
  s.time = 101;
  const recovered = restore(serialize(s), 100);
  assert.deepEqual(recovered.sites.vault.plot, catalog.vault.plot);
  assert.deepEqual(businesses(recovered), [id]);
  assert.equal(recovered.coins, 0n);
  assert.deepEqual(recovered.sites[id], newCompanyWithStand().sites[id]);
  function newCompanyWithStand() {
    const clean = newCompany(100);
    open(clean);
    return clean;
  }
});

test('a one-dollar deposit survives a 311-digit balance, a bulk investment and a reload', () => {
  const s = newCompany(100);
  const stand = open(s);
  s.sites.vault.level = 2000;
  s.earned = s.coins = 10n ** 310n;
  advance(s, 3100);
  assert.equal(act(s, 'collect', stand), 1n);
  assert.equal(s.coins, 10n ** 310n + 1n);
  const loaded = restore(serialize(s), s.time);
  assert.deepEqual(loaded, s);
  const tower = open(loaded, 'tower', [14.5, 14.5]);
  loaded.sites[tower].level = 1800;
  const { cost } = upgradeQuote(loaded, tower, 5);
  assert.ok(cost > BigInt(Number.MAX_VALUE));
  loaded.earned = loaded.coins = cost - 1n;
  assert.equal(act(loaded, 'invest', tower, 5), false);
  advance(loaded, 6100);
  assert.equal(act(loaded, 'collect', stand), 1n);
  assert.ok(act(loaded, 'invest', tower, 5));
  assert.equal(loaded.coins, 0n);
  assert.equal(loaded.sites[tower].level, 1805);
  assert.deepEqual(restore(serialize(loaded), 6100), loaded);
});
