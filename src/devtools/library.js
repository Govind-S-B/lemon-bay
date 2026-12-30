import { cash, rateText } from '../interface/format.js';

export function saveStatus({ compatible, current, archivedAt }) {
  if (!compatible) return 'Incompatible';
  return current ? 'Playing' : archivedAt !== null ? 'Archived' : 'Offline';
}

// Public console commands return independent data. Destructive operations
// are always explicit and confirm the exact file, even from the console.
export function developerSaves({ saves }, open, replay) {
  function legacy() {
    const rows = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (/^(coastal-grove-company-v1|lemon-bay-company-v\d+)$/.test(key)) rows.push(key);
      }
    } catch {
      /* blocked */
    }
    return rows;
  }
  return {
    get id() { return saves.id; },
    open,
    async list() {
      const rows = await saves.list();
      console.table(rows.map(row => ({
        id: row.id,
        name: row.name,
        status: saveStatus(row),
        vault: row.vault,
        balance: row.compatible ? cash(row.balance) : '',
        income: row.compatible ? rateText(row.rate) : '',
        buildings: row.buildings,
        time: row.compatible ? duration(row.elapsedMs) : '',
        actions: row.actions,
      })));
      return rows;
    },
    newGame: saves.newGame,
    load: saves.load,
    archive: saves.archive,
    async delete(id) {
      const row = (await saves.list()).find((r) => r.id === id);
      if (!row) throw Error('Select a village UUID from list()');
      if (!window.confirm('Permanently delete “' + row.name + '” (' + id + ') and its entire history?'))
        return false;
      await saves.remove(id);
      return true;
    },
    legacy,
    deleteLegacy(key) {
      if (!legacy().includes(key)) throw Error('Unknown old save');
      if (!window.confirm('Permanently delete the incompatible file ' + key + '?')) return false;
      localStorage.removeItem(key);
      return true;
    },
    stats: saves.stats,
    state: saves.state,
    history: saves.history,
    leaderboard: saves.leaderboard,
    replay,
    async atTime(id, elapsedMs) {
      return (await saves.replay(id)).seek(elapsedMs);
    },
    async at(id, index) {
      return (await saves.replay(id)).step(index);
    },
  };
}

export function duration(ms) {
  const s = Math.floor(ms / 1000),
    min = Math.floor(s / 60),
    hours = Math.floor(min / 60);
  const pad = (v) => String(v).padStart(2, '0');
  const days = Math.floor(hours / 24);
  return (days ? days + 'd ' : '') + (hours ? pad(hours % 24) + ':' : '') + pad(min % 60) + ':' + pad(s % 60);
}
