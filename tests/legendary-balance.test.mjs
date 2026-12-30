import { test, assert } from './fixtures.mjs';
import {
  act, catalog, comboPreview, legendaryTiers, LIMIT, newCompany, placementQuote, shops, townLot,
} from '../game/economy.js';

const topShare = legendaryTiers.find((tier) => tier.multiplier === 100).percent / 100;

// Calculate the distribution exactly. Each placement has its own probability,
// and no outcome can change the odds of the next shop in a fixed layout.
function layout() {
  const state = newCompany(0);
  state.sites.vault.level = 8;
  state.coins = 1_000_000_000_000n;
  const mass = [1, 0, 0, 0];
  let mean = 0, count = 0, noTop = 1;
  function build(kind, plot) {
    const p = placementQuote(state, kind, 1, comboPreview(state, kind, plot)).chance;
    assert.ok(act(state, 'build', kind, plot, { random: () => 0.99 }));
    for (let i = 3; i >= 0; i--) mass[i] = mass[i] * (1 - p) + (mass[i - 1] ?? 0) * p;
    noTop *= 1 - p * topShare;
    mean += p;
    count++;
  }
  function stats() {
    const rounded = (n) => Math.round(n * 100000) / 100000;
    return {
      count,
      mean: rounded(mean),
      oneToThree: rounded(mass[1] + mass[2] + mass[3]),
      any100: rounded(1 - noTop),
    };
  }
  return { state, build, stats };
}

test('cycling the catalogue on suggested plots yields about two legendaries in a mixed village', () => {
  const mixed = layout();
  let misses = 0, first;
  for (let i = 0; misses < shops.length; i++) {
    const kind = shops[i % shops.length];
    const plot = townLot(mixed.state, kind);
    if (plot) {
      mixed.build(kind, plot);
      misses = 0;
    } else {
      first ??= mixed.stats();
      misses++;
    }
  }
  assert.deepEqual(first, { count: 66, mean: 1.914, oneToThree: 0.73533, any100: 0.01896 });
  assert.deepEqual(mixed.stats(), { count: 98, mean: 2.569, oneToThree: 0.67184, any100: 0.02537 });
  const stands = layout();
  for (let i = 0; i < first.count; i++) stands.build('press', townLot(stands.state, 'press'));
  assert.deepEqual(stands.stats(), { count: 66, mean: 1.12813, oneToThree: 0.65913, any100: 0.01122 });
});

test('a maximally packed field of stands stays rare and repeating one design loses its initial advantage', () => {
  // Mark cells 2,5,...,41 on both axes of the 44×44 field. Every legal
  // footprint covers at least one of these 14×14 points, including the hall.
  const side = Math.min(...shops.map((kind) => catalog[kind].size));
  const columns = Math.floor((2 * LIMIT) / side);
  const maximum = columns ** 2 - 1;
  assert.equal(maximum, 195);
  const stands = layout();
  const center = (i) => LIMIT - (columns - i - 0.5) * side;
  for (let i = 1; i <= maximum; i++) {
    stands.build('press', [center(i % columns), center(Math.floor(i / columns))]);
  }
  assert.deepEqual(stands.stats(), { count: 195, mean: 1.54375, oneToThree: 0.72291, any100: 0.01532 });
});

test('even an entire 8×8 district of towers rarely sees a 100× payout', () => {
  const towers = layout();
  // Slide Town Hall to the corner and fit the 5×5 towers in the remaining 40×40 square.
  assert.ok(act(towers.state, 'place', 'vault', [-20, -20]));
  for (let x = -15.5; x <= 19.5; x += 5)
    for (let z = -15.5; z <= 19.5; z += 5) towers.build('tower', [x, z]);
  assert.deepEqual(towers.stats(), { count: 64, mean: 0.02025, oneToThree: 0.02005, any100: 0.0002 });
});
