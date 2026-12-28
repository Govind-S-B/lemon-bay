import { test } from 'node:test';
import assert from 'node:assert/strict';
import { company } from '../game/company.js';

function storage(t, options) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: options });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
}
test('a second tab rechecks the saved offer and cannot overwrite a purchase with stale data', (t) => {
  const saves = new Map();
  storage(t, { getItem: (k) => saves.get(k) ?? null, setItem: (k, v) => saves.set(k, v) });
  const a = company(),
    b = company();
  assert.equal(a.purchase('place', 'works', [0, 0]), true);
  assert.equal(b.purchase('place', 'press', [0.5, 0.5]), null);
  assert.deepEqual(b.state.sites.works.plot, [0, 0]);
  assert.equal(b.purchase('place', 'press', [0.5, 0.5]), false);
  assert.equal(b.purchase('name', 'works', 'Electric Co.'), true);
  assert.ok(a.refresh());
  assert.equal(a.state.sites.works.name, 'Electric Co.');
  assert.equal(a.state.coins, 610);
  assert.equal(company().state.sites.works.name, 'Electric Co.');
});
test('play continues in memory if the browser denies local storage', (t) => {
  const unavailable = () => {
    throw new Error('Disabled');
  };
  storage(t, { getItem: unavailable, setItem: unavailable });
  const app = company();
  assert.equal(app.canSave(), false);
  assert.ok(app.purchase('invest', 'press', 1));
  assert.ok(app.purchase('place', 'works', [0, 0]));
  assert.equal(app.state.coins, 562);
  assert.equal(app.refresh(), false);
});

test('losing storage access mid-session keeps the active village playable', (t) => {
  let saved = null,
    blocked = false;
  storage(t, {
    getItem: () => {
      if (blocked) throw new Error('Read disabled');
      return saved;
    },
    setItem: (key, value) => {
      if (blocked) throw new Error('Write disabled');
      saved = value;
    },
  });
  const app = company();
  assert.equal(app.purchase('place', 'works', [0, 0]), true);
  blocked = true;
  assert.equal(app.refresh(), false);
  assert.equal(app.canSave(), false);
  assert.deepEqual(app.state.sites.works.plot, [0, 0]);
  assert.equal(app.purchase('invest', 'works', 1), true);
  assert.equal(app.state.sites.works.level, 2);
  assert.equal(app.state.coins, 230);
});
