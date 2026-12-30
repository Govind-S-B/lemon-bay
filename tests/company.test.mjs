import {
  test, equal, deepEqual, notEqual, ok, match, throws, rejects, session, seedLegendary, install, reload,
  stateText, company, memoryStorage,
} from './session.mjs';
import { vaultInfo, VERSION, checkFields, checkPerks } from './villages.mjs';
import { OPEN, RUSH_TIME } from '../src/simulation/rush.js';
import { PAGE } from '../src/persistence/journal.js';
import { developerSaves } from '../src/developer/library.js';

const seeded = run => async t => {
  seedLegendary(t);
  return run(await session({ plot: [-0.5, 0.5] }), t);
};

function alternatePlots(game, id, count) {
  for (let i = 0; i < count; i++) game.purchase('place', id, [i % 2 ? 0.5 : 4.5, 0.5]);
}

function startRush(game, id, wait) {
  wait(game.state.rush.first + OPEN - game.state.time);
  ok(game.purchase('rush', id));
}

async function verify(saves, id = saves.id) {
  const film = await saves.replay(id);
  deepEqual(film.seek(film.duration), film.snapshot);
  equal(film.step(0).nextId, 1);
  deepEqual(film.seek(film.duration), film.snapshot);
  deepEqual(film.snapshot, await saves.state(id));
  return film;
}

test('two writers on one revision cannot clobber the winning action or its history', seeded(async ({
  open, game, first, wait, saves,
}) => {
  const b = await open();
  const id = first();
  b.purchase('build', 'press', [4.5, 0.5]);
  await Promise.all([b.flush(), game.flush()]);
  deepEqual(b.state, game.state);
  deepEqual(b.state.sites[id].plot, [-0.5, 0.5]);
  equal((await saves.history()).length, 1);
  wait(15000);
  equal(b.purchase('collect', id), 5n);
  await b.flush();
  // The replay can open before this tab receives the revision notice.
  deepEqual((await saves.replay()).step(2), b.state);
  equal((await saves.history()).length, 2);
  equal(await game.refresh(), true);
  equal(game.purchase('collect', id), 0n);
  equal(game.state.coins, 5n);
  ok(game.purchase('place', id, [4.5, 0.5]));
  await game.flush();
  const c = await open();
  deepEqual(c.state.sites[id].plot, [4.5, 0.5]);
  equal(c.state.version, VERSION);
  await verify(c.saves);
}));

test('the first move after a resync survives an overlapping refresh', async () => {
  const { first, game, open, store } = await session();
  const id = first(), tab = await open();
  game.purchase('place', id, [4.5, 0.5]);
  tab.purchase('place', id, [-5.5, 0.5]);
  // Start a refresh while the losing tab is reading the winning move.
  const transact = store.transact;
  let refresh;
  store.transact = (write, run) => {
    store.transact = transact;
    const job = transact(write, run);
    refresh = tab.refresh();
    return job;
  };
  await new Promise(resolve => tab.onUpdate(resolve));
  ok(tab.purchase('place', id, [8.5, 0.5]));
  await Promise.all([tab.flush(), refresh]);
  const movie = await verify((await open()).saves);
  equal(movie.length, 3);
  deepEqual(movie.event(1).value, [4.5, 0.5]);
  deepEqual(movie.event(2).value, [8.5, 0.5]);
});

test('unavailable storage allows temporary play and write failure leaves last durable data intact', seeded(async ({
  game, store, first, wait, open,
}) => {
  equal(game.canSave(), false);
  const id = first();
  await game.flush();
  const saved = store.transact;
  store.transact = async () => {
    throw Error('quota');
  };
  wait(15000);
  equal(game.purchase('collect', id), 5n);
  await rejects(game.flush(), /quota/);
  equal(game.canSave(), false);
  ok(game.purchase('build', 'press', [4.5, 0.5]));
  equal(game.state.coins, 0n);
  store.transact = saved;
  const recovered = await open();
  equal(recovered.state.nextId, 2);
  equal(recovered.state.sites[id].till, 5n);
  await verify(recovered.saves);
}));

test('a reload credits real elapsed cycles once, preserves partial time and has no phantom actions', seeded(async ({
  game, wait, hire, open,
}) => {
  const id = hire();
  await game.flush();
  wait(3600005);
  await game.flush();
  const restored = await open();
  equal(restored.state.coins, 1204n);
  equal(restored.state.sites[id].elapsed, 5);
  equal(restored.purchase('toggle', id), true);
  await restored.flush();
  wait(60000);
  const paused = await open();
  equal(paused.state.sites[id].till, 5n);
  equal(paused.state.coins, 1204n);
  equal((await paused.saves.stats()).actions, 11);
  ok(paused.purchase('demolish', id));
  await paused.flush();
  equal((await open()).state.sites[id], undefined);
  await verify(paused.saves);
}));

test('UUID villages earn lazily, archiving freezes time and resuming excludes exactly the archived interval', seeded(async ({
  game, wait, saves, hire, open,
}) => {
  const id = hire(),
    old = saves.id;
  match(old, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const other = await saves.newGame('Downtown');
  notEqual(other, old);
  equal(game.state.coins, 0n);
  deepEqual(Object.keys(game.state.sites), ['vault']);
  wait(60006);
  const rows = await saves.list();
  equal(rows.length, 2);
  equal(rows[0].name, 'Downtown');
  equal(rows[1].balance, 4n); // Last saved summary, no background job.
  equal((await saves.stats(old)).balance, 24n); // Read-only catch-up.
  await saves.archive(old);
  const frozen = await saves.state(old);
  equal(frozen.coins, 24n);
  equal(frozen.sites[id].elapsed, 6);
  wait(10 * 86400000);
  deepEqual(await saves.state(old), frozen);
  equal(await saves.load(old), old);
  deepEqual(game.state, frozen);
  wait(2994);
  equal(game.state.coins, 25n);
  equal((await saves.stats()).passiveMs, 60006);
  equal((await saves.stats()).activeMs, 122994);
  await verify(saves);
  const replacement = await saves.archive();
  notEqual(replacement, old);
  equal((await open()).saves.id, replacement);
  equal((await saves.stats(old)).balance, 25n);
  await saves.remove(old);
  await rejects(saves.load(old), /not found/);
  deepEqual(
    (await saves.list()).map((r) => r.id),
    [replacement, other],
  );
  await rejects(saves.remove(''), /not found/);
}));

test('visibility, inactivity and offline accrual partition the entire running clock', seeded(async ({
  game, wait, open, first,
}) => {
  first();
  wait(10000);
  game.visibility(false);
  wait(50000);
  game.visibility(true);
  wait(120000);
  game.input();
  wait(15000);
  game.visibility(false);
  await game.flush();
  wait(5000);
  const resumed = await open();
  const stats = await resumed.saves.stats();
  checkFields(stats, { activeMs: 85000, passiveMs: 115000, elapsedMs: 200000 });
  equal(stats.vaults[0].elapsedMs, stats.elapsedMs);
  equal(stats.actions, 1);
}));

test('resuming a tab keeps activity recorded by another tab on the same decision', seeded(async ({
  game, first, open, clock,
}) => {
  const id = first();
  const other = await open();
  game.visibility(false);
  clock.now += 20000;
  other.tick();
  await other.flush();
  clock.now += 1000;
  game.visibility(true);
  equal(await game.refresh(), false);
  ok(game.purchase('place', id, [4.5, 0.5]));
  const copy = await open();
  const movie = await verify(copy.saves);
  equal(movie.event(1).activeMs, 20000);
  equal((await copy.saves.stats()).passiveMs, 1000);
}));

test('compressed pages, perk rolls, snapshots, filtered decisions and seeking all survive a reload', seeded(async ({
  game, wait, saves, hire, open, store,
}, t) => {
  const id = hire();
  wait(300000);
  const rare = game.purchase('build', 'press', [4.5, 0.5]);
  checkPerks(game.state, rare, { legendary: 100, lemonadeRow: true });
  ok(game.purchase('invest', rare, 5));
  equal(game.state.sites[rare].level, 5);
  equal(game.purchase('invest', rare, 1), false);
  const snapshots = [];
  for (let i = 0; i < 540; i++) {
    wait(i % 4 ? 3 : 0);
    ok(game.purchase('place', rare, [i % 2 ? 4.5 : 8.5, 0.5]));
    if (i % 29 === 0) snapshots.push([13 + i, structuredClone(game.state)]);
  }
  wait(60000);
  const lost = structuredClone(game.state.sites[rare]);
  game.purchase('demolish', rare);
  const rebuilt = game.purchase('build', 'press', lost.plot);
  checkPerks(game.state, rebuilt, {});
  equal(game.state.purchases.press, 2);
  await game.flush();
  const copy = await open();
  const film = await verify(copy.saves), direct = await verify(saves);
  for (const [i, expected] of snapshots.reverse()) {
    deepEqual(film.step(i), expected);
    deepEqual(direct.step(i), expected);
    deepEqual(direct.last, film.last);
  }
  deepEqual(film.seek(film.duration), game.state);
  const decisions = await saves.history(undefined, { action: 'demolish', vault: 1 });
  equal(decisions.length, 1);
  deepEqual(decisions[0].before, lost);
  equal(decisions[0].after, undefined);
  ok(decisions[0].before.till > 0n);
  equal((await saves.history(undefined, { kind: 'tower' })).length, 0);
  const stats = await saves.stats();
  ok(stats.historyBytes < stats.actions * 8);
  checkFields(stats, { peakBuildings: 2, moves: 540, demolitions: 1, upgrades: 4, actions: 554 });
  equal(stats.earned - stats.spent, game.state.coins);
  ok(stats.peakRate > stats.rate);
  equal(game.state.sites[id].manager, true);
  const current = saves.id;
  const keys = (tx) => tx.list(VERSION + '/' + current + '/');
  equal((await store.transact(false, keys)).length, 1); // One sealed history block.
  equal((await store.transact(false, tx => tx.get(VERSION + '/'))).length, 2); // Summary and snapshot.
  // Keep the encoded size intact and change just one stored payload byte.
  const read = store.transact.bind(store);
  t.mock.method(store, 'transact', (write, run) => read(write, tx => run({ ...tx,
    list(prefix) {
      const rows = tx.list(prefix);
      if (prefix.endsWith('/log/')) rows[0][5] ^= 1;
      return rows;
    },
  })), { times: 1 });
  await rejects(saves.replay(), /Inconsistent village history/);
  await saves.remove(current);
  equal((await store.transact(false, keys)).length, 0);
  equal((await saves.list()).length, 1);
}));

test('Rush Hour tickets replay across pages and paused intervals without rerolling or restarting', seeded(async ({
  game, wait, saves, first,
}) => {
  const id = first(),
    old = saves.id;
  alternatePlots(game, id, PAGE - 3);
  startRush(game, id, wait);
  ok(game.purchase('rush-win', id, 2000));
  wait(1000);
  ok(game.purchase('rush-win', id, 2600));
  const film = await verify(saves);
  equal(film.step(PAGE).sites[id].perks.rushHour.factor, 10);
  equal(film.step(PAGE + 1).sites[id].perks.rushHour.factor, 13);
  const before = structuredClone(game.state);
  const copy = await saves.state();
  copy.sites[id].perks.rushHour.factor = 1;
  copy.sites[id].plot[0] = -9.5;
  copy.rush.spent = false;
  copy.purchases.press = 7;
  deepEqual(game.state, before);
  film.last.after.perks.rushHour.factor = 1;
  equal(film.state.sites[id].perks.rushHour.factor, 13);
  await saves.archive();
  wait(86400000);
  await saves.load(old);
  deepEqual(game.state, before);
  wait(RUSH_TIME - 1000);
  equal(game.state.sites[id].perks.rushHour, undefined);
  await verify(saves);
}));

test('a real playthrough reaches price unlocks, records pre-fee peaks and ranks by Vault', seeded(async ({
  game, wait, saves, hire, open,
}) => {
  const id = hire();
  // Leave a staffed stand running for the first fee, then buy and staff
  // a Tower. Use actual sales and full Vaults. No balances are injected.
  wait(4_000_000_000);
  const tower = game.purchase('build', 'tower', [4.5, 0.5]);
  ok(tower && game.purchase('hire', tower));
  for (let vault = 1; vault <= 12; vault++) {
    wait(864000000000);
    while (game.purchase('invest', tower, 5)) {}
    wait(864000000000);
    const { capacity } = vaultInfo(game.state);
    equal(game.state.coins, capacity);
    ok(game.purchase('upgrade-vault', 'vault'));
  }
  equal(game.state.sites.vault.level, 13);
  equal(game.state.sites[tower].level, 44);
  ok(game.purchase('invest', id, 5));
  const stats = await saves.stats();
  equal(stats.vaults.length, 13);
  ok(stats.averageBankedRate < stats.autoRate);
  equal(stats.vaults.at(-1).averageBankedRate, 0);
  for (const v of stats.vaults.slice(0, -1)) {
    checkFields(v, { completed: true, peakBalance: v.exitBalance, fee: v.exitBalance - v.balance });
    equal(v.activeMs + v.passiveMs, v.elapsedMs);
    ok(Math.abs(v.averageBankedRate / ((Number(v.earned) * 1000) / v.elapsedMs) - 1) < 1e-10);
  }
  for (const [key, zero] of [['earned', 0n], ['spent', 0n], ['elapsedMs', 0]]) {
    equal(stats.vaults.reduce((sum, v) => sum + v[key], zero), stats[key], key);
  }
  ok(stats.overflow > 0n);
  ok(stats.balance > BigInt(Number.MAX_SAFE_INTEGER));
  equal(typeof JSON.parse(stateText(game.state)).coins, 'string');
  equal(typeof reload(game.state).coins, 'bigint');
  await game.flush();
  const restored = await open();
  deepEqual(restored.state, game.state);
  await verify(restored.saves);
  const old = saves.id;
  await saves.newGame('Empty');
  equal((await saves.leaderboard('peakRate'))[0].id, old);
  const rows = await saves.leaderboard('peakBalance', { vault: 8 });
  equal(rows.length, 1);
  checkFields(rows[0], { id: old, peakBalance: stats.vaults[7].peakBalance });
  await rejects(saves.leaderboard('unknown'), /numeric/);
}));

test('the public console asks before permanent removal and never deletes other local data', seeded(async ({
  game, saves,
}, t) => {
  const id = saves.id;
  const keys = ['lemon-bay-company-v4', 'coastal-grove-company-v1', 'lemon-bay-perk-icons', 'some-other-app'];
  let yes = false;
  install(t, {
    window: { confirm: () => yes },
    localStorage: {
      get length() { return keys.length; },
      key: (i) => keys[i],
      removeItem: (k) => keys.splice(keys.indexOf(k), 1),
    },
  });
  const api = developerSaves(game);
  deepEqual(api.legacy(), ['lemon-bay-company-v4', 'coastal-grove-company-v1']);
  equal(api.deleteLegacy(keys[0]), false);
  throws(() => api.deleteLegacy('some-other-app'), /Unknown/);
  equal(await api.delete(id), false);
  equal(api.id, id);
  yes = true;
  equal(api.deleteLegacy(keys[0]), true);
  deepEqual(keys, ['coastal-grove-company-v1', 'lemon-bay-perk-icons', 'some-other-app']);
  equal(await api.delete(id), true);
  notEqual(api.id, id);
}));

test('a visibility checkpoint or archiving a different save cannot invalidate a live Rush Hour', seeded(async ({
  game, wait, saves, first, open,
}) => {
  const old = saves.id;
  await saves.newGame('Arcade');
  const id = first();
  startRush(game, id, wait);
  await game.flush();
  const other = await open();
  wait(1000);
  other.visibility(false);
  await other.flush();
  equal(await game.refresh(), false);
  await saves.archive(old);
  ok(game.purchase('rush-win', id, 2200));
  equal(game.state.sites[id].perks.rushHour.factor, 11);
  await verify(saves);
}));

test('leaderboard can compare completed Vault times without loading entire play histories', seeded(async ({
  saves, game, wait, hire,
}) => {
  const players = [];
  for (const days of [950, 920]) {
    const id = await saves.newGame('Village ' + days);
    players.push(id);
    hire();
    wait(days * 86400000);
    ok(game.purchase('upgrade-vault', 'vault'));
  }
  const table = await saves.leaderboard('elapsedMs', { ascending: true, completedOnly: true, vault: 1 });
  deepEqual(
    table.map(({ id }) => id),
    players.reverse(),
  );
  equal((await saves.leaderboard('elapsedMs', { vault: 1 })).length, 3);
  deepEqual(await saves.leaderboard('elapsedMs', { vault: 2, completedOnly: true }), []);
  const api = developerSaves(game);
  const [gate] = await api.history(saves.id, { action: 'upgrade-vault', vault: 1 });
  equal((await api.at(saves.id, gate.index - 1)).sites.vault.level, 1);
  equal((await api.atTime(saves.id, gate.elapsedMs)).sites.vault.level, 2);
  equal((await api.at(saves.id, gate.index)).sites.vault.level, 2);
}));

test('input during a tab refresh keeps the recovered clock across a journal boundary', seeded(async ({
  game, first, open, wait, clock,
}) => {
  const id = first();
  alternatePlots(game, id, 254);
  game.visibility(false);
  const other = await open();
  clock.now += 20000;
  other.tick();
  await other.flush();
  clock.now += 1000;
  game.visibility(true);
  const refresh = game.refresh();
  const plot = [-5.5, 0.5];
  ok(game.purchase('place', id, plot));
  plot[0] = 10.5;
  wait(1000);
  equal(game.purchase('collect', id), 5n);
  equal(game.peakBalance, 5n);
  // A reload started before the refresh resolves must see both decisions.
  const copy = await open();
  equal(await refresh, false);
  const movie = await verify(copy.saves);
  deepEqual(movie.event(255).value, [-5.5, 0.5]);
  equal(movie.event(255).activeMs, 20000);
  equal(movie.event(256).activeMs, 21000);
  equal((await copy.saves.stats()).passiveMs, 1000);
}));

test('local edits and tied timestamps stay isolated across replays and history queries', async () => {
  const { game, first, saves, wait } = await session();
  const id = first();
  for (let i = 1; i <= 130; i++) {
    if (i !== 128) wait(10);
    ok(game.purchase('place', id, [i % 2 ? 4.5 : 0.5, 0.5]));
  }
  const film = await saves.replay();
  film.step(1).sites[id].name = 'Local edit';
  film.seek(film.duration);
  const tail = await saves.history(undefined, { from: film.duration - 10 });
  equal(tail[0].after.name, game.state.sites[id].name);
  const fresh = await saves.replay();
  deepEqual(fresh.seek(fresh.duration), game.state);
  const rows = await saves.history(undefined, { from: fresh.duration - 20 });
  deepEqual(rows.map(e => e.index), [128, 129, 130, 131]);
});

test('an overdue database closes without replacing temporary play', async (t) => {
  let expire, closed;
  const request = { result: { close() { closed = true; } } };
  install(t, { indexedDB: { open: () => request }, setTimeout: fn => { expire = fn; } });
  t.mock.method(console, 'warn', () => {});
  const pending = company();
  expire();
  const game = await pending;
  equal(game.canSave(), false);
  const id = game.purchase('build', 'press', [0.5, 0.5]);
  request.onsuccess();
  await game.flush();
  ok(closed && game.state.sites[id]);
});

test('a blocked or closed broadcast channel cannot interrupt a save', async (t) => {
  let deny = true;
  install(t, { BroadcastChannel: class {
    constructor() { if (deny) throw Error('Blocked'); }
    close() { this.closed = true; }
    postMessage() { ok(!this.closed); }
  } });
  for (deny of [true, false]) {
    const { game, first, open } = await session({ store: { ...memoryStorage(), persistent: true } });
    const id = first();
    game.close();
    await game.flush();
    ok((await open()).state.sites[id]);
  }
});

test('an idle window cannot replace a busier tab’s clock at the same instant', async () => {
  for (const op of ['move', 'archive', 'newGame', 'clock']) {
    const { game, first, open, clock, saves } = await session();
    const id = first(), idle = await open();
    clock.now += 40000;
    game.input();
    await game.flush();
    clock.now += 20001;
    idle.tick();
    if (op === 'move') idle.input();
    game.tick();
    if (op === 'move') ok(idle.purchase('place', id, [-4.5, 0.5]));
    if (op === 'archive') await idle.saves.archive();
    if (op === 'newGame') await idle.saves.newGame();
    await Promise.all([game.flush(), idle.flush()]);
    const copy = (await open()).saves;
    equal((await copy.stats(saves.id)).activeMs, 60001, op);
    if (op === 'move') equal((await verify(copy)).event(1).activeMs, 60001);
  }
});
