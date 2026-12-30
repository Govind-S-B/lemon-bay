import { productionFactor } from '../simulation/perks.js';
import { catalog, combos, newCompany, saleAmount, shops, totals, VERSION, vaultInfo } from '../simulation/economy.js';
import { invalid, presence, joinBytes, put, putBig, putId, putText, reader } from './bytes.js';
import { levelBatch, batchUnits, levelPrice, vaultTerms } from '../simulation/progression.js';
import { newJournal } from './journal.js';

// randomUUID is absent when a phone opens a local development server over HTTP.
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return reader(bytes).id();
}

const defaultName = 'Lemon Bay';
const high = (a, b) => (a > b ? a : b);
// Field order is also the durable binary schema for this save version.
// Defaults distinguish zero dollars (BigInt) from counters and rates.
const shown = {
  peakRate: 'rate', peakAutoRate: 'autoRate', peakBuildings: 'buildings',
  peakLevel: 'topLevel', peakEmployees: 'employees',
};
const steps = {
  build: 'builds', demolish: 'demolitions', invest: 'upgrades', place: 'moves',
  hire: 'hires', collect: 'collections', rush: 'rushAttempts',
};
const measures = { peakBalance: 0n };
for (const key in shown) measures[key] = 0;
measures.actions = 0;
for (const key in steps) measures[steps[key]] = 0;

function counters({ time, earned, overflow, coins }, active = 0) {
  return {
    start: time, startActive: active, startEarned: earned, startOverflow: overflow,
    startBalance: coins, ...measures, peakBalance: coins,
  };
}
const live = counters(newCompany(0));
const saved = {
  enteredAtMs: 0, elapsedMs: 0, activeMs: 0, startBalance: 0n, topLevel: 0, earned: 0n,
  balance: 0n, overflow: 0n, rate: 0, autoRate: 0, ready: 0n, employees: 0, ...measures,
};
// Lead with the fields most likely to repeat across a page.
const liveKeys = Object.keys(live);
const savedKeys = [...new Set([
  'topLevel', 'employees', 'actions', 'upgrades', 'earned', 'rate', 'autoRate', 'activeMs', ...Object.keys(saved),
])];

export function createRun(now, name = '') {
  const state = newCompany(now);
  return {
    id: uuid(),
    version: VERSION,
    name: String(name).trim().slice(0, 48) || defaultName,
    created: now,
    paused: 0,
    archivedAt: null,
    activeMs: 0,
    snapshot: state,
    log: newJournal(),
    lifetime: counters(state),
    stage: counters(state),
  };
}

export function village(state) {
  const { rate, bankedRate, ready, managers, buildings, topLevel, counts } = totals(state, true);
  return {
    balance: state.coins, rate, autoRate: bankedRate, ready, employees: managers,
    buildings, topLevel, counts,
  };
}

function peaks(stats, view) {
  stats.peakBalance = high(stats.peakBalance, view.balance);
  stats.peakRate = high(stats.peakRate, view.rate);
  stats.peakAutoRate = high(stats.peakAutoRate, view.autoRate);
  stats.peakBuildings = Math.max(stats.peakBuildings, view.buildings);
  stats.peakLevel = Math.max(stats.peakLevel, view.topLevel);
  stats.peakEmployees = Math.max(stats.peakEmployees, view.employees);
}

// Include the pre-purchase peak, even when spending offline earnings.
export function afterAction(run, state, action, previousCash, levels, view = village(state)) {
  const step = steps[action];
  for (const stats of [run.lifetime, run.stage]) {
    stats.actions++;
    if (step) stats[step] += action === 'invest' ? levels : 1;
    stats.peakBalance = high(stats.peakBalance, previousCash);
    peaks(stats, view);
  }
  if (action !== 'upgrade-vault') return;
  const completed = report(run.stage, state, run.activeMs, view);
  completed.vault--;
  completed.completed = true;
  completed.exitBalance = previousCash;
  completed.fee = previousCash - state.coins;
  run.stage = counters(state, run.activeMs);
  peaks(run.stage, view);
  return completed;
}

// Keep the whole part exact above the display threshold.
function averageIncome(earned, elapsedMs) {
  if (!elapsedMs) return 0;
  const dollars = earned * 1000n,
    duration = BigInt(elapsedMs);
  const whole = dollars / duration;
  return whole > 1_000_000_000_000n ? whole : Number(whole) + Number(dollars % duration) / elapsedMs;
}

function report(stats, state, active, view) {
  const row = { ...saved };
  for (const key in measures) row[key] = stats[key];
  Object.assign(row, view);
  peaks(row, view);
  row.vault = state.sites.vault.level;
  row.enteredAtMs = stats.start;
  row.elapsedMs = state.time - stats.start;
  row.activeMs = active - stats.startActive;
  row.startBalance = stats.startBalance;
  row.earned = state.earned - stats.startEarned;
  row.overflow = state.overflow - stats.startOverflow;
  return finish(row);
}

function finish(row) {
  row.passiveMs = row.elapsedMs - row.activeMs;
  row.averageBankedRate = averageIncome(row.earned, row.elapsedMs);
  row.spent = row.earned + row.startBalance - row.balance;
  return row;
}

export function stageReport(run, state, view = village(state)) {
  const row = report(run.stage, state, run.activeMs, view);
  row.completed = false;
  return row;
}

export function summary(run, state, view = village(state)) {
  const row = report(run.lifetime, state, run.activeMs, view);
  row.id = run.id;
  row.version = run.version;
  row.name = run.name;
  row.created = run.created;
  row.archivedAt = run.archivedAt;
  row.asOf = state.time + run.paused;
  row.capacity = vaultInfo(state).capacity;
  row.historyBytes = run.log.bytes;
  return row;
}

// Prices grow eightfold every five levels. Allow for 36 decimal places,
// seven percentages and twice each cycle. Store all rounding exactly.
const SCALE = 9360n * 10n ** 50n;
const vaultShift = vault => BigInt(Math.max(208, 3 * Math.floor(vault / 5) - 160));
const LARGE = 2 ** 32;
// Odd factors shared by prices and sponsored sales after scaling.
const factors = [1n, ...shops.map((_, i) => (i ? 117n : 9n) * 5n ** BigInt(15 - 2 * i) * 131n ** BigInt(i))];

// In units of 1/10,000, a sale is often 10,000 or 13,100 with sponsorship.
// Store the common factor in two bits above the three-bit shop index.
const multiples = [1n, 100n, 10_000n, 13_100n];
function factorIndex(n, list) {
  let i = list.length - 1;
  while (n % list[i]) i--;
  return i;
}

// Capture the highest shop of each kind as the Vault closes.
// Store kind, gap, discount, sponsors and production weight in twentieths.
export function vaultShops(state, { topLevel, rate }) {
  if (rate < LARGE || topLevel < 40) return;
  const group = [];
  for (const [id, link] of combos(state)) {
    const site = state.sites[id], i = shops.indexOf(site.kind);
    const gap = topLevel - site.level;
    if (gap > 31 || site.level < 40 || (group[i] && gap >= ((group[i] >> 3) & 31))) continue;
    const weight = productionFactor(site) * link.speed * (20 + link.sale / 5);
    group[i] = i + 1 + gap * 8 + link.upgrade / 5 * 256 + link.sponsorTypes * 2048 + (weight - 20) * 16384;
  }
  const codes = group.filter(Boolean);
  if (codes.length > 1) return codes;
}

const weightOf = code => 20 + Math.floor(code / 16384);
// Signed low bits give the correction after the decoder rounds down.
function split(n, bits) {
  const scaled = n * SCALE;
  const tail = BigInt.asIntN(Number(bits), scaled);
  return [(scaled - tail) >> bits, (tail > 0n ? tail + SCALE - 1n : tail) / SCALE];
}
const invalidCode = () => invalid('production code');
const curves = [];
function combined(key, group, top, upgrades) {
  // Try higher-priced kinds first when only some shops upgraded.
  if (key === 'earned' && upgrades && upgrades < group.length) group = group.slice(-upgrades);
  // Prices have five phases. Milestones and prices align every 60 levels.
  // Use fixed base levels so cached results never depend on read order.
  if (top >= 725) {
    const i = key === 'earned' ? 60 + top % 5 : top % 60;
    const base = 660 + i, id = group.join();
    if (curves[i]?.id !== id) curves[i] = { id, head: split(combined(key, group, base), vaultShift(base))[0] };
    return (curves[i].head << vaultShift(top)) / SCALE;
  }
  let sum = 0n;
  for (const code of group) {
    const spec = catalog[shops[(code & 7) - 1]], level = top - ((code >> 3) & 31);
    if (level < 40) invalidCode();
    if (key === 'earned') sum += levelPrice(spec, level, 5 * ((code >> 8) & 7));
    else {
      // After level 40 sales run twice per original cycle.
      const rate = weightOf(code) * 4680 / spec.cycle;
      sum += saleAmount(levelBatch(spec, level) * BigInt(rate), { sponsorTypes: code >> 11 & 7 });
    }
  }
  return key === 'earned' ? sum : sum / 46800n;
}

function basis(key, spec, level) {
  if (key === 'earned') return [levelPrice(spec, level), 1n];
  const unit = key === 'rate' ? spec.cycle * 5000 : batchUnits(spec, level) * 10000;
  return [levelBatch(spec, level), BigInt(unit)];
}

function compact(bytes, row, key, n) {
  const { topLevel, vault, counts } = row;
  // Gross income, deposits and income after the peak follow production.
  if (key === 'overflow') n += row.deposits;
  else if (key === 'balance') n = row.earned - n;
  else if (key === 'peakBalance') n = row.deposits;
  if (n < LARGE || topLevel < 40 || topLevel > vault + 100) return;
  function save(code, delta, mixed = false) {
    const d = Number(delta), residual = d < 0 ? -2 * d - 1 : 2 * d;
    if (residual >= 2 ** 28 || (row[key] < 2 ** 72 && (residual >= 128 || code >= 2 ** 24))) return;
    if (code === 7 && residual < 12) bytes.push(16 + residual);
    else {
      bytes.push((mixed ? 30 : 28) + (residual ? 1 : 0));
      (mixed ? putBig : put)(bytes, code);
      if (residual) put(bytes, residual);
    }
    return n;
  }
  if (row.group && (key === 'rate' || key === 'earned') && save(7, n - combined(key, row.group, topLevel, row.upgrades))) return n;
  if (!row.group && key !== 'startBalance') for (let i = shops.length - 1; i >= 0; i--) {
    const kind = shops[i];
    if (!counts[kind]) continue;
    const [batch, unit] = basis(key, catalog[kind], topLevel);
    const share = (n * unit + batch / 2n) / batch;
    if (share >= 2 ** 46) continue;
    const choice = factorIndex(share, multiples);
    if (save(Number(share / multiples[choice]) * 32 + choice * 8 + i, n - batch * share / unit)) return n;
  }
  // The low 11 bits hold a power of two and a common odd factor.
  if (vault > 480 && n >= 2 ** 320) {
    const [head, delta] = split(n, vaultShift(vault));
    if (head) {
      const shift = BigInt(Math.min(255, (head & -head).toString(2).length - 1));
      const id = factorIndex(head, factors);
      const code = (((head >> shift) / factors[id]) << 11n) | (shift << 3n) | BigInt(id);
      if (code < 2 ** 400 && row[key] > (code << 48n)) return save(code, delta, true);
    }
  }
}

// Store a shop level by distance from its Vault. Tags 0–15 reuse
// earlier fields, 16–27 include a small correction to the group total,
// and 28–31 project production with an optional signed correction.
const levelCode = (n, key, vault) => key === 'topLevel' && n <= vault + 100 ? vault + 100 - n : n;
const scratch = new Uint8Array(8);
const float = new DataView(scratch.buffer);
function encode(bytes, row, seen, fields = savedKeys, literal) {
  const mask = presence(row, fields);
  bytes.push(mask & 255);
  for (let i = 0; i < fields.length; i++) {
    if (i === 8) put(bytes, mask >>> 8);
    if (!(mask & (1 << i))) continue;
    const key = fields[i];
    let n = row[key];
    const ref = key === literal ? -1 : seen.indexOf(n);
    if (ref >= 0) bytes.push(ref);
    else if (typeof n === 'bigint') {
      const candidate = row.completed && key !== literal && n >= LARGE && compact(bytes, row, key, n);
      if (candidate) n = candidate;
      else {
        bytes.push(32);
        putBig(bytes, n);
      }
    } else if (Number.isSafeInteger(n) && n <= Number.MAX_SAFE_INTEGER - 34) {
      put(bytes, levelCode(n, key, row.vault) + 34);
    } else {
      float.setFloat64(0, n);
      bytes.push(33, ...scratch);
    }
    if (seen.length < 16) seen.push(n);
  }
}
function decode(next, seen, vault, group) {
  const fields = vault ? savedKeys : liveKeys, defaults = vault ? saved : live;
  const row = { ...defaults };
  let mask = next.byte();
  for (let i = 0; i < fields.length; i++) {
    if (i === 8) {
      mask += next() * 256;
      if (mask >= 2 ** fields.length) invalid('record mask');
    }
    if (!(mask & (1 << i))) continue;
    const key = fields[i];
    const tag = next();
    const cash = defaults[key] === 0n;
    const rate = !cash && (key === 'rate' || key.endsWith('Rate'));
    let n;
    if (tag < 16) n = seen[tag];
    else if (tag <= 31) {
      const level = row.topLevel;
      if (!group || level < 40 || level > vault + 100 || (!cash && !rate)) invalidCode();
      if (tag >= 30) {
        const head = next.big();
        if (vault <= 480 || !head || head >= 2 ** 400) invalidCode();
        const base = (head >> 11n) * factors[Number(head & 7n)];
        n = (base << (vaultShift(vault) + ((head >> 3n) & 255n))) / SCALE;
      } else {
        const code = tag < 28 ? 7 : next(), spec = catalog[shops[code & 7]];
        if (code === 7 && group.length && (key === 'rate' || key === 'earned'))
          n = combined(key, group, level, row.upgrades);
        else {
          if (!spec || code >= 2 ** 51) invalidCode();
          const [batch, unit] = basis(key, spec, level);
          n = batch * BigInt(Math.floor(code / 32)) * multiples[code >> 3 & 3] / unit;
        }
      }
      const z = tag < 28 ? tag - 16 : tag & 1 ? next() : 0;
      if (z >= 2 ** 28) invalidCode();
      n += BigInt(z & 1 ? -((z + 1) >> 1) : z >> 1);
      if (n < (tag >= 30 ? 2 ** 320 : LARGE)) invalidCode();
    } else if (tag === 32) n = next.big();
    else if (tag === 33) {
      for (let i = 0; i < 8; i++) scratch[i] = next.byte();
      n = float.getFloat64(0);
    } else n = levelCode(tag - 34, key, vault);
    const big = typeof n === 'bigint';
    const valid = rate ? big || Number.isFinite(n) : cash ? big : Number.isSafeInteger(n);
    if (!valid || n < 0) invalid('record field');
    // Mark projected cash fields until the other balances are known.
    row[key] = tag >= 28 && tag <= 31 && (key === 'overflow' || key === 'peakBalance' || key === 'balance') ? -n : n;
    if (seen.length < 16) seen.push(n);
  }
  return row;
}

export function lifetimeCounters(row) {
  const stats = { ...live, start: row.created };
  for (const key in measures) stats[key] = row[key];
  return stats;
}

const shared = state => [state.time, state.coins, state.earned, state.overflow];
export const packCounters = (bytes, stats, state) => encode(bytes, stats, shared(state), liveKeys);
export const unpackCounters = (next, state) => decode(next, shared(state));

// A full Vault leaves seven fees after the upgrade.
const carry = level => level > 1 ? vaultTerms(level - 1).fee * 7n : 0n;
const levelBound = bytes => 100 + 20 * bytes.length;
const prices = fee => [fee / 64n];

// Metadata rows and completed Vaults share the same report body. Recover
// formula-derived fields on read, without opening any journal or snapshot.
export function packRow(row, page) {
  const bytes = [], group = page?.group;
  const linked = page && (row.vault - 1) % VAULT_BUCKET;
  if (!linked) {
    put(bytes, row.completed ? 0 : row.version);
    put(bytes, row.vault);
  }
  for (const kind in row.counts) put(bytes, shops.indexOf(kind) + row.counts[kind] * 8);
  bytes.push(0);
  if (row.completed) {
    if (group) for (const code of group) put(bytes, code);
    bytes.push(0);
    // Store deviations from a full Vault. From level 9 the price ceiling
    // is a fixed fraction of the fee, so one max-price upgrade takes one byte.
    const at = bytes.length;
    // A peak covers the fee. Reserve 0 for full, 1 for the opening balance.
    const body = {
      ...row,
      group, deposits: row.earned,
      enteredAtMs: linked ? 0 : row.enteredAtMs,
      startBalance: linked ? 0n : carry(row.vault) - row.startBalance,
      earned: row.spent - row.fee,
      balance: row.peakBalance - row.exitBalance,
      peakBalance: row.peakBalance === 8n * row.fee ? 0n : row.peakBalance === row.startBalance ? 1n : row.peakBalance,
    };
    // The final workforce and output already establish lower bounds on
    // each peak. Only larger peaks need their own fields.
    for (const key in shown) if (body[key] === body[shown[key]]) body[key] = 0;
    encode(bytes, body, prices(row.fee));
    if (linked) {
      const base = page === true ? [] : firstBody(page.bucket, row.vault - linked);
      let n = 0;
      while (n < 127 && n < bytes.length && bytes[n] === base[n]) n++;
      bytes.splice(0, n, 128 + linked, n);
    } else if (!page && row.vault > levelBound(bytes)) {
      // Standalone rows need evidence for their level.
      bytes.length = at;
      body.peakBalance = row.peakBalance;
      encode(bytes, body, prices(row.fee), savedKeys, 'peakBalance');
    }
  } else {
    // Keep at least one full-size amount to support the level bound.
    encode(bytes, row, [row.earned === row.capacity ? null : row.capacity]);
    putId(bytes, row.id);
    putText(bytes, row.name === defaultName ? '' : row.name);
    put(bytes, row.asOf - row.enteredAtMs - row.elapsedMs);
    put(bytes, row.archivedAt === null ? 0 : row.archivedAt + 1);
    put(bytes, row.historyBytes);
  }
  return Uint8Array.from(bytes);
}

export function unpackRow(bytes) {
  return bytes instanceof Uint8Array ? readRow(bytes) : bytes;
}

// A linked row reuses up to 127 leading bytes of the page's first
// report. Its opening time and cash always follow the preceding exit.
function firstBody(bucket, expected) {
  if (!bucket?.length) throw Error('Missing Vault record');
  const first = readRecord(reader(bucket, 0, true));
  const next = reader(first, 0, true);
  const version = next(), vault = next();
  if (version || (expected && expected !== vault)) invalid('Vault record');
  return next.bytes.subarray(next.pos);
}

function readRow(bytes, position, bound, previous, base) {
  const linked = previous && bytes[0];
  if (linked) {
    const n = bytes[1];
    if (n == null || n > 127 || n > base.length || linked !== 128 + previous.vault % VAULT_BUCKET)
      invalid('Vault reference');
    bytes = joinBytes(base.subarray(0, n), bytes.subarray(2));
  }
  const next = reader(bytes);
  const version = linked ? 0 : next(), vault = linked ? previous.vault + 1 : next();
  if ((position && (version || position !== vault)) ||
      (vault > levelBound(bytes) && !(position && vault <= bound))) invalid('Vault record');
  const { capacity, fee } = vaultTerms(vault);
  const counts = {};
  let buildings = 0, entry;
  while ((entry = next())) {
    const kind = shops[entry & 7];
    if (!kind || entry < 8 || entry > 8 * 256 || counts[kind]) invalid('shop count');
    counts[kind] = entry >> 3;
    buildings += counts[kind];
  }
  const group = version ? null : [];
  if (group) while ((entry = next())) {
    if ((entry & 7) <= (group.at(-1) & 7) || weightOf(entry) > 360_000 || (entry >> 11 & 7) > 6 ||
        (entry >> 8 & 7) > 5 || !counts[shops[(entry & 7) - 1]])
      invalidCode();
    group.push(entry);
  }
  const row = decode(next, version ? [capacity] : prices(fee), vault, group);
  row.vault = vault;
  if (version) {
    row.version = version;
    row.id = next.id();
    row.name = next.text() || defaultName;
    row.created = row.enteredAtMs;
    row.asOf = row.created + row.elapsedMs + next();
    const archived = next();
    row.archivedAt = archived ? archived - 1 : null;
    row.historyBytes = next();
    row.capacity = capacity;
  } else {
    row.completed = true;
    row.fee = fee;
    if (linked) {
      if (row.enteredAtMs || row.startBalance) invalid('Vault reference');
      row.enteredAtMs = previous.enteredAtMs + previous.elapsedMs;
      if (!Number.isSafeInteger(row.enteredAtMs)) invalid('record field');
    }
    row.startBalance = linked ? previous.balance : carry(vault) - row.startBalance;
    const drop = row.balance < 0n ? row.earned + row.balance : row.balance;
    if (row.peakBalance < 0n) row.peakBalance = -row.peakBalance - row.earned + drop + row.startBalance;
    else if (row.peakBalance === 1n) row.peakBalance = row.startBalance;
    else row.peakBalance ||= capacity;
    row.exitBalance = row.peakBalance - drop;
    row.balance = row.exitBalance - fee;
    row.earned += row.exitBalance - row.startBalance;
    if (row.overflow < 0n) row.overflow = -row.overflow - row.earned;
    if (drop < 0n || row.startBalance < 0n || row.peakBalance > capacity ||
        row.balance < 0n || row.earned < 0n || row.overflow < 0n)
      invalid('Vault balance');
  }
  if (next.pos !== bytes.length) invalid('record size');
  row.counts = counts;
  row.buildings = buildings;
  if (!version) peaks(row, row);
  return finish(row);
}

// Bundle length-prefixed records under one IndexedDB key. Journal pages
// carry a repeat count at the end so extending a run costs no more space.
export function appendRecord(bucket, bytes, repeated = false) {
  const prefix = [];
  put(prefix, bytes.length + repeated);
  const result = joinBytes(bucket || [], prefix, bytes, Number(repeated));
  if (repeated) result[result.length - 1] = 1;
  return result;
}

function readRecord(next) {
  const size = next(), start = next.pos;
  next.pos += size;
  if (!size || next.pos > next.bytes.length) invalid('history record');
  return next.bytes.subarray(start, next.pos);
}
export function* records(bucket) {
  const next = reader(bucket, 0, true);
  while (next.pos < bucket.length) yield readRecord(next);
}

// Each page begins independently. Later entries can recover the
// opening clock and cash from the preceding exit in the same page.
export const VAULT_BUCKET = 16;
export function allVaults(bucket, page, pages) {
  // During a full scan the number of stored buckets bounds the level.
  const limit = pages?.length * VAULT_BUCKET;
  const base = firstBody(bucket);
  let last;
  return Array.from(records(bucket), (bytes, i) => {
    if (i >= VAULT_BUCKET) invalid('Vault bucket');
    return last = readRow(bytes, page * VAULT_BUCKET + i + 1, limit, last, base);
  });
}
export function readVault(bucket, vault, capacity) {
  // A single-level lookup uses the independently stored current capacity.
  const limit = typeof capacity === 'bigint' ? 100 + 10 * capacity.toString(16).length : 0;
  const base = firstBody(bucket);
  let level = vault - (vault - 1) % VAULT_BUCKET, last;
  for (const bytes of records(bucket)) {
    last = readRow(bytes, level++, limit, last, base);
    if (last.vault === vault) return last;
  }
  throw Error('Missing Vault record');
}
