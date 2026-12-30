// An interactive display layout. No access to the player's browser save,
// including during page restore, storage events, placement or demolition.
import { act, advance, catalog, newCompany } from '../game/economy.js';
import { BAYS, DEPART, GONE, OPEN, schedule, visitClock } from '../game/rush.js';

export function showcase(mode = 'businesses', luck, options = new URLSearchParams()) {
  const stacked = mode === 'perks';
  const rush = mode === 'rush' || stacked;
  const legendary = mode === 'legendary';
  const tower = legendary && options.get('shop') === 'tower';
  const boost = legendary ? (Number.isSafeInteger(luck) && luck >= 1 ? Math.min(16000, luck) : 20) : 1;
  // The slowest starting till (tower) holds three 40-second cycles.
  const elapsed = mode === 'full' ? 120000 : tower ? catalog.tower.cycle * 1000 : 0;
  const state = newCompany(Date.now() - elapsed);
  const street = mode === 'street';
  state.sites.vault.plot = rush ? [-13, -9] : street ? [-16, -16] : [-12, -12];
  const combos = mode === 'combos';
  state.coins = legendary ? 5000000n : mode === 'crew' || combos || rush ? 2000000n : 1000000n;
  // The opening display uses fixed draws at normal odds. Only a player's
  // subsequent purchases in this temporary village get the test boost.
  const layout = rush
    ? [
        ['press', -18.5, -0.5],
        ['news', -12.5, -14.5],
        ['pizza', -13, -3],
        ['coffee', -8, -8],
        ['market', -8, -2],
        ['factory', -18.5, -6.5],
        ['tower', -18.5, -13.5],
      ]
    : combos
    ? [
        ['press', -9.5, 0.5],
        ['press', -5.5, -3.5],
        ['press', -1.5, -7.5],
        ['pizza', -17, -6],
        ['coffee', -11, -6],
        ['tower', -18.5, -17.5],
        ['news', -12.5, -17.5],
        ['factory', -5.5, -17.5],
        ['market', -6, -11],
      ]
    : legendary
    ? [
        ['press', -16.5, -12.5],
        ['press', -12.5, -7.5, 0],
        ['coffee', -7, -12, 0.02],
        ['news', -11.5, -16.5, 0.002],
      ]
    : street
    ? [
        ['press', -15.5, -6.5],
        ['press', -11.5, -10.5],
        ['press', -7.5, -14.5],
      ]
    : [
        ['press', -17.5, -11.5],
        ['news', -11.5, -17.5],
        ['pizza', -12, -6],
        ['coffee', -6, -12],
        ['market', -6, -6],
        ['factory', -18.5, -5.5],
        ['tower', -18.5, -18.5],
        ['press', -5.5, -18.5],
      ];
  for (const [kind, x, z, sample = combos || rush || street ? 0.12 : 0.99] of layout) {
    // Coffee owns Lunch Rush, receives Industrial Supply from the
    // Supermarket and has a permanent 25× multiplier.
    const draws = stacked && kind === 'coffee' ? [0.002, 0.1] : [];
    const id = act(state, 'build', kind, [x, z], { random: () => draws.shift() ?? sample });
    if (street || mode === 'crew' || legendary || combos || rush) act(state, 'hire', id);
  }
  // Leave this 100× example on manual collection with one real sale ready.
  if (tower) act(state, 'build', 'tower', [-18.5, -18.5], { random: () => 0 });
  if (rush) {
    const phase = !stacked && options.get('trip');
    const age = phase === 'arrive' ? 0 : phase === 'return' ? DEPART - 8500 : phase === 'empty' ? GONE : OPEN + 7500;
    schedule(state, state.time - age);
    visitClock(state);
    state.rush.bay = Math.max(0, BAYS.indexOf(options.get('bay')));
    const id = Object.keys(state.sites).find((id) => id !== 'vault' && state.sites[id].kind === options.get('shop'));
    state.rush.shop = id || 'press-1';
    if (stacked) {
      state.rush.shop = 'coffee-4';
      act(state, 'rush', state.rush.shop);
      act(state, 'rush-win', state.rush.shop);
    }
    if (options.has('manual')) act(state, 'toggle', state.rush.shop);
  }
  const tick = () => advance(state, Date.now());
  tick();
  return {
    state,
    tick,
    preview: true,
    rollSeed: mode,
    boost,
    canSave: () => false,
    refresh: () => false,
    onUpdate() {},
    purchase(action, id, value) {
      tick();
      return act(state, action, id, value, { boost, rollSeed: mode });
    },
  };
}
