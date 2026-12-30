// A file starts at an empty village. Store decisions and random outcomes,
// never frames, ticks, coin collections by employees or full-state diffs.
// This binary format belongs to the same version as the economy.
import { act, advance, ids, newCompany, totals } from './economy.js';
import { ROUND_LIMIT, RUSH_GOAL } from './rush.js';

const actions = [
  'build',
  'place',
  'hire',
  'toggle',
  'collect',
  'invest',
  'demolish',
  'rush',
  'rush-win',
  'upgrade-vault',
];
const flags = ['luckyLemon', 'lemonadeRow', 'lunchRush', 'morningEdition', 'localSupply', 'industrialSupply'];
const tiers = [undefined, 10, 25, 100];
const PAGE = 256;

function put(bytes, n) {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Invalid journal value');
  while (n >= 128) {
    bytes.push(128 + (n % 128));
    n = Math.floor(n / 128);
  }
  bytes.push(n);
}

export function newJournal() {
  return { count: 0, elapsed: 0, active: 0, pages: 0, bytes: 0, tail: new Uint8Array() };
}

// Header: 4-bit action, 3-bit design, optional passive-time field.
// IDs are never reused. Store only the ordinal for pre-existing shops.
export function record(log, state, elapsed, active, action, id, value) {
  const site = state.sites[id];
  const kind = id.split('-')[0];
  const delta = elapsed - log.elapsed;
  const passive = delta - (active - log.active);
  const bytes = [actions.indexOf(action) | (ids.indexOf(kind) << 4) | (passive ? 128 : 0)];
  put(bytes, delta);
  if (passive) put(bytes, passive);
  if (kind !== 'vault' && action !== 'build') put(bytes, Number(id.split('-')[1]));
  if (action === 'place' || action === 'build') {
    bytes.push(...value.map((v) => 44 + v * 2));
    if (action === 'build') {
      const owned = site.perks;
      let mask = tiers.indexOf(owned.legendary);
      flags.forEach((key, i) => {
        if (owned[key]) mask |= 4 << i;
      });
      bytes.push(mask);
    }
  } else if (action === 'invest' || action === 'rush-win') {
    put(bytes, value ?? RUSH_GOAL);
  }
  const block = new Uint8Array(log.tail.length + bytes.length);
  block.set(log.tail);
  block.set(bytes, log.tail.length);
  log.bytes += bytes.length;
  log.elapsed = elapsed;
  log.active = active;
  if (++log.count % PAGE === 0) {
    log.tail = new Uint8Array();
    log.pages++;
    return block;
  }
  log.tail = block;
}

export function decode(log, pages) {
  const events = [];
  let elapsedMs = 0,
    activeMs = 0,
    nextId = 1,
    bytes = 0;
  if (pages.length !== log.pages) throw Error('Missing village history');
  for (const block of [...pages, log.tail]) {
    bytes += block.length;
    let cursor = 0;
    function read() {
      if (cursor >= block.length) throw Error('Incomplete village history');
      return block[cursor++];
    }
    function number() {
      let n = 0;
      for (let shift = 1; shift < 2 ** 53; shift *= 128) {
        const b = read();
        n += (b & 127) * shift;
        if (b < 128 && Number.isSafeInteger(n)) return n;
      }
      throw Error('Invalid village history');
    }
    while (cursor < block.length) {
      const header = read();
      const action = actions[header & 15],
        kind = ids[(header >> 4) & 7];
      const dt = number(),
        passive = header & 128 ? number() : 0;
      if (!action || passive > dt) throw Error('Unknown village history entry');
      elapsedMs += dt;
      activeMs += dt - passive;
      const id = kind === 'vault' ? kind : kind + '-' + (action === 'build' ? nextId++ : number());
      const e = { index: events.length + 1, elapsedMs, activeMs, action, kind, id };
      if (action === 'place' || action === 'build') {
        e.value = [(read() - 44) / 2, (read() - 44) / 2];
        if (action === 'build') {
          const mask = read();
          e.perks = {};
          if (mask & 3) e.perks.legendary = tiers[mask & 3];
          flags.forEach((key, i) => {
            if (mask & (4 << i)) e.perks[key] = true;
          });
        }
      } else if (action === 'invest' || action === 'rush-win') e.value = number();
      events.push(e);
    }
  }
  if (
    events.length !== log.count ||
    elapsedMs !== log.elapsed ||
    activeMs !== log.active ||
    bytes !== log.bytes
  )
    throw Error('Inconsistent village history');
  return events;
}

const noRoll = { random: () => 1 };
function apply(state, event) {
  const { action, kind, id, value, perks } = event;
  const result = act(state, action, action === 'build' ? kind : id, value, noRoll);
  if (!result || (action === 'build' && result !== id))
    throw Error('History diverged at action ' + event.index);
  if (perks) state.sites[id].perks = { ...perks };
}

function decision(state, e) {
  const vault = state.sites.vault.level;
  const before = structuredClone(state.sites[e.id]),
    cash = state.coins,
    earned = state.earned;
  const rateBefore = totals(state).rate;
  apply(state, e);
  const deposited = state.earned - earned;
  return {
    ...e,
    vault,
    before,
    after: structuredClone(state.sites[e.id]),
    rateBefore,
    rate: totals(state).rate,
    deposited,
    spent: cash + deposited - state.coins,
    balance: state.coins,
    buildings: Object.keys(state.sites).length - 1,
  };
}

// Replay never touches a live company or its RNG. In-memory seek checkpoints
// are bounded and skipped during an open arcade attempt (tickets are transient).
export function timeline(start, duration, events) {
  const checkpoints = new Map();
  const stride = Math.max(64, Math.ceil(events.length / 16));
  let state = newCompany(start),
    cursor = 0,
    ticketUntil = 0,
    last;
  function seek(ms, count = events.length) {
    if (!Number.isFinite(ms) || !Number.isInteger(count)) throw RangeError('Invalid replay position');
    const time = start + Math.min(duration, Math.max(0, Math.round(ms)));
    if (time < state.time || count < cursor) {
      cursor = 0;
      for (const index of checkpoints.keys()) {
        if (index < count && index > cursor && events[index] && start + events[index].elapsedMs <= time)
          cursor = index;
      }
      state = cursor ? structuredClone(checkpoints.get(cursor)) : newCompany(start);
      ticketUntil = 0;
      last = undefined;
    }
    while (cursor < count && cursor < events.length && start + events[cursor].elapsedMs <= time) {
      const event = events[cursor++];
      advance(state, start + event.elapsedMs);
      if (cursor === count || cursor === events.length || start + events[cursor].elapsedMs > time)
        last = decision(state, event);
      else apply(state, event);
      if (event.action === 'rush') ticketUntil = state.time + ROUND_LIMIT;
      if (!(cursor % stride) && state.time >= ticketUntil && !checkpoints.has(cursor))
        checkpoints.set(cursor, structuredClone(state));
    }
    advance(state, time);
    return state;
  }
  function step(n) {
    if (!Number.isInteger(n) || n < 0 || n > events.length) throw RangeError('Action outside this recording');
    return seek(n ? events[n - 1].elapsedMs : 0, n);
  }
  return {
    seek,
    step,
    duration,
    events,
    get last() {
      return last;
    },
    get index() {
      return cursor;
    },
    get state() {
      return state;
    },
  };
}

// Reconstruct a full query only on demand. For instance, a demolition row
// retains the retired shop's level, location, staff, perks and lost cash.
export function decisions(start, duration, events, { action, kind, vault, from = 0, to = duration } = {}) {
  const rows = [];
  const state = newCompany(start);
  for (const e of events) {
    if (e.elapsedMs > to) break;
    advance(state, start + e.elapsedMs);
    const level = state.sites.vault.level;
    if (
      (action && action !== e.action) ||
      (kind && kind !== e.kind) ||
      (vault && vault !== level) ||
      e.elapsedMs < from
    ) {
      apply(state, e);
      continue;
    }
    rows.push(decision(state, e));
  }
  return rows;
}
