import { act, advance, funded, restoreState } from './villages.mjs';
import { createRun, packRow, unpackRow, summary } from '../src/persistence/records.js';
import { packRun, unpackRun } from '../src/persistence/snapshot.js';
import { company } from '../src/core/company.js';
import { memoryStorage } from '../src/persistence/storage.js';
import { equal, ok } from './fixtures.mjs';

export * from './fixtures.mjs';
export * from './villages.mjs';
export { company, memoryStorage };

export function stand({ coins = 0n, rules, time } = {}) {
  const state = funded({ coins, level: 1, time });
  const id = act(state, 'build', 'press', [0.5, 0.5], rules);
  return { state, id, site: state.sites[id] };
}

// Define read-only fields too, including the contact timestamp.
export function dispatch(target, type, fields = {}, cancelable = false) {
  const event = new Event(type, { cancelable });
  for (const [key, value] of Object.entries(fields)) Object.defineProperty(event, key, { value });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

// This village's first paid stand is 100× with Lemonade Row.
export function seedLegendary(t) {
  t.mock.method(crypto, 'randomUUID', () => '00000000-0000-4000-8000-000000011681', { times: 1 });
}

// Tabs share storage and time. Only a live wait ticks the first tab.
export async function session({ start = 1000, store = memoryStorage(), plot = [0.5, 0.5] } = {}) {
  const clock = { now: start };
  const open = () => company({ store, now: () => clock.now });
  const game = await open();
  const first = () => game.purchase('build', 'press', plot);
  function wait(dt, live = true) {
    clock.now += dt;
    if (live) game.tick();
  }
  function hire({ live = true } = {}) {
    const id = first();
    for (let i = 0; i < 8; i++) {
      wait(15000, live);
      equal(game.purchase('collect', id), 5n);
    }
    ok(game.purchase('hire', id));
    return id;
  }
  return { game, saves: game.saves, first, hire, store, open, wait, clock };
}

// Restore one IndexedDB checkpoint at any number of later times.
export function checkpoint(state) {
  const run = createRun(0);
  run.snapshot = state;
  return { data: packRun(run), index: packRow(summary(run, state)) };
}

export function restore({ data, index }, now) {
  const { snapshot } = unpackRun(data, unpackRow(index));
  advance(snapshot, now);
  return snapshot;
}

export const reload = (s, now = s.time) => restore(checkpoint(s), now);
export const stateText = (s) => JSON.stringify(s, (_, v) => typeof v === 'bigint' ? String(v) : v);

// Exercise the validator directly with values the writer never produces.
export const recover = (s, now = s.time) => restoreState(structuredClone(s), now, stateText(s).length);
