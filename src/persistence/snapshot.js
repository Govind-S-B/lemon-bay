// The snapshot and index are committed atomically. Loading reads no history pages.
import { catalog, tillCapacity, newCompany, restoreState, shops } from '../simulation/economy.js';
import { spacing } from '../simulation/rush.js';
import { packCounters, unpackCounters, lifetimeCounters } from './records.js';
import { invalid, packPerks, unpackPerks, put, putBig, putText, reader, joinBytes, packColumn, unpackColumn } from './bytes.js';

const cells = 44 * 44;

const siteName = (title, n) => n === 1 ? title : title + ' ' + n;

export function packRun({ snapshot: state, created, stage, lifetime, log, activeMs }) {
  const { time, rush, sites } = state, bytes = [];
  // Only time since the latest decision needs separate deltas.
  put(bytes, time - created - log.elapsed);
  put(bytes, activeMs - log.active);
  put(bytes, state.nextId);
  for (let i = 0; i < shops.length; i++) {
    const paid = state.purchases[shops[i]];
    if (paid) put(bytes, paid * 8 + i);
  }
  bytes.push(0);
  const { vault } = sites;
  // Preserve unacknowledged offline milestones until the next live tick.
  const pending = state.coins > lifetime.peakBalance;
  bytes.push((vault.plot[0] + 22) | (pending << 7), vault.plot[1] + 22);
  if (pending) putBig(bytes, lifetime.peakBalance);
  putText(bytes, vault.name === catalog.vault.title ? '' : vault.name);
  if (vault.level > 1) packCounters(bytes, stage, state);
  // The first visit can be one coach interval ahead.
  put(bytes, rush ? time - rush.first + spacing + 1 : 0);
  if (rush) {
    put(bytes, rush.at ? time - rush.at + 1 : 0);
    const target = rush.shop ? Number(rush.shop.split('-')[1]) : 0;
    put(bytes, target * 2 + rush.spent);
  }

  // Store plot steps, traits and cycle offsets in purchase order.
  // Rare fields follow the columns, in the same order.
  const counts = {}, plots = [], traits = [], times = [], extra = [];
  let ordinal = 0, previous = 0, clock = 0, priorKind;
  for (const id in sites) {
    if (id === 'vault') continue;
    const site = sites[id], { kind, plot, name, manager, auto, perks, level, elapsed, till, reserve } = site;
    const { size, title, cycle } = catalog[kind], offset = 22 - size / 2;
    const cell = plot[0] + offset + 44 * (plot[1] + offset);
    plots.push((cell + cells - previous) % cells);
    previous = cell;
    const number = Number(id.slice(kind.length + 1));
    const expected = counts[kind] = (counts[kind] || 0) + 1;
    let flags = (packPerks(perks) << 2) | (reserve << 14);
    const span = cycle * 4000;
    times.push(kind === priorKind ? (elapsed * 4 - clock + span) % span : elapsed * 4);
    priorKind = kind;
    clock = elapsed * 4;
    if (number !== ordinal + 1) {
      flags |= 2048;
      put(extra, number);
    }
    ordinal = number;
    if (name !== siteName(title, expected)) {
      flags |= 4096;
      // Resume counting after demolition. Zero marks a custom name.
      const n = name === title ? 1 : Number(name.slice(title.length + 1));
      if (Number.isSafeInteger(n) && n > 0 && name === siteName(title, n)) {
        counts[kind] = n;
        put(extra, n);
      } else {
        extra.push(0);
        putText(extra, name);
      }
    }
    if (level !== 1) {
      flags |= 1;
      put(extra, level);
    }
    if (till) {
      if (till === tillCapacity(site)) flags |= 2;
      else {
        flags |= 1024;
        putBig(extra, till);
      }
    }
    if (perks.rushHour) {
      flags |= 8192;
      for (let r = perks.rushHour; r; r = r.next) {
        extra.push(r.factor);
        put(extra, time - r.at);
        put(extra, r.until - time);
      }
      extra.push(0);
    }
    traits.push((flags << 5) | shops.indexOf(kind) | (manager << 3) | (auto << 4));
  }
  for (const values of [plots, traits, times]) packColumn(bytes, values);
  return joinBytes(bytes, extra, log.tail);
}

export function unpackRun(bytes, row) {
  const { id, name, version, created, archivedAt, asOf, elapsedMs, activeMs, buildings: count } = row;
  const next = reader(bytes);
  const log = { elapsed: elapsedMs - next(), active: activeMs - next(), count: row.actions, bytes: row.historyBytes };
  if (log.active < 0 || log.active > log.elapsed) invalid('village clock');
  const time = created + elapsedMs, state = newCompany(time);
  state.earned = row.earned;
  state.coins = row.balance;
  state.overflow = row.overflow;
  state.nextId = next();
  for (let entry = next(); entry; entry = next())
    state.purchases[shops[entry & 7]] = Math.floor(entry / 8);
  const { vault } = state.sites;
  vault.level = row.vault;
  const x = next.byte();
  vault.plot = [(x & 127) - 22, next.byte() - 22];
  const lifetime = lifetimeCounters(row);
  if (x & 128) lifetime.peakBalance = next.big();
  vault.name = next.text() || vault.name;
  const stage = vault.level > 1 ? unpackCounters(next, state) : { ...lifetime };
  const first = next();
  let visitor;
  if (first) {
    const age = next(), target = next();
    state.rush = {
      first: time - (first - spacing - 1), at: age ? time - age + 1 : 0, shop: null, spent: !!(target & 1),
    };
    visitor = Math.floor(target / 2);
  }

  // The smallest shop occupies nine cells.
  if (count * 9 > cells) invalid('village size');
  const counts = {};
  const plots = unpackColumn(next, count), traits = unpackColumn(next, count), times = unpackColumn(next, count);
  let ordinal = 0, cell = 0, clock = 0, priorKind;
  for (let i = 0; i < count; i++) {
    cell = (cell + plots[i]) % cells;
    const info = traits[i], kind = shops[info & 7];
    const { title, cycle, size } = catalog[kind];
    clock = kind === priorKind ? (clock + times[i]) % (cycle * 4000) : times[i];
    priorKind = kind;
    const half = size / 2 - 22;
    const plot = [cell % 44 + half, Math.floor(cell / 44) + half];
    const flags = info >> 5;
    ordinal = flags & 2048 ? next() : ordinal + 1;
    const key = kind + '-' + ordinal;
    if (ordinal === visitor) state.rush.shop = key;
    const expected = (counts[kind] || 0) + 1;
    const suffix = flags & 4096 ? next() : expected;
    counts[kind] = suffix || expected;
    const site = {
      kind, plot,
      name: suffix ? siteName(title, suffix) : next.text(),
      level: flags & 1 ? next() : 1,
      elapsed: clock / 4, full: !!(flags & 2),
      till: flags & 1024 ? next.big() : 0n,
      perks: unpackPerks((flags >> 2) & 255),
      manager: !!(info & 8), auto: !!(info & 16), reserve: !!(flags & 16384),
    };
    state.sites[key] = site;
    if (flags & 8192) {
      let last;
      for (let factor = next.byte(); factor; factor = next.byte()) {
        const boost = { factor, at: time - next(), until: time + next(), shop: key };
        if (last) last.next = boost;
        else site.perks.rushHour = boost;
        last = boost;
      }
    }
  }
  log.tail = bytes.slice(next.pos);
  // The index has already checked the level against the stored balances.
  const snapshot = restoreState(state, time, row.capacity.toString(16).length * 2);
  if (Object.keys(snapshot.sites).length !== count + 1) invalid('village snapshot');
  return {
    id, name, version, created, archivedAt, activeMs, paused: asOf - created - elapsedMs,
    log, lifetime, stage, snapshot,
  };
}
