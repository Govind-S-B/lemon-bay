import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amount,
  cash,
  compactCash,
  denomination,
  escape,
  moneyParts,
  oddsText,
  rateText,
} from '../game/format.js';

test('ordinary cash keeps the US separators, fractional rates and signed zero', () => {
  const regular = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  for (const value of [0, 1, 999, 1000, 1250, 9999, 10000, 999999, 999.99, 1234.56, 12.34]) {
    for (const x of [value, -value]) {
      assert.equal(amount(x), regular.format(x));
      assert.equal(cash(x), '$' + regular.format(x));
      assert.equal(compactCash(x), cash(x));
    }
  }
  assert.deepEqual(moneyParts(1234n), { value: '$1,234', name: '', index: 0 });
  assert.equal(rateText(1 / 3), '$0.33/s');
  assert.equal(rateText(9 / 5), '$1.8/s');
  assert.equal(rateText(1076.923), '$1,076.9/s');
  assert.equal(rateText(9n), '$9/s');
  assert.equal(rateText(999999.99), '$999,999.9/s');
});

test('wallet, panel, rate and compact labels agree on the same three visible decimals', () => {
  const samples = [
    [1000000n, 1, '1.000', 'Million', 'M'],
    [12123001n, 1, '12.123', 'Million', 'M'],
    [123456999n, 1, '123.456', 'Million', 'M'],
    [1099999999n, 2, '1.099', 'Billion', 'B'],
    [51900000000000n, 3, '51.900', 'Trillion', 'T'],
    [999999999999999999n, 4, '999.999', 'Quadrillion', 'Qa'],
    [10n ** 180n, 59, '1.000', 'Novemquinquagintillion', 'NoQg'],
    [10n ** 303n, 100, '1.000', 'Centillion', 'Ce'],
  ];
  for (const [x, index, digits, name, short] of samples) {
    assert.deepEqual(moneyParts(x), { value: '$' + digits, name, index });
    assert.equal(cash(x), '$' + digits + ' ' + name);
    assert.equal(amount(-x), '-' + digits + ' ' + name);
    assert.equal(rateText(x), cash(x) + '/s');
    assert.equal(compactCash(x), '$' + digits + short);
  }
  assert.equal(rateText(1.234999e12), '$1.234 Trillion/s');
  assert.equal(cash(1e180), cash(10n ** 180n));
});

test('the denomination never changes even one dollar before the threshold', () => {
  let threshold = 1000000n;
  for (let index = 1; index <= 110; index++, threshold *= 1000n) {
    const below = index === 1 ? '$999,999' : '$999.999';
    assert.deepEqual(moneyParts(threshold - 1n), {
      value: below,
      name: denomination(index - 1),
      index: index - 1,
    });
    assert.deepEqual(moneyParts(threshold), { value: '$1.000', name: denomination(index), index });
    assert.deepEqual(moneyParts(threshold + 1n), moneyParts(threshold));
  }
  assert.equal(cash(999999999), '$999.999 Million');
  assert.equal(cash(999999999999), '$999.999 Billion');
});

test('names continue past Centillion and beyond the Number exponent range', () => {
  for (const [index, name] of [
    [0, ''],
    [9, 'Nonillion'],
    [10, 'Decillion'],
    [11, 'Undecillion'],
    [12, 'Duodecillion'],
    [15, 'Quindecillion'],
    [16, 'Sexdecillion'],
    [17, 'Septendecillion'],
    [19, 'Novemdecillion'],
    [20, 'Vigintillion'],
    [23, 'Tresvigintillion'],
    [30, 'Trigintillion'],
    [44, 'Quattuorquadragintillion'],
    [99, 'Novemnonagintillion'],
    [101, 'Uncentillion'],
    [102, 'Duocentillion'],
    [110, 'Decicentillion'],
    [200, 'Ducentillion'],
    [1000, 'Millinillion'],
    [1001, 'Millimillion'],
  ])
    assert.equal(denomination(index), name);
  assert.equal(new Set(Array.from({ length: 1000 }, (_, i) => denomination(i + 1))).size, 1000);
  assert.equal(cash(10n ** 309n), '$1.000 Duocentillion');
  assert.equal(cash(10n ** 3003n), '$1.000 Millinillion');
  assert.equal(compactCash(10n ** 309n), '$1.000DCe');
  assert.equal(compactCash(10n ** 3003n), '$1.000M·Ni');
  const labels = new Set();
  for (let i = 1, dollars = 1000000n; i <= 1001; i++, dollars *= 1000n) labels.add(compactCash(dollars));
  assert.equal(labels.size, 1001);
});

test('non-cash labels retain percentage precision and HTML escaping', () => {
  assert.equal(oddsText(0.00009375), '0.009375%');
  assert.equal(escape('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
});
