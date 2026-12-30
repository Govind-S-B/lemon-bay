// Run with node balance/studies/reroll/study.mjs. No writes, packages or Monte Carlo.
import assert from 'node:assert/strict';
import {
  newCompany,
  act,
  catalog,
  quote,
  comboPreview,
  placementQuote,
  production,
  investment,
} from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';
import { legendaryChance, legendaryTiers, MAX_HALVINGS, ODDS_STEP, perks } from '../../baseline/perks.js';

const sponsor = 0.4,
  perKind = 1.5; // Proposed rules. All incumbents use the live configuration.
const pPizza = perks.lunchRush.odds.pizza / 100,
  pCoffee = perks.lunchRush.odds.coffee / 100;
const lunch = 1 - (1 - pPizza) * (1 - pCoffee);
const local = 1 - (1 - perks.localSupply.odds.factory / 100) * (1 - perks.localSupply.odds.market / 100);
const speed = perks.lunchRush.percent / 100,
  bonus = perks.localSupply.percent / 100;
const lucky = 1 + perks.luckyLemon.percent / 100;
const fade = MAX_HALVINGS * ODDS_STEP,
  miss = { random: () => 0.999 };
const avgLegendExtra = legendaryTiers.reduce((sum, t) => sum + ((t.multiplier - 1) * t.percent) / 100, 0);
const rate = (k) => production(k).rate;
const block = [
  ['tower', -4.5, -4.5],
  ['tower', 4.5, -4.5],
  ['tower', -4.5, 5.5],
  ['tower', 4.5, 5.5],
  ['factory', -4.5, 0.5],
  ['pizza', 4, 0],
  ['news', -0.5, -2.5],
  ['coffee', 0, 5],
  ['market', 0, 1],
];
const support = block.slice(4).map(([k]) => k);
const sponsored = perKind ** new Set(support).size;
const towers = (n) =>
  Array.from({ length: n ** 2 }, (_, i) => ['tower', -15.5 + 5 * (i % n), -15.5 + 5 * Math.floor(i / n)]).reverse();
const approx = (x, y) => assert.ok(Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(y)), `${x} versus ${y}`);
const pairs = (p) => [
  [false, 1 - p],
  [true, p],
];

function close([k, x, z], [j, a, b]) {
  const r = (catalog[k].size + catalog[j].size) / 2;
  return Math.hypot(Math.max(0, Math.abs(x - a) - r), Math.max(0, Math.abs(z - b) - r)) <= COMBO_RANGE;
}
for (const t of block.slice(0, 4)) assert.ok(block.slice(4).every((s) => close(t, s)));
assert.ok(close(block[4], block[8]) && close(block[5], block[7]));
assert.ok(close(block[4], block[5]) && close(block[4], block[7]));

// Exercise both direct placement and a Lucky Lemon staging area. In the 8x8 grid,
// keep the first corner unfilled until the last purchase. Then remove the free stand.
function build(layout, boost) {
  const state = newCompany(0);
  state.coins = 1e12;
  assert.ok(act(state, 'place', 'vault', [-20, -20]));
  const grid = layout !== block;
  const stand = act(
    state,
    'build',
    'press',
    boost === 1 ? [19.5, 19.5] : grid ? [-19.5, -15.5] : [18.5, 18.5],
    miss,
  );
  assert.ok(stand);
  const results = [];
  for (const [kind, x, z] of layout) {
    const spot = boost === 1 ? [x, z] : grid ? [-15.5, -15.5] : catalog[kind].size % 2 ? [13.5, 13.5] : [14, 14];
    const q = placementQuote(state, kind, 1, comboPreview(state, kind, spot));
    approx(q.chance, legendaryChance(kind, q.count, boost));
    const id = act(state, 'build', kind, spot, miss);
    assert.ok(id);
    if (spot[0] !== x || spot[1] !== z) assert.ok(act(state, 'place', id, [x, z]));
    results.push(q);
  }
  assert.ok(act(state, 'demolish', stand));
  return results;
}

// Verify unchanged retry prices and lack of refunds, plus lifetime decay across demolitions.
for (const k of ['tower', 'pizza']) {
  const s = newCompany(0);
  s.coins = 1e12;
  const base = quote(s, k).price;
  for (let i = 0; i <= fade; i++) {
    const q = quote(s, k);
    assert.equal(q.price, base);
    approx(q.chance, legendaryChance(k, i, 1));
    const id = act(s, 'build', k, k === 'tower' ? [0.5, 0.5] : [0, 0], miss);
    assert.ok(id && act(s, 'demolish', id));
    assert.equal(s.coins, 1e12 - (i + 1) * base);
  }
}

const fresh = build(block, 1);
const prices = build(towers(8), lucky).map((q) => q.price);
const cost = (list) => list.reduce((sum, q) => sum + q.price, 0);
const supportCost = cost(fresh.slice(4));
const extraPizza = ((1 - lunch) * catalog.pizza.price) / pPizza;
const legendLaw = (p) => [[1, 1 - p], ...legendaryTiers.map((t) => [t.multiplier, (p * t.percent) / 100])];
const mean = (xs) => xs.reduce((sum, [x, p]) => sum + x * p, 0);

function towerLaw(quotes, chance, factor = sponsored) {
  let law = [[0, 1]];
  for (const q of quotes) {
    const next = new Map();
    for (const [v, p] of law)
      for (const [m, r] of legendLaw(q.chance))
        for (const [yes, u] of pairs(chance))
          if (r * u) {
            const x = v + m * (yes ? factor : 1);
            next.set(x, (next.get(x) || 0) + p * r * u);
          }
    law = Array.from(next);
  }
  return law.sort(([a], [b]) => a - b);
}

// Enumerate the independent Legendary tiers of all five supports and the JOINT
// shared perks. One Pizza OR Coffee hit is sufficient for all four Towers.
function supportLaw(quotes) {
  let result = [];
  for (const [rush, p] of pairs(lunch))
    for (const [supply, r] of pairs(local)) {
      const multiplier = 1 + speed * rush;
      let values = [[0, p * r]];
      for (const [i, k] of support.entries()) {
        const v =
          rate(k) *
          (['factory', 'pizza', 'coffee'].includes(k) ? multiplier : 1) *
          (['factory', 'market'].includes(k) ? 1 + bonus * supply : 1);
        values = values.flatMap(([s, a]) =>
          legendLaw(quotes[i].chance)
            .filter(([, b]) => b)
            .map(([m, b]) => [s + m * v, a * b]),
        );
      }
      result.push(...values.map(([s, a]) => [s, a, multiplier]));
    }
  return result;
}

function compare(boost, chance = sponsor, factor = sponsored) {
  const base = build(towers(3), boost || 1);
  const mixed = build(block, boost || 1);
  if (!boost) for (const q of [...base, ...mixed]) q.chance = 0;
  const baseline = towerLaw(base, 0),
    four = towerLaw(mixed.slice(0, 4), chance, factor);
  const extras = supportLaw(mixed.slice(4));
  const cdf = [0];
  for (const [, p] of baseline) cdf.push(cdf.at(-1) + p);
  approx(cdf.at(-1), 1);
  const thresholds = [1, 2, 3, 4],
    beat = thresholds.map(() => 0);
  let income = 0,
    mass = 0;
  for (const [s, p, speedup] of extras)
    for (const [t, r] of four) {
      const cash = t * rate('tower') * speedup + s;
      income += cash * p * r;
      mass += p * r;
      for (let j = 0; j < thresholds.length; j++) {
        let lo = 0,
          hi = baseline.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (baseline[mid][0] * rate('tower') * thresholds[j] < cash) lo = mid + 1;
          else hi = mid;
        }
        beat[j] += p * r * cdf[lo];
      }
    }
  approx(mass, 1);
  if (!boost && chance === sponsor && factor === sponsored) {
    approx(beat[0], 1 - (1 - sponsor) ** 4);
    approx(beat[3], sponsor ** 4 * lunch);
  }
  const control = mean(baseline) * rate('tower');
  return { control, income, ratioOfMeans: income / control, probOver1x2x3x4x: beat };
}

// Dynamic program through the last change in Legendary probability, then use
// geometric waiting times at the permanent floor. Applies to brand-new plots.
// Protecting Legendary retains a non-sponsored Legendary instead of scrapping it.
function policy(n, mode, boost) {
  const forcing = mode !== 'keep',
    protect = mode === 'protect';
  let active = new Float64Array(n + 1),
    clean = new Float64Array(n + 1);
  active[0] = clean[0] = 1;
  let rolls = 0,
    spend = 0,
    sponsors = 0,
    keptLeg = 0,
    lostLeg = 0,
    units = 0;
  const priceFrom = Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) priceFrom[i] = priceFrom[i + 1] + prices[i];
  let pNone = 0;
  for (let step = 0; step <= fade; step++) {
    const p = legendaryChance('tower', step, boost);
    const keepL = protect || !forcing ? 1 : sponsor;
    const q = !forcing ? 1 : sponsor + (protect ? p * (1 - sponsor) : 0);
    const tail = step === fade;
    const next = new Float64Array(n + 1),
      nextClean = new Float64Array(n + 1);
    for (let j = 0; j < n; j++) {
      const tries = active[j] * (tail ? (n - j) / q : 1);
      rolls += tries;
      spend += tail ? (active[j] * priceFrom[j]) / q : tries * prices[j];
      sponsors += tries * sponsor;
      keptLeg += tries * p * keepL;
      lostLeg += tries * p * (1 - keepL);
      // Units of non-Legendary Tower income at 5 distinct types, before speed.
      units +=
        tries *
        (sponsor * sponsored * (1 + p * avgLegendExtra) +
          (1 - sponsor) * (forcing ? (protect ? p * (1 + avgLegendExtra) : 0) : 1 + p * avgLegendExtra));
      if (tail) {
        pNone += clean[j] * (1 - (p * keepL) / q) ** (n - j);
      } else {
        next[j] += active[j] * (1 - q);
        next[j + 1] += active[j] * q;
        nextClean[j] += clean[j] * (1 - q);
        nextClean[j + 1] += clean[j] * (q - p * keepL);
      }
    }
    pNone += nextClean[n];
    active = next;
    clean = nextClean;
  }
  if (!protect) {
    approx(rolls, n / (forcing ? sponsor : 1));
    approx(spend, priceFrom[0] / (forcing ? sponsor : 1));
  }
  const data = { rolls, spend, sponsors, keptLeg, lostLeg, anyKeptLegendary: 1 - pNone };
  if (n === 4) {
    const other = mean(supportLaw(fresh.slice(4)));
    const towerIncome = units * rate('tower') * (1 + speed * lunch);
    Object.assign(data, { totalBuild: spend + supportCost, towerIncome, income: towerIncome + other });
  }
  return data;
}

function quantiles(n, p) {
  // Negative binomial, count successful pulls too.
  let mass = p ** n,
    total = 0;
  const answer = {};
  for (let tries = n; !answer.p95; tries++) {
    total += mass;
    for (const q of [50, 90, 95]) if (total >= q / 100) answer['p' + q] ??= tries;
    mass *= (tries / (tries + 1 - n)) * (1 - p);
  }
  return answer;
}

// Keep buying each slot until the first Sponsor. The spend distribution is a
// sum of four independent geometric waiting times with different dollar weights.
function forcedSpend() {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const bill = prices.slice(0, 4);
  const unit = bill.reduce(gcd);
  const budget = cost(build(towers(3), 1));
  const size = 1 + Math.ceil((3 * budget) / unit);
  let distribution = new Float64Array(size);
  distribution[0] = 1;
  for (const step of bill.map((x) => x / unit)) {
    const next = new Float64Array(size);
    for (let i = step; i < size; i++) next[i] = sponsor * distribution[i - step] + (1 - sponsor) * next[i - step];
    distribution = next;
  }
  const output = {};
  let cum = 0;
  for (const [i, prob] of distribution.entries()) {
    cum += prob;
    const spent = i * unit + supportCost;
    for (const q of [50, 90, 95]) if (cum >= q / 100) output['p' + q] ??= spent;
    if (spent <= budget) output.withinNineTowerBudget = cum;
  }
  assert.ok(output.p95);
  return output;
}

// Start right after buying an ordinary fourth tower. All towers begin at zero
// elapsed, with no bank balance. Only three other ordinary towers fund retries.
function timedExample() {
  const { batch, period } = production('tower');
  const output = { meanSecondsToOwner: 0, meanSecondsToCatchUp: 0 };
  for (let k = 1; k <= 120; k++) {
    const p = sponsor * (1 - sponsor) ** (k - 1);
    const spend = k * prices[3];
    const cycles = Math.ceil(spend / (3 * batch));
    const recovery = Math.ceil((sponsored * cycles + spend / batch) / (sponsored - 1));
    assert.ok((recovery - cycles) * sponsored * batch - spend >= recovery * batch);
    output.meanSecondsToOwner += (p * cycles * period) / 1000;
    output.meanSecondsToCatchUp += (p * recovery * period) / 1000;
    if (k === quantiles(1, sponsor).p95)
      Object.assign(output, { p95Owner: (cycles * period) / 1000, p95Recovery: (recovery * period) / 1000 });
  }
  assert.ok((1 - sponsor) ** 120 < 1e-24);
  return output;
}

const firstPass = compare(1);
const modes = ['keep', 'protect', 'sponsorOnly'];
const strategies = (n) => Object.fromEntries(modes.map((mode) => [mode, policy(n, mode, 1)]));
const four = strategies(4);
approx(four.keep.income, firstPass.income);
const result = {
  fiveTypeBlock: {
    lunch,
    fourSponsorsAndLunch: sponsor ** 4 * lunch,
    extraPizza,
    costNine: cost(build(towers(3), 1)),
    firstPass,
    allLucky: compare(lucky),
    noLegendary: compare(0),
    four,
    attemptsForAllSponsors: quantiles(4, sponsor),
    forcedSpend: forcedSpend(),
    timedExample: timedExample(),
    guaranteed: [1.3, 1.35, 1.4, 1.5].map((x) => ({ perType: x, ...compare(1, 1, x ** support.length) })),
    keepAndUpgrade: [
      [3, 3, 3, 3],
      [5, 5, 5, 4],
    ].map((levels) => ({
      levels,
      total: four.keep.totalBuild + levels.reduce((s, l) => s + investment('tower', 1, l - 1).cost, 0),
      income:
        four.keep.income +
        four.keep.towerIncome *
          (levels.reduce((s, l) => s + production('tower', l).rate, 0) / (4 * rate('tower')) - 1),
    })),
  },
  towerSlotsOnly: {
    one: quantiles(1, sponsor),
    sixtyFour: strategies(64),
    sixtyFourLucky: Object.fromEntries(modes.map((mode) => [mode, policy(64, mode, lucky)])),
    attempts64: quantiles(64, sponsor),
  },
  retriesAfterMiss: [1, 4, 5, 16, 32, 64].map((slot) => {
    const spend = prices[slot - 1] / sponsor;
    return {
      slot,
      price: prices[slot - 1],
      spend,
      paybackSeconds: spend / ((sponsored - 1) * rate('tower')),
      firstUpgradeBillAboveSpend: Array.from({ length: 40 }, (_, i) => i + 1).find(
        (level) => investment('tower', 1, level - 1).cost >= spend,
      ),
    };
  }),
  upgradeCosts: [2, 3, 4, 5, 10, 20, 40].map((level) => ({
    level,
    cost: investment('tower', 1, level - 1).cost,
    factor: production('tower', level).rate / rate('tower'),
  })),
};
console.log(JSON.stringify(result, (k, v) => (typeof v === 'number' ? +v.toFixed(9) : v), 2));
