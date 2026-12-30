import { test, assert, mapThree } from './fixtures.mjs';
import {
  act,
  advance,
  combos,
  comboPreview,
  investment,
  EARLY_LIMIT,
  newCompany,
  placementQuote,
  production,
  restore,
  saleStats,
  serialize,
  timeToSale,
  totals,
  upgradeQuote,
} from '../game/economy.js';
import { panelMarkup } from '../game/panels.js';
import { placementLabels, rowHint, comboHint, comboNotice, comboPins, inspectionMarkup } from '../game/combo-ui.js';
import { showcase } from '../atelier/showcase.js';

function village() {
  const state = newCompany(0);
  state.sites.vault.level = 8;
  state.coins = 1_000_000_000n;
  return state;
}
function build(state, kind, ...plot) {
  const id = act(state, 'build', kind, plot, { random: () => 0.12 });
  assert.ok(id, kind + ' at ' + plot);
  return id;
}

test('five tiles between edges includes tangent corners, excludes the sixth tile and ignores unrelated shops', () => {
  const s = village();
  const a = build(s, 'pizza', 0, 0);
  const b = build(s, 'coffee', 10, 0);
  const c = build(s, 'pizza', -4, 0);
  const d = build(s, 'news', 0.5, -4.5);
  assert.equal(comboPreview(s, 'vault', [8, 8]), null);
  for (const [plot, expected] of [
    [[9, 0], true],
    [[10, 0], false],
    [[7, 8], true],
    [[8, 8], false],
    [[4, 0], true],
  ]) {
    const before = structuredClone(s);
    const preview = comboPreview(s, b, plot);
    assert.deepEqual(s, before);
    assert.equal(preview.active, expected);
    assert.ok(act(s, 'place', b, plot));
    for (const id of [a, b]) assert.equal(combos(s).get(id).active, expected);
    assert.equal(combos(s).get(d).active, false);
    assert.equal(combos(s).get(c).active, plot[0] === 4);
  }
  assert.equal(saleStats(s, b).period, 9600);
  assert.equal(combos(s).get(b).partners.length, 2);
  assert.deepEqual(comboPreview(s, a).lost, []);
  act(s, 'demolish', a);
  assert.equal(saleStats(s, b).period, 9600);
  act(s, 'demolish', c);
  assert.equal(saleStats(s, b).period, 12000);
});

test('each trade earns its first sale on the correct millisecond, with unchanged capacity', () => {
  const pairs = [
    ['pizza', [0, 0], 6400, 'coffee', [9, 0], 9600],
    ['news', [0.5, 0.5], 5000, 'tower', [9.5, 0.5], 40000],
    ['factory', [0.5, 0.5], 26000, 'market', [10, 0], 18000],
  ];
  for (const [kind, plot, ms, partner, lot, partnerMs] of pairs) {
    const s = village();
    const a = build(s, kind, ...plot);
    const b = build(s, partner, ...lot);
    for (const [id, period] of [
      [a, ms],
      [b, partnerMs],
    ]) {
      const base = production(s.sites[id].kind);
      assert.equal(saleStats(s, id).capacity, base.capacity);
      const boosted = structuredClone(s);
      advance(boosted, period - 1);
      assert.equal(boosted.sites[id].till, 0n);
      advance(boosted, period);
      assert.equal(
        boosted.sites[id].till,
        kind === 'factory'
          ? (base.batch * 6n) / 5n
          : kind === 'news'
            ? (base.batch * 131n + 50n) / 100n
            : base.batch,
      );
      const solo = structuredClone(s);
      act(solo, 'demolish', id === a ? b : a);
      advance(solo, base.period - 1);
      assert.equal(solo.sites[id].till, 0n);
      advance(solo, base.period);
      assert.equal(solo.sites[id].till, base.batch);
    }
  }
});

test('map labels distinguish speed, payouts, discounts, purchase odds and attached perks', () => {
  const demo = showcase('combos');
  const labels = (id, plot, game = demo) => {
    const combo = comboPreview(game.state, id, plot, game);
    return placementLabels(game.state, { id, combo });
  };
  const text = (tags, id) => tags.get(id).map(item => item.text);
  assert.deepEqual(text(labels('press', [-5.5, -6.5]), 'press'), ['Legendary 5% → 7.5%', 'Build $10 → $9']);
  assert.deepEqual(text(labels('news-7', [-15.5, -13.5]), 'news-7'), ['Upgrade discount 25% → 15%']);
  assert.deepEqual(text(labels('press-2', [-5.5, -7.5]), 'press-1'), ['2s → 3s']);
  assert.deepEqual(text(labels('coffee-5', [-6, -7]), 'pizza-4'), ['6.4s → 8s']);
  const supply = labels('market-9', [-6, -7]);
  assert.deepEqual(text(supply, 'factory-8'), ['Per sale $33,600 → $28,000', 'Upgrade discount 10% → 0%']);
  const edition = labels('news-7', [-2.5, -13.5]);
  assert.deepEqual(text(edition, 'tower-6'), ['Per sale $288,200 → $220,000', 'Upgrade discount 15% → 0%']);
  const stacked = labels('coffee-4', [-8, -8], showcase('perks'));
  assert.deepEqual(text(stacked, 'coffee-4'), ['Legendary 25×', 'Rush Hour 10×']);
});

test('three ordinary stands still need a Lemonade Row owner', () => {
  const s = village();
  for (const x of [-7.5, 0.5, 8.5]) act(s, 'build', 'press', [x, 0.5], { random: () => 0.99 });
  const id = 'press-3';
  const combo = comboPreview(s, id, [7.5, 0.5]);
  assert.equal(rowHint({ id, combo, kind: 'press' }), 'One stand needs Lemonade Row');
  assert.equal(combo.speed, 1);
});

test('a row boosts both ends, detects a third stand from either end, and never stacks', () => {
  const s = village();
  const a = build(s, 'press', -7.5, 0.5);
  const b = build(s, 'press', 0.5, 0.5);
  const before = combos(s);
  const preview = comboPreview(s, 'press', [8.5, 0.5]);
  assert.equal(preview.active, true);
  assert.deepEqual(new Set(preview.gained), new Set([a, b, 'press']));
  assert.equal(combos(s), before);
  assert.equal(before.get(a).speed, 1);
  assert.equal(before.get(b).active, false);
  const c = build(s, 'press', 8.5, 0.5);
  assert.deepEqual(new Set(combos(s).get(a).partners), new Set([b, c]));
  assert.deepEqual(comboPreview(s, b).lost, [a, c]);
  advance(s, 1999);
  assert.equal(totals(s).ready, 0n);
  advance(s, 2000);
  assert.equal(totals(s).ready, 3n);
  const d = build(s, 'press', 0.5, 3.5);
  for (const id of [a, b, c, d]) assert.equal(saleStats(s, id).period, 2000);
  assert.deepEqual(comboPreview(s, b).lost, []);
  act(s, 'demolish', b);
  assert.equal(saleStats(s, d).period, 2000);
  const move = comboPreview(s, d, [16.5, 16.5]);
  assert.deepEqual(move.lost, [a, c, d]);
  assert.ok(act(s, 'place', d, [16.5, 16.5]));
  assert.equal(totals(s).rate, 1);
  assert.ok(act(s, 'place', d, [0.5, 3.5]));
  assert.equal(totals(s).rate, 1.5);
});

test('switching partners mid-cycle changes only future work and reports the shop left behind', () => {
  const s = village();
  const a = build(s, 'pizza', -10, 0);
  const b = build(s, 'pizza', 10, 0);
  const c = build(s, 'coffee', -5, 0);
  advance(s, 3200);
  const link = comboPreview(s, c, [5, 0]);
  assert.deepEqual(link.lost, [a]);
  assert.deepEqual(link.gained, [b]);
  assert.equal(timeToSale(s, a), 3200);
  assert.equal(timeToSale(s, b), 4800);
  assert.equal(act(s, 'place', c, [10, 0]), false);
  assert.equal(timeToSale(s, a), 3200);
  assert.ok(act(s, 'place', c, [5, 0]));
  assert.equal(timeToSale(s, a), 4000);
  assert.equal(timeToSale(s, b), 3840);
  advance(s, 7040);
  assert.equal(s.sites[b].till, 64n);
  assert.equal(s.sites[a].till, 0n);
  advance(s, 7200);
  assert.equal(s.sites[a].till, 64n);
  assert.equal(timeToSale(s, c), 2400);
  act(s, 'invest', c, 5);
  assert.equal(timeToSale(s, c), 2160);
  advance(s, 9360);
  assert.equal(s.sites[c].till, production('coffee', 6).batch);
});

test('boosted offline earnings equal many short ticks, full shops stop, and partial work survives reload', () => {
  const s = village();
  const a = build(s, 'pizza', 0, 0);
  const b = build(s, 'coffee', 5, 0);
  act(s, 'hire', b);
  const start = s.coins;
  advance(s, 1);
  assert.equal(s.sites[a].elapsed, 1.25);
  const saved = serialize(s);
  assert.deepEqual(restore(saved, 1), s);
  const end = 9600 * 100 + 3;
  for (let now = 18; now < end; now += 117) advance(s, now);
  advance(s, end);
  assert.deepEqual(restore(saved, end), s);
  assert.equal(s.coins - start, 48000n);
  assert.equal(s.sites[a].elapsed, 0);
  assert.equal(s.sites[a].till, 320n);
  assert.equal(totals(s).bankedRate, 50);
  assert.equal(totals(s).rate, 50);
  assert.equal(act(s, 'collect', a), 320n);
  assert.equal(totals(s).rate, 60);
  assert.ok(act(s, 'toggle', b));
  advance(s, end + 9600);
  assert.equal(s.sites[b].till, 480n);
  assert.equal(totals(s).bankedRate, 0);
  assert.equal(timeToSale(s, a), 3200);
});

test('saved names stay escaped, and the actual and next-level sale intervals reflect combo perk', () => {
  const s = village();
  const id = build(s, 'coffee', 0, 0);
  assert.match(panelMarkup(s, id), /Pizza Shop within 5 tiles/);
  const pizza = build(s, 'pizza', 4, 0);
  s.sites[pizza].name = 'A & <B>';
  const html = panelMarkup(s, id, null, 5);
  assert.match(html, /Lunch Rush.*With A &amp; &lt;B&gt;/s);
  assert.match(html, /12s → 9.6s/);
  assert.match(html, /Level 6.*8.64s/s);
  assert.match(panelMarkup(s, id, null, 1, true), /lose the \+25% speed bonus/);
  assert.match(panelMarkup(s, 'vault'), /Lunch Rush \+25%/);

  const demo = showcase('combos');
  assert.equal(demo.canSave(), false);
  assert.equal(combos(demo.state).size, 9);
  const active = [...combos(demo.state).values()].flatMap((link) =>
    link.groups.filter((g) => g.active).map((g) => g.recipe.key),
  );
  assert.equal(new Set(active).size, 7);
});

test('previews match committed layouts across multiple groups and leave the live network untouched', () => {
  const s = village();
  for (const x of [-15.5, -7.5, 0.5, 7.5, 11.5]) build(s, 'press', x, 0.5);
  for (const x of [-14, 3, 16]) build(s, 'pizza', x, 10);
  for (const x of [-9, 9]) build(s, 'coffee', x, 10);
  const layout = structuredClone(combos(s));
  // A perk can remain active while a recipe on the same site is lost.
  const active = (state) =>
    [...combos(state)]
      .filter(([, link]) => link.groups.some((g) => !g.recipe.source && g.active))
      .map(([id]) => id);
  const before = active(s);
  for (const [id, point] of [
    ['press-2', [-7.5, -12.5]],
    ['press-3', [14.5, -3.5]],
    ['press-1', null],
    ['press', [3.5, -4.5]],
    ['coffee-9', [5, 4]],
    ['pizza-7', [-4, 10]],
    ['coffee-10', null],
    ['pizza', [14, 6]],
    ['news', [2.5, -11.5]],
  ]) {
    const preview = comboPreview(s, id, point);
    const committed = structuredClone(s);
    const op = !point ? 'demolish' : s.sites[id] ? 'place' : 'build';
    const result = act(committed, op, id, point, { random: () => 0.99 });
    assert.ok(result, id);
    const key = op === 'build' ? result : id;
    const after = active(committed);
    if (point) {
      assert.equal(preview.active, combos(committed).get(key).active);
      assert.equal(preview.speed, combos(committed).get(key).speed);
      assert.deepEqual(new Set(preview.partners), new Set(combos(committed).get(key).partners));
    }
    assert.deepEqual(
      new Set(preview.lost),
      new Set(before.filter((k) => !after.includes(k) && (point || k !== id))),
    );
    assert.deepEqual(
      new Set(preview.gained.map((k) => (k === id ? key : k))),
      new Set(after.filter((k) => !before.includes(k))),
    );
    assert.deepEqual(combos(s), layout);
  }
});

test('one building can earn two benefits and lose either without losing the other', () => {
  const s = village();
  const pizza = build(s, 'pizza', -6, 0);
  const coffee = build(s, 'coffee', 0, 0);
  const market = build(s, 'market', 6, 0);
  const factory = build(s, 'factory', 12.5, 0.5);
  const active = (id) =>
    combos(s)
      .get(id)
      .groups.filter((g) => g.active)
      .map((g) => g.recipe.name);
  assert.deepEqual(active(coffee), ['Lunch Rush', 'Industrial Supply']);
  assert.deepEqual(active(market), ['Local Supply', 'Industrial Supply']);
  assert.equal(saleStats(s, coffee).period, 9600);
  assert.equal(saleStats(s, market).batch, 4320n);
  assert.equal(upgradeQuote(s, coffee).cost, 1080n);
  assert.equal(upgradeQuote(s, market).cost, 6480n);
  const preview = comboPreview(s, coffee, [-12, 0]);
  assert.deepEqual(new Set(preview.lost), new Set([coffee]));
  assert.equal(preview.changes.length, 1);
  assert.equal(preview.changes[0].recipe.name, 'Industrial Supply');
  assert.equal(preview.speed, 1.25);
  assert.equal(preview.upgrade, 0);
  assert.ok(act(s, 'place', coffee, [-12, 0]));
  assert.deepEqual(active(coffee), ['Lunch Rush']);
  assert.deepEqual(active(market), ['Local Supply', 'Industrial Supply']);
  assert.equal(upgradeQuote(s, market).cost, 6480n);
  assert.ok(act(s, 'place', coffee, [0, 0]));
  const warning = panelMarkup(s, coffee, null, 1, true);
  assert.match(warning, /Lunch Rush.*Pizza Shop/s);
  assert.doesNotMatch(warning, /Industrial Supply/);
  assert.match(warning, /data-do="move" data-id="coffee-2".*Move instead/s);
  assert.doesNotMatch(warning, /Local Supply/);
  assert.ok(act(s, 'demolish', coffee));
  assert.deepEqual(active(pizza), []);
  assert.deepEqual(active(factory), ['Local Supply', 'Industrial Supply']);
});

test('a discount is charged as quoted for one or five levels and stops at the cap', () => {
  const s = village();
  const news = build(s, 'news', 0.5, 0.5);
  const tower = build(s, 'tower', 8.5, 0.5);
  assert.equal(upgradeQuote(s, news).cost, 33n);
  assert.equal(upgradeQuote(s, tower).cost, 242250n);
  for (const id of [news, tower]) {
    for (const level of [1, 7, EARLY_LIMIT - 2]) {
      const bulk = structuredClone(s);
      bulk.sites[id].level = level;
      const single = structuredClone(bulk);
      const { cost, levels } = upgradeQuote(bulk, id, 5);
      assert.equal(levels, Math.min(5, EARLY_LIMIT - level));
      assert.match(panelMarkup(bulk, id, null, 5), new RegExp('data-do="invest"[^>]*data-price="' + cost + '"'));
      bulk.coins = cost - 1n;
      assert.equal(act(bulk, 'invest', id, 5), false);
      bulk.coins = single.coins = cost;
      assert.ok(act(bulk, 'invest', id, 5));
      assert.equal(bulk.coins, 0n);
      for (let i = 0; i < levels; i++) assert.ok(act(single, 'invest', id, 1));
      assert.deepEqual(single, bulk);
    }
  }
  act(s, 'place', tower, [18.5, 18.5]);
  assert.deepEqual(upgradeQuote(s, news), { ...investment('news', 1), limit: EARLY_LIMIT });
  assert.deepEqual(upgradeQuote(s, tower, 5), { ...investment('tower', 1, 5), limit: EARLY_LIMIT });
});

test('sales pay more during live and offline work, cap at capacity and never revalue stored cash', () => {
  const s = village();
  const market = build(s, 'market', 0, 0);
  const factory = build(s, 'factory', 6.5, 0.5);
  act(s, 'hire', factory);
  const balance = s.coins;
  advance(s, 18000);
  assert.equal(s.sites[market].till, 4320n);
  const away = restore(serialize(s), 260000);
  for (let t = 19000; t <= 260000; t += 1000) advance(s, t);
  assert.deepEqual(away, s);
  assert.equal(s.coins - balance, 336000n);
  assert.equal(s.sites[market].till, 14400n);
  assert.equal(act(s, 'collect', market), 14400n);
  advance(s, 278000);
  act(s, 'demolish', factory);
  assert.equal(s.sites[market].till, 4320n);
  advance(s, 296000);
  assert.equal(s.sites[market].till, 7920n);
});

test('Lucky Lemon belongs to one stand and only affects a new paid shop inside five tiles', () => {
  const s = village();
  const first = build(s, 'press', 0.5, 0.5);
  const other = build(s, 'press', -13.5, 0.5);
  assert.deepEqual(s.sites[first].perks, { luckyLemon: true });
  assert.deepEqual(s.sites[other].perks, { lemonadeRow: true });
  const odds = (state, plot) => placementQuote(state, 'pizza', 1, comboPreview(state, 'pizza', plot)).chance;
  assert.equal(odds(s, [9, 0]), 0.06);
  assert.equal(odds(s, [10, 0]), 0.04);
  assert.equal(odds(s, [-14, 6]), 0.04);
  const normal = act(s, 'build', 'pizza', [10, 0], { random: () => 0.05 });
  const lucky = act(s, 'build', 'pizza', [0, 9], { random: () => 0.05 });
  assert.equal(s.sites[normal].perks.legendary, undefined);
  assert.equal(s.sites[lucky].perks.legendary, 10);
  assert.equal(comboPreview(s, normal, [5, 0]).luck, 0);
  act(s, 'place', normal, [5, 0]);
  assert.equal(s.sites[normal].perks.legendary, undefined);
  act(s, 'place', first, [14.5, 10.5]);
  assert.equal(odds(s, [0, -5]), 0.04);
  assert.equal(odds(s, [15, 5]), 0.06);
  assert.match(panelMarkup(s, first, null, 1, true), /Lucky Lemon.*legendary odds/s);
  assert.doesNotMatch(panelMarkup(s, other, null, 1, true), /Lucky Lemon/);
  const saved = restore(serialize(s), s.time);
  assert.deepEqual(saved, s);
  act(saved, 'demolish', first);
  const after = restore(serialize(saved), saved.time);
  assert.equal(odds(after, [15, 5]), 0.04);
  assert.equal(odds(after, [-14, 6]), 0.04);
  assert.equal(after.sites[lucky].perks.legendary, 10);
  assert.equal(after.sites[normal].perks.legendary, undefined);
  act(after, 'demolish', other);
  const fresh = build(after, 'press', 0.5, 0.5);
  assert.deepEqual(after.sites[fresh].perks, { luckyLemon: true });
});

test('saved starter perks cannot be duplicated or assigned to the wrong design', () => {
  const s = village();
  const a = build(s, 'press', 0.5, 0.5);
  const b = build(s, 'press', 4.5, 0.5);
  const c = build(s, 'factory', 10.5, 0.5);
  s.sites[b].perks.luckyLemon = true;
  s.sites[c].perks.luckyLemon = true;
  const loaded = restore(serialize(s), 0);
  assert.deepEqual(loaded.sites[a].perks, { luckyLemon: true });
  assert.deepEqual(loaded.sites[b].perks, { lemonadeRow: true });
  assert.deepEqual(loaded.sites[c].perks, { localSupply: true, industrialSupply: true });
});

test('the radius is opt-in during placement, visible on inspection and gone on exit', async () => {
  const hooks = mapThree();
  const T = await import('three');
  const { placementLayer } = await import('../game/placement.js');
  hooks.deregister();
  const group = new T.Group();
  const show = placementLayer(group);
  const [field, tile] = group.children;
  const { reach, inspecting } = field.material.uniforms;
  const plot = { kind: 'coffee', plot: [2, 2] };
  show(plot);
  assert.equal(field.visible, true);
  assert.equal(tile.visible, true);
  assert.equal(reach.value, 0);
  show({ ...plot, showRange: true });
  assert.equal(reach.value, 5);
  show({ ...plot, showRange: true }, 'Blocked');
  assert.equal(reach.value, 0);
  show({ ...plot, inspect: true });
  assert.equal(inspecting.value, true);
  assert.equal(reach.value, 5);
  assert.equal(tile.visible, false);
  show(null);
  assert.equal(reach.value, 0);
  assert.equal(field.visible, false);
  show({ kind: 'vault', plot: [2, 2], showRange: true });
  assert.equal(reach.value, 0);
});

test('inspection shows the right effect, target and live before-and-after values for each type', () => {
  const { state } = showcase('combos');
  const inspect = (id, index) => {
    const combo = combos(state).get(id);
    return inspectionMarkup(state, { id, combo, group: combo.groups[index] });
  };
  assert.match(inspect('press-1', 0), /5% → 7.5%/);
  assert.match(inspect('press-1', 1), /3s → 2s/);
  assert.match(inspect('market-9', 0), /\$3,600 → \$4,320/);
  assert.match(inspect('coffee-5', 1), /\$1,200 → \$1,080/);
  assert.match(inspect('coffee-5', 0), /12s → 9.6s/);
  assert.equal(combos(state).get('press-1').groups[1].anchor, 'press-2');

  state.sites['press-1'].name = 'A & <B>';
  assert.match(inspect('press-1', 0), /A &amp; &lt;B&gt;/);
  assert.match(panelMarkup(state, 'press-3', null, 1, true), /A &amp; &lt;B&gt;/);
});

test('one tap target per roof with an offset tile for each distinct benefit, including placement', (t) => {
  const previous = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      dataset: {},
      setAttribute(k, v) {
        this[k] = v;
      },
      remove() {},
    }),
  };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  const s = village(),
    first = build(s, 'press', -7.5, 0.5);
  build(s, 'press', 0.5, 0.5);
  const pins = new Map();
  const layer = { append: (pin) => pins.set(pin.dataset.id, pin) };
  const markers = comboPins(layer, s);
  markers.update(null);
  assert.equal(pins.size, 1);
  assert.match(pins.get(first).innerHTML, /perk-luck/);
  assert.doesNotMatch(pins.get(first).innerHTML, /%/);
  const plot = [-3.5, 4.5];
  const combo = comboPreview(s, 'press', plot);
  assert.match(comboHint('press', combo), /Lemonade Row.*Lucky Lemon/);
  markers.update({ id: 'press', combo });
  assert.equal(pins.get(first).disabled, true);
  assert.match(pins.get(first).innerHTML, /perk-luck.*perk-speed/);
  // The release compiler renames private CSS variables in the stylesheet.
  assert.doesNotMatch(pins.get(first).innerHTML, /style="--/);
  build(s, 'press', ...plot);
  markers.update(null);
  assert.equal(pins.size, 3);
  assert.equal(pins.get(first).disabled, false);
  assert.equal(pins.get(first).dataset.do, 'inspect');
  assert.match(pins.get(first)['aria-label'], /Lucky Lemon.*Lemonade Row/);
  assert.doesNotMatch(pins.get(first).innerHTML, /%/);
  comboPins(layer, s, true).update(null);
  assert.match(pins.get(first).innerHTML, /\+50%.*\+50%/);

  // A stand outside the moving shop's reach still gains or loses income
  // when its Tower sees a second type.
  const district = village();
  const tower = build(district, 'tower', 0.5, 0.5);
  const remote = build(district, 'press', -8.5, 0.5);
  const factory = build(district, 'factory', 15.5, 0.5);
  const numbers = comboPins(layer, district, true);
  numbers.update(null);
  assert.match(pins.get(tower).innerHTML, /perk-sponsorship.*1\.31×/);
  assert.match(pins.get(remote)['aria-label'], /Corporate Sponsorship 1\.31×/);
  const inside = [9.5, 0.5];
  numbers.update({ id: factory, combo: comboPreview(district, factory, inside) });
  assert.equal(pins.get(remote).className, 'active');
  assert.match(pins.get(remote)['aria-label'], /Corporate Sponsorship 1\.72×/);
  assert.ok(act(district, 'place', factory, inside));
  numbers.update({ id: factory, combo: comboPreview(district, factory, [15.5, 0.5]) });
  assert.equal(pins.get(remote).innerHTML, 'At risk');
});

test('moving the Factory into the 14×14 district completes both Towers and raises all fourteen payouts', () => {
  const s = village();
  // This buildable district is the six-type example from the balance study.
  // Hold every random roll at a miss to isolate the guaranteed bonus.
  const sites = [
    ['market', -5, -5],
    ['news', -1.5, -5.5],
    ['news', 1.5, -5.5],
    ['pizza', 5, -5],
    ['tower', 0.5, -1.5],
    ['tower', -4.5, -0.5],
    ['coffee', 5, -1],
    ['press', -0.5, 2.5],
    ['press', 2.5, 2.5],
    ['press', 5.5, 2.5],
    ['factory', 15.5, 4.5],
    ['news', -0.5, 5.5],
    ['press', 2.5, 5.5],
    ['press', 5.5, 5.5],
  ];
  const ids = sites.map(([kind, x, z]) => act(s, 'build', kind, [x, z], { random: () => 0.99 }));
  assert.ok(ids.every(Boolean));
  const tower = ids[4],
    factory = ids[10];
  const before = serialize(s);
  const base = totals(s).rate;
  const old = combos(s);
  assert.equal(old.get(tower).sponsorTypes, 5);
  assert.match(panelMarkup(s, tower), /5\/6 types · Missing Factory/);
  assert.equal(old.get(factory).sponsorTypes, 0);
  const plot = [-4.5, 4.5];
  const move = comboPreview(s, factory, plot);
  assert.equal(move.sponsorTypes, 6);
  assert.deepEqual(move.gained, ids);
  assert.deepEqual(move.lost, []);
  assert.match(comboHint('factory', move), /Village \+\$17,825\.5\/s.*14 shops.*5\.05×/);
  assert.match(comboNotice(move), /Village \+\$17,825\.5\/s.*Stronger for 14 shops/);
  assert.equal(serialize(s), before);
  assert.equal(combos(s), old);
  assert.ok(act(s, 'place', factory, plot));
  assert.deepEqual(combos(s), move.after);
  assert.ok(Math.abs(totals(s).rate - base - move.rateDelta) < 1e-8);
  for (const link of combos(s).values()) assert.equal(link.sponsorTypes, 6);
  assert.equal(saleStats(s, tower).batch, 1111861n);
  assert.equal(saleStats(s, factory).batch, 141510n);
  assert.match(panelMarkup(s, factory, null, 1, true), /Corporate Sponsorship.*5\.05× → 3\.86×/s);
  const link = combos(s).get(tower);
  const group = link.groups.find((g) => g.recipe.effect === 'sponsorship');
  const inspection = inspectionMarkup(s, { id: tower, group, combo: link });
  assert.match(inspection, /6\/6 types.*1\.31×.*strongest Tower/s);
  const reverse = comboPreview(s, factory, [15.5, 4.5]);
  assert.equal(reverse.rateDelta, -move.rateDelta);
  assert.deepEqual(reverse.lost, ids);
  assert.match(comboHint('factory', reverse), /Village −\$17,825\.5\/s.*14 shops/);
  assert.ok(act(s, 'place', factory, [15.5, 4.5]));
  assert.equal(serialize(s), before);
});

test('a shop takes only its best nearby Tower offer and falls back cleanly when a provider loses a type', () => {
  const s = village();
  const plain = (kind, plot) => act(s, 'build', kind, plot, { random: () => 0.99 });
  const a = plain('tower', [-7.5, 0.5]),
    b = plain('tower', [7.5, 0.5]);
  const middle = plain('pizza', [0, 0]);
  const left = plain('news', [-15.5, 0.5]);
  const right = plain('market', [16, 0]);
  assert.ok([a, b, middle, left, right].every(Boolean));
  assert.equal(combos(s).get(middle).sponsorTypes, 2);
  assert.equal(saleStats(s, middle).batch, 110n);
  assert.deepEqual(comboPreview(s, left).lost, [a]);
  assert.deepEqual(comboPreview(s, a).lost, [left]);
  const third = plain('factory', [-7.5, 9.5]);
  assert.ok(third);
  assert.equal(combos(s).get(a).sponsorTypes, 3);
  assert.equal(combos(s).get(b).sponsorTypes, 2);
  assert.equal(combos(s).get(middle).sponsorTypes, 3);
  assert.equal(saleStats(s, middle).batch, 144n);
  assert.equal(combos(s).get(right).sponsorTypes, 2);
  assert.deepEqual(new Set(comboPreview(s, a).lost), new Set([left, middle, third]));
  s.sites[a].name = 'A & <B>';
  assert.match(panelMarkup(s, middle), /From A &amp; &lt;B&gt; · 3\/6 types/);
  assert.ok(act(s, 'demolish', a));
  assert.equal(saleStats(s, middle).batch, 110n);
  assert.equal(combos(s).get(left).sponsorTypes, 0);
  assert.equal(combos(s).get(third).sponsorTypes, 0);
  assert.match(panelMarkup(s, middle), /From Corporate Tower 2 · 2\/6 types/);
});

test('Sponsorship stacks with Local Supply before rounding, leaves till capacity unchanged and banks full staffed sales', () => {
  const s = village();
  const tower = build(s, 'tower', 0.5, 0.5);
  const factory = build(s, 'factory', 5.5, 0.5);
  build(s, 'pizza', 0, 6);
  build(s, 'coffee', 5, 6);
  build(s, 'news', -3.5, 0.5);
  build(s, 'press', -3.5, 3.5);
  const market = build(s, 'market', 0, -5);
  assert.equal(combos(s).get(factory).sponsorTypes, 6);
  const sale = saleStats(s, factory);
  // Rounding the sponsored sale first would produce $169,812.
  assert.equal(sale.batch, 169811n);
  assert.equal(sale.capacity, 112000n);
  assert.equal(sale.period, 20800);
  assert.match(
    panelMarkup(s, market),
    /Local Supply.*\$18,194 → \$21,833.*Corporate Sponsorship.*\$4,320 → \$21,833/s,
  );
  assert.ok(act(s, 'hire', factory));
  const start = s.coins;
  const saved = serialize(s);
  advance(s, 20799);
  assert.equal(s.coins, start);
  advance(s, 20800);
  assert.equal(s.coins - start, sale.batch);
  assert.equal(s.sites[market].till, 14400n);
  advance(s, 32000);
  assert.equal(s.sites[tower].till, 660000n);
  assert.deepEqual(restore(saved, 32000), s);
});

test('large placement gains use signed rates and ignore currently full shops', () => {
  const s = village();
  s.sites.vault.level = 140;
  const tower = build(s, 'tower', 0.5, 0.5);
  s.sites[tower].level = 160;
  const press = build(s, 'press', 15.5, 0.5);
  const move = comboPreview(s, press, [9.5, 0.5]);
  assert.equal(typeof move.rateDelta, 'bigint');
  assert.ok(move.rateDelta > 0n);
  assert.match(comboHint('press', move), /Village \+\$.*\/s/);
  assert.ok(act(s, 'place', press, [9.5, 0.5]));
  const reverse = comboPreview(s, press, [10.5, 0.5]);
  assert.equal(reverse.rateDelta, -move.rateDelta);
  assert.match(comboHint('press', reverse), /Village −\$.*\/s/);
  s.sites[tower].till = saleStats(s, tower).capacity;
  assert.equal(comboPreview(s, press, [10.5, 0.5]).rateDelta, 0);
});
