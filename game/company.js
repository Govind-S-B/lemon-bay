import { act, advance, restore } from './economy.js';

const key = 'coastal-grove-company-v1';

// The saved clock is enough to replay passive earnings. Only user actions
// write to storage, so a background tab never saves its old board over play.
export function company() {
  let available = true;
  function read() {
    try {
      return localStorage.getItem(key);
    } catch {
      available = false;
      return null;
    }
  }
  let snapshot = read();
  const state = restore(snapshot, Date.now());
  function save() {
    snapshot = JSON.stringify(state);
    try {
      localStorage.setItem(key, snapshot);
    } catch {
      available = false;
    }
  }
  if (!snapshot) save();

  function refresh() {
    if (!available) return false;
    const latest = read();
    if (!available || latest === snapshot) return false;
    snapshot = latest;
    Object.assign(state, restore(snapshot, Date.now()));
    return true;
  }

  function purchase(action, id, value) {
    // Avoid applying a stale offer if another tab changed the level or price.
    if (refresh()) return null;
    advance(state, Date.now());
    const ok = act(state, action, id, value);
    if (ok) save();
    return ok;
  }
  return {
    state,
    refresh,
    purchase,
    canSave: () => available,
    tick() {
      advance(state, Date.now());
    },
    onUpdate(fn) {
      window.addEventListener('storage', (e) => {
        if ((!e.key || e.key === key) && refresh()) fn();
      });
    },
  };
}
