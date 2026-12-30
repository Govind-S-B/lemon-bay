import { test, assert } from './fixtures.mjs';
import { company } from '../game/company.js';
import { memoryStorage } from '../game/storage.js';
import { serialize, vaultInfo, VERSION } from '../game/economy.js';
import { OPEN, RUSH_TIME } from '../game/rush.js';
import { developerSaves } from '../game/library.js';

async function setup(t, start = 1000) {
  let now = start;
  const store = memoryStorage();
  const open = () => company({ store, now: () => now });
  // This village's first paid stand is 100× with Lemonade Row.
  t.mock.method(crypto, 'randomUUID', () => '00000000-0000-4000-8000-000000011681', { times: 1 });
  const game = await open();
  const first = () => game.purchase('build', 'press', [-0.5, 0.5]);
  function wait(dt) {
    now += dt;
    game.tick();
  }
  function hire() {
    const id = first();
    for (let i = 0; i < 8; i++) {
      wait(15000);
      assert.equal(game.purchase('collect', id), 5n);
    }
    assert.ok(game.purchase('hire', id));
    return id;
  }
  return { game, saves: game.saves, first, hire, store, open, wait, now: () => now };
}
async function verify(saves, id = saves.id) {
  const film = await saves.replay(id);
  assert.deepEqual(film.seek(film.duration), film.snapshot);
  assert.equal(film.step(0).nextId, 1);
  assert.deepEqual(film.seek(film.duration), film.snapshot);
  assert.deepEqual(film.snapshot, await saves.state(id));
  return film;
}

test('two writers on one revision cannot clobber the winning action or its history', async (t) => {
  const { open, game, first, wait, saves } = await setup(t);
  const b = await open();
  const id = first();
  b.purchase('build', 'press', [4.5, 0.5]);
  await Promise.all([b.flush(), game.flush()]);
  assert.deepEqual(b.state, game.state);
  assert.deepEqual(b.state.sites[id].plot, [-0.5, 0.5]);
  assert.equal((await saves.history()).length, 1);
  wait(15000);
  assert.equal(b.purchase('collect', id), 5n);
  await b.flush();
  assert.equal(await game.refresh(), true);
  assert.equal(game.purchase('collect', id), 0n);
  assert.equal(game.state.coins, 5n);
  assert.ok(game.purchase('place', id, [4.5, 0.5]));
  await game.flush();
  const c = await open();
  assert.deepEqual(c.state.sites[id].plot, [4.5, 0.5]);
  assert.equal(c.state.version, VERSION);
  await verify(c.saves);
});

test('unavailable storage allows temporary play and write failure leaves last durable data intact', async (t) => {
  const { game, store, first, wait, open } = await setup(t);
  assert.equal(game.canSave(), false);
  const id = first();
  await game.flush();
  const saved = store.transact;
  store.transact = async () => {
    throw Error('quota');
  };
  wait(15000);
  assert.equal(game.purchase('collect', id), 5n);
  await assert.rejects(game.flush(), /quota/);
  assert.equal(game.canSave(), false);
  assert.ok(game.purchase('build', 'press', [4.5, 0.5]));
  assert.equal(game.state.coins, 0n);
  store.transact = saved;
  const recovered = await open();
  assert.equal(recovered.state.nextId, 2);
  assert.equal(recovered.state.sites[id].till, 5n);
  await verify(recovered.saves);
});

test('a reload credits real elapsed cycles once, preserves partial time and has no phantom actions', async (t) => {
  const { game, wait, hire, open } = await setup(t);
  const id = hire();
  await game.flush();
  wait(3600005);
  await game.flush();
  const restored = await open();
  assert.equal(restored.state.coins, 1204n);
  assert.equal(restored.state.sites[id].elapsed, 5);
  assert.equal(restored.purchase('toggle', id), true);
  await restored.flush();
  wait(60000);
  const paused = await open();
  assert.equal(paused.state.sites[id].till, 5n);
  assert.equal(paused.state.coins, 1204n);
  assert.equal((await paused.saves.stats()).actions, 11);
  assert.ok(paused.purchase('demolish', id));
  await paused.flush();
  assert.equal((await open()).state.sites[id], undefined);
  await verify(paused.saves);
});

test('UUID villages earn lazily, archiving freezes time and resuming excludes exactly the archived interval', async (t) => {
  const { game, wait, saves, hire, open } = await setup(t);
  const id = hire(),
    old = saves.id;
  assert.match(old, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const other = await saves.newGame('Downtown');
  assert.notEqual(other, old);
  assert.equal(game.state.coins, 0n);
  assert.deepEqual(Object.keys(game.state.sites), ['vault']);
  wait(60006);
  const rows = await saves.list();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'Downtown');
  assert.equal(rows[1].balance, 4n); // Last saved summary, no background job.
  assert.equal((await saves.stats(old)).balance, 24n); // Read-only catch-up.
  await saves.archive(old);
  const frozen = await saves.state(old);
  assert.equal(frozen.coins, 24n);
  assert.equal(frozen.sites[id].elapsed, 6);
  wait(10 * 86400000);
  assert.deepEqual(await saves.state(old), frozen);
  assert.equal(await saves.load(old), old);
  assert.deepEqual(game.state, frozen);
  wait(2994);
  assert.equal(game.state.coins, 25n);
  assert.equal((await saves.stats()).passiveMs, 60006);
  assert.equal((await saves.stats()).activeMs, 122994);
  await verify(saves);
  const replacement = await saves.archive();
  assert.notEqual(replacement, old);
  assert.equal((await open()).saves.id, replacement);
  assert.equal((await saves.stats(old)).balance, 25n);
  await saves.remove(old);
  await assert.rejects(saves.load(old), /not found/);
  assert.deepEqual(
    (await saves.list()).map((r) => r.id),
    [replacement, other],
  );
  await assert.rejects(saves.remove(''), /not found/);
});

test('visibility, inactivity and offline accrual partition the entire running clock', async (t) => {
  const { game, wait, open, first } = await setup(t);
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
  assert.equal(stats.activeMs, 85000);
  assert.equal(stats.passiveMs, 115000);
  assert.equal(stats.elapsedMs, 200000);
  assert.equal(stats.vaults[0].elapsedMs, stats.elapsedMs);
  assert.equal(stats.actions, 1);
});

test('compressed pages, perk rolls, snapshots, filtered decisions and seeking all survive a reload', async (t) => {
  const { game, wait, saves, hire, open, store } = await setup(t);
  const id = hire();
  wait(300000);
  const rare = game.purchase('build', 'press', [4.5, 0.5]);
  assert.deepEqual(game.state.sites[rare].perks, { legendary: 100, lemonadeRow: true });
  assert.ok(game.purchase('invest', rare, 5));
  assert.equal(game.state.sites[rare].level, 5);
  assert.equal(game.purchase('invest', rare, 1), false);
  const snapshots = [];
  for (let i = 0; i < 540; i++) {
    wait(i % 4 ? 3 : 0);
    assert.ok(game.purchase('place', rare, [i % 2 ? 4.5 : 8.5, 0.5]));
    if (i % 29 === 0) snapshots.push([13 + i, structuredClone(game.state)]);
  }
  wait(60000);
  const lost = structuredClone(game.state.sites[rare]);
  game.purchase('demolish', rare);
  const rebuilt = game.purchase('build', 'press', lost.plot);
  assert.deepEqual(game.state.sites[rebuilt].perks, {});
  assert.equal(game.state.purchases.press, 2);
  await game.flush();
  const copy = await open();
  const film = await verify(copy.saves);
  for (const [i, expected] of snapshots.reverse()) assert.deepEqual(film.step(i), expected);
  assert.deepEqual(film.seek(film.duration), game.state);
  const decisions = await saves.history(undefined, { action: 'demolish', vault: 1 });
  assert.equal(decisions.length, 1);
  assert.deepEqual(decisions[0].before, lost);
  assert.equal(decisions[0].after, undefined);
  assert.ok(decisions[0].before.till > 0n);
  assert.equal((await saves.history(undefined, { kind: 'tower' })).length, 0);
  const stats = await saves.stats();
  assert.ok(stats.historyBytes < stats.actions * 8);
  assert.equal(stats.peakBuildings, 2);
  assert.equal(stats.moves, 540);
  assert.equal(stats.demolitions, 1);
  assert.equal(stats.upgrades, 4);
  assert.equal(stats.actions, 554);
  assert.equal(stats.earned - stats.spent, game.state.coins);
  assert.ok(stats.peakRate > stats.rate);
  assert.equal(game.state.sites[id].manager, true);
  const current = saves.id;
  const keys = (tx) => tx.list('run/' + current + '/');
  assert.equal((await store.transact(false, keys)).length, 3);
  await saves.remove(current);
  assert.equal((await store.transact(false, keys)).length, 0);
  assert.equal((await saves.list()).length, 1);
});

test('Rush Hour tickets replay across pages and paused intervals without rerolling or restarting', async (t) => {
  const { game, wait, saves, first } = await setup(t);
  const id = first(),
    old = saves.id;
  for (let i = 0; i < 253; i++) game.purchase('place', id, [i % 2 ? 0.5 : 4.5, 0.5]);
  wait(game.state.rush.first + OPEN - game.state.time);
  assert.ok(game.purchase('rush', id));
  assert.ok(game.purchase('rush-win', id, 2000));
  wait(1000);
  assert.ok(game.purchase('rush-win', id, 2600));
  const film = await verify(saves);
  assert.equal(film.step(256).sites[id].perks.rushHour.factor, 10);
  assert.equal(film.step(257).sites[id].perks.rushHour.factor, 13);
  const before = structuredClone(game.state);
  await saves.archive();
  wait(86400000);
  await saves.load(old);
  assert.deepEqual(game.state, before);
  wait(RUSH_TIME - 1000);
  assert.equal(game.state.sites[id].perks.rushHour, undefined);
  await verify(saves);
});

test('a real playthrough reaches price unlocks, records pre-fee peaks and ranks by Vault', async (t) => {
  const { game, wait, saves, hire, open } = await setup(t);
  const id = hire();
  // Leave a staffed stand running for the first fee, then buy and staff
  // a Tower. Use actual sales and full Vaults. No balances are injected.
  wait(4_000_000_000);
  const tower = game.purchase('build', 'tower', [4.5, 0.5]);
  assert.ok(tower && game.purchase('hire', tower));
  for (let vault = 1; vault <= 12; vault++) {
    wait(864000000000);
    while (game.purchase('invest', tower, 5)) {}
    wait(864000000000);
    const { capacity } = vaultInfo(game.state);
    assert.equal(game.state.coins, capacity);
    assert.ok(game.purchase('upgrade-vault', 'vault'));
  }
  assert.equal(game.state.sites.vault.level, 13);
  assert.equal(game.state.sites[tower].level, 44);
  assert.ok(game.purchase('invest', id, 5));
  const stats = await saves.stats();
  assert.equal(stats.vaults.length, 13);
  assert.ok(stats.averageBankedRate < stats.autoRate);
  assert.equal(stats.vaults.at(-1).averageBankedRate, 0);
  for (const v of stats.vaults.slice(0, -1)) {
    assert.equal(v.completed, true);
    assert.equal(v.peakBalance, v.exitBalance);
    assert.equal(v.fee, v.exitBalance - v.balance);
    assert.equal(v.activeMs + v.passiveMs, v.elapsedMs);
    assert.ok(Math.abs(v.averageBankedRate / ((Number(v.earned) * 1000) / v.elapsedMs) - 1) < 1e-10);
  }
  assert.equal(
    stats.vaults.reduce((s, v) => s + v.earned, 0n),
    stats.earned,
  );
  assert.equal(
    stats.vaults.reduce((s, v) => s + v.spent, 0n),
    stats.spent,
  );
  assert.equal(
    stats.vaults.reduce((s, v) => s + v.elapsedMs, 0),
    stats.elapsedMs,
  );
  assert.ok(stats.overflow > 0n);
  assert.ok(stats.balance > BigInt(Number.MAX_SAFE_INTEGER));
  assert.equal(typeof JSON.parse(serialize(game.state)).coins, 'string');
  await game.flush();
  const restored = await open();
  assert.deepEqual(restored.state, game.state);
  await verify(restored.saves);
  const old = saves.id;
  await saves.newGame('Empty');
  assert.equal((await saves.leaderboard('peakRate'))[0].id, old);
  const rows = await saves.leaderboard('peakBalance', { vault: 8 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, old);
  assert.equal(rows[0].peakBalance, stats.vaults[7].peakBalance);
  await assert.rejects(saves.leaderboard('unknown'), /numeric/);
});

test('the public console asks before permanent removal and never deletes other local data', async (t) => {
  const { game, saves } = await setup(t);
  const id = saves.id;
  const keys = ['lemon-bay-company-v4', 'coastal-grove-company-v1', 'lemon-bay-perk-icons', 'some-other-app'];
  let yes = false;
  const before = globalThis.window,
    previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  globalThis.window = { confirm: () => yes };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return keys.length;
      },
      key: (i) => keys[i],
      removeItem: (k) => keys.splice(keys.indexOf(k), 1),
    },
  });
  t.after(() => {
    if (before === undefined) delete globalThis.window;
    else globalThis.window = before;
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const api = developerSaves(game);
  assert.deepEqual(api.legacy(), ['lemon-bay-company-v4', 'coastal-grove-company-v1']);
  assert.equal(api.deleteLegacy(keys[0]), false);
  assert.throws(() => api.deleteLegacy('some-other-app'), /Unknown/);
  assert.equal(await api.delete(id), false);
  assert.equal(api.id, id);
  yes = true;
  assert.equal(api.deleteLegacy(keys[0]), true);
  assert.deepEqual(keys, ['coastal-grove-company-v1', 'lemon-bay-perk-icons', 'some-other-app']);
  assert.equal(await api.delete(id), true);
  assert.notEqual(api.id, id);
});

test('a visibility checkpoint or archiving a different save cannot invalidate a live Rush Hour', async (t) => {
  const { game, wait, saves, first, open } = await setup(t);
  const old = saves.id;
  await saves.newGame('Arcade');
  const id = first();
  wait(game.state.rush.first + OPEN - game.state.time);
  assert.ok(game.purchase('rush', id));
  await game.flush();
  const other = await open();
  wait(1000);
  other.visibility(false);
  await other.flush();
  assert.equal(await game.refresh(), false);
  await saves.archive(old);
  assert.ok(game.purchase('rush-win', id, 2200));
  assert.equal(game.state.sites[id].perks.rushHour.factor, 11);
  await verify(saves);
});

test('leaderboard can compare completed Vault times without loading entire play histories', async (t) => {
  const { saves, game, wait, hire } = await setup(t);
  const players = [];
  for (const days of [950, 920]) {
    const id = await saves.newGame('Village ' + days);
    players.push(id);
    hire();
    wait(days * 86400000);
    assert.ok(game.purchase('upgrade-vault', 'vault'));
  }
  const table = await saves.leaderboard('elapsedMs', { ascending: true, completedOnly: true, vault: 1 });
  assert.deepEqual(
    table.map(({ id }) => id),
    players.reverse(),
  );
  assert.equal((await saves.leaderboard('elapsedMs', { vault: 1 })).length, 3);
  assert.deepEqual(await saves.leaderboard('elapsedMs', { vault: 2, completedOnly: true }), []);
  const api = developerSaves(game);
  const rows = await api.history(saves.id, { action: 'upgrade-vault', vault: 1 });
  const gate = rows[0];
  assert.equal((await api.at(saves.id, gate.index - 1)).sites.vault.level, 1);
  assert.equal((await api.atTime(saves.id, gate.elapsedMs)).sites.vault.level, 2);
  assert.equal((await api.at(saves.id, gate.index)).sites.vault.level, 2);
});
