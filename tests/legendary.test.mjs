import { test, assert, mapThree } from './fixtures.mjs';
import {
  act, advance, catalog, comboPreview, investment, legendaryTiers, EARLY_LIMIT, newCompany,
  placementQuote, production, quote, restore, saleStats, serialize, shops, siteProduction, tillFull, totals,
} from '../game/economy.js';
import { vaultTerms } from '../game/progression.js';
import { company } from '../game/company.js';
import { memoryStorage } from '../game/storage.js';
import { oddsText, panelMarkup } from '../game/panels.js';
import { showcase } from '../atelier/showcase.js';

const ordinary = { random: () => 0.99 };
const starter = [-10.5, -10.5];
const lot = [0.5, 0.5];

function village() {
  const state = newCompany(0);
  state.sites.vault.level = 8;
  state.coins = 1_000_000_000n;
  act(state, 'build', 'press', starter);
  return state;
}

test('only a paid, valid, confirmed purchase draws for each eligible perk', () => {
  const s = newCompany(0);
  let draws = 0;
  const options = { random() { draws++; return 0; } };
  assert.equal(quote(s, 'press').chance, 0);
  const first = act(s, 'build', 'press', starter, options);
  assert.equal(s.sites[first].perks.legendary, undefined);
  assert.equal(act(s, 'build', 'news', lot, options), false);
  s.coins = 1000n;
  assert.equal(act(s, 'build', 'press', starter, options), false);
  assert.equal(act(s, 'build', 'vault', [0, 0], options), false);
  assert.equal(act(s, 'build', 'press', [22.5, 22.5], options), false);
  for (let n = 0; n < 30; n++) assert.equal(quote(s, 'press').chance, 0.05);
  assert.deepEqual(s.purchases, {});
  assert.equal(draws, 0);
  const rare = act(s, 'build', 'press', lot, options);
  assert.equal(s.sites[rare].perks.legendary, 100);
  assert.equal(s.coins, 995n);
  assert.deepEqual(s.purchases, { press: 1 });
  for (const [action, value] of [['place', [4.5, 0.5]], ['invest', 1], ['hire'], ['toggle'], ['demolish']])
    assert.ok(act(s, action, rare, value, options));
  assert.equal(draws, 2);
  const loaded = restore(serialize(s), 0);
  assert.equal(loaded.sites[rare], undefined);
  const replacement = act(loaded, 'build', 'press', lot, ordinary);
  assert.notEqual(replacement, rare);
  assert.equal(loaded.sites[replacement].perks.legendary, undefined);
  assert.equal(loaded.purchases.press, 2);
  act(loaded, 'demolish', first);
  act(loaded, 'demolish', replacement);
  const free = act(loaded, 'build', 'press', lot, options);
  assert.equal(loaded.sites[free].perks.legendary, undefined);
  assert.equal(loaded.purchases.press, 2);
  assert.equal(draws, 2);
});

test('tier boundaries, catalogue odds and maximum luck agree', () => {
  assert.deepEqual(shops.map((kind) => quote(village(), kind).chance), [0.05, 0.045, 0.04, 0.035, 0.015, 0.005, 0.001]);
  assert.equal(legendaryTiers.reduce((sum, tier) => sum + tier.percent, 0), 100);
  for (const [sample, expected] of [
    [0, 100], [0.00049999, 100], [0.0005, 25], [0.0049999, 25],
    [0.005, 10], [0.0499999, 10], [0.05, 1], [0.9999, 1],
  ]) {
    const s = village();
    const id = act(s, 'build', 'press', lot, { random: () => sample });
    assert.equal(s.sites[id].perks.legendary ?? 1, expected);
  }
  for (const kind of shops) {
    const s = village();
    assert.equal(quote(s, kind, 16000).chance, 1);
  }
});

test('repeat penalties survive demolition and reload independently for each trade', () => {
  let s = village();
  for (let n = 0; n < 55; n++) {
    const price = quote(s, 'press');
    assert.equal(price.price, 5n);
    assert.equal(price.chance, 0.05 / 2 ** Math.min(4, Math.floor(n / 10)));
    assert.equal(quote(s, 'news').chance, 0.045);
    const id = act(s, 'build', 'press', lot, ordinary);
    act(s, 'demolish', id);
    s = restore(serialize(s), s.time);
  }
});

test('legendary sales, capacity and auto-collection scale together through upgrades and offline play', () => {
  const s = village();
  const id = act(s, 'build', 'press', lot, { random: () => 0.005 });
  const site = s.sites[id];
  assert.deepEqual(siteProduction(site), { batch: 10n, period: 3000, rate: 10000 / 3000, capacity: 50n });
  advance(s, 14999);
  assert.equal(site.till, 40n);
  assert.equal(tillFull(site), false);
  advance(s, 15000);
  assert.equal(tillFull(site), true);
  assert.equal(totals(s).ready, 55n);
  assert.equal(totals(s).rate, 0);
  const full = restore(serialize(s), 90000);
  assert.equal(full.sites[id].till, 50n);
  assert.equal(act(s, 'collect', id), 50n);
  advance(s, 19500);
  const cost = investment('press', 1, 5).cost;
  const balance = s.coins;
  assert.ok(act(s, 'invest', id, 5));
  assert.equal(s.coins, balance - cost);
  assert.equal(site.till, 10n);
  assert.equal(siteProduction(site).batch, 120n);
  assert.equal(siteProduction(site).capacity, 600n);
  assert.equal(site.elapsed, siteProduction(site).period / 2);
  assert.ok(act(s, 'hire', id));
  assert.equal(s.coins, balance - cost - BigInt(catalog.press.hire) + 10n);
  assert.equal(totals(s).bankedRate, siteProduction(site).rate);
  const end = s.time + 1254 * siteProduction(site).period + 123;
  const away = restore(serialize(s), end);
  assert.equal(away.coins, s.coins + 1254n * 120n);
  while (s.time < end) advance(s, Math.min(s.time + 8123, end));
  assert.deepEqual(s, away);
  assert.ok(act(s, 'toggle', id));
  advance(s, s.time + 1e6);
  assert.equal(site.till, 600n);
  const paused = s.coins;
  assert.ok(act(s, 'toggle', id));
  assert.equal(s.coins, paused + 600n);
});

test('a nearby business changes the sale interval without rerolling the shop or its capacity', () => {
  const s = village();
  const coffee = act(s, 'build', 'coffee', [2, 2], { random: () => 0.002 });
  const pizza = act(s, 'build', 'pizza', [-2, 2], ordinary);
  assert.equal(s.sites[coffee].perks.legendary, 25);
  assert.equal(saleStats(s, coffee).period, 9600);
  advance(s, 9600);
  assert.equal(s.sites[coffee].till, 12000n);
  assert.equal(saleStats(s, coffee).capacity, 48000n);
  assert.ok(act(s, 'place', pizza, [12, 12]));
  assert.equal(saleStats(s, coffee).period, 12000);
  assert.equal(saleStats(s, coffee).batch, 12000n);
  assert.equal(saleStats(s, coffee).capacity, 48000n);
});

test('a sales combo changes the payout without changing the legendary roll', () => {
  const s = village();
  const factory = act(s, 'build', 'factory', [6.5, 0.5], { random: () => 0.12 });
  const plot = [0, 0];
  const offer = quote(s, 'market');
  const here = comboPreview(s, 'market', plot);
  const nearby = placementQuote(s, 'market', 1, here);
  assert.equal(nearby.chance, offer.chance);
  const market = act(s, 'build', 'market', plot, { random: () => 0.001 });
  assert.equal(s.sites[market].perks.legendary, 25);
  assert.equal(saleStats(s, market).batch, 108000n);
  advance(s, 18000);
  assert.equal(s.sites[market].till, 108000n);
  assert.ok(act(s, 'place', factory, [14.5, 0.5]));
  assert.equal(saleStats(s, market).batch, 90000n);
  assert.equal(s.sites[market].perks.legendary, 25);
});

test('the selected plot changes both the quoted odds and the roll, with full precision at the floor', () => {
  const s = village();
  const near = [-6.5, -10.5];
  const offer = (kind, boost = 1) => placementQuote(s, kind, boost, comboPreview(s, kind, near));
  assert.equal(oddsText(offer('press').chance), '7.5%');
  assert.equal(offer('press', 20).chance, 1);
  s.purchases.tower = 40;
  assert.equal(oddsText(offer('tower').chance), '0.009375%');
  const id = act(s, 'build', 'press', near, { random: () => 0.06 });
  assert.equal(s.sites[id].perks.legendary, 10);
  assert.ok(act(s, 'place', id, lot));
  assert.equal(s.sites[id].perks.legendary, 10);
  assert.equal(quote(s, 'press').chance, 0.05);
});

test('a level 40 100× tower respects integer money, the vault limit and the ordinary cache', () => {
  const s = village();
  const id = act(s, 'build', 'tower', lot, { random: () => 0 });
  const tower = s.sites[id];
  tower.level = EARLY_LIMIT;
  const ordinaryStats = production('tower', EARLY_LIMIT);
  const rare = siteProduction(tower);
  assert.equal(rare.batch, 225280000000n);
  assert.equal(rare.batch, ordinaryStats.batch * 100n);
  assert.equal(rare.capacity, ordinaryStats.capacity * 100n);
  assert.equal(rare.period, ordinaryStats.period);
  assert.equal(rare.rate, 11264000000);
  assert.equal(production('tower', EARLY_LIMIT), ordinaryStats);
  assert.ok(act(s, 'hire', id));
  const loaded = restore(serialize(s), 86400e3 * 365);
  assert.equal(loaded.coins, vaultTerms(8).capacity);
  assert.equal(loaded.earned, loaded.coins - s.coins);
  assert.equal(loaded.earned + loaded.overflow, 365n * 24n * 60n * 3n * rare.batch);
  assert.equal(loaded.sites[id].perks.legendary, 100);
});

test('malformed multipliers and purchase counts are rejected', () => {
  const s = village();
  const id = act(s, 'build', 'press', lot, ordinary);
  delete s.purchases;
  const loaded = restore(serialize(s), 3000);
  assert.equal(loaded.sites[id].till, 1n);
  assert.equal(loaded.sites[id].perks.legendary, undefined);
  assert.deepEqual(loaded.purchases, {});
  s.purchases = { press: -1, vault: 100, news: '8', tower: 1.5, coffee: 40, constructor: 4 };
  for (const value of ['100', null, 0, 1.1, 101, 50, -10, {}, [10]]) {
    s.sites[id].perks.legendary = value;
    assert.equal(siteProduction(s.sites[id]), production('press'));
    s.sites[id].till = 100n;
    s.sites.vault.perks = { legendary: 100 };
    const copy = restore(serialize(s), 0);
    assert.equal(copy.sites[id].perks.legendary, undefined);
    assert.equal(copy.sites[id].till, 0n);
    assert.equal(copy.sites.vault.perks, undefined);
    assert.deepEqual(copy.purchases, { coffee: 40 });
  }
});

test('a stale tab refreshes the saved legendary without consuming a second roll', async (t) => {
  let time = 0;
  const options = { store: memoryStorage(), now: () => time };
  // This village's first paid stand is 100× with Lemonade Row.
  t.mock.method(crypto, 'randomUUID', () => '00000000-0000-4000-8000-000000011681', { times: 1 });
  const draw = t.mock.method(Math, 'random', () => 0);
  const a = await company(options);
  const free = a.purchase('build', 'press', starter);
  time = 15000;
  a.purchase('collect', free);
  await a.flush();
  const b = await company(options);
  const id = a.purchase('build', 'press', lot);
  await a.flush();
  assert.ok(await b.refresh());
  assert.equal(b.state.sites[id].perks.legendary, 100);
  assert.equal(b.state.purchases.press, 1);
  assert.equal((await company(options)).state.sites[id].perks.legendary, 100);
  assert.equal(draw.mock.callCount(), 0);
});

test('only the isolated legendary preview boosts new rolls', () => {
  const trial = showcase('legendary');
  assert.deepEqual(Object.values(trial.state.sites).slice(1).map((s) => s.perks.legendary ?? 1), [1, 100, 10, 25]);
  assert.equal(trial.boost, 20);
  assert.equal(quote(trial.state, 'press', trial.boost).chance, 1);
  const id = trial.purchase('build', 'press', lot);
  assert.ok(trial.state.sites[id].perks.legendary >= 10);
  assert.equal(showcase('legendary', 1).boost, 1);
  assert.equal(showcase('legendary', -4).boost, 20);
  assert.equal(showcase('businesses', 1000).boost, 1);
  assert.equal(quote(trial.state, 'press').chance, 0.05);
  assert.equal(trial.canSave(), false);
  assert.equal(trial.state.boost, undefined);
});

test('the optional Tower preview has one 100× sale with two sponsored types ready to collect', (t) => {
  t.mock.method(Date, 'now', () => 1e8);
  const preview = showcase('legendary', 1, new URLSearchParams('shop=tower'));
  const { state } = preview;
  const id = Object.keys(state.sites).find((id) => state.sites[id].kind === 'tower');
  assert.equal(state.sites[id].perks.legendary, 100);
  assert.equal(siteProduction(state.sites[id]).batch, 22_000_000n);
  assert.equal(siteProduction(state.sites[id]).capacity, 66_000_000n);
  const sponsored = 22_000_000n * 131n ** 2n / 100n ** 2n;
  assert.equal(saleStats(state, id).batch, sponsored);
  const before = state.coins;
  assert.equal(preview.purchase('collect', id), sponsored);
  assert.equal(state.coins, before + sponsored);
  assert.equal(preview.purchase('collect', id), 0n);
  assert.equal(preview.canSave(), false);
});

test('shop forecasts rolls separately from base stats while crew stays neutral', () => {
  const plain = (html) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
  const s = village();
  for (const state of [newCompany(0), s, showcase('perks').state]) {
    const shop = panelMarkup(state, 'shop');
    assert.doesNotMatch(plain(shop), /legendary|synerg|Avg sale|\bbase\b|%|odds/i);
    assert.equal(shop.match(/class="capacity"/g).length, shops.length);
    assert.equal(shop.match(/<div class="rolls"/g).length, shops.length);
    assert.equal(shop.match(/class="roll /g).length, 3 * shops.length);
    assert.doesNotMatch(shop, /legendary-odds|shop-guides|<details|roll-details/);
  }
  const id = act(s, 'build', 'press', lot, { random: () => 0 });
  const detail = plain(panelMarkup(s, id));
  assert.match(detail, /\$100.*\$500.*Perks.*Legendary.*Permanent.*100×.*Level 2.*\$200.*\$1,000/);
  assert.doesNotMatch(detail, /Avg sale/);
  act(s, 'hire', id);
  assert.match(plain(panelMarkup(s, 'vault')), /Legendary 100×/);
  assert.doesNotMatch(panelMarkup(s, 'crew'), /Legendary|100×/i);
  assert.match(plain(panelMarkup(s, id, null, 1, true)), /100× legendary bonus will be lost forever/);
  assert.doesNotMatch(panelMarkup(s, 'press-1', null, 1, true), /legendary-loss/);
});

test('legendary shops use perk pins and have no particle meshes', async () => {
  const hooks = mapThree();
  const { buildTown, workshopState } = await import('../game/town.js');
  hooks.deregister();
  const town = buildTown({});
  const s = village();
  const id = act(s, 'build', 'press', lot, { random: () => 0 });
  advance(s, 6000);
  assert.equal(workshopState(s, id).stock, 0.4);
  town.update(1, s);
  assert.equal(town.models[id].root.getObjectByName('Legendary fireflies'), undefined);
  assert.equal(town.models[id].fireflies, undefined);
  act(s, 'demolish', id);
  town.update(2, s);
  assert.equal(town.models[id], undefined);
});
