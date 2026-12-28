import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  catalog,
  ids,
  shops,
  LIMIT,
  newCompany,
  act,
  obstruction,
  snap,
  freePlot,
  capacity,
  advance,
  totals,
  investment,
  output,
  restore,
} from '../game/economy.js';

test('the starter village fits the board, has one open shop slot and four producers at most', () => {
  const s = newCompany(0);
  assert.equal(ids.length, 5);
  assert.equal(shops.length, 4);
  assert.equal(ids.filter((id) => s.sites[id].plot).length, 4);
  for (const id of ids) assert.equal(obstruction(s, id, catalog[id].plot), '');
  assert.equal(totals(s).managers, 1);
  assert.equal(totals(s).bankedRate, 5);
  assert.equal(totals(s).ready, s.sites.press.till);
});

test('the four starter plots project to the tips of a diamond around Town Hall', () => {
  const [x, z] = catalog.vault.plot;
  // At the game camera's 45° bearing, X − Z runs across and X + Z runs down.
  const projected = (id) => {
    const [cx, cz] = catalog[id].plot;
    return [(cx - x) - (cz - z), (cx - x) + (cz - z)];
  };
  const [left, right, top, bottom] = ['press', 'drill', 'mine', 'works'].map(projected);
  assert.ok(left[0] < 0 && top[1] < 0);
  assert.deepEqual([left[1], right[1], top[0], bottom[0]], [0, 0, 0, 0]);
  assert.equal(left[0], -right[0]);
  assert.equal(top[1], -bottom[1]);
});

test('restoring an earlier town leaves all five plots in place', () => {
  const town = newCompany(0);
  town.sites.mine.plot = [-19, -13];
  town.sites.press.plot = [-13.5, -7.5];
  town.sites.drill.plot = [-12.5, -18.5];
  assert.ok(act(town, 'place', 'works', [-7, -13]));
  assert.deepEqual(restore(JSON.stringify(town), 0), town);
});

test('even and odd footprints snap to cell edges, with flush neighbors allowed', () => {
  const s = newCompany(0);
  assert.deepEqual(snap('works', 4.21, 3.88), [4, 4]);
  assert.deepEqual(snap('press', 4.21, 3.88), [4.5, 3.5]);
  for (const id of ids) {
    const edge = LIMIT - catalog[id].size / 2;
    assert.equal(obstruction(s, id, [edge, -edge]), '');
    assert.match(obstruction(s, id, [edge + 1, -edge]), /Outside/);
    assert.match(obstruction(s, id, [edge - 0.5, edge]), /Outside/);
    assert.match(obstruction(s, id, [NaN, edge]), /Outside/);
    assert.ok(obstruction(s, id, null));
  }
  assert.equal(obstruction(s, 'works', [-9, -13]), '');
  assert.match(obstruction(s, 'works', [-10, -13]), /Town Hall/);
  assert.equal(obstruction(s, 'press', [-9.5, -13.5]), '');
  assert.match(obstruction(s, 'press', [-10.5, -13.5]), /Town Hall/);
  for (const id of ids) {
    const position = freePlot(s, id, [-13, -13]);
    assert.ok(position);
    assert.equal(obstruction(s, id, position), '');
  }
});

test('a preview never charges, bad drops never mutate, moves and re-placement are free', () => {
  const s = newCompany(410);
  const before = structuredClone(s);
  const spot = freePlot(s, 'works', catalog.works.plot);
  assert.equal(act(s, 'place', 'works', [-13, -13]), false);
  assert.equal(act(s, 'place', 'works', [1.5, 1]), false);
  assert.deepEqual(s, before);
  assert.equal(act(s, 'place', 'works', spot), true);
  assert.equal(s.coins, before.coins - 640);
  spot[0] = 0;
  assert.deepEqual(s.sites.works.plot, catalog.works.plot);
  assert.equal(act(s, 'place', 'works', [0, 0]), true);
  assert.equal(act(s, 'pack', 'works'), true);
  assert.equal(act(s, 'place', 'works', [-6, 11]), true);
  assert.equal(s.coins, before.coins - 640);
  assert.equal(act(s, 'pack', 'vault'), false);
  assert.equal(act(s, 'place', 'vault', [4, 8]), true);
});

test('the last legal click wins if a quote is stale or unaffordable', () => {
  const s = newCompany(0);
  assert.equal(act(s, 'invest', 'vault', 1), true);
  assert.equal(s.coins, 50);
  assert.equal(capacity(s), 8000);
  for (const request of [
    ['place', 'works', [0, 0]],
    ['invest', 'vault', 1],
    ['invest', 'press', 5],
    ['hire', 'press'],
    ['hire', 'works'],
    ['toggle', 'press'],
    ['place', 'missing', [1, 1]],
    ['collect', 'toString'],
  ]) {
    assert.equal(act(s, ...request), false);
  }
  assert.equal(s.coins, 50);
  assert.equal(s.sites.works.owned, false);
  assert.equal(s.sites.works.plot, null);
});

test('the mill deposits on complete cycles, manual proceeds stay at the producer', () => {
  const s = newCompany(700);
  advance(s, 8699);
  assert.equal(s.coins, 1250);
  assert.equal(s.sites.press.till, 48);
  assert.equal(s.sites.mine.elapsed, 7999);
  advance(s, 8700);
  assert.equal(s.coins, 1290);
  assert.equal(s.sites.mine.till, 0);
  assert.equal(act(s, 'collect', 'press'), 48);
  assert.equal(s.coins, 1338);
  assert.equal(act(s, 'collect', 'press'), 0);
  advance(s, 11700);
  assert.equal(s.sites.drill.till, 82);
  assert.equal(s.sites.works.till, 0);
});

test('a packed business keeps its crew, name, level, earnings and unfinished batch', () => {
  const s = newCompany(0);
  act(s, 'invest', 'press', 1);
  act(s, 'hire', 'press');
  act(s, 'toggle', 'press');
  assert.ok(act(s, 'name', 'press', '   Pip’s   stand  '));
  assert.equal(s.sites.press.name, 'Pip’s stand');
  assert.equal(act(s, 'name', 'press', '    '), false);
  advance(s, 6025);
  const stored = structuredClone(s.sites.press);
  assert.equal(stored.till, 24);
  assert.equal(act(s, 'pack', 'press'), true);
  advance(s, 26025);
  assert.equal(act(s, 'invest', 'press', 1), false);
  assert.equal(act(s, 'place', 'press', [0.5, 0.5]), true);
  assert.deepEqual(s.sites.press, { ...stored, plot: [0.5, 0.5] });
  advance(s, 30000);
  assert.equal(s.sites.press.till, 48);
  assert.equal(s.sites.press.elapsed, 0);
  assert.equal(act(s, 'toggle', 'press'), true);
  assert.equal(s.sites.press.till, 0);
});

test('managers bank held coins on hire, can pause and resume, and charge once', () => {
  const s = newCompany(0);
  const value = s.coins + s.sites.press.till - 180;
  assert.ok(act(s, 'hire', 'press'));
  assert.equal(act(s, 'hire', 'press'), false);
  assert.equal(s.coins, value);
  assert.equal(s.sites.press.till, 0);
  act(s, 'toggle', 'press');
  advance(s, 5000);
  assert.equal(s.coins, value);
  assert.equal(s.sites.press.till, 12);
  act(s, 'toggle', 'press');
  assert.equal(s.coins, value + 12);
  assert.equal(totals(s).managers, 2);
  assert.equal(totals(s).bankedRate, 7.4);
});

test('full treasury holds the excess and credits only the coins that fit', () => {
  const s = newCompany(0);
  s.coins = 3997;
  assert.equal(act(s, 'collect', 'vault'), 3);
  assert.equal(s.sites.press.till, 33);
  advance(s, 8000);
  assert.equal(s.sites.mine.till, 40);
  assert.equal(s.coins, 4000);
  assert.equal(act(s, 'collect', 'mine'), 0);
  assert.ok(act(s, 'invest', 'vault', 1));
  assert.equal(s.coins, 2840);
  assert.equal(s.sites.mine.till, 0);
  assert.equal(act(s, 'collect', 'vault'), 45);
  assert.equal(s.coins, 2885);
});

test('bulk upgrade quote matches individual purchases, including level caps and multipliers', () => {
  const a = newCompany(100),
    b = structuredClone(a);
  assert.deepEqual(investment('press', 1, 5), { cost: 471, levels: 5 });
  assert.ok(act(a, 'invest', 'press', 5));
  for (let i = 0; i < 5; i++) assert.ok(act(b, 'invest', 'press', 1));
  assert.deepEqual(a, b);
  assert.equal(output('press', 6), 144);
  assert.deepEqual(investment('press', 40, 5), { cost: 0, levels: 0 });
  assert.equal(investment('press', 38, 5).levels, 2);
  assert.equal(investment('vault', 20).levels, 0);
  assert.equal(act(a, 'invest', 'vault', 5), false);
  assert.equal(act(a, 'invest', 'press', -1), false);
});

test('offline deposits match live batches down to each till, including simultaneous payouts', () => {
  for (const space of [1, 12, 40, 41, 161, 168, 4000, 7999]) {
    const live = newCompany(31);
    live.sites.vault.level = 2;
    live.coins = 8000;
    act(live, 'place', 'works', catalog.works.plot);
    for (const id of shops) if (!live.sites[id].manager) assert.ok(act(live, 'hire', id));
    live.coins = capacity(live) - space;
    if (space % 2) {
      live.sites.mine.elapsed = 758;
      live.sites.works.elapsed = 7241;
      live.sites.press.elapsed = 1084;
    }
    const saved = JSON.stringify(live);
    const end = 1800000 + 817;
    for (let now = live.time; now < end; now += 113) advance(live, now);
    advance(live, end);
    const offline = restore(saved, end);
    assert.equal(live.coins, 8000);
    assert.deepEqual(offline, live);
  }
});

test('the same save can be resumed repeatedly without duplicating income', () => {
  const s = newCompany(0);
  act(s, 'place', 'works', [5, 5]);
  act(s, 'name', 'works', 'The Watt Shop');
  advance(s, 13789);
  const saved = JSON.stringify(s);
  const resumed = restore(saved, 15111);
  assert.equal(resumed.sites.works.till, 168);
  assert.equal(resumed.sites.works.elapsed, 111);
  assert.equal(resumed.sites.works.name, 'The Watt Shop');
  assert.deepEqual(resumed.sites.works.plot, [5, 5]);
  assert.deepEqual(restore(JSON.stringify(resumed), 15111), resumed);
  const t = structuredClone(resumed);
  advance(t, 15110);
  advance(t, NaN);
  advance(t, 15111.01);
  assert.deepEqual(t, resumed);
});

test('one year away credits actual batches without simulating each frame', () => {
  const s = newCompany(0);
  const year = 365 * 24 * 60 * 60 * 1000;
  const a = restore(JSON.stringify(s), year);
  assert.equal(a.coins, 4000);
  assert.equal(a.sites.mine.till, Math.floor(year / 8000) * 40 - (4000 - 1250));
  assert.equal(a.sites.press.till, Math.floor(year / 5000) * 12 + 36);
  assert.equal(a.sites.drill.elapsed, year % 11000);
  assert.equal(a.sites.works.elapsed, 0);
});

test('corrupt data and overlapping plots cannot brick the village', () => {
  for (const text of ['', '{', 'null', '{"version":2}', '{"version":1}']) {
    assert.deepEqual(restore(text, 100), newCompany(100));
  }
  const s = newCompany(100);
  s.sites.vault.plot = [999, 2];
  s.sites.mine.plot = [-13, -13];
  s.sites.drill.plot = [undefined, -18];
  Object.assign(s.sites.press, { elapsed: 8108, level: -1, till: '999', auto: true, manager: false });
  s.coins = -175;
  const fixed = restore(JSON.stringify(s), 77);
  assert.equal(fixed.time, 77);
  assert.deepEqual(fixed.sites.vault.plot, catalog.vault.plot);
  assert.equal(fixed.sites.mine.plot, null);
  assert.equal(fixed.sites.drill.plot, null);
  assert.equal(fixed.sites.press.elapsed, 0);
  assert.equal(fixed.sites.press.auto, false);
  assert.equal(fixed.sites.press.till, 0);
  assert.equal(fixed.sites.press.level, 1);
  assert.ok(fixed.coins >= 0 && fixed.coins <= capacity(fixed));
  for (const id of ['mine', 'drill']) assert.ok(act(fixed, 'place', id, freePlot(fixed, id, [0, 0])));
});

test('mixed purchases, moves, long pauses and reloads preserve valid plots and balances', () => {
  let s = newCompany(0),
    seed = 1093;
  const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const pick = (list) => list[Math.floor(r() * list.length)];
  for (let i = 0; i < 2000; i++) {
    const id = pick(ids);
    const dt = Math.floor(r() * 62500);
    advance(s, s.time + dt);
    const action = pick(['place', 'place', 'pack', 'hire', 'toggle', 'invest', 'collect']);
    const data = action === 'place' ? snap(id, 50 * r() - 25, 50 * r() - 25) : pick([1, 5]);
    act(s, action, id, data);
    assert.ok(Number.isSafeInteger(s.coins) && s.coins >= 0 && s.coins <= capacity(s));
    assert.ok(s.sites.vault.plot);
    for (const key of ids) {
      const site = s.sites[key];
      if (site.plot) assert.equal(obstruction(s, key, site.plot), '');
      assert.ok(site.till >= 0 && Number.isSafeInteger(site.till));
      assert.ok(site.manager || !site.auto);
    }
    if (i % 23 === 0) {
      const again = restore(JSON.stringify(s), s.time);
      assert.deepEqual(again, s);
      s = again;
    }
  }
});
test('migrate the original default names once without moving businesses or overwriting player names',()=>{
  const s=newCompany(912);
  delete s.village;
  s.sites.mine.name='Gold Mine';
  s.sites.works.name='Spark Works';
  s.sites.press.name='The Lemon Lot';
  s.sites.vault.name='Coin Vault';
  s.sites.drill.name='Nectar Drill';
  act(s,'place','works',[5,5]);
  act(s,'pack','drill');
  const updated=restore(JSON.stringify(s),912);
  for (const id of ids) {
    const name=id==='press'?'The Lemon Lot':catalog[id].title;
    assert.deepEqual(updated.sites[id],{...s.sites[id],name});
  }
  assert.equal(updated.coins,s.coins);
  act(updated,'name','vault','Coin Vault');
  assert.deepEqual(restore(JSON.stringify(updated),912),updated);
});
