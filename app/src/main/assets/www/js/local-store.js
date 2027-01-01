// Keeps notes on this device, in IndexedDB. The app reaches it through
// window.noterHost.use('db') and use('user').
{
  const opened = new Promise((resolve, reject) => {
    const req = indexedDB.open('drawandhelp', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('docs');   // key: the note's path
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  // Runs one change and resolves once it is safely on disk.
  const change = async act => {
    const tx = (await opened).transaction('docs', 'readwrite', { durability: 'strict' });
    act(tx.objectStore('docs'));
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  };

  const readAll = async () => {
    const store = (await opened).transaction('docs').objectStore('docs');
    const [keys, values] = await Promise.all([store.getAllKeys(), store.getAll()].map(req =>
      new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })));
    return new Map(keys.map((key, i) => [key, values[i]]));
  };

  const listeners = new Set();
  const start = async () => {
    const docs = await readAll();
    const under = path => [...docs].filter(([key]) => key.startsWith(path + '/'))
      .map(([key, value]) => ({ id: key.slice(path.length + 1), data: () => value }));
    const tell = ({ path, next }) => next({
      metadata: { fromCache: false },
      docs: under(path)
    });
    const changed = path => listeners.forEach(l => { if (path.startsWith(l.path + '/')) tell(l); });
    return {
      collection: path => ({
        get: async () => ({ docs: under(path) }),
        onSnapshot: next => {
          const listener = { path, next };
          listeners.add(listener);
          tell(listener);
          return () => listeners.delete(listener);
        }
      }),
      doc: path => ({
        set: async value => {
          await change(store => store.put(value, path));
          docs.set(path, value);
          changed(path);
        },
        delete: async () => {
          await change(store => store.delete(path));
          docs.delete(path);
          changed(path);
        }
      })
    };
  };

  const db = start();
  window.noterHost = { use: async name => name === 'db' ? db : name === 'user' ? { id: async () => 'me' } : null };
}
