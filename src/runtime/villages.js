import { VERSION } from '../mechanics/economy.js';
import { village, stageReport, summary, packRow, unpackRow, records, allVaults, readVault } from '../storage/records.js';
import { packRun, unpackRun } from '../storage/snapshot.js';
import { decode, PAGE } from '../storage/journal.js';
import { timeline, decisions } from '../storage/replay.js';

import {
  activeIndex, indexKey, key, bucketKey, marker, readCurrent, readPointer,
  catchUp, seekPoint, fresh, select,
} from './session.js';

const older = row => typeof row?.id === 'string' && row.version !== VERSION;
function requireVillage(found) {
  if (!found) throw Error('Village not found');
}

// Keep a live reference to the current session across tab changes.
// A request for a particular village keeps the ID it started with.
export function directory({ currentRun, state, now, query }) {
  async function readRun(tx, id, known) {
    requireVillage(id && typeof id === 'string');
    const [bytes, index] = await Promise.all([tx.get(key(id, 'snapshot')), known ?? tx.get(indexKey(id))]);
    if (!index) {
      // A different tab may have switched to this village before refresh.
      const latest = await readCurrent(tx);
      if (latest?.id === id) return latest;
      requireVillage(older(await tx.get('list/' + id)));
    } else {
      const row = unpackRow(index);
      requireVillage(bytes && row?.id === id);
      if (row.version === VERSION && bytes instanceof Uint8Array) return unpackRun(bytes, row);
    }
    throw Error('This village is from another version');
  }
  function writeRun(tx, run) {
    tx.put(key(run.id, 'snapshot'), packRun(run));
    tx.put(indexKey(run.id), packRow(summary(run, run.snapshot)));
  }

  // Switching moves snapshots between the directory and the two fixed keys.
  async function change(tx, run, action, id, name, at) {
    const latest = await readPointer(tx);
    if (latest?.revision !== run.revision)
      throw Error('Another tab changed this village. Try again.');
    if (latest.activeMs > run.activeMs) {
      catchUp(run, latest.asOf);
      run.activeMs = run.saved = latest.activeMs;
    }
    const active = id === run.id;
    if (action === 'delete') {
      requireVillage(id && typeof id === 'string');
      if (!active && !(await tx.get(indexKey(id)))) {
        const row = await tx.get('list/' + id);
        requireVillage(older(row) && row.id === id);
        tx.remove('run/' + id + '/');
        tx.remove('list/' + id);
        if ((await tx.get('current'))?.id === id) tx.remove('current');
        return;
      }
      tx.remove(key(id));
      tx.remove(indexKey(id));
    } else if (action === 'archive') {
      const source = active ? run : await readRun(tx, id);
      if (source.archivedAt !== null) throw Error('Already archived');
      catchUp(source, at);
      writeRun(tx, { ...source, archivedAt: at });
    } else {
      if (active) return;
      writeRun(tx, run);
      if (action === 'load') {
        const target = await readRun(tx, id);
        tx.remove(indexKey(id));
        tx.remove(key(id, 'snapshot'));
        if (target.archivedAt !== null) {
          target.paused += Math.max(0, at - target.archivedAt);
          target.archivedAt = null;
        }
        catchUp(target, at);
        return select(tx, target);
      }
    }
    if (active || action === 'new') return select(tx, await fresh(tx, at, name));
  }

  function readEvents({ id, created }, log, blocks, points) {
    const pages = [];
    for (const block of blocks) {
      if (Array.isArray(block)) {
        const mark = unpackRow(block[0]);
        if (mark.id !== id || mark.created !== created || mark.actions % PAGE || mark.actions > log.count)
          throw Error('Invalid replay checkpoint');
        if (mark.actions < log.count) points.push(seekPoint(mark, block));
        continue;
      }
      for (const entry of records(block)) {
        const copies = entry.at(-1), page = entry.subarray(0, -1);
        if (!copies || (pages.length + copies) * PAGE > log.count) throw Error('Invalid page count');
        for (let i = 0; i < copies; i++) pages.push(page);
      }
    }
    points.sort((a, b) => b.index - a.index);
    return decode(log, pages, null, points);
  }
  async function villages(tx, vault, completedOnly) {
    const players = [], list = vault === undefined;
    const [files, old] = await Promise.all([tx.list(activeIndex), list ? tx.list('list/') : []]);
    for (const row of old) if (older(row)) files.push(row);
    for (const bytes of files) {
      const head = marker(bytes);
      let row = head ? currentRun() : unpackRow(bytes);
      if (head && head.revision !== currentRun().revision) {
        const remote = await readCurrent(tx, head);
        row = summary(remote, remote.snapshot);
        if (!list) row.loaded = remote;
      }
      const compatible = row.version === VERSION;
      const current = compatible && row.id === currentRun().id;
      if (current) row = summary(currentRun(), state);
      row.current = current;
      if (list) row.compatible = compatible;
      else if (!compatible || row.vault < vault || (completedOnly && row.vault === vault)) continue;
      players.push(row);
    }
    return players.sort((a, b) => b.current - a.current || b.asOf - a.asOf ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  const inspect = (id = currentRun().id, section) => query(tx => details(tx, id, section));
  async function details(tx, id, section, known) {
    const live = id === currentRun().id && !known?.loaded;
    const data = live ? currentRun() : known?.loaded ?? await readRun(tx, id, known);
    const snapshot = live ? data.snapshot : catchUp(data, now());
    if (section === 'state' || section === 'log') {
      const frozen = live ? structuredClone(snapshot) : snapshot;
      if (section === 'state') return frozen;
      // Detach the state before reading history. The journal tail is immutable.
      const { book, ...log } = data.log;
      const points = book ? [book.latest, book.previous, ...book.marks].filter(m => m && m.index < log.count) : [];
      // If another tab won, use its snapshot and pages from this transaction.
      const { revision } = currentRun();
      const [blocks, latest] = await Promise.all([
        known?.blocks ?? tx.list(key(id, 'log/')), live && readPointer(tx),
      ]);
      if (live && latest?.revision !== revision)
        return details(tx, id, section, { blocks, loaded: await readRun(tx, id) });
      return { name: data.name, start: data.created, snapshot: frozen,
        events: readEvents(data, log, blocks, points), tail: log.tail };
    }
    if (section) return section(data, snapshot);
    const view = village(snapshot);
    const row = summary(data, snapshot, view);
    const stage = stageReport(data, snapshot, view);
    const vaults = row.vault > 1 ? (await tx.list(key(id, 'vault/'))).flatMap(allVaults) : [];
    vaults.push(stage);
    row.vaults = vaults;
    return row;
  }
  async function recording(id, play, filters) {
    const { start, events, name, snapshot, tail } = await inspect(id, 'log');
    const duration = snapshot.time - start;
    return play ? Object.assign(timeline(start, duration, events, tail), { name, snapshot })
      : decisions(start, duration, events, filters, tail);
  }
  async function leaderboard(metric = 'peakRate', { vault = 0, ascending, completedOnly } = {}) {
    if (!Number.isSafeInteger(vault) || vault < 0) throw RangeError('Invalid Vault level');
    const table = await query(async tx => {
      const players = await villages(tx, vault, completedOnly);
      // Reuse the directory row. A completed Vault needs one indexed read.
      return Promise.all(players.map(async player => {
        const { id, name, archivedAt, current, vault: level } = player;
        if (!vault && (current || archivedAt !== null)) return player;
        const row = vault && level > vault
          ? readVault(await tx.get(bucketKey(id, vault)), vault, player.capacity)
          : await details(tx, id, vault ? stageReport : summary, player);
        return { id, name, archivedAt, current, ...row };
      }));
    });
    if (table.some((r) => !Object.hasOwn(r, metric) || !['number', 'bigint'].includes(typeof r[metric])))
      throw Error('Choose a numeric field from stats()');
    return table.sort(
      (a, b) => (a[metric] > b[metric] ? -1 : a[metric] < b[metric] ? 1 : 0) * (ascending ? -1 : 1),
    );
  }
  return {
    change,
    list: () => query(villages),
    stats: id => inspect(id),
    state: id => inspect(id, 'state'),
    history: (id, filters) => recording(id, false, filters),
    replay: id => recording(id, true),
    leaderboard,
  };
}
