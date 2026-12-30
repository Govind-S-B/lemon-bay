// Only decisions write rows. Each carries its active and passive time deltas.
import { act, advance, catalog, ids, newCompany, recordRates } from '../simulation/economy.js';
import { roundActive, RUSH_GOAL } from '../simulation/rush.js';
import { put, reader, joinBytes, packPerks, unpackPerks, packColumn, unpackColumn } from './bytes.js';

const actions = ['build', 'place', 'hire', 'toggle', 'collect', 'invest', 'demolish', 'rush', 'rush-win',
  'upgrade-vault', 'invest'];
export const PAGE = 512;
export const CHUNK = 16;

export function newJournal() {
  return { count: 0, elapsed: 0, active: 0, bytes: 0, tail: new Uint8Array() };
}

// Store steps on the 44×44 grid for build runs and plain coordinates for moves.
const cells = 44 * 44;
function buildRow(head, start, places) {
  return places >= 4 && head.indexOf(1, start) < 0 && head.indexOf(17, start) < 0;
}

// Mode 82 assigns slots on first use and frees them after demolition.
const frequent = [1, 3, 4, 5]; // move, toggle, collect, invest
// Builds carry perks. Serial zero on a shop means the last purchase.
function siteKey(op, value, latest) {
  return op && value >= 7 ? value : latest * 8 + (value & 7);
}
function sitePage(head, target, latest) {
  // The plain candidate is already packed. Reuse its two columns.
  const out = [82], other = [], data = [];
  const sites = new Map(), free = [];
  for (let i = PAGE - 1; i >= 0; i--) {
    const op = head[i] & 15, value = target[i], rank = frequent.indexOf(head[i]);
    if (rank < 0) other.push(head[i]);
    head[i] = rank < 0 ? 4 : rank;
    if (!op) latest++;
    const key = siteKey(op, value, latest);
    let slot = op ? sites.get(key) : undefined;
    if (slot === undefined) {
      slot = free.pop() ?? sites.size;
      sites.set(key, slot);
      put(data, value);
    }
    target[i] = slot;
    if (op === 6) {
      free.push(slot);
      sites.delete(key);
    }
  }
  packColumn(out, head);
  packColumn(out, other);
  packColumn(out, target);
  out.push(...data);
  return out;
}

function expandSites(read, head, target, latest) {
  read.byte();
  unpackColumn(read, PAGE, head);
  let escapes = 0;
  for (const code of head) if (code === 4) escapes++;
  const other = unpackColumn(read, escapes), sites = [];
  unpackColumn(read, PAGE, target);
  let k = 0;
  for (let i = PAGE - 1; i >= 0; i--) {
    const code = head[i], slot = target[i];
    if (code > 4 || slot >= PAGE) invalid();
    head[i] = code === 4 ? other[k++] : frequent[code];
    const op = head[i] & 15;
    if (!op || sites[slot] === undefined) {
      const value = target[i] = read();
      if (!op) latest++;
      sites[slot] = siteKey(op, value, latest);
    } else target[i] = sites[slot];
    if (op === 6) sites[slot] = undefined;
  }
}

// Newest rows first. Group active intervals preceding a pause separately.
// Merge equal blocks as the tail grows, keeping fewer than CHUNK plain rows.
function columns(read, count, raw = count % CHUNK, next) {
  const head = [], target = [], time = [], coords = [], extra = [], slept = [];
  for (let i = 0; i < raw; i++) {
    const h = read.byte(), op = h & 15;
    head.push(h & 31);
    (h & 16 ? slept : time).push(read());
    target.push(read() * 8 + (h >>> 5));
    if (op <= 1) coords.push(read.byte(), read.byte());
    if (op === 8) extra.push(read());
    if (h & 16) extra.push(read());
  }
  for (let n = CHUNK; n <= count; n *= 2) {
    if (!((count - raw) & n)) continue;
    const slotted = n === PAGE && read.bytes[read.pos] === 82;
    if (slotted) expandSites(read, head, target, next - 1);
    else unpackColumn(read, n, head);
    let pause = 0, score = 0, place = 0;
    for (let i = head.length - n; i < head.length; i++) {
      const h = head[i];
      if (h > 31) invalid();
      pause += h >>> 4;
      score += (h & 15) === 8;
      place += (h & 15) <= 1;
    }
    if (!slotted) unpackColumn(read, n, target);
    unpackColumn(read, n - pause, time);
    if (buildRow(head, head.length - n, place)) {
      const steps = unpackColumn(read, place);
      let cell = 0;
      for (const step of steps) {
        if (step >= cells) invalid();
        cell = (cell + step) % cells;
        coords.push(cell % 44, Math.floor(cell / 44));
      }
    } else unpackColumn(read, place * 2, coords);
    unpackColumn(read, pause + score, extra);
    unpackColumn(read, pause, slept);
  }
  // Only a merge (CHUNK raw rows) can leave older columns unread.
  if (raw < CHUNK && read.pos !== read.bytes.length) invalid();
  return [head, target, time, coords, extra, slept];
}

export function record(log, state, elapsed, active, action, id, value) {
  const split = id.indexOf('-'), kind = split < 0 ? id : id.slice(0, split);
  const dt = active - log.active;
  const passive = elapsed - log.elapsed - dt;
  const op = action === 'invest' && value === 5 ? 10 : actions.indexOf(action);
  const target = op ? Number(id.slice(kind.length + 1)) : packPerks(state.sites[id].perks);
  const row = [op | (ids.indexOf(kind) << 5) | (passive ? 16 : 0)];
  put(row, dt);
  put(row, op && target + 1 === state.nextId ? 0 : target);
  if (op <= 1) row.push(Math.floor(value[0] + 22), Math.floor(value[1] + 22));
  if (op === 8) put(row, value ?? RUSH_GOAL);
  if (passive) put(row, passive);
  let tail = joinBytes(row, log.tail);
  const count = (log.count % PAGE) + 1;
  if (!(count % CHUNK)) {
    const read = reader(tail, 0, true);
    let page = [];
    const fields = columns(read, count & -count, CHUNK);
    const [head, targets, , coords] = fields;
    const stats = count === PAGE && scan(fields);
    if (buildRow(head, 0, coords.length / 2)) {
      let previous = 0;
      for (let i = 0; i < coords.length; i += 2) {
        const cell = coords[i] + coords[i + 1] * 44;
        coords[i / 2] = (cell + cells - previous) % cells;
        previous = cell;
      }
      coords.length /= 2;
    }
    packColumn(page, head);
    packColumn(page, targets);
    if (stats && page.length > 80) {
      const [, , builds] = stats;
      const alt = sitePage(head, targets, state.nextId - builds - 1);
      if (alt.length < page.length) page = alt;
    }
    for (let i = 2; i < fields.length; i++) packColumn(page, fields[i]);
    const rest = tail.subarray(read.pos);
    tail = stats ? seal(page, stats, rest) : joinBytes(page, rest);
  }
  log.elapsed = elapsed;
  log.active = active;
  log.bytes += tail.length - log.tail.length;
  log.count++;
  log.tail = count === PAGE ? new Uint8Array() : tail;
  if (count === PAGE) return tail;
}

function invalid() {
  throw Error('Inconsistent village history');
}

// Detect a damaged header or payload before using its time offsets.
function checksum(page, write = false) {
  const size = page.length, view = new DataView(page.buffer, page.byteOffset, size);
  let n = size, i = 4;
  for (; i + 4 <= size; i += 4) n = Math.imul(n ^ view.getInt32(i), 16777619);
  for (; i < size; i++) n = Math.imul(n ^ view.getUint8(i), 16777619);
  if (write) view.setInt32(0, n);
  else if (size < 4 || view.getInt32(0) !== n) invalid();
}
function seal(payload, [active, passive, builds, removed, high, gates], rest) {
  const header = [0, 0, 0, 0];
  for (const n of [active, passive, builds, removed, high, gates.length]) put(header, n);
  packColumn(header, gates);
  const page = joinBytes(header, payload, rest);
  checksum(page, true);
  return page;
}
function pageStats(page) {
  checksum(page);
  const read = reader(page, 4, true);
  const active = read(), passive = read(), builds = read(), removed = read(), high = read(), count = read();
  if (builds + removed + count > PAGE || high > builds) invalid();
  const gates = unpackColumn(read, count);
  if (read.pos >= page.length) invalid();
  return [active, passive, builds, removed, high, gates, read.pos];
}

// Walking a new page or the unsealed tail without an event list produces
// its index. On replay, read just one event until a second miss or the end.
function scan([head, target, times, coords, extra, slept], events, slot, p, elapsedMs = 0, activeMs = 0, latest = 0) {
  const single = events && !events.length && slot < head.length - 1;
  const gates = [];
  let passive = 0, removed = 0, high = 0, previous = 0;
  let k = extra.length, at = coords.length, asleep = slept.length, prior, priorKind, id;
  for (let i = head.length - 1; i >= 0; i--) {
    const h = head[i], op = h & 15;
    const dt = h & 16 ? slept[--asleep] : times[i - asleep];
    const pause = h & 16 ? extra[--k] : 0;
    activeMs += dt;
    if (!op) latest++;
    if (op <= 1) at -= 2;
    if (op === 8) k--;
    const j = head.length - 1 - i;
    if (!events) {
      passive += pause;
      if (!actions[op] || !Number.isSafeInteger(target[i])) invalid();
      if (!op) high = Math.max(high, latest - removed);
      else if (op === 6) removed++;
      else if (op === 9) {
        gates.push(j - previous);
        previous = j;
      }
      continue;
    }
    elapsedMs += dt + pause;
    if (single ? j !== slot : events[j]) continue;
    const kind = ids[target[i] & 7], info = Math.floor(target[i] / 8);
    const serial = op && info ? info : latest;
    if (prior !== serial || priorKind !== kind) id = kind === 'vault' ? kind : kind + '-' + serial;
    prior = serial;
    priorKind = kind;
    const e = { index: p * PAGE + j + 1, elapsedMs, activeMs, action: actions[op], kind, id };
    if (op <= 1) {
      const origin = 22 - (catalog[kind].size % 2) / 2;
      e.value = [coords[at] - origin, coords[at + 1] - origin];
      if (!op) e.perks = unpackPerks(info);
    } else if (op === 8) e.value = extra[k];
    else if (op === 5 || op === 10) e.value = op === 5 ? 1 : 5;
    events[j] = e;
    if (single) return;
  }
  if (!events) {
    for (const c of coords) if (c >= 44) invalid();
    return [activeMs, passive, latest, removed, high, gates];
  }
}

export function decode(log, pages, base, points = []) {
  if (pages.length !== Math.floor(log.count / PAGE)) invalid();
  const offsets = new Float64Array((pages.length + 1) * 4), gates = [];
  let elapsed = base?.log.elapsed ?? 0, active = base?.log.active ?? 0, next = base?.snapshot.nextId ?? 1;
  const tail = columns(reader(log.tail, 0, true), log.count % PAGE);
  let bytes = log.tail.length, sites = 1, peak = 1;
  let played, paused, builds, removed, high, upgrades, start;
  for (let p = 0; p <= pages.length; p++) {
    if (!p || p === pages.length || pages[p] !== pages[p - 1]) {
      const block = pages[p];
      if (block) bytes += block.length;
      [played, paused, builds, removed, high, upgrades, start = 0] =
        p === pages.length ? scan(tail) : pageStats(block);
    }
    const pos = 4 * p;
    offsets[pos] = elapsed;
    offsets[pos + 1] = active;
    offsets[pos + 2] = next;
    offsets[pos + 3] = start;
    elapsed += played + paused;
    active += played;
    next += builds;
    peak = Math.max(peak, sites + high);
    sites += builds - removed;
    let at = 0;
    for (const step of upgrades) {
      at += step;
      if (at >= PAGE) invalid();
      gates.push(p * PAGE + at);
    }
  }
  if (bytes !== log.bytes || (!base && (elapsed !== log.elapsed || active !== log.active))) invalid();
  let cached = -1, fields, events;
  return {
    gates, peak, points,
    length: log.count,
    at(i) {
      if (i < 0 || i >= log.count) return;
      const p = Math.floor(i / PAGE), pos = 4 * p, first = offsets[pos + 2], slot = i % PAGE;
      if (cached !== p) {
        if (p === pages.length) fields = tail;
        else if (pages[p] !== pages[cached] || first !== offsets[4 * cached + 2])
          fields = columns(reader(pages[p], offsets[pos + 3], true), PAGE, 0, first);
        events = [];
        cached = p;
      }
      if (!events[slot]) scan(fields, events, slot, p, offsets[pos], offsets[pos + 1], first - 1);
      return events[slot];
    },
    *[Symbol.iterator]() {
      for (let i = 0; i < log.count; i++) yield this.at(i);
    },
  };
}

export function apply(state, event) {
  const { action, kind, id, value } = event;
  const result = act(state, action, action === 'build' ? kind : id, value, event);
  if (!result || (action === 'build' && result !== id))
    throw Error('History diverged at action ' + event.index);
}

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
