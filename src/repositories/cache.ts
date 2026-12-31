// One transaction per cache replacement keeps the last complete download intact.
export async function cache<T>(
  key: string,
  value?: T | null,
): Promise<T | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('companion.resources', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('resources');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(
        'resources',
        value === undefined ? 'readonly' : 'readwrite',
      );
      const store = tx.objectStore('resources');
      const request =
        value === undefined
          ? store.get(key)
          : value === null
            ? store.delete(key)
            : store.put(value, key);
      tx.oncomplete = () =>
        resolve(value === undefined ? request.result : undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
