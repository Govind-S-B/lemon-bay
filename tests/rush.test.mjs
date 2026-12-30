import { test, assert } from './fixtures.mjs';
import {
  act,
  advance,
  newCompany,
  restore,
  serialize,
  siteProduction,
  saleStats,
  tillFull,
  totals,
  timeToSale,
  combos,
  EARLY_LIMIT,
  obstruction,
  production,
  upgradeQuote,
} from '../game/economy.js';
import { vaultTerms } from '../game/progression.js';
import { company } from '../game/company.js';
import { memoryStorage } from '../game/storage.js';
import { clockPosition } from '../game/rush-ui.js';
import {
  OPEN,
  LAST_CALL,
  DEPART,
  GONE,
  RUSH_TIME,
  ROUND_LIMIT,
  offer,
  schedule,
  rushFactor,
  abandonRush,
  visitAge,
} from '../game/rush.js';

const early = 200000;
const load = (s, t = s.time) => restore(serialize(s), t);
const plain = { random: () => 0.12 };
function village(time = 0) {
  const s = newCompany(time);
  act(s, 'build', 'press', [0.5, 0.5], plain);
  s.sites.vault.level = 8;
  s.coins = 2_000_000n;
  schedule(s, time + early);
  return s;
}
function welcome(s) {
  advance(s, s.rush.first + OPEN);
  const id = offer(s);
  assert.ok(id);
  assert.ok(act(s, 'rush', id));
  return id;
}

test('no empty village visits, no extra plots and one stable, rotating shop per coach', () => {
  const s = newCompany(2222);
  advance(s, 900000000);
  assert.equal(s.rush, null);
  assert.equal(offer(s), null);
  assert.match(obstruction(s, 'press', [-23.5, 0.5]), /Outside/);
  const start = s.time;
  s.coins = 1_000_000n;
  const shops = ['press', 'press', 'news', 'tower'].map((kind, i) =>
    act(s, 'build', kind, [-15.5 + 8 * i, 0.5], plain),
  );
  assert.ok(shops.every(Boolean));
  assert.ok(s.rush.first >= start + 180000 && s.rush.first < start + 300000);
  const original = structuredClone(s);
  const visits = [];
  for (let i = 0; i < 32; i++) {
    const at = s.rush.next;
    advance(s, at + OPEN - 1);
    assert.equal(offer(s), null);
    assert.equal(act(s, 'rush', s.rush.shop), false);
    assert.equal(visitAge(s), OPEN - 1);
    assert.equal(s.rush.bay, i % 3);
    assert.equal(load(s).rush.bay, s.rush.bay);
    advance(s, at + OPEN);
    const id = offer(s);
    visits.push(id);
    assert.ok(shops.includes(id));
    assert.equal(offer(load(original, s.time)), id);
    assert.equal(offer(load(s)), id);
    assert.equal(act(s, 'rush', 'vault'), false);
    assert.equal(
      act(
        s,
        'rush',
        shops.find((other) => other !== id),
      ),
      false,
    );
    advance(s, at + LAST_CALL - 1);
    assert.equal(offer(s), id);
    advance(s, at + LAST_CALL);
    assert.equal(offer(s), null);
    assert.equal(s.rush.next - at, 5 * 60000);
    assert.ok(LAST_CALL < DEPART && DEPART < GONE && GONE < s.rush.next - at && LAST_CALL + ROUND_LIMIT < s.rush.next - at);
  }
  for (const id of shops) assert.equal(visits.filter((shop) => shop === id).length, 8);
  assert.ok(visits.slice(1).every((id, i) => id !== visits[i]));
  assert.deepEqual(load(original, s.time), s);
});

test('closing, expiry and restoring a spent chance never grant a second attempt', () => {
  const s = village();
  const id = welcome(s);
  assert.equal(offer(s), null);
  assert.equal(act(s, 'rush', id), false);
  assert.equal(act(load(s), 'rush-win', id), false);
  abandonRush(s);
  assert.equal(act(s, 'rush-win', id), false);
  assert.equal(act(s, 'rush', id), false);
  advance(s, s.rush.next + OPEN);
  assert.ok(act(s, 'rush', id));
  advance(s, s.time + ROUND_LIMIT);
  assert.equal(act(s, 'rush-win', id), false);
  assert.equal(s.sites[id].perks.rushHour?.until, undefined);
});

test('10× multiplies each sale and capacity through the deadline, including when the tab was away', () => {
  const s = village();
  const id = 'press-1';
  assert.ok(act(s, 'hire', id));
  assert.equal(welcome(s), id);
  const before = s.coins;
  const shop = s.sites[id];
  const remaining = timeToSale(s, id);
  assert.ok(act(s, 'rush-win', id));
  assert.equal(act(s, 'rush-win', id), false);
  assert.equal(s.coins, before);
  assert.equal(shop.perks.rushHour?.until, s.time + 600000);
  assert.equal(shop.level, 1);
  assert.equal(shop.perks.legendary, undefined);
  assert.equal(siteProduction(shop).batch, 10n);
  assert.equal(siteProduction(shop).capacity, 50n);
  assert.equal(timeToSale(s, id), remaining);
  assert.ok(Math.abs(totals(s).bankedRate - 10 / 3) < 1e-10);
  const snapshot = structuredClone(s);
  const end = shop.perks.rushHour?.until;
  const later = end + 11 * 3000;
  const offline = load(s, later);
  assert.equal(offline.coins, before + 200n * 10n + 11n);
  while (s.time < later) advance(s, Math.min(s.time + 331, later));
  assert.deepEqual(s, offline);
  assert.equal(s.sites[id].perks.rushHour?.until, undefined);
  assert.equal(siteProduction(shop).batch, 1n);
  assert.equal(timeToSale(s, id), remaining);
  assert.ok(load(snapshot, end - 1).sites[id].perks.rushHour?.until);
  assert.equal(load(snapshot, end).sites[id].perks.rushHour?.until, undefined);
});

test('the last exact boosted cycle counts once, and manual tills cannot lose money on expiry', () => {
  const s = village(),
    id = welcome(s);
  const shop = s.sites[id];
  assert.equal(shop.till, 5n);
  assert.ok(act(s, 'rush-win', id));
  assert.equal(shop.till, 5n);
  assert.equal(tillFull(shop), false);
  assert.equal(act(s, 'collect', id), 5n);
  const end = shop.perks.rushHour?.until;
  const coins = s.coins;
  advance(s, end - 1);
  assert.equal(shop.till, 50n);
  assert.ok(tillFull(shop));
  assert.equal(totals(s).ready, 50n);
  const restored = load(s, end + 8e5);
  advance(s, end);
  assert.equal(shop.till, 5n);
  assert.equal(s.coins, coins + 45n);
  assert.ok(tillFull(shop));
  assert.equal(act(s, 'collect', id), 5n);
  assert.equal(restored.sites[id].till + restored.coins, s.coins);
  const automated = village(),
    other = welcome(automated);
  act(automated, 'hire', other);
  act(automated, 'rush-win', other);
  const capital = automated.coins;
  advance(automated, automated.time + RUSH_TIME);
  assert.equal(automated.coins - capital, 2000n);
  advance(automated, automated.time + 3000);
  assert.equal(automated.coins - capital, 2001n);
});

test('a full Vault leaves excess Rush Hour cash in the till across expiration and reload', () => {
  const s = village();
  const id = welcome(s);
  assert.ok(act(s, 'rush-win', id));
  const end = s.sites[id].perks.rushHour.until;
  const { capacity } = vaultTerms(s.sites.vault.level);
  s.coins = capacity - 2n;
  advance(s, end - 1);
  assert.equal(s.sites[id].till, 50n);
  advance(s, end);
  assert.equal(s.coins, capacity);
  assert.equal(s.sites[id].till, 48n);
  assert.equal(act(s, 'collect', id), 0n);
  const after = load(s, end + 60_000);
  assert.equal(after.sites[id].till, 48n);
  assert.equal(after.overflow, 0n);
  assert.ok(act(after, 'upgrade-vault', 'vault'));
  assert.equal(act(after, 'collect', id), 48n);
  assert.equal(after.earned, 50n);
  assert.equal(after.sites[id].till, 0n);
  assert.deepEqual(load(after), after);
});

test('a level 40 Tower keeps Legendary, Sponsorship and Morning Edition during Rush Hour', () => {
  const s = village();
  const tower = act(s, 'build', 'tower', [10.5, 0.5], { random: () => 0 });
  const news = act(s, 'build', 'news', [10.5, 6.5], plain);
  s.sites[tower].level = EARLY_LIMIT;
  assert.ok(act(s, 'hire', tower));
  advance(s, early + OPEN);
  while (offer(s) !== tower) advance(s, s.rush.next + OPEN);
  const base = saleStats(s, tower),
    neighbour = saleStats(s, news);
  assert.equal(combos(s).get(tower).upgrade, 15);
  assert.equal(combos(s).get(tower).sponsorTypes, 1);
  assert.equal(base.batch, siteProduction(s.sites[tower]).batch * 131n / 100n);
  assert.equal(base.period, siteProduction(s.sites[tower]).period);
  assert.ok(act(s, 'rush', tower));
  assert.ok(act(s, 'rush-win', tower));
  const stats = saleStats(s, tower);
  assert.equal(stats.batch, base.batch * 10n);
  assert.equal(stats.period, base.period);
  assert.equal(stats.rate, base.rate * 10);
  assert.deepEqual(saleStats(s, news), neighbour);
  const other = load(s, s.time + RUSH_TIME * 2);
  assert.equal(other.sites[tower].level, EARLY_LIMIT);
  assert.equal(other.sites[tower].perks.legendary, 100);
  assert.deepEqual(saleStats(other, tower), base);
  assert.deepEqual(load(s), s);
});

test('a visit belongs to its original shop across a move and cannot jump after demolition', () => {
  const s = village();
  advance(s, early + OPEN);
  const id = offer(s);
  const replacement = act(s, 'build', 'news', [9.5, 9.5], plain);
  assert.ok(act(s, 'place', id, [4.5, 1.5]));
  assert.equal(offer(load(s)), id);
  assert.ok(act(s, 'demolish', id));
  assert.equal(offer(load(s)), null);
  assert.equal(act(s, 'rush', replacement), false);
  assert.ok(act(s, 'demolish', replacement));
  assert.equal(s.rush, null);
});

test('a missing or malformed schedule and a forged duration cannot grant a boost', () => {
  const s = village();
  const id = 'press-1';
  delete s.rush;
  const old = load(s, 1e9);
  assert.ok(old.rush.first > old.time);
  assert.equal(offer(old), null);
  for (const first of [null, 0, '20', 1e15, -1]) {
    s.rush = { first, shop: 'constructor', at: -1, spent: true };
    s.sites[id].perks.rushHour = { until: 1e10 };
    assert.equal(load(s).sites[id].perks.rushHour?.until, undefined);
    assert.equal(offer(load(s)), null);
  }
  const fresh = village();
  welcome(fresh);
  act(fresh, 'rush-win', id);
  for (const change of [{ first: 0 }, { at: early + 400 }, { shop: 'vault' }, { spent: false }]) {
    const invalid = structuredClone(fresh);
    Object.assign(invalid.rush, change);
    assert.equal(load(invalid).sites[id].perks.rushHour?.until, undefined);
  }
  for (const end of [fresh.time, fresh.time + RUSH_TIME + 1, fresh.time + RUSH_TIME - 1]) {
    fresh.sites[id].perks.rushHour.until = end;
    assert.equal(load(fresh).sites[id].perks.rushHour?.until, undefined);
  }
});

test('two tabs cannot commit the same rush and a reload after the win preserves its original deadline', async () => {
  let time = 0;
  const options = { store: memoryStorage(), now: () => time };
  const a = await company(options);
  const id = a.purchase('build', 'press', [0.5, 0.5]);
  await a.flush();
  time = a.state.rush.first + OPEN;
  const b = await company(options);
  assert.ok(a.purchase('rush', id));
  await a.flush();
  assert.equal(await b.refresh(), true);
  assert.equal(b.purchase('rush', id), false);
  assert.equal(b.purchase('rush-win', id), false);
  assert.ok(a.purchase('rush-win', id));
  await a.flush();
  const end = time + RUSH_TIME;
  time += 1300;
  assert.equal((await company(options)).state.sites[id].perks.rushHour?.until, end);
  time = end;
  assert.equal((await company(options)).state.sites[id].perks.rushHour?.until, undefined);
});

test('passive reloads preserve the first visit without rewriting the save', async () => {
  let time = 10000;
  const store = memoryStorage(), options = { store, now: () => time };
  const a = await company(options);
  a.purchase('build', 'press', [0.5, 0.5]);
  await a.flush();
  const before = await store.transact(false, (tx) => tx.list(''));
  const first = (await company(options)).state.rush.first;
  assert.ok(first > time);
  time += 65000;
  assert.equal((await company(options)).state.rush.first, first);
  time = first + OPEN;
  assert.equal(offer((await company(options)).state), 'press-1');
  assert.deepEqual(await store.transact(false, (tx) => tx.list('')), before);
});

test('a speed or sale combo survives a rush, an investment and offline expiration', () => {
  for (const [kind, point, other, nearby, bonus, cycle] of [
    ['pizza', [9, 1], 'coffee', [15, 1], 64n, 6400],
    ['market', [9, 1], 'factory', [15.5, 1.5], 4320n, 18000],
  ]) {
    const s = village();
    const id = act(s, 'build', kind, point, plain);
    const neighbour = act(s, 'build', other, nearby, plain);
    assert.ok(id && neighbour);
    assert.ok(act(s, 'hire', id));
    do advance(s, s.rush.next + OPEN);
    while (offer(s) !== id);
    const before = saleStats(s, id),
      quote = upgradeQuote(s, id, 5);
    const unaffected = saleStats(s, neighbour);
    assert.equal(before.period, cycle);
    assert.equal(before.batch, bonus);
    assert.ok(act(s, 'rush', id));
    advance(s, s.time + 4057);
    const credited = s.coins;
    const remaining = timeToSale(s, id);
    assert.ok(act(s, 'rush-win', id));
    assert.deepEqual(upgradeQuote(s, id, 5), quote);
    assert.equal(saleStats(s, id).period, cycle);
    assert.equal(saleStats(s, id).batch, bonus * 10n);
    assert.equal(saleStats(s, id).capacity, before.capacity * 10n);
    assert.deepEqual(saleStats(s, neighbour), unaffected);
    advance(s, s.time + remaining);
    assert.equal(s.coins, credited + 10n * bonus);
    assert.ok(act(s, 'invest', id, 5));
    const end = s.sites[id].perks.rushHour?.until;
    const level6 = production(kind, 6);
    assert.equal(siteProduction(s.sites[id]).batch, level6.batch * 10n);
    assert.equal(siteProduction(s.sites[id]).period, level6.period);
    const offline = load(s, end + 66777);
    while (s.time < offline.time) advance(s, Math.min(offline.time, s.time + 4199));
    assert.deepEqual(s, offline);
    assert.deepEqual(siteProduction(s.sites[id]), level6);
  }
});

test('entering just before last call gives one bounded round even if the coach departs', () => {
  const s = village();
  advance(s, early + LAST_CALL - 1);
  const id = offer(s);
  assert.ok(act(s, 'rush', id));
  advance(s, s.time + ROUND_LIMIT - 1);
  assert.ok(visitAge(s) > GONE);
  assert.ok(act(s, 'rush-win', id));
  assert.deepEqual(load(s), s);
  const next = s.rush.next;
  const future = load(s, next + OPEN);
  assert.equal(offer(future), id);
  assert.equal(future.sites[id].perks.rushHour.until, s.time + RUSH_TIME);
});

test('an isolated Rush Hour preview never changes the normal arrival ranges', async () => {
  const { showcase } = await import('../atelier/showcase.js');
  const pre = showcase('rush', 1, new URLSearchParams('trip=arrive'));
  assert.equal(offer(pre.state), null);
  const { state, canSave } = showcase('rush', 1, new URLSearchParams('shop=factory&manual'));
  assert.equal(canSave(), false);
  const selected = offer(state);
  assert.equal(state.sites[selected].kind, 'factory');
  assert.equal(state.sites[selected].auto, false);
  assert.equal(Object.values(state.sites).filter((s) => s.auto).length, 6);
  const normal = newCompany(13000);
  act(normal, 'build', 'press', [0.5, 0.5], plain);
  assert.ok(normal.rush.first >= normal.time + 180000 && normal.rush.first < normal.time + 300000);
});

test('the clock stays reachable between the phone controls, on a tall roof and alongside a coin', () => {
  const landscape = {
    width: 568,
    height: 320,
    buttons: [
      { left: 12, right: 153, top: 12, bottom: 60 },
      { left: 406, right: 556, top: 12, bottom: 60 },
      { left: 184, right: 383, top: 272, bottom: 308 },
    ],
  };
  const coffee = clockPosition(landscape, 288, 67, 1, 22, false);
  assert.equal(coffee.y - 62, 8);
  assert.equal(clockPosition(landscape, 288, 285, 1, 22, false), null);
  assert.equal(clockPosition(landscape, -10, 170, 1, 0, false), null);
  const phone = { width: 320, height: 568, buttons: [{ left: 193, right: 310, top: 9, bottom: 53 }] };
  const roof = clockPosition(phone, 160, 95, 1.1, 24, false);
  assert.ok(roof.y - 62 * 1.1 >= 60);
  for (const x of [49, 160, 277]) {
    for (const serving of [false, true]) {
      const position = clockPosition(phone, x, 245, 1.1, 32, serving);
      const half = (serving ? 32 : 25) * 1.1;
      const coin = x + position.shift;
      assert.ok(coin - 32 >= 6);
      assert.ok(position.x + half <= phone.width - 6);
      assert.ok(Math.abs(position.x - half - (coin + 32) - 6) < 1e-6);
    }
  }
});

test('higher scores upgrade the original ten-minute award, including after reload', () => {
  assert.deepEqual([1999, 2000, 2199, 2200, 3000, 4000, 25000, Infinity].map(rushFactor),
    [0, 10, 10, 11, 15, 20, 100, 0]);
  const s = village(), id = welcome(s), shop = s.sites[id];
  const base = siteProduction(shop).batch;
  const end = s.time + RUSH_TIME;
  assert.equal(act(s, 'rush-win', id, 1999), false);
  assert.ok(act(s, 'rush-win', id, 2000));
  advance(s, s.time + 4000);
  assert.equal(act(s, 'rush-win', id, 2199), false);
  assert.ok(act(s, 'rush-win', id, 3000));
  assert.equal(siteProduction(shop).batch, base * 15n);
  assert.equal(shop.perks.rushHour.until, end);
  assert.deepEqual(load(s), s);
  abandonRush(s);
  assert.equal(act(s, 'rush-win', id, 4000), false);
  shop.perks.rushHour.factor = 101;
  assert.equal(load(s).sites[id].perks.rushHour, undefined);
});

test('overlapping visits pay the strongest active reward and preserve independent deadlines', () => {
  for (const separate of [false, true]) {
    const s = village();
    if (separate) assert.ok(act(s, 'build', 'news', [9.5, 9.5], plain));
    const first = welcome(s);
    assert.ok(act(s, 'rush-win', first, 4000));
    const end = s.time + RUSH_TIME;
    advance(s, s.rush.next + OPEN);
    const second = offer(s);
    assert.equal(first !== second, separate);
    assert.ok(act(s, 'rush', second));
    assert.ok(act(s, 'rush-win', second, 2000));
    assert.ok(act(s, 'rush-win', second, 2600));
    assert.equal(s.sites[first].perks.rushHour.factor, 20);
    assert.deepEqual(load(s), s);
    const later = load(s, end);
    assert.equal(later.sites[second].perks.rushHour.factor, 13);
    assert.equal(load(later, s.time + RUSH_TIME).sites[second].perks.rushHour, undefined);
  }
});

test('the current ten-minute award survives the next visit and old saves cannot grant a reward', () => {
  const s = village();
  const id = welcome(s);
  assert.ok(act(s, 'rush-win', id));
  const until = s.time + RUSH_TIME;
  advance(s, s.time + 360000);
  const reloaded = load(s);
  assert.equal(reloaded.rush.at, early + 300000);
  assert.equal(reloaded.sites[id].perks.rushHour.factor, 10);
  assert.equal(load(reloaded).sites[id].perks.rushHour.until, until);
  assert.equal(load(reloaded, until).sites[id].perks.rushHour, undefined);
  const old = { ...s, version: 4 };
  assert.deepEqual(load(old), newCompany(s.time));
});

test('a crew deposit just before a manual boost expires gets the same space after an offline replay', () => {
  const s = village();
  const id = welcome(s);
  assert.ok(act(s, 'rush-win', id));
  const staffed = act(s, 'build', 'news', [10.5, 10.5], plain);
  assert.ok(act(s, 'hire', staffed));
  const end = s.sites[id].perks.rushHour.until;
  s.coins = vaultTerms(s.sites.vault.level).capacity - 45n;
  const fast = load(s, end + 7000);
  while (s.time < end + 7000) advance(s, Math.min(end + 7000, s.time + 750));
  assert.equal(fast.sites[id].till, 50n);
  assert.deepEqual(fast, s);
});
