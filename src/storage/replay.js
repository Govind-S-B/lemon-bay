import { advance, newCompany, recordRates } from '../mechanics/economy.js';
import { roundActive } from '../mechanics/rush.js';
import { apply } from './journal.js';

// Keep chained Rush Hour awards and nested edits to a replay detached.
function snapshot(site) {
  if (!site) return;
  for (const key in site)
    if (key !== 'plot' && key !== 'perks' && typeof site[key] === 'object') return structuredClone(site);
  for (const key in site.perks)
    if (typeof site.perks[key] === 'object') return structuredClone(site);
  if (!Array.isArray(site.plot) || !site.plot.every(Number.isFinite)) return structuredClone(site);
  const copy = { ...site, plot: [...site.plot] };
  if (site.perks) copy.perks = { ...site.perks };
  return copy;
}

function decision(state, e) {
  const { sites, coins, earned } = state;
  const vault = sites.vault.level, before = snapshot(sites[e.id]);
  const [rateBefore, rate, buildings] = recordRates(state, e.id, () => apply(state, e));
  const deposited = state.earned - earned;
  return {
    ...e, vault, before, after: snapshot(sites[e.id]), rateBefore, rate, deposited,
    spent: coins + deposited - state.coins, balance: state.coins, buildings,
  };
}

// Skip checkpoints during open arcade attempts. Their tickets are transient.
const anchors = new WeakMap();
const copy = mark => mark.read ? mark.read() : structuredClone(mark.state);
function bookmark(tail, index, next, state, checkpoints) {
  if (roundActive(state)) return;
  const mark = { index, next, state: structuredClone(state) };
  if (tail) anchors.set(tail, mark);
  checkpoints?.set(index, mark);
}
export function timeline(start, duration, events, tail) {
  const checkpoints = new Map();
  for (const mark of events.points) checkpoints.set(mark.index, mark);
  const anchor = anchors.get(tail);
  if (anchor) checkpoints.set(anchor.index, anchor);
  // Only the prefix before any caller edits can be shared across queries.
  function expose(value) {
    tail = undefined;
    return value;
  }
  const budget = Math.max(16, Math.min(256, Math.ceil(1024 / events.peak)));
  const stride = Math.max(64, Math.ceil(events.length / budget));
  let state = newCompany(start), cursor = 0, last;
  function seek(ms, count = events.length) {
    if (!Number.isFinite(ms) || !Number.isInteger(count)) throw RangeError('Invalid replay position');
    const time = start + Math.min(duration, Math.max(0, Math.round(ms)));
    // Replay the last selected event itself for an exact before/after receipt.
    let target = time < state.time || count < cursor ? 0 : cursor;
    if (count - target >= stride) {
      for (const at of checkpoints.keys()) if (at > target && at < count) {
        const mark = checkpoints.get(at);
        if (mark.read ? mark.time <= time && start + events.at(at).elapsedMs <= time
          : mark.next <= time) target = at;
      }
    }
    if (cursor !== target || time < state.time) {
      cursor = target;
      state = cursor ? copy(checkpoints.get(cursor)) : newCompany(start);
      last = undefined;
    }
    let event = cursor < count && events.at(cursor);
    while (cursor < count && event && start + event.elapsedMs <= time) {
      advance(state, start + event.elapsedMs);
      const next = events.at(++cursor);
      if (cursor === count || !next || start + next.elapsedMs > time)
        last = decision(state, event);
      else apply(state, event);
      if (!(cursor % stride) && next && !checkpoints.has(cursor))
        bookmark(tail, cursor, start + next.elapsedMs, state, checkpoints);
      event = next;
    }
    advance(state, time);
    return expose(state);
  }
  function step(n) {
    if (!Number.isInteger(n) || n < 0 || n > events.length) throw RangeError('Action outside this recording');
    return seek(n ? events.at(n - 1).elapsedMs : 0, n);
  }
  return {
    seek, step, duration, length: events.length,
    gate: (vault) => expose(events.at(events.gates[vault - 2] ?? -1)),
    event: (i) => expose(events.at(i)),
    get last() { return last; },
    get index() { return cursor; },
    get state() { return expose(state); },
  };
}

// Reconstruct full receipts only for matching decisions.
export function decisions(start, duration, events, { action, kind, vault, from = 0, to = duration } = {}, tail) {
  const rows = [];
  const permits = mark => (mark.time ?? mark.state.time) - start < from ||
    (vault > 1 && mark.index - 1 <= events.gates[vault - 2]);
  const saved = anchors.get(tail), point = events.points.find(permits);
  const anchor = saved && permits(saved) && (!point || saved.index > point.index) ? saved : point;
  const state = anchor ? copy(anchor) : newCompany(start);
  for (let i = anchor?.index ?? 0; i < events.length; i++) {
    const e = events.at(i), time = start + e.elapsedMs, level = state.sites.vault.level;
    if (e.elapsedMs > to || (vault && level > vault)) break;
    const skip = (vault && vault !== level) || e.elapsedMs < from;
    // Keep one trusted prefix for repeat queries, including tied timestamps.
    if (tail && !skip) {
      if (i && i !== anchor?.index) bookmark(tail, i, time, state);
      tail = undefined;
    }
    advance(state, time);
    if (skip || (action && action !== e.action) || (kind && kind !== e.kind)) apply(state, e);
    else rows.push(decision(state, e));
  }
  return rows;
}
