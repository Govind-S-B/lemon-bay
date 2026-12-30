import { equal, deepEqual, ok } from './fixtures.mjs';
import {
  act, advance, combos, comboPreview, freePlot, newCompany, placementQuote, saleStats, townLot, upgradeQuote,
} from '../src/simulation/economy.js';
import { OPEN, schedule, visitClock } from '../src/simulation/rush.js';

export * from '../src/simulation/economy.js';
export { vaultTerms } from '../src/simulation/progression.js';

// Use the suggested lot and the ordinary roll.
export const openShop = (s, kind = 'press') => act(s, 'build', kind, townLot(s, kind));

export function funded({ coins = 1_000_000_000n, level = 8, time = 0 } = {}) {
  const state = newCompany(time);
  state.coins = coins;
  state.sites.vault.level = level;
  return state;
}

// Supply exact perk draws, then use the fallback for all remaining rolls.
export function build(state, kind = 'press', plot = freePlot(state, kind, [0, 0]), sample = 0.99, draws = []) {
  let i = 0;
  const id = act(state, 'build', kind, plot, { random: () => draws[i++] ?? sample });
  ok(id, kind + ' at ' + plot);
  return id;
}

// An array of x coordinates builds a row. Return IDs in purchase order.
export function populate(state, layout, sample = 0.99, staffed = false) {
  const ids = [];
  for (const [kind, x, z, draws] of layout) {
    for (const column of Array.isArray(x) ? x : [x]) {
      const id = build(state, kind, [column, z], sample, draws);
      if (staffed) hire(state, id);
      ids.push(id);
    }
  }
  return ids;
}

export const layouts = (options, sample) => (...shops) => {
  const s = funded(options);
  return [s, ...populate(s, shops, sample)];
};

// The action helpers assert success unless a test calls denied.
export const denied = (s, ...args) => equal(act(s, ...args), false, args.join(' '));
const perform = action => (s, id, ...args) => ok(act(s, action, id, ...args), action + ' ' + id);
export const place = perform('place'),
  hire = perform('hire'),
  toggle = perform('toggle'),
  startRush = perform('rush'),
  invest = perform('invest'),
  demolish = perform('demolish');
export const collect = (s, id, amount) => equal(act(s, 'collect', id), amount);

export const checkTill = (s, id, amount) => equal(s.sites[id].till, amount, id + ' at ' + s.time + ' ms');
export const checkLegendary = (s, id, tier) => equal(s.sites[id].perks.legendary, tier, id);
export const checkPerks = (s, id, perks) => deepEqual(s.sites[id].perks, perks, id);
export const checkLost = (s, id, lost) => deepEqual(comboPreview(s, id).lost, lost, id);

export function checkFields(actual, expected) {
  for (const key of Object.keys(expected)) equal(actual[key], expected[key], key);
}

export const comboFor = (s, id) => combos(s).get(id);
export const checkSponsorTypes = (s, id, types) => equal(comboFor(s, id).sponsorTypes, types, id);
export const checkSpeed = (s, id, factor) => equal(comboFor(s, id).speed, factor, id);
export const checkDiscount = (s, id, pct) => equal(comboFor(s, id).upgrade, pct, id);
export const checkPeriod = (s, id, ms) => equal(saleStats(s, id).period, ms, id);
export const checkBatch = (s, id, batch) => equal(saleStats(s, id).batch, batch, id);
export const checkCost = (s, id, cost) => equal(upgradeQuote(s, id).cost, cost, id);

export const chanceAt = (s, kind, plot, boost = 1) =>
  placementQuote(s, kind, boost, comboPreview(s, kind, plot)).chance;

export function tillAt(state, id, time, amount) {
  advance(state, time);
  checkTill(state, id, amount);
}

export function firstSale(state, id, period, batch) {
  const at = state.time + period;
  tillAt(state, id, at - 1, 0n);
  tillAt(state, id, at, batch);
}

export function stepTo(state, end, step) {
  while (state.time < end) advance(state, Math.min(state.time + step, end));
}

// Deterministic layouts for exercising the real purchase, perk and routing logic.
const defaultLayout = [
  ['press', -17.5, -11.5],
  ['news', -11.5, -17.5],
  ['pizza', -12, -6],
  ['coffee', -6, -12],
  ['market', -6, -6],
  ['factory', -18.5, -5.5],
  ['tower', -18.5, -18.5],
  ['press', -5.5, -18.5],
];

export function villageWith(layout = defaultLayout, {
  vault = [-12, -12], staffed = true, sample = 0.99, time = 0, coins = 2_000_000n,
} = {}) {
  const state = funded({ coins, level: 1, time });
  state.sites.vault.plot = vault;
  populate(state, layout, sample, staffed);
  return state;
}

export function fullTills() {
  const state = villageWith(defaultLayout, { staffed: false });
  advance(state, 120000);
  return state;
}

export function perkDistrict() {
  return villageWith([
    ['press', -9.5, 0.5],
    ['press', -5.5, -3.5],
    ['press', -1.5, -7.5],
    ['pizza', -17, -6],
    ['coffee', -11, -6],
    ['tower', -18.5, -17.5],
    ['news', -12.5, -17.5],
    ['factory', -5.5, -17.5],
    ['market', -6, -11],
  ], { sample: 0.12 });
}

export function coachVillage(bay = 0, won = false) {
  const state = villageWith([
    ['press', -18.5, -0.5],
    ['news', -12.5, -14.5],
    ['pizza', -13, -3],
    ['coffee', -8, -8, won ? [0.002, 0.1] : []],
    ['market', -8, -2],
    ['factory', -18.5, -6.5],
    ['tower', -18.5, -13.5],
  ], { vault: [-13, -9], sample: 0.12, time: 1_000_000 });
  schedule(state, state.time - (won ? OPEN + 7500 : 0));
  visitClock(state);
  state.rush.bay = bay;
  state.rush.shop = 'coffee-4';
  if (won) {
    act(state, 'rush', state.rush.shop);
    act(state, 'rush-win', state.rush.shop);
  }
  return state;
}
