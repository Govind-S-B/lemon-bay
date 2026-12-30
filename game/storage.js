// Snapshot, index, completed Vault records and journal pages advance together.
// A failed write (even quota exhaustion) leaves the previous save playable.
const table = 'records';

function result(request, opening) {
  let timer;
  const job = new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    // A blocked upgrade may eventually succeed after switching to temporary play.
    if (opening) timer = setTimeout(() => {
      request.onsuccess = () => request.result.close();
      reject(Error('Village storage is still busy'));
    }, 30000);
  });
  return opening ? job.finally(() => clearTimeout(timer)) : job;
}

function storage(db, transact) {
  return { persistent: !!db, close: () => db?.close(), transact };
}

export async function openStorage() {
  const request = indexedDB.open('lemon-bay-villages', 1);
  request.onupgradeneeded = () => request.result.createObjectStore(table);
  const db = await result(request, true);
  db.onversionchange = () => db.close();
  const range = prefix => IDBKeyRange.bound(prefix, prefix + '\uffff');
  return storage(db, async (write, run) => {
    const tx = db.transaction(table, write ? 'readwrite' : 'readonly');
    const store = tx.objectStore(table);
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('Village save cancelled'));
    });
    try {
      const outcome = await run({
        get: (key) => result(store.get(key)),
        list: (prefix) => result(store.getAll(range(prefix))),
        put: (key, value) => store.put(value, key),
        remove: (prefix) => store.delete(range(prefix)),
      });
      await done;
      return outcome;
    } catch (error) {
      try { tx.abort(); } catch { /* already ended */ }
      await done.catch(() => {});
      throw error;
    }
  });
}

// Keep the same semantics if private browsing disables all persistent storage.
export function memoryStorage() {
  const data = new Map();
  const missing = Symbol();
  const get = key => structuredClone(data.get(key));
  const keys = (prefix) => [...data.keys()].filter((k) => k.startsWith(prefix)).sort();
  let pending = Promise.resolve();
  return storage(null, (write, run) => {
    const job = pending.then(() => transact(write, run));
    pending = job.then(() => {}, () => {});
    return job;
  });
  async function transact(write, run) {
    // Transactions run serially. Undo only touched keys on failure,
    // keeping the cost of a move independent of the history length.
    const before = write && new Map();
    function set(k, v) {
      if (!before) throw Error('Read-only storage');
      if (!before.has(k)) before.set(k, data.has(k) ? data.get(k) : missing);
      if (v === missing) data.delete(k);
      else data.set(k, v);
    }
    try {
      return await run({
        get,
        list: p => keys(p).map(get),
        put: (k, v) => set(k, structuredClone(v)),
        remove: (p) => keys(p).forEach((k) => set(k, missing)),
      });
    } catch (error) {
      if (before) for (const [k, v] of before) set(k, v);
      throw error;
    }
  }
}
