import { act, advance, newCompany } from '../game/economy.js';
import { OPEN, schedule, visitClock } from '../game/rush.js';

// Deterministic layouts for exercising the real purchase, perk and routing logic.
const shops = [
  ['press', -17.5, -11.5],
  ['news', -11.5, -17.5],
  ['pizza', -12, -6],
  ['coffee', -6, -12],
  ['market', -6, -6],
  ['factory', -18.5, -5.5],
  ['tower', -18.5, -18.5],
  ['press', -5.5, -18.5],
];

export function villageWith(layout = shops, { vault = [-12, -12], staffed = true, sample = 0.99, time = 0 } = {}) {
  const state = newCompany(time);
  state.sites.vault.plot = vault;
  state.coins = 2_000_000n;
  for (const [kind, x, z, draws = []] of layout) {
    let i = 0;
    const id = act(state, 'build', kind, [x, z], { random: () => draws[i++] ?? sample });
    if (!id) throw Error('Invalid test plot for ' + kind);
    if (staffed && !act(state, 'hire', id)) throw Error('Could not staff ' + id);
  }
  return state;
}

export function fullTills() {
  const state = villageWith(shops, { staffed: false });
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
