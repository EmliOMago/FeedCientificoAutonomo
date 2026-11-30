import {validGenerated} from './ai-output.js';

export const MAX_BYTES = 200_000_000;
const TARGET_BYTES = 190_000_000;
const encoder = new TextEncoder();
const bytes = value => encoder.encode(JSON.stringify(value)).byteLength;

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('FeedCientificoAutonomo:' + new URL('../', import.meta.url).pathname, 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('articles', {keyPath: 'id'});
    request.result.createObjectStore('settings');
  };
  request.onsuccess = () => {
    request.result.onversionchange = () => request.result.close();
    resolve(request.result);
  };
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('Feche outra aba do portal para abrir o histórico.'));
});
function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error ?? new Error('Operação local cancelada.'));
  });
}
export async function read(store, key) {
  const db = await database;
  const records = db.transaction(store).objectStore(store);
  return requestResult(key === undefined ? records.getAll() : records.get(key));
}
export async function writeSetting(key, value) {
  const db = await database;
  const transaction = db.transaction('settings', 'readwrite');
  transaction.objectStore('settings').put(value, key);
  await transactionDone(transaction);
}
export const unique = values => [...new Set(values.filter(Boolean))];
function merge(existing, incoming) {
  const item = {...existing};
  for (const [key, value] of Object.entries(incoming)) {
    if (Array.isArray(value)) item[key] = unique([...(item[key] ?? []), ...value]);
    else if (value !== undefined && value !== '') item[key] = value;
  }
  if ((existing.text?.length ?? 0) > (incoming.text?.length ?? 0)) item.text = existing.text;
  return item;
}
export async function updateArticles(incoming, {clear = false, patch, cleanGenerated = false} = {}) {
  const db = await database;
  const transaction = db.transaction('articles', 'readwrite');
  const done = transactionDone(transaction);
  const records = transaction.objectStore('articles');
  if (clear) {
    records.clear();
    await done;
    return {items: [], size: 0};
  }
  let outcome;
  const request = records.getAll();
  request.onsuccess = () => {
    const all = new Map(request.result.map(item => [item.id, item]));
    const changed = new Set();
    if (cleanGenerated) {
      for (const item of all.values()) {
        const entries = Object.entries(item.generated ?? {});
        const kept = entries.filter(([, text]) => validGenerated(text));
        if (kept.length === entries.length) continue;
        item.generated = Object.fromEntries(kept);
        changed.add(item.id);
      }
    }
    for (const item of incoming) {
      const existing = all.get(item.id);
      all.set(item.id, merge(existing ?? {firstSeen: new Date().toISOString()}, item));
      changed.add(item.id);
    }
    if (patch && all.has(patch.id)) {
      const item = all.get(patch.id);
      all.set(patch.id, {...item, ...patch.fields,
        generated: {...item.generated, ...patch.fields.generated}});
      changed.add(patch.id);
    }
    const sizes = new Map([...all].map(([id, item]) => [id, bytes(item)]));
    let size = [...sizes.values()].reduce((sum, n) => sum + n, 0);
    if (size > MAX_BYTES) {
      const ordered = [...all.values()].sort((a, b) =>
        Number(Boolean(a.pinned)) - Number(Boolean(b.pinned)) ||
        (a.date || a.firstSeen).localeCompare(b.date || b.firstSeen));
      for (const item of ordered) {
        if (size <= TARGET_BYTES || (item.pinned && size <= MAX_BYTES)) break;
        all.delete(item.id);
        records.delete(item.id);
        size -= sizes.get(item.id);
      }
    }
    for (const id of changed) if (all.has(id)) records.put(all.get(id));
    outcome = {items: [...all.values()], size};
  };
  await done;
  return outcome;
}
export function historySize(items) {
  return items.reduce((size, item) => size + bytes(item), 0);
}
