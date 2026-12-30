import { assert, test } from './fixtures.mjs';
import { catalog, shops } from '../game/economy.js';
import { levelBatch, levelLimit, levelPrice, nextMilestone, vaultTerms } from '../game/progression.js';

const discounts = [0, 10, 15, 25];

test('each early Vault unlocks five levels and holds eight fees, including the transition to 41', () => {
  const fees = [
    25_647_664n,
    222_152_576n,
    1_924_220_944n,
    16_667_042_336n,
    144_365_075_648n,
    1_250_448_318_624n,
    10_831_019_833_504n,
    273_953_656_755_227n,
  ];
  for (const [i, fee] of fees.entries()) {
    const vault = i + 1;
    const terms = vaultTerms(vault);
    assert.deepEqual(terms, { fee, capacity: 8n * fee, limit: null, maxLevel: vault * 5 });
    assert.ok(terms.capacity < vaultTerms(vault + 1).capacity);
    for (const kind of shops) {
      const spec = catalog[kind];
      for (const discount of discounts) assert.equal(levelLimit(spec, vault, discount), terms.maxLevel);
      assert.ok(levelPrice(spec, terms.maxLevel) <= terms.capacity);
      assert.ok(BigInt(spec.hire + spec.price) < terms.capacity);
    }
  }
});

test('all 280 early batches and all per-level discounted prices match the original game', () => {
  for (const kind of shops) {
    const spec = catalog[kind];
    for (let level = 1; level <= 40; level++) {
      const batch = spec.batch * level * 2 ** Math.floor(level / 5);
      assert.equal(levelBatch(spec, level), BigInt(batch));
      if (level < 40) assert.equal(nextMilestone(spec, level), 5 * (1 + Math.floor(level / 5)));
      if (level === 1) continue;
      const price = Math.ceil(spec.cost * 1.54 ** (level - 2));
      for (const discount of discounts) {
        assert.equal(levelPrice(spec, level, discount), BigInt(Math.ceil((price * (100 - discount)) / 100)));
      }
    }
  }
});

test('post-40 prices come from base level-40 output, with each Vault fee exactly 64 times its limit', () => {
  const limits = [
    6_488_064_000_000n,
    9_834_066_089_380n,
    14_905_656_887_831n,
    22_592_751_079_606n,
    34_244_207_094_404n,
    51_904_512_000_000n,
  ];
  for (const [i, limit] of limits.entries()) {
    const terms = vaultTerms(9 + i);
    assert.deepEqual(terms, { fee: 64n * limit, capacity: 512n * limit, limit, maxLevel: null });
    assert.equal(levelPrice(catalog.tower, 41 + i), limit);
  }
  assert.equal(levelPrice(catalog.factory, 41), 1_270_390_153_847n);
  assert.equal(levelPrice(catalog.press, 41), 393_216_000n);
  const expected = [
    [64, 60, 56, 52, 48, 44, 41],
    [64, 60, 56, 53, 49, 45, 41],
    [64, 60, 57, 53, 49, 45, 41],
    [65, 60, 57, 53, 49, 45, 41],
  ];
  for (const [i, discount] of discounts.entries()) {
    assert.deepEqual(
      shops.map((k) => levelLimit(catalog[k], 9, discount)),
      expected[i],
    );
  }
});

test('upgrades on either side of every price boundary stay correctly locked, even beyond Number range', () => {
  for (const v of [9, 10, 11, 12, 13, 14, 68, 69, 969, 1000, 10_000, 100_000]) {
    const { limit, capacity, fee } = vaultTerms(v);
    assert.ok(fee < capacity && limit < fee);
    for (const kind of shops) {
      const spec = catalog[kind];
      for (const discount of discounts) {
        const level = levelLimit(spec, v, discount);
        assert.equal(levelLimit(spec, v + 1, discount), level + 1);
        assert.ok(levelPrice(spec, level, discount) <= limit);
        assert.ok(levelPrice(spec, level + 1, discount) > limit);
      }
    }
  }
});

test('six, five and four levels between jumps give the projected first milestones and exact long cycles', () => {
  const firstMilestones = [46, 46, 45, 45, 45, 44, 44];
  const firstPayouts = [124168n, 1117508n, 5242880n, 39321600n, 294912000n, 1513317233n, 11890349686n];
  for (const [i, kind] of shops.entries()) {
    const spec = catalog[kind];
    const first = firstMilestones[i];
    for (let level = 40; level < first; level++) {
      assert.equal(nextMilestone(spec, level), first);
      assert.equal(levelBatch(spec, level), (levelBatch(spec, 40) * BigInt(level)) / 40n);
    }
    assert.equal(nextMilestone(spec, first), first + (first - 40));
    assert.equal(levelBatch(spec, first), firstPayouts[i]);
    for (const level of [100, 1_000, 10_000, 100_000]) {
      const factor = 8n ** BigInt((level - 40) / 5);
      assert.equal(levelBatch(spec, level), levelBatch(spec, 40) * factor);
    }
  }
  assert.ok(levelBatch(catalog.tower, 10_000) > BigInt(Number.MAX_VALUE));
  assert.equal(levelPrice(catalog.tower, 1_001), 6_488_064_000_000n * 8n ** 192n);
});

test('one complete 60-level cycle matches integer bounds for the exact fifth roots', () => {
  for (const kind of shops) {
    const spec = catalog[kind];
    const batch = levelBatch(spec, 40);
    const gap = { 3: 6, 4: 5, 5: 4 }[spec.size];
    for (let n = 1; n <= 60; n++) {
      // Round payouts to nearest and prices upward. No floating-point reference needed.
      const since = n % gap;
      const expected = ((2n * batch * BigInt(40 + since)) / 40n) ** 5n * 8n ** BigInt(n - since);
      const actual = 2n * levelBatch(spec, 40 + n);
      assert.ok((actual - 1n) ** 5n <= expected && expected < (actual + 1n) ** 5n);
      assert.ok(actual > 2n * levelBatch(spec, 39 + n));
      for (const discount of discounts) {
        const target = (batch * 115_200n * BigInt(100 - discount)) ** 5n * 8n ** BigInt(n - 1);
        const denom = BigInt(spec.cycle * 100);
        const price = levelPrice(spec, 40 + n, discount);
        assert.ok(((price - 1n) * denom) ** 5n < target && target <= (price * denom) ** 5n);
      }
    }
  }
});
