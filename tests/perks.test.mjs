import { readFileSync } from 'node:fs';
import { assert, test } from './fixtures.mjs';
import {
  act,
  advance,
  buildingPerks,
  combos,
  comboPreview,
  newCompany,
  placementQuote,
  quote,
  restore,
  saleStats,
  serialize,
  shops,
  upgradeQuote,
} from '../game/economy.js';
import { recipes, rollPerks, perks } from '../game/perks.js';
import { comboHint } from '../game/combo-ui.js';
import { panelMarkup } from '../game/panels.js';
import { showcase } from '../atelier/showcase.js';

test('perk IDs and dynamic icon lookups survive release property mangling', () => {
  const mangled = new Set(
    readFileSync(new URL('../ship/three-properties.txt', import.meta.url), 'utf8').split(/\s+/),
  );
  for (const { key, effect } of Object.values(perks)) {
    assert.ok(!mangled.has(key), key);
    assert.ok(!mangled.has(effect), effect);
  }
});

function village() {
  const state = newCompany(0);
  state.coins = 100_000_000n;
  return state;
}
function build(state, kind, plot, ...draws) {
  const id = act(state, 'build', kind, plot, { random: () => draws.shift() ?? 0.99 });
  assert.ok(id);
  return id;
}
const reload = (s, time = s.time) => restore(serialize(s), time);
const names = (s, id) => buildingPerks(s, id).map(({ recipe }) => recipe.key);

test('each paid category draws only eligible perks, independently at the advertised thresholds', () => {
  for (const kind of shops) {
    const eligible = recipes.filter((rule) => rule.odds[kind]);
    for (const rule of eligible) {
      const chance = rule.odds[kind] / 100;
      for (const sample of [chance - 1e-8, chance]) {
        const draws = [0.99, ...eligible.map((r) => (r === rule ? sample : 0.99))];
        const owned = rollPerks(kind, 0.1, () => {
          assert.ok(draws.length);
          return draws.shift();
        });
        assert.deepEqual(owned, sample < chance ? { [rule.key]: true } : {});
        assert.equal(draws.length, 0);
      }
    }
  }
  const s = village();
  const id = build(s, 'market', [0, 0], 0, 0.2999, 0.1999);
  assert.deepEqual(s.sites[id].perks, { legendary: 100, localSupply: true, industrialSupply: true });
  assert.equal(saleStats(s, id).batch, 360000n);
  assert.equal(saleStats(s, id).period, 18000);
  assert.match(panelMarkup(s, id), /Inactive/);
  assert.match(panelMarkup(s, id, null, 1, true), /Local Supply.*Industrial Supply/s);
  assert.deepEqual(reload(s), s);
});

test('ordinary pairs give nothing, one owner shares locally, and a recipient cannot relay it', () => {
  const s = village();
  const coffee = build(s, 'coffee', [0, 0]);
  const plain = build(s, 'pizza', [-6, 0]);
  assert.deepEqual(names(s, coffee), []);
  assert.doesNotMatch(panelMarkup(s, coffee), /Lunch Rush|Industrial Supply/);
  const owner = build(s, 'pizza', [6, 0], 0.99, 0.1);
  assert.deepEqual(names(s, coffee), ['lunchRush']);
  assert.deepEqual(names(s, plain), []);
  assert.deepEqual(s.sites[coffee].perks, {});
  assert.equal(saleStats(s, plain).period, 8000);
  assert.equal(saleStats(s, coffee).period, 9600);
  assert.match(panelMarkup(s, coffee), /From Pizza Shop 2/);
  assert.deepEqual(comboPreview(s, owner).lost, [coffee]);
  const second = build(s, 'pizza', [0, 6], 0.99, 0.1);
  assert.deepEqual(comboPreview(s, owner).lost, []);
  assert.equal(saleStats(s, coffee).period, 9600);
  assert.ok(act(s, 'demolish', owner));
  assert.ok(act(s, 'place', second, [0, 15]));
  assert.deepEqual(names(s, coffee), []);
  assert.deepEqual(names(s, second), ['lunchRush']);
  assert.equal(saleStats(reload(s), coffee).period, 12000);
});

test('a row shares from an end through the middle, but not across a fourth ordinary stand', () => {
  const s = village();
  const a = build(s, 'press', [-11.5, 0.5]);
  const b = build(s, 'press', [-3.5, 0.5]);
  const c = build(s, 'press', [4.5, 0.5]);
  assert.equal(combos(s).get(b).speed, 1);
  const owner = build(s, 'press', [12.5, 0.5], 0.99, 0.05);
  assert.equal(combos(s).get(a).speed, 1);
  for (const key of [b, c, owner]) assert.equal(combos(s).get(key).speed, 1.5);
  assert.deepEqual(comboPreview(s, owner).lost, [b, c]);
  assert.deepEqual(combos(s).get(b).groups[0].partners, [c, owner]);
});

test('placement distinguishes a possible perk from a guaranteed shared payout', () => {
  const s = village();
  const plot = [0, 0];
  const factory = build(s, 'factory', [6.5, 0.5]);
  const base = quote(s, 'market');
  const preview = comboPreview(s, 'market', plot);
  assert.deepEqual(preview.possible, [perks.localSupply, perks.industrialSupply]);
  assert.deepEqual(preview.candidates, [factory]);
  assert.deepEqual(preview.gained, []);
  assert.match(comboHint('market', preview), /Possible Local Supply/);
  assert.deepEqual(placementQuote(s, 'market', 1, preview), base);
  const hit = structuredClone(s);
  const owner = build(hit, 'market', plot, 0.99, 0.1);
  assert.equal(saleStats(hit, owner).batch, 4320n);
  assert.equal(saleStats(hit, factory).batch, 33600n);
  const miss = build(s, 'market', plot);
  assert.equal(saleStats(s, miss).batch, 3600n);
  const guaranteed = comboPreview(hit, 'factory', [-6.5, 0.5]);
  assert.deepEqual(guaranteed.possible, [perks.industrialSupply]);
  assert.equal(guaranteed.sale, 20);
});

test('incompatible villages are ignored and missing perks grant no bonuses', () => {
  const s = village();
  const id = build(s, 'coffee', [0, 0], 0, 0, 0);
  delete s.sites[id].perks;
  assert.deepEqual(reload(s).sites[id].perks, {});
  s.version = 4;
  assert.deepEqual(reload(s), newCompany(s.time));
});

test('malformed ownership cannot add another category, promote an ordinary shop, or forge a win', () => {
  const s = village();
  const id = build(s, 'news', [0.5, 0.5]);
  const shop = s.sites[id];
  shop.multiplier = 100;
  shop.perks = {
    legendary: '25',
    luckyLemon: true,
    sharedSpace: true,
    industrialSupply: true,
    corporateSponsorship: true,
    lunchRush: true,
    morningEdition: 1,
    rushHour: { until: 2000 },
    constructor: true,
  };
  assert.deepEqual(reload(s).sites[id].perks, {});
  shop.perks = { morningEdition: true };
  assert.deepEqual(reload(s).sites[id].perks, { morningEdition: true });
});

test('the isolated stacked preview shows owned, shared and timed perks through expiration', () => {
  const preview = showcase('perks');
  const { state: s } = preview;
  const id = s.rush.shop;
  assert.equal(preview.canSave(), false);
  assert.deepEqual(names(s, id), ['legendary', 'rushHour', 'lunchRush', 'industrialSupply']);
  assert.equal(upgradeQuote(s, id).cost, 1080n);
  assert.equal(saleStats(s, id).batch, 120000n);
  const until = s.sites[id].perks.rushHour.until;
  advance(s, until - 65000);
  assert.match(
    panelMarkup(s, id),
    /Perks.*Legendary.*Rush Hour.*data-rush-time>1:05.*Lunch Rush.*From Supermarket/s,
  );
  const warning = panelMarkup(s, id, null, 1, true);
  assert.equal(warning.match(/Lunch Rush/g).length, 1);
  assert.match(warning, /Pizza Shop will lose/);
  advance(s, until);
  assert.equal(saleStats(s, id).batch, 12000n);
  assert.doesNotMatch(panelMarkup(s, id), /data-rush-time/);
  assert.deepEqual(names(s, id), ['legendary', 'lunchRush', 'industrialSupply']);
});

test('the nine perks preserve the paid draw order and give every Tower Sponsorship without a draw', () => {
  assert.deepEqual(Object.keys(perks), [
    'legendary',
    'rushHour',
    'luckyLemon',
    'lemonadeRow',
    'lunchRush',
    'morningEdition',
    'localSupply',
    'industrialSupply',
    'corporateSponsorship',
  ]);
  const s = village();
  let rolls = 0;
  const sample = {
    random: () => {
      rolls++;
      return 0.99;
    },
  };
  const tower = act(s, 'build', 'tower', [0.5, 0.5], sample);
  assert.equal(rolls, 2);
  assert.deepEqual(s.sites[tower].perks, {});
  assert.deepEqual(names(s, tower), ['corporateSponsorship']);
  assert.match(panelMarkup(s, tower), /Corporate Sponsorship.*0\/6 types.*Missing Lemonade Stand.*Factory/s);
  assert.equal(combos(s).get(tower).sponsorTypes, 0);
  const other = act(s, 'build', 'tower', [5.5, 0.5], sample);
  assert.equal(rolls, 4);
  assert.equal(combos(s).get(other).sponsorTypes, 0);
  assert.equal(combos(s).get(tower).sponsorTypes, 0);
  assert.ok(act(s, 'place', 'vault', [0, 6]));
  assert.equal(combos(s).get(tower).sponsorTypes, 0);
  assert.ok(act(s, 'build', 'press', [0.5, -4.5], sample));
  assert.equal(rolls, 4);
  assert.equal(combos(s).get(tower).sponsorTypes, 1);
  assert.ok(act(s, 'build', 'press', [4.5, -4.5], sample));
  assert.equal(rolls, 6);
  assert.equal(combos(s).get(tower).sponsorTypes, 1);
  assert.equal(combos(reload(s)).get(tower).sponsorTypes, 1);
  assert.doesNotMatch(serialize(s), /corporateSponsorship|sponsorTypes/);
});

test('either Lunch Rush owner can boost a Factory and a Tower alone, without stacking or relaying the speed', () => {
  for (const [food, partner] of [
    ['pizza', 'coffee'],
    ['coffee', 'pizza'],
  ]) {
    const s = village();
    const tower = build(s, 'tower', [0.5, 0.5]);
    const factory = build(s, 'factory', [0.5, 5.5]);
    const preview = comboPreview(s, food, [-5, 2]);
    assert.ok(preview.possible.includes(perks.lunchRush));
    assert.deepEqual(new Set(preview.candidates), new Set([tower, factory]));
    assert.equal(preview.after.get(factory).speed, 1);
    const a = build(s, food, [-5, 2], 0.99, 0.01);
    const b = build(s, food, [5, 2], 0.99, 0.01);
    assert.equal(combos(s).get(a).speed, 1);
    assert.equal(saleStats(s, tower).period, 32000);
    assert.equal(saleStats(s, factory).period, 20800);
    assert.match(panelMarkup(s, a), /Lunch Rush.*Boosts 2 shops.*Nearby only/s);
    assert.ok(act(s, 'demolish', a));
    assert.equal(combos(s).get(factory).speed, 1.25);
    const plain = build(s, partner, [10, 2]);
    assert.equal(combos(s).get(b).speed, 1.25);
    assert.equal(combos(s).get(plain).speed, 1.25);
    const remote = build(s, 'tower', [15.5, 0.5]);
    assert.equal(combos(s).get(remote).speed, 1);
    assert.ok(act(s, 'demolish', b));
    for (const id of [tower, factory, plain]) assert.equal(combos(s).get(id).speed, 1);
  }
});

test('Industrial Supply discounts other shops once, adds to Morning Edition and rounds prices up', () => {
  const s = village();
  const start = s.coins;
  const market = build(s, 'market', [0, 0], 0.99, 0.99, 0.19);
  assert.equal(start - s.coins, 9000n);
  assert.deepEqual(s.sites[market].perks, { industrialSupply: true });
  assert.equal(combos(s).get(market).upgrade, 0);
  assert.equal(upgradeQuote(s, market).cost, 7200n);
  build(s, 'press', [0.5, -5.5]);
  const plot = [6.5, 0.5];
  const preview = comboPreview(s, 'news', plot);
  assert.equal(preview.construction, 10);
  assert.equal(preview.luck, 50);
  assert.match(comboHint('news', preview), /−10% build & upgrades.*Lucky Lemon nearby/);
  const offer = placementQuote(s, 'news', 1, preview);
  assert.equal(offer.price, 41n);
  assert.equal(offer.chance, 0.0675);
  s.coins = 40n;
  assert.equal(act(s, 'build', 'news', plot, { random: () => assert.fail('failed purchase drew a perk') }), false);
  s.coins = 41n;
  const news = build(s, 'news', plot, 0.99, 0.1);
  assert.equal(s.coins, 0n);
  s.coins = 100_000_000n;
  const tower = build(s, 'tower', [0.5, 5.5]);
  assert.equal(s.coins, 99_671_500n);
  assert.equal(upgradeQuote(s, tower).cost, 213750n);
  assert.equal(combos(s).get(news).upgrade, 25);
  assert.equal(upgradeQuote(s, news).cost, 29n);
  const factory = build(s, 'factory', [-5.5, 0.5], 0.99, 0.99, 0.29);
  assert.deepEqual(s.sites[factory].perks, { industrialSupply: true });
  assert.equal(combos(s).get(tower).upgrade, 25);
  assert.equal(combos(s).get(market).upgrade, 10);
  assert.equal(combos(s).get(factory).upgrade, 10);
  assert.equal(comboPreview(s, 'coffee', [-5, -5]).construction, 10);
  assert.equal(comboPreview(s, market, [15, 15]).construction, 0);
  assert.ok(act(s, 'place', market, [15, 15]));
  assert.equal(combos(s).get(news).upgrade, 15);
  assert.equal(combos(s).get(factory).upgrade, 0);
  assert.equal(combos(s).get(tower).upgrade, 25);
  assert.deepEqual(reload(s), s);
});
