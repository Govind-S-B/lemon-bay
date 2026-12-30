import { test, assert } from './fixtures.mjs';
import { panelMarkup } from '../game/panels.js';
import { legendaryChance, rollPerks, rollStream } from '../game/perks.js';
import { company } from '../game/company.js';
import { memoryStorage } from '../game/storage.js';
import {
  act,
  advance,
  comboPreview,
  newCompany,
  projectedIncome,
  shops,
  totals,
  upcoming,
} from '../game/economy.js';

test('the queue survives cancelled plots, switching UUIDs, demolition, reloading and replay', async () => {
  let now = 1000;
  const store = memoryStorage();
  const open = () => company({ store, now: () => now });
  const c = await open(),
    id = c.saves.id;
  const queue = (game, kind = 'press') => upcoming(game.state, kind, game);
  const first = queue(c),
    pizza = queue(c, 'pizza');
  assert.deepEqual(first[0].owned, { luckyLemon: true });
  const stand = c.purchase('build', 'press', [-10.5, -10.5]);
  const paid = queue(c);
  assert.deepEqual(first.slice(1), paid.slice(0, 2));
  assert.equal(c.purchase('build', 'press', [0.5, 0.5]), false);
  now += 15000;
  c.purchase('collect', stand);
  comboPreview(c.state, 'press', [-5.5, -10.5], c);
  assert.equal(c.purchase('build', 'press', [-10.5, -10.5]), false);
  assert.deepEqual(queue(c), paid);
  await c.saves.newGame('Elsewhere');
  await c.saves.load(id);
  assert.deepEqual(queue(c), paid);
  const next = c.purchase('build', 'press', [0.5, 0.5]);
  const { legendary, ...strategic } = c.state.sites[next].perks;
  assert.deepEqual(strategic, paid[0].owned);
  const purchased = structuredClone(c.state.sites[next].perks);
  c.purchase('demolish', next);
  assert.deepEqual(queue(c).slice(0, 2), paid.slice(1));
  assert.deepEqual(queue(c, 'pizza'), pizza);
  await c.flush();
  const copy = await open();
  assert.deepEqual(queue(copy), queue(c));
  const movie = await copy.saves.replay();
  assert.deepEqual(movie.step(3).sites[next].perks, purchased);
  assert.deepEqual(movie.seek(movie.duration), copy.state);
});

test('all designs preview strategic rolls only and resolve Legendary on purchase across taper boundaries', () => {
  let improvements = 0;
  for (const kind of shops)
    for (const count of [0, 9, 19, 29, 39]) {
      for (let i = 0; i < 16; i++) {
        const rules = { rollSeed: 'village-' + i, boost: i % 2 ? 1 : 10 };
        const state = newCompany(1);
        state.coins = 100000000n;
        act(state, 'build', 'press', [0.5, 0.5], rules);
        state.purchases[kind] = count;
        const rolls = upcoming(state, kind, rules);
        for (const { owned } of rolls) {
          const ordinal = state.purchases[kind];
          const actualRoll = boost => rollPerks(kind, legendaryChance(kind, ordinal, boost),
            rollStream(rules.rollSeed, kind, ordinal));
          const base = actualRoll(rules.boost);
          for (const near of [false, true]) {
            const s = structuredClone(state);
            const plot =
              kind === 'pizza' || kind === 'coffee' || kind === 'market'
                ? [near ? 6 : 18, 0]
                : [near ? 6.5 : 18.5, 0.5];
            const preview = comboPreview(s, kind, plot, rules);
            const id = act(s, 'build', kind, plot, rules);
            const expected = near ? actualRoll(rules.boost * 1.5) : base;
            if (near && expected.legendary !== base.legendary) improvements++;
            assert.deepEqual(s.sites[id].perks, expected);
            assert.equal(owned.legendary, undefined);
            assert.deepEqual(preview.rolled, owned);
            assert.equal(projectedIncome(s, kind, preview, s.sites[id]).rate, totals(s).rate);
            delete s.sites[id].perks.legendary;
            assert.deepEqual(s.sites[id].perks, owned);
            assert.equal(preview.rate, totals(s).rate);
          }
          state.purchases[kind]++;
        }
      }
    }
  assert.ok(improvements > 0);
});

test('projected village rate follows indirect effects, full tills and large balances', () => {
  const s = newCompany(1);
  s.coins = 1000000n;
  const rules = { rollSeed: 'block' };
  const tower = act(s, 'build', 'tower', [0.5, 0.5], rules);
  const stand = act(s, 'build', 'press', [-7.5, 0.5], rules);
  const pizza = act(s, 'build', 'pizza', [16, 0], rules);
  const target = [6, 0];
  const link = comboPreview(s, pizza, target, rules);
  assert.ok(link.rateDelta > 0);
  assert.deepEqual(link.siteDeltas, new Map([[tower, 2233.55], [stand, 1 / 3], [pizza, 5.75]]));
  assert.equal(projectedIncome(s, pizza, link).rate, link.rate);
  advance(s, 15001);
  const expected = projectedIncome(s, pizza, link);
  assert.ok(expected.rate < link.rate);
  assert.deepEqual(expected.siteDeltas, new Map([[tower, 2233.55], [pizza, 5.75]]));
  act(s, 'place', pizza, target);
  assert.equal(totals(s).rate, expected.rate);
  s.sites.vault.level = 2000;
  s.sites[tower].level = 1900;
  const reverse = comboPreview(s, pizza, [16, 0], rules);
  assert.ok(reverse.tenths < 0n);
  assert.ok(reverse.siteDeltas.get(tower) < 0n);
  assert.equal(typeof reverse.siteDeltas.get(tower), 'bigint');
  assert.equal(typeof reverse.rate, 'bigint');
  act(s, 'place', pizza, [16, 0]);
  assert.equal(reverse.rate, totals(s).rate);
});

test('the shop and both income previews conceal a Legendary, including Lucky Lemon tier changes', () => {
  for (const [rollSeed, far, near] of [['test-33', undefined, 10], ['test-170', 10, 25], ['test-2120', 100, 100]]) {
    const rules = { rollSeed };
    const state = newCompany(1);
    state.coins = 1000n;
    act(state, 'build', 'press', [0.5, 0.5], rules);
    const shop = panelMarkup(state, 'shop', null, 1, false, rules);
    assert.doesNotMatch(shop, /legendary|perk-multiplier|near Lucky Lemon/i);
    for (const [plot, expected] of [[[14.5, 0.5], far], [[5.5, 0.5], near]]) {
      const s = structuredClone(state);
      const preview = comboPreview(s, 'press', plot, rules);
      assert.equal(preview.rate, 2 / 3);
      assert.equal(preview.siteDeltas.get('press'), 1 / 3);
      const id = act(s, 'build', 'press', plot, rules);
      assert.equal(s.sites[id].perks.legendary, expected);
      const destination = [plot[0] === 5.5 ? 14.5 : 5.5, 0.5];
      const move = comboPreview(s, id, destination, rules);
      assert.equal(move.rate, (1 + (expected ?? 1)) / 3);
      assert.equal(move.rateDelta, 0);
      assert.ok(act(s, 'place', id, destination));
      assert.equal(s.sites[id].perks.legendary, expected);
    }
  }
});
