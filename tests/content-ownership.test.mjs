import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openDb, deleteDb, putCard, getCard, applyReview, req, txDone, baseCard } from './helpers/idb.mjs';
import {
  parsePool, commitPool, installPack, uninstallPack, poolState,
  isCardReviewable, isNewWordEligible,
} from './helpers/pool.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fx = (name) => JSON.parse(readFileSync(resolve(__dirname, 'fixtures/pool', name), 'utf8'));
const V1 = fx('pool-v1.json');
const V2 = fx('pool-v2.json');
const V3 = fx('pool-v3-missing-book.json');
const MANIFESTS = fx('manifests.json');
const PACKS = fx('packs.json');
const EIDS = fx('eids.json');
const CARD_BOOK = `w:pack-a:${EIDS.book}`;
const CARD_APPLE = `w:pack-a:${EIDS.apple}`;
const CARD_CAT = `w:pack-b:${EIDS.cat}`;

async function readAll(db, store) {
  const tx = db.transaction(store, 'readonly');
  const done = txDone(tx);
  const out = await req(tx.objectStore(store).getAll());
  await done;
  return out.sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
}

async function snapshotLearning(db) {
  return {
    cards: await readAll(db, 'cards'),
    reviews: await readAll(db, 'reviews'),
    events: await readAll(db, 'events'),
  };
}

test('内容安装/更新/卸载不写 cards/reviews/events；卸载不删 entries/历史', async () => {
  const name = `content-own-${Date.now()}`;
  const db = await openDb(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    await installPack(db, PACKS['pack-b']);
    await putCard(db, { ...baseCard(CARD_APPLE), reps: 3 });
    await putCard(db, { ...baseCard(CARD_CAT), reps: 1 });
    await applyReview(db, {
      cardKey: CARD_APPLE, correct: true, now: Date.parse('2026-12-06T00:00:00Z'),
      opId: 'op_content_0001_aaaa', mode: 'review', isNew: false,
    });
    const eventTx = db.transaction('events', 'readwrite');
    const eventDone = txDone(eventTx);
    await req(eventTx.objectStore('events').add({
      opId: 'op_content_0002_bbbb', ts: 1, module: 'words', type: 'spelling', correct: false,
    }));
    await eventDone;

    const before = await snapshotLearning(db);
    const beforeApple = await getCard(db, CARD_APPLE);

    await commitPool(db, V3, MANIFESTS['test-v3']);
    await installPack(db, PACKS['pack-c']);
    await uninstallPack(db, 'pack-b');
    const after = await snapshotLearning(db);
    assert.deepEqual(after, before, 'content operations must not modify learning data');
    assert.deepEqual(await getCard(db, CARD_APPLE), beforeApple);
    const entries = new Map((await poolState(db)).entries.map((e) => [e.eid, e]));
    assert.ok(entries.has(EIDS.apple), 'uninstall/update must not delete global entries');
    assert.ok(entries.has(EIDS.cat), 'entries are global, not per-pack');
  } finally { db.close(); await deleteDb(name); }
});

test('可复习性由 pack+eid 覆盖推导：缺 eid 不可复习；deprecated 可复习但不出新词', async () => {
  const name = `content-avail-${Date.now()}`;
  const db = await openDb(name);
  try {
    await commitPool(db, V2, MANIFESTS['test-v2']);
    await installPack(db, PACKS['pack-a']);
    await installPack(db, PACKS['pack-b']);
    await putCard(db, { ...baseCard(CARD_BOOK), reps: 2 });
    await putCard(db, { ...baseCard(CARD_CAT), reps: 2 });
    const st = await poolState(db);
    const entries = new Map(st.entries.map((e) => [e.eid, e]));
    const packA = st.packs.find((p) => p.packId === 'pack-a');
    const packB = st.packs.find((p) => p.packId === 'pack-b');
    assert.equal(isCardReviewable({ card: await getCard(db, CARD_BOOK), pack: packA, entries }), true);
    const catCard = await getCard(db, CARD_CAT);
    assert.equal(isCardReviewable({ card: catCard, pack: packB, entries }), true);
    assert.equal(isNewWordEligible({ entry: entries.get(EIDS.cat), card: undefined }), false);
    assert.equal(isNewWordEligible({ entry: entries.get(EIDS.book), card: undefined }), true);

    // Missing eid: update to v3 (no book); card untouched, not reviewable.
    const beforeBook = await getCard(db, CARD_BOOK);
    await commitPool(db, V3, MANIFESTS['test-v3']);
    const st3 = await poolState(db);
    const entries3 = new Map(st3.entries.map((e) => [e.eid, e]));
    const packA3 = st3.packs.find((p) => p.packId === 'pack-a');
    assert.deepEqual(await getCard(db, CARD_BOOK), beforeBook);
    assert.equal(isCardReviewable({ card: beforeBook, pack: packA3, entries: entries3 }), false);

    // Uninstall: card remains but not reviewable; reinstall restores.
    await uninstallPack(db, 'pack-a');
    const st4 = await poolState(db);
    assert.equal(isCardReviewable({
      card: beforeBook,
      pack: st4.packs.find((p) => p.packId === 'pack-a'),
      entries: new Map(st4.entries.map((e) => [e.eid, e])),
    }), false);
    assert.deepEqual(await getCard(db, CARD_BOOK), beforeBook);
  } finally { db.close(); await deleteDb(name); }
});
