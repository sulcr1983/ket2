import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, deleteDb, applyReview, putCard, getCard, count, req, txDone, baseCard } from './helpers/idb.mjs';

const KEY_A = 'w:ket-1500:e_k7f3a2b6';
const KEY_B = 'w:ket-1500:e_a2b3c4d5';
const T = Date.parse('2026-12-06T00:00:00.000Z');

async function freshDb(name) {
  const db = await openDb(name);
  return db;
}

test('首答原子写入：cards + reviews + meta.wordDay 同事务成功', async () => {
  const name = `idb-atomic-${Date.now()}`;
  const db = await freshDb(name);
  try {
    const r = await applyReview(db, {
      cardKey: KEY_A, correct: true, now: T, opId: 'op_dev-a_0001_aaaa', isNew: true,
      wordDayKey: 'wordDay:ket-1500:2026-12-06',
    });
    assert.equal(r.duplicate, false);
    assert.equal(await count(db, 'cards'), 1);
    assert.equal(await count(db, 'reviews'), 1);
    const metaTx = db.transaction('meta', 'readonly');
    const metaDone = txDone(metaTx);
    const wd = await req(metaTx.objectStore('meta').get('wordDay:ket-1500:2026-12-06'));
    await metaDone;
    assert.equal(wd.learned, 1);
    const card = await getCard(db, KEY_A);
    assert.equal(card.reps, 1);
    assert.equal(card.seen, 1);
    assert.ok(card.due);
  } finally { db.close(); await deleteDb(name); }
});

test('同一 opId 重复写入幂等：只有一条 review、卡片只推进一次', async () => {
  const name = `idb-idem-${Date.now()}`;
  const db = await freshDb(name);
  try {
    const opt = {
      cardKey: KEY_A, correct: true, now: T, opId: 'op_dev-a_0002_bbbb', isNew: true,
      wordDayKey: 'wordDay:ket-1500:2026-12-06',
    };
    await applyReview(db, opt);
    const second = await applyReview(db, opt);
    assert.equal(second.duplicate, true);
    assert.equal(await count(db, 'reviews'), 1);
    const card = await getCard(db, KEY_A);
    assert.equal(card.reps, 1);
    assert.equal(card.seen, 1);
    const metaTx = db.transaction('meta', 'readonly');
    const metaDone = txDone(metaTx);
    const wd = await req(metaTx.objectStore('meta').get('wordDay:ket-1500:2026-12-06'));
    await metaDone;
    assert.equal(wd.learned, 1);
  } finally { db.close(); await deleteDb(name); }
});

test('事务中断：card 写入后 abort，cards/reviews/meta 全部不落库', async () => {
  const name = `idb-abort-${Date.now()}`;
  const db = await freshDb(name);
  try {
    const r = await applyReview(db, {
      cardKey: KEY_A, correct: true, now: T, opId: 'op_dev-a_0003_cccc', isNew: true,
      wordDayKey: 'wordDay:ket-1500:2026-12-06', failAfterCard: true,
    });
    assert.equal(r.aborted, true);
    assert.equal(await count(db, 'cards'), 0);
    assert.equal(await count(db, 'reviews'), 0);
    const metaTx = db.transaction('meta', 'readonly');
    const metaDone = txDone(metaTx);
    const wd = await req(metaTx.objectStore('meta').get('wordDay:ket-1500:2026-12-06'));
    await metaDone;
    assert.equal(wd, undefined);
  } finally { db.close(); await deleteDb(name); }
});

test('约束失败回滚：重复 review 键导致整个三店事务回滚', async () => {
  const name = `idb-constraint-${Date.now()}`;
  const db = await freshDb(name);
  try {
    const seedTx = db.transaction('reviews', 'readwrite');
    const seedDone = txDone(seedTx);
    await req(seedTx.objectStore('reviews').add({ opId: 'dup-op', cardKey: KEY_A, ts: T }));
    await seedDone;

    const tx = db.transaction(['cards', 'reviews', 'meta'], 'readwrite');
    const done = txDone(tx);
    await req(tx.objectStore('cards').put({ ...baseCard(KEY_A), reps: 9 }));
    await req(tx.objectStore('meta').put({ k: 'wordDay:ket-1500:2026-12-06', learned: 9 }));
    let failed = false;
    try {
      await req(tx.objectStore('reviews').add({ opId: 'dup-op', cardKey: KEY_A, ts: T }));
    } catch {
      failed = true;
    }
    try { await done; } catch { /* expected abort */ }
    assert.equal(failed, true, 'duplicate add must fail');
    assert.equal(await getCard(db, KEY_A), undefined);
    assert.equal(await count(db, 'reviews'), 1, 'only the seeded review remains');
    const metaTx = db.transaction('meta', 'readonly');
    const metaDone = txDone(metaTx);
    const wd = await req(metaTx.objectStore('meta').get('wordDay:ket-1500:2026-12-06'));
    await metaDone;
    assert.equal(wd, undefined);
  } finally { db.close(); await deleteDb(name); }
});

test('不同卡写入互不覆盖：写 A 不改 B', async () => {
  const name = `idb-unrelated-${Date.now()}`;
  const db = await freshDb(name);
  try {
    const b = { ...baseCard(KEY_B), seen: 7, reps: 3, updatedAt: 111 };
    await putCard(db, b);
    await applyReview(db, { cardKey: KEY_A, correct: false, now: T, opId: 'op_dev-a_0004_dddd' });
    const afterB = await getCard(db, KEY_B);
    assert.equal(afterB.seen, 7);
    assert.equal(afterB.reps, 3);
    assert.equal(afterB.updatedAt, 111);
  } finally { db.close(); await deleteDb(name); }
});

test('两个连接并发读改写同一卡：IDB 事务串行化后两条 review 都在', async () => {
  const name = `idb-two-conn-${Date.now()}`;
  const db1 = await openDb(name);
  const db2 = await openDb(name);
  try {
    await Promise.all([
      applyReview(db1, { cardKey: KEY_A, correct: true, now: T, opId: 'op_dev-a_0005_eeee' }),
      applyReview(db2, { cardKey: KEY_A, correct: true, now: T + 1000, opId: 'op_dev-b_0001_ffff' }),
    ]);
    assert.equal(await count(db1, 'reviews'), 2);
    const card = await getCard(db1, KEY_A);
    assert.equal(card.reps, 2);
    assert.equal(card.seen, 2);
  } finally {
    db1.close();
    db2.close();
    await deleteDb(name);
  }
});

test('不同连接写不同卡：两边都提交，不互相丢写', async () => {
  const name = `idb-two-cards-${Date.now()}`;
  const db1 = await openDb(name);
  const db2 = await openDb(name);
  try {
    await Promise.all([
      applyReview(db1, { cardKey: KEY_A, correct: true, now: T, opId: 'op_dev-a_0006_gggg' }),
      applyReview(db2, { cardKey: KEY_B, correct: true, now: T, opId: 'op_dev-b_0002_hhhh' }),
    ]);
    assert.ok(await getCard(db1, KEY_A));
    assert.ok(await getCard(db1, KEY_B));
    assert.equal(await count(db1, 'reviews'), 2);
  } finally {
    db1.close();
    db2.close();
    await deleteDb(name);
  }
});
