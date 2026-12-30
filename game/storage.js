// Snapshot, index, completed Vault records and journal pages advance together.
// A failed write (even quota exhaustion) leaves the previous save playable.
const database = 'lemon-bay-villages';
const table = 'records';

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openStorage() {
  const request = indexedDB.open(database, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(table);
  const db = await result(request);
  db.onversionchange = () => db.close();
  const range = (prefix) => IDBKeyRange.bound(prefix, prefix + '\uffff');
  return {
    persistent: true,
    close: () => db.close(),
    async transact(write, run) {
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
        try {
          tx.abort();
        } catch {
          /* already ended */
        }
        await done.catch(() => {});
        throw error;
      }
    },
  };
}

// Keep the same semantics if private browsing disables all persistent storage.
export function memoryStorage() {
  let data = new Map(),
    pending = Promise.resolve();
  return {
    persistent: false,
    close() {},
    transact(write, run) {
      const job = pending.then(async () => {
        const rows = write ? new Map(data) : data;
        const keys = (prefix) => [...rows.keys()].filter((k) => k.startsWith(prefix)).sort();
        const outcome = await run({
          get: (k) => structuredClone(rows.get(k)),
          list: (p) => keys(p).map((k) => structuredClone(rows.get(k))),
          put: (k, v) => rows.set(k, structuredClone(v)),
          remove: (p) => keys(p).forEach((k) => rows.delete(k)),
        });
        if (write) data = rows;
        return outcome;
      });
      pending = job.catch(() => {});
      return job;
    },
  };
}
