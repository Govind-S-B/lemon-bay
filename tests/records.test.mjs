import {
  test, equal, deepEqual, notEqual, ok, throws, rejects, stateText, session, memoryStorage,
} from './session.mjs';
import {
  act, advance, production, vaultInfo, newCompany, siteProduction, VERSION, build, hire, invest, collect,
  populate, upgradeQuote, checkDiscount,
} from './villages.mjs';
import { reader, put, putBig, putText } from '../src/storage/bytes.js';
import { decisions, timeline } from '../src/storage/replay.js';
import { decode, newJournal, record } from '../src/storage/journal.js';
import {
  VAULT_BUCKET, allVaults, appendRecord, readVault, afterAction, createRun, lifetimeCounters, packCounters,
  packRow, summary, unpackCounters, unpackRow, vaultShops,
} from '../src/storage/records.js';
import { schedule } from '../src/mechanics/rush.js';
import { packRun, unpackRun } from '../src/storage/snapshot.js';

function upgradeVault(run, cash = run.snapshot.coins) {
  const state = run.snapshot;
  ok(act(state, 'upgrade-vault', 'vault'));
  return afterAction(run, state, 'upgrade-vault', cash);
}

const checkRow = row => deepEqual(unpackRow(packRow(row)), row);

test('save summaries and Vault records recover precise amounts, rates, durations and shop counts', () => {
  const run = createRun(1_700_000_000_000, '港 🍋');
  const state = run.snapshot;
  checkRow(summary(run, state));
  const plots = { press: [0.5, 0.5], tower: [6.5, 0.5], factory: [6.5, 6.5] };
  state.coins = state.earned = 1_000_000n;
  for (const [kind, plot] of Object.entries(plots)) {
    const cash = state.coins;
    build(state, kind, plot);
    afterAction(run, state, 'build', cash);
    checkRow(summary(run, state));
  }
  run.activeMs = 15000;
  run.paused = 341;
  advance(state, state.time + 90000);
  state.sites.vault.level = 2048;
  state.sites['tower-2'].level = 2010;
  state.earned += vaultInfo(state).capacity - state.coins;
  state.coins = vaultInfo(state).capacity;
  const completed = upgradeVault(run);
  checkRow(completed);
  const { batch, rate } = production('tower', 2080);
  const atRate = rate => ({ ...completed, topLevel: 2080, peakLevel: 2080, rate, peakRate: rate });
  for (const delta of [-1n, 1n, 2n ** 60n])
    checkRow({ ...atRate(rate + delta), overflow: 2_000_000n * batch - completed.earned + delta });
  const stage = atRate(rate + production('factory', 2075).rate + 1n);
  checkRow(stage);
  ok(packRow(stage, true).length < 100);
  run.archivedAt = state.time + run.paused;
  const row = summary(run, state);
  deepEqual(lifetimeCounters(unpackRow(packRow(row))), run.lifetime);
  checkRow(row);
  const bytes = [];
  packCounters(bytes, run.stage, state);
  deepEqual(unpackCounters(reader(bytes), state), run.stage);
});

test('record decoding rejects missing bytes and implausible levels before expanding Vault terms', () => {
  const run = createRun(0), state = run.snapshot;
  const row = summary(run, state);
  // Even an exact match with the capacity must justify expanding a large Vault.
  state.sites.vault.level = 4096;
  state.coins = state.earned = vaultInfo(state).capacity;
  checkRow(summary(run, state));
  const data = packRow(row);
  throws(() => unpackRow(data.slice(0, -1)));
  throws(() => unpackRow(packRow({ ...row, vault: Number.MAX_SAFE_INTEGER })), /Invalid Vault/);
});

test('consecutive Vault upgrades retain an opening balance that was also the peak', () => {
  const run = createRun(0), state = run.snapshot;
  state.sites.vault.level = 4096;
  state.coins = state.earned = vaultInfo(state).capacity;
  upgradeVault(run);
  let bucket;
  for (let i = 0; i < 2; i++) {
    const row = upgradeVault(run);
    equal(row.startBalance, row.peakBalance);
    checkRow(row);
    const data = packRow(row, { bucket });
    ok(data.length < 24);
    bucket = appendRecord(bucket, data);
    deepEqual(readVault(bucket, row.vault, vaultInfo(state).capacity), row);
  }
});

test('completed Vault buckets retain both full and partial balances across a boundary', () => {
  const run = createRun(1000);
  const state = run.snapshot;
  const history = [], buckets = [];
  for (let index = 0; index <= VAULT_BUCKET; index++) {
    const { capacity } = vaultInfo(state);
    state.earned += capacity - state.coins;
    state.coins = capacity - BigInt(index);
    const row = upgradeVault(run);
    history.push(row);
    const page = Math.floor(index / VAULT_BUCKET);
    buckets[page] = appendRecord(buckets[page], packRow(row));
    deepEqual(readVault(buckets[page], row.vault), row);
  }
  deepEqual(buckets.flatMap(allVaults), history);
  throws(() => allVaults(buckets[0].slice(0, -1)));
});

test('a full Vault remains readable when its exact gross sales also predict its peak', () => {
  const run = createRun(1), state = run.snapshot;
  state.coins = 1_000_000n;
  const id = act(state, 'build', 'tower', [0.5, 0.5], { random: () => 0.99 });
  Object.assign(state.sites[id], { level: 2080, manager: true, auto: true });
  state.sites.vault.level = 2048;
  run.stage.startBalance = state.coins = 7n * vaultInfo(state).fee;
  state.sites.vault.level++;
  const { capacity } = vaultInfo(state), { period, batch } = production('tower', 2080);
  advance(state, state.time + Number(capacity / batch) * period);
  deepEqual(state.earned + state.overflow, capacity);
  checkRow(upgradeVault(run, capacity));
});

test('partial Vaults share a bucket across a Tower milestone without losing smaller sales', () => {
  const run = createRun(1), state = run.snapshot, day = 86400000;
  state.coins = state.earned = 2_000_000n;
  for (const [kind, x] of [['press', -6.5], ['tower', 0.5]]) {
    const id = act(state, 'build', kind, [x, 0.5], { random: () => 0.99 });
    hire(state, id);
  }
  state.sites.vault.level = 4097;
  state.sites['tower-2'].level = 4128;
  let bucket;
  for (let i = 0; i < 4; i++) {
    advance(state, state.time + 25 * day);
    const cash = state.coins;
    invest(state, 'tower-2', 1);
    afterAction(run, state, 'invest', cash, 1);
    advance(state, state.time + (i === 3 ? 220 : 120) * day);
    const row = upgradeVault(run);
    const data = packRow(row, true);
    if (i) ok(data.length < 100);
    bucket = appendRecord(bucket, data);
    deepEqual(readVault(bucket, row.vault, vaultInfo(state).capacity), row);
  }
  throws(() => readVault(bucket, 4100 + VAULT_BUCKET, vaultInfo(state).capacity), /Invalid Vault/);
});

test('linked Vaults keep mixed bonuses and reject a wrong page or position', () => {
  const run = createRun(100), state = run.snapshot;
  state.coins = state.earned = 2_000_000n;
  const ids = populate(state, [
    ['tower', 0.5, 0.5], ['factory', 5.5, 0.5], ['market', 5, -5], ['coffee', 0, -5], ['pizza', -5, 0],
  ], 0.01, true);
  checkDiscount(state, ids[0], 10);
  state.sites.vault.level = 4097;
  for (const id of ids) state.sites[id].level = upgradeQuote(state, id).limit - 1;
  let bucket;
  for (let i = 0; i < VAULT_BUCKET; i++) {
    const cash = vaultInfo(state).capacity - BigInt(i + 1);
    state.earned += cash - state.coins;
    state.coins = cash;
    // Alternating purchases change the production mix at the same top level.
    for (const id of i % 2 ? [ids[0]] : ids) {
      const before = state.coins;
      invest(state, id, 1);
      afterAction(run, state, 'invest', before, 1);
    }
    const row = upgradeVault(run), group = vaultShops(state, row);
    equal(group.length, ids.length);
    const bytes = packRow(row, { bucket, group });
    if (i) {
      ok(bytes.length < 60);
      const bad = bytes.slice();
      bad[0] ^= 1;
      throws(() => readVault(appendRecord(bucket, bad), row.vault, vaultInfo(state).capacity), /Vault reference/);
      throws(() => packRow({ ...row, vault: row.vault + VAULT_BUCKET }, { bucket, group }), /Vault record/);
    }
    bucket = appendRecord(bucket, bytes);
    deepEqual(readVault(bucket, row.vault, vaultInfo(state).capacity), row);
  }
});

test('packed columns preserve exact clocks, targets, rolls and values through every merge boundary', () => {
  const expected = [], pages = [], state = { sites: {}, nextId: 1 };
  let log = newJournal();
  let activeMs = 0, elapsedMs = 0;
  for (let i = 0; i < 801; i++) {
    const dt = i === 500 ? 2 ** 36 : i % 7 ? (i * 337) % 16384 : 0;
    activeMs += dt;
    elapsedMs += dt + (i % 19 ? 0 : 2 ** 40 + i);
    const action = ['build', 'place', 'rush-win', 'invest', 'upgrade-vault'][i % 5];
    const kind = i % 5 === 4 ? 'vault' : Math.floor(i / 5) % 2 ? 'press' : 'coffee';
    if (action === 'build') state.nextId++;
    const id = kind === 'vault' ? kind : kind + '-' + (state.nextId - 1);
    const e = { index: i + 1, elapsedMs, activeMs, action, kind, id };
    if (action === 'build') {
      e.perks = { luckyLemon: true, legendary: [10, 25, 100][i % 3], industrialSupply: true };
      state.sites[id] = { perks: e.perks };
    }
    if (action === 'build' || action === 'place') e.value = kind === 'press' ? [-20.5, 20.5] : [20, -20];
    if (action === 'rush-win') e.value = 2000 + 200 * (i % 40);
    if (action === 'invest') e.value = i % 2 ? 1 : 5;
    expected.push(e);
    const page = record(log, state, elapsedMs, activeMs, action, id, e.value);
    if (page) pages.push(page);
    if (i % 32 < 2 || i % 32 === 31 || i === 800) {
      log = structuredClone(log);
      const events = decode(log, pages);
      deepEqual([...events], expected);
      deepEqual(timeline(1, elapsedMs, events).gate(4), expected[14]);
    }
  }
  throws(() => decode(log, pages.slice(1)));
  throws(() => decode({ ...log, tail: log.tail.slice(1) }, pages));
  throws(() => decode({ ...log, active: log.active + 1 }, pages));
  pages[0][16] ^= 1;
  throws(() => decode(log, pages), /Inconsistent/);
});

function recording(count) {
  const state = newCompany(1), log = newJournal(), pages = [];
  const plot = [0.5, 0.5];
  const id = act(state, 'build', 'press', plot);
  record(log, state, 0, 0, 'build', id, plot);
  for (let i = 1; i < count; i++) {
    const time = i * 15000;
    advance(state, time + 1);
    collect(state, id, 5n);
    const page = record(log, state, time, time, 'collect', id);
    if (page) pages.push(page);
  }
  return { state, log, pages };
}

test('repeated pages allow exact forward and reverse seeks without expanding the whole history', () => {
  const n = 8192;
  const { state, log, pages } = recording(n);
  ok(log.bytes < n / 20);
  for (let i = 2; i < pages.length; i++) {
    deepEqual(pages[i], pages[1]);
    log.bytes -= pages[i].length;
    pages[i] = pages[1];
  }
  const movie = timeline(1, log.elapsed, decode(log, pages));
  deepEqual(movie.step(n), state);
  for (const i of [1, 4000, 64, 257, 4096, 512, n]) {
    const saved = movie.step(i);
    equal(saved.coins, BigInt(i - 1) * 5n);
    equal(movie.last.index, i);
    equal(movie.last.deposited, i === 1 ? 0n : 5n);
    equal(movie.event(i - 1).elapsedMs, (i - 1) * 15000);
  }
  const filter = { from: log.elapsed - 15000 };
  const rows = decisions(1, log.elapsed, decode(log, structuredClone(pages)), filter);
  deepEqual(rows.map((e) => e.index), [n - 1, n]);
  deepEqual(rows[1], movie.last);
  equal(movie.length, n);
  equal(movie.event(-1), undefined);
  equal(movie.event(n), undefined);
  movie.event(0).value[0] = 7.5;
  deepEqual(decode(log, pages).at(0).value, [0.5, 0.5]);
});

function roundtrip(run) {
  const data = packRun(run);
  const row = packRow(summary(run, run.snapshot));
  const copy = unpackRun(data, unpackRow(row));
  deepEqual(copy.snapshot, run.snapshot);
  deepEqual(summary(copy, copy.snapshot), summary(run, run.snapshot));
  return data.length + row.length;
}

test('binary fields preserve quarter-work clocks, large values and arbitrary UTF-16 names', () => {
  const bytes = [];
  const values = [0, 127, 128, 16383, 16384, 2 ** 31, Number.MAX_SAFE_INTEGER];
  const big = [0n, 126n, 127n, (1n << 53n) - 1n, 1n << 53n, 10n ** 2000n + 1n];
  const title = 'Grüße 🍋 กำไร \ud835';
  for (const x of values) put(bytes, x);
  for (const x of big) putBig(bytes, x);
  putText(bytes, title);
  const next = reader(Uint8Array.from(bytes));
  for (const x of values) equal(next(), x);
  for (const x of big) equal(next.big(), x);
  equal(next.text(), title);
  equal(next.pos, bytes.length);
  throws(next);
  throws(() => put(bytes, Number.MAX_SAFE_INTEGER + 1));
  throws(() => putBig(bytes, -1n));
});

test('full-field layouts survive snapshots, ID gaps, suffix gaps, crew and large balances', () => {
  const run = createRun(1700000000000, 'Lemon 🍋');
  const s = run.snapshot;
  s.sites.vault.level = 2000;
  s.earned = s.coins = 10n ** 300n + 1n;
  for (let i = 1; i <= 195; i++) {
    const p = [-18.5 + (i % 14) * 3, -18.5 + Math.floor(i / 14) * 3];
    const id = act(s, 'build', 'press', p, { random: () => i % 3 ? .99 : .002 });
    if (i % 2 === 0) act(s, 'hire', id);
    if (i % 4 === 0) act(s, 'toggle', id);
  }
  equal(Object.keys(s.sites).length, 196);
  s.sites['press-2'].level = 1800;
  const manual = s.sites['press-3'];
  manual.name = 'חנות 🍋';
  manual.level = 1801;
  manual.till = siteProduction(manual).capacity;
  schedule(s, s.time - 25000);
  advance(s, s.time + 5301);
  s.sites['press-1'].elapsed = 1.25;
  const full = roundtrip(run);
  // A full till fits in a flag. One dollar less needs the exact balance.
  manual.till--;
  ok(roundtrip(run) > full + 100);
  manual.till++;
  equal(act(s, 'demolish', 'press-1'), true);
  ok(roundtrip(run) <= full + 4);
  equal(act(s, 'demolish', 'press-193'), true);
  ok(roundtrip(run) < stateText(s).length / 10);
  throws(() => unpackRun(packRun(run).slice(0, 20), summary(run, s)));
});

test('clock saves update only the index and retain passive earnings and Rush Hour timing', async () => {
  const storage = memoryStorage();
  const writes = [];
  const store = {
    ...storage,
    transact: (write, run) => storage.transact(write, tx => run({
      ...tx,
      put(key, value) {
        writes.push(key);
        tx.put(key, value);
      },
    })),
  };
  const { game, open, hire, wait } = await session({ start: 1700000000000, store });
  hire({ live: false });
  await game.flush();
  writes.length = 0;
  wait(25000);
  await game.flush();
  deepEqual(writes, [VERSION + ':']);
  deepEqual((await open()).state, game.state);
  wait(3600000);
  await game.flush();
  const restored = await open();
  deepEqual(restored.state, game.state);
  deepEqual(await restored.saves.stats(), await game.saves.stats());
});

test('an archived village keeps a pending offline milestone until its first live tick', async () => {
  const { game, open, clock, hire } = await session();
  const village = game.saves.id;
  hire({ live: false });
  const previousPeak = game.peakBalance;
  await game.saves.newGame();
  clock.now += 900000;
  await game.saves.archive(village);
  await game.saves.load(village);
  const reopened = await open();
  equal(reopened.peakBalance, previousPeak);
  ok(reopened.state.coins > previousPeak);
  equal((await reopened.saves.stats()).peakBalance, reopened.state.coins);
  clock.now += 25000;
  reopened.tick();
  await reopened.flush();
  const saved = await open();
  equal(saved.peakBalance, reopened.state.coins);
});

test('identical sealed pages stay exact across reopen, further purchases and random seeks', async () => {
  let { store, open, clock, first, game } = await session();
  const id = first();
  const pages = () => store.transact(false, tx => tx.list(VERSION + '/' + game.saves.id + '/log/'));
  for (let n = 1; n <= 2048; n++) {
    clock.now += 15000;
    equal(game.purchase('collect', id), 5n);
    if (n % 128 === 0) await game.flush();
    if (n === 1024) game = await open();
  }
  ok((await pages()).length < 8);
  const restored = await open();
  const movie = await restored.saves.replay();
  deepEqual(movie.step(2049), game.state);
  for (const n of [1024, 1, 256, 2048, 512])
    equal(movie.step(n).coins, BigInt(n - 1) * 5n);
});

test('a sparse replay checkpoint preserves a replacement shop and both clocks on reload', async () => {
  const { store, open, game, clock, hire } = await session();
  const paid = hire();
  clock.now += 1000000;
  let id, before;
  for (let i = 11; i <= 8351; i++) {
    clock.now += 150 + (i * 331) % 1523;
    if (i % 29 === 11) ok(id = game.purchase('build', 'press', [5.5, 0.5]));
    else if (i % 29 === 10) ok(game.purchase('demolish', id));
    else ok(game.purchase('place', paid, [i % 2 ? -5.5 : -9.5, 0.5]));
    if (i === 8200) before = structuredClone(game.state);
    if (!(i % 64)) await game.flush();
  }
  await game.flush();
  const rows = await store.transact(false, tx => tx.list(VERSION + '/' + game.saves.id + '/log/'));
  ok(rows.some(Array.isArray));
  const film = await (await open()).saves.replay();
  deepEqual(film.step(8351), game.state);
  const { activeMs, elapsedMs } = await game.saves.stats();
  equal(film.last.elapsedMs, elapsedMs);
  equal(film.last.activeMs, activeMs);
  ok(activeMs > 0 && activeMs < elapsedMs);
  deepEqual(film.step(8200), before);
  deepEqual(film.step(8351), game.state);
});

test('incompatible saves are listed, never overwritten and deleted only explicitly', async () => {
  const store = memoryStorage();
  const id = crypto.randomUUID();
  const old = { id, version: VERSION - 1, snapshot: '{}' };
  const key = 'run/' + id + '/snapshot';
  await store.transact(true, tx => {
    tx.put(key, old);
    tx.put('list/' + id, { id, version: old.version });
    tx.put('current', { id, revision: crypto.randomUUID() });
  });
  const read = name => store.transact(false, tx => tx.get(name));
  const { game, saves, open } = await session({ store, start: 7000 });
  notEqual(saves.id, id);
  equal(game.hasOlderSaves, true);
  equal((await read('current')).id, id);
  equal((await saves.list()).find(r => r.id === id).compatible, false);
  await rejects(saves.load(id), /another version/);
  deepEqual(await read(key), old);
  const later = crypto.randomUUID();
  await store.transact(true, tx => {
    tx.put('list/' + later, { id: later, version: old.version });
    tx.put('run/' + later + '/snapshot', { ...old, id: later });
  });
  const active = await saves.newGame('Modern village');
  equal((await store.transact(false, tx => tx.list('list/'))).length, 2);
  equal((await saves.list()).filter(row => !row.compatible).length, 2);
  await saves.remove(later);
  deepEqual(await read(key), old);
  equal((await read('current')).id, id);
  await saves.remove(id);
  equal(await read('current'), undefined);
  equal((await saves.list()).length, 2);
  equal((await open()).saves.id, active);
});
