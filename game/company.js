import { act, advance, serialize, VERSION } from './economy.js';
import { createRun, currentState, afterAction, stageReport, summary, uuid } from './records.js';
import { decode, record, timeline, decisions } from './journal.js';
import { openStorage, memoryStorage } from './storage.js';

const key = (id) => 'run/' + id + '/';
const indexKey = (id) => 'list/' + id;
const ordinal = (n) => String(n).padStart(16, '0');
const current = 'current';
const ACTIVE_WINDOW = 60_000;
const CLOCK_SAVE = 20_000;

function writeRun(tx, run, row) {
  tx.put(key(run.id) + 'snapshot', run);
  tx.put(indexKey(run.id), row);
}
async function readRun(tx, id) {
  const run = await tx.get(key(id) + 'snapshot');
  if (!run || run.id !== id) throw Error('Village not found');
  if (run.version !== VERSION) throw Error('This village is from another version');
  return run;
}

function select(tx, run) {
  const pointer = { id: run.id, revision: uuid() };
  tx.put(current, pointer);
  return pointer;
}

async function initial(store, now) {
  return store.transact(true, async (tx) => {
    const pointer = await tx.get(current);
    if (pointer) {
      const data = await tx.get(key(pointer.id) + 'snapshot');
      if (data?.version === VERSION && data.archivedAt === null) return { pointer, run: data };
    }
    const run = createRun(now);
    writeRun(tx, run, summary(run, currentState(run)));
    return { pointer: select(tx, run), run };
  });
}

// The game clock excludes archived time. Inactive but unarchived villages
// have no jobs or timers. They catch up in one pass on load or inspection.
function catchUp(run, now) {
  const state = currentState(run);
  if (run.archivedAt === null) advance(state, now - run.paused);
  return state;
}

export async function company(options = {}) {
  const now = options.now ?? (() => Date.now());
  let store = options.store,
    first,
    state;
  try {
    store ??= await openStorage();
    first = await initial(store, now());
    state = catchUp(first.run, now());
  } catch (error) {
    if (options.store) throw error;
    // Never replace a real save with recovery data.
    console.warn('Village storage unavailable. Playing temporarily.', error);
    store?.close();
    store = memoryStorage();
    first = await initial(store, now());
    state = catchUp(first.run, now());
  }
  let { run, pointer } = first;
  let visible = !globalThis.document?.hidden,
    lastInput = now(),
    savedActive = run.activeMs,
    savedCount = run.log.count;
  let onChange,
    onError,
    locked = false,
    failure = null;
  const channel =
    store.persistent && globalThis.BroadcastChannel ? new BroadcastChannel('lemon-bay-saves') : null;
  let pending = Promise.resolve();

  function tick() {
    if (locked) return;
    const t = now() - run.paused;
    if (t <= state.time) return;
    if (visible)
      run.activeMs += Math.max(0, Math.min(t, lastInput + ACTIVE_WINDOW - run.paused) - state.time);
    advance(state, t);
    if (state.coins > run.lifetime.peakBalance) run.lifetime.peakBalance = state.coins;
    if (state.coins > run.stage.peakBalance) run.stage.peakBalance = state.coins;
    if (run.activeMs - savedActive >= CLOCK_SAVE) persist();
  }
  function input() {
    tick();
    lastInput = now();
  }
  function visibility(shown) {
    tick();
    visible = shown;
    if (visible) lastInput = now();
    else if (run.activeMs !== savedActive && !locked) persist();
  }

  function install(next, notify = true) {
    const previous = run.id;
    run = next.run;
    pointer = next.pointer;
    savedActive = run.activeMs;
    savedCount = run.log.count;
    Object.assign(state, catchUp(run, now()));
    if (previous !== run.id) lastInput = now();
    if (notify) onChange?.(previous === run.id ? 'updated' : 'switched');
  }
  async function refresh() {
    if (locked || failure) return false;
    const expected = pointer.revision;
    const next = await store.transact(false, async (tx) => {
      const latest = await tx.get(current);
      if (latest?.revision === expected) return;
      return { pointer: latest, run: await readRun(tx, latest.id) };
    });
    if (!next || pointer.revision !== expected || locked) return false;
    install(next);
    return true;
  }
  function failed(error) {
    failure = error;
    onError?.(error);
  }

  // The UI remains synchronous. Begin the transaction on the same turn
  // as the action. An out-of-date tab cannot overwrite a newer revision.
  function persist(page, completed) {
    if (failure) return;
    run.snapshot = serialize(state);
    const data = structuredClone(run),
      row = summary(run, state);
    const expected = pointer.revision;
    // A visibility checkpoint changes no decision. Giving it its own
    // revision would cancel a live Rush Hour ticket in a second window.
    const action = data.log.count !== savedCount;
    const next = action ? (pointer = { id: run.id, revision: uuid() }) : pointer;
    savedCount = data.log.count;
    savedActive = run.activeMs;
    const job = store.transact(true, async (tx) => {
      const latest = await tx.get(current);
      if (latest?.revision !== expected) return false;
      if (!action) {
        const prior = await tx.get(indexKey(data.id));
        if (prior && (prior.asOf >= row.asOf || prior.activeMs > row.activeMs)) return true;
      }
      writeRun(tx, data, row);
      if (page) tx.put(key(data.id) + 'log/' + ordinal(data.log.pages), page);
      if (completed) tx.put(key(data.id) + 'vault/' + ordinal(completed.vault), completed);
      if (action) tx.put(current, next);
      return true;
    });
    pending = job
      .then(async (ok) => {
        if (ok) {
          if (action) channel?.postMessage(next);
        } else if (pointer.revision === next.revision && !failure) await resync();
      })
      .catch(failed);
  }
  async function resync() {
    const observed = pointer;
    const next = await initial(store, now());
    if (observed === pointer && next.pointer.revision !== pointer.revision && !failure) install(next);
  }
  async function flush() {
    do {
      const last = pending;
      await last;
      if (last === pending) break;
    } while (true);
    if (failure) throw failure;
  }

  function purchase(action, id, value) {
    if (locked) return null;
    input();
    const cash = state.coins,
      oldLevel = state.sites[id]?.level;
    const result = act(state, action, id, value, { rollSeed: run.id });
    if (!result) return result;
    const levels = action === 'invest' ? state.sites[id].level - oldLevel : 0;
    const completed = afterAction(run, state, action, cash, levels);
    const page = record(
      run.log,
      state,
      state.time - run.created,
      run.activeMs,
      action,
      action === 'build' ? result : id,
      value,
    );
    persist(page, completed);
    return result;
  }

  // Archive freezes timers as well as the balance. Loading an archive
  // resumes the exact same logical instant, including a partly used boost.
  async function manage(action, id, name) {
    if (locked) throw Error('Save operation in progress');
    tick();
    locked = true;
    try {
      await flush();
      const at = now();
      run.snapshot = serialize(state);
      const next = await store.transact(true, async (tx) => {
        if ((await tx.get(current))?.revision !== pointer.revision)
          throw Error('Another tab changed this village. Try again.');
        const active = id === run.id;
        if (action === 'delete') {
          if (typeof id !== 'string' || !(await tx.get(indexKey(id)))) throw Error('Village not found');
          tx.remove(key(id));
          tx.remove(indexKey(id));
          if (!active) return;
        }
        if (action === 'archive') {
          const source = active ? run : await readRun(tx, id);
          if (source.archivedAt !== null) throw Error('Already archived');
          const frozen = catchUp(source, at);
          const archived = { ...source, snapshot: serialize(frozen), archivedAt: at };
          writeRun(tx, archived, summary(archived, frozen));
          if (!active) return;
        }
        if (action === 'load' && active) return;
        if (action === 'new' || action === 'load') writeRun(tx, run, summary(run, state));
        const target = action === 'load' ? await readRun(tx, id) : createRun(at, name);
        if (target.archivedAt !== null) {
          target.paused += Math.max(0, at - target.archivedAt);
          target.archivedAt = null;
        }
        const loaded = catchUp(target, at);
        target.snapshot = serialize(loaded);
        writeRun(tx, target, summary(target, loaded));
        return { pointer: select(tx, target), run: target };
      });
      if (next) {
        install(next);
        channel?.postMessage(pointer);
      }
      return run.id;
    } catch (err) {
      if (!failure) await resync();
      throw err;
    } finally {
      locked = false;
    }
  }

  async function list() {
    tick();
    await flush();
    const rows = await store.transact(false, (tx) => tx.list('list/'));
    return rows
      .map((row) => {
        const selected = row.id === run.id;
        return {
          ...(selected ? summary(run, state) : row),
          current: selected,
          compatible: row.version === VERSION,
        };
      })
      .sort((a, b) => Number(b.current) - Number(a.current) || b.asOf - a.asOf);
  }
  async function inspect(id = run.id, section) {
    tick();
    await flush();
    return store.transact(false, async (tx) => {
      const live = id === run.id;
      const data = live ? structuredClone(run) : await readRun(tx, id);
      const snapshot = live ? structuredClone(state) : catchUp(data, now());
      if (section === 'log') {
        const pages = await tx.list(key(id) + 'log/');
        return {
          id,
          name: data.name,
          start: data.created,
          duration: snapshot.time - data.created,
          events: decode(data.log, pages),
          snapshot,
        };
      }
      if (section === 'state') return snapshot;
      if (section === 'summary') return summary(data, snapshot);
      if (section === 'stage') return stageReport(data, snapshot);
      const completed = await tx.list(key(id) + 'vault/');
      return { ...summary(data, snapshot), vaults: [...completed, stageReport(data, snapshot)] };
    });
  }
  async function replay(id) {
    const { start, duration, events, name, snapshot } = await inspect(id, 'log');
    const movie = timeline(start, duration, events);
    return Object.assign(movie, { name, snapshot });
  }
  async function history(id, filters) {
    const { start, duration, events } = await inspect(id, 'log');
    return decisions(start, duration, events, filters);
  }
  async function leaderboard(
    metric = 'peakRate',
    { vault = 0, ascending = false, completedOnly = false } = {},
  ) {
    if (!Number.isSafeInteger(vault) || vault < 0) throw RangeError('Invalid Vault level');
    const players = (await list()).filter(
      (r) => r.compatible && (!vault || r.vault > vault || (!completedOnly && r.vault === vault)),
    );
    const table = await Promise.all(
      players.map(async ({ id, name, archivedAt, current, vault: level }) => {
        // One indexed read for a completed level, even after years of play.
        const row =
          vault && level > vault
            ? await store.transact(false, (tx) => tx.get(key(id) + 'vault/' + ordinal(vault)))
            : await inspect(id, vault ? 'stage' : 'summary');
        return { id, name, archivedAt, current, ...row };
      }),
    );
    if (table.some((r) => !Object.hasOwn(r, metric) || !['number', 'bigint'].includes(typeof r[metric])))
      throw Error('Choose a numeric field from stats()');
    return table.sort(
      (a, b) => (a[metric] > b[metric] ? -1 : a[metric] < b[metric] ? 1 : 0) * (ascending ? -1 : 1),
    );
  }
  const saves = {
    get id() {
      return run.id;
    },
    list,
    stats: (id) => inspect(id),
    state: (id) => inspect(id, 'state'),
    newGame: (name) => manage('new', undefined, name),
    load: (id) => manage('load', id),
    archive: (id = run.id) => manage('archive', id),
    remove: (id) => manage('delete', id),
    history,
    replay,
    leaderboard,
  };
  if (channel) channel.onmessage = () => flush().then(refresh).catch(failed);
  return {
    get rollSeed() { return run.id; },
    get peakBalance() {
      return run.lifetime.peakBalance;
    },
    state,
    saves,
    refresh,
    purchase,
    tick,
    flush,
    input,
    visibility,
    canSave: () => store.persistent && !failure,
    onUpdate(fn) {
      onChange = fn;
    },
    onError(fn) {
      onError = fn;
    },
    close() {
      channel?.close();
      store.close();
    },
  };
}
