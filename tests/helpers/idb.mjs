/**
 * Minimal IndexedDB harness for S2 tests. Uses fake-indexeddb in Node.
 * No business UI; only the transaction patterns from the S1 contract.
 */
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { grade } from './fsrs.mjs';

export const DB_NAME = 'xiaos3';
export const DB_VERSION = 1;

export const STORES = {
  meta: { keyPath: 'k' },
  entries: { keyPath: 'eid', indexes: [['w', 'w'], ['aliases', 'aliases', { multiEntry: true }]] },
  packs: { keyPath: 'packId', indexes: [['status', 'status']] },
  cards: { keyPath: 'key', indexes: [['due', 'due'], ['state', 'state'], ['archived', 'archived']] },
  reviews: { keyPath: 'opId', indexes: [['cardKey', 'cardKey'], ['ts', 'ts']] },
  events: { keyPath: 'opId', indexes: [['ts', 'ts'], ['module', 'module']] },
  pet: { keyPath: 'k' },
  settings: { keyPath: 'k' },
  secrets: { keyPath: 'k' },
  backups: { keyPath: 'k' },
};

export function installFakeIdb() {
  globalThis.indexedDB = indexedDB;
  globalThis.IDBKeyRange = IDBKeyRange;
}

export function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('aborted'));
  });
}

export function openDb(name = DB_NAME) {
  installFakeIdb();
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(name, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      for (const [storeName, def] of Object.entries(STORES)) {
        if (db.objectStoreNames.contains(storeName)) continue;
        const store = db.createObjectStore(storeName, { keyPath: def.keyPath });
        for (const [idxName, keyPath, opts] of def.indexes || []) {
          store.createIndex(idxName, keyPath, opts || {});
        }
      }
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

export function deleteDb(name = DB_NAME) {
  return new Promise((resolve, reject) => {
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('delete blocked'));
  });
}

export function parseCardKey(key) {
  const m = /^w:([^:]+):(e_[a-z2-7]{8})(?::([a-z0-9-]{1,24}))?$/.exec(key);
  if (!m) throw new Error(`bad card key: ${key}`);
  return { packId: m[1], eid: m[2], task: m[3] || null };
}

export function baseCard(key, now = 0) {
  const { packId, eid, task } = parseCardKey(key);
  return {
    key, packId, eid, task,
    seen: 0,
    wrong: false,
    wrongCount: 0,
    wrongStreak: 0,
    wrongUpdatedAt: 0,
    fav: false,
    favUpdatedAt: 0,
    archived: false,
    legacy: false,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Atomic first-answer write: cards + reviews (+ meta.wordDay for new cards).
 * If options.failAfterCard is true, aborts after the card put to prove rollback.
 * Duplicate opId is idempotent and writes nothing.
 */
export async function applyReview(db, {
  cardKey, correct, now, opId, deviceId = 'dev-a',
  mode = 'review', isNew = false, wordDayKey = null,
  failAfterCard = false,
  snapshot = { w: 'book', zh: 'n. 书', poolVer: 'test-pool' },
}) {
  const tx = db.transaction(['cards', 'reviews', 'meta'], 'readwrite');
  const done = txDone(tx);
  const cards = tx.objectStore('cards');
  const reviews = tx.objectStore('reviews');
  const meta = tx.objectStore('meta');

  const existing = await req(reviews.get(opId));
  if (existing) {
    const card = await req(cards.get(cardKey));
    await done;
    return { duplicate: true, card };
  }

  const prev = await req(cards.get(cardKey));
  const prevFsrs = prev ? prev : undefined;
  const nextFsrs = grade(prevFsrs, correct, now);
  const record = {
    ...baseCard(cardKey, now),
    ...(prev || {}),
    ...nextFsrs,
    key: cardKey,
    seen: (prev?.seen || 0) + 1,
    updatedAt: now,
  };
  await req(cards.put(record));

  if (failAfterCard) {
    tx.abort();
    try { await done; } catch { /* expected abort */ }
    return { aborted: true };
  }

  const review = {
    opId, cardKey, module: 'words', ts: now,
    rating: correct ? 'good' : 'again',
    mode,
    nextState: nextFsrs,
    fsrsVersion: 'ts-fsrs-5.4.2-fsrs6',
    deviceId,
    poolVer: snapshot.poolVer,
    snapshot,
    baseRef: prev?.legacy ? prev.legacyBaseHash || 'legacy' : 'empty',
  };
  await req(reviews.add(review));

  if (isNew && wordDayKey) {
    const wd = (await req(meta.get(wordDayKey))) || { k: wordDayKey, learned: 0, updatedAt: 0 };
    await req(meta.put({ ...wd, learned: wd.learned + 1, updatedAt: now }));
  }

  await done;
  return { duplicate: false, card: record, review };
}

export async function putCard(db, card) {
  const tx = db.transaction('cards', 'readwrite');
  const done = txDone(tx);
  await req(tx.objectStore('cards').put(card));
  await done;
}

export async function getCard(db, key) {
  const tx = db.transaction('cards', 'readonly');
  const done = txDone(tx);
  const out = await req(tx.objectStore('cards').get(key));
  await done;
  return out;
}

export async function count(db, store) {
  const tx = db.transaction(store, 'readonly');
  const done = txDone(tx);
  const out = await req(tx.objectStore(store).count());
  await done;
  return out;
}
