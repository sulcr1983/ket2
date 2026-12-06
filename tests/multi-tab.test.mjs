import test from 'node:test';
import assert from 'node:assert/strict';
import { createSingleWriterLock } from './helpers/lock.mjs';
import { openDb, deleteDb, applyReview, count } from './helpers/idb.mjs';

test('单写者协议：主标签写入，第二标签只读；释放后可接管（Node 参考实现）', async () => {
  const lock = createSingleWriterLock();
  assert.equal((await lock.acquire('tab-A')).granted, true);
  const b = await lock.acquire('tab-B');
  assert.equal(b.granted, false);
  assert.equal(b.reason, 'read-only');
  assert.equal((await lock.acquire('tab-B', { takeover: true })).reason, 'takeover-requires-release');
  assert.equal(lock.owner, 'tab-A');
  assert.equal(lock.release('tab-A'), true);
  assert.equal((await lock.acquire('tab-B')).granted, true);
  assert.equal(lock.owner, 'tab-B');
  lock.release('tab-B');
});

test('只读标签不写入：锁未释放时写请求被拒绝，学习数据不增加', async () => {
  const name = `idb-lock-${Date.now()}`;
  const db = await openDb(name);
  const lock = createSingleWriterLock();
  try {
    await lock.acquire('tab-A');
    const write = async (tab) => {
      const got = await lock.acquire(tab);
      if (!got.granted) return got;
      await applyReview(db, {
        cardKey: 'w:ket-1500:e_k7f3a2b6', correct: true, now: Date.now(),
        opId: `op_${tab}_0001_aaaa`,
      });
      return got;
    };
    assert.equal((await write('tab-B')).granted, false);
    assert.equal(await count(db, 'reviews'), 0);
    assert.equal((await write('tab-A')).granted, true);
    assert.equal(await count(db, 'reviews'), 1);
  } finally {
    db.close();
    await deleteDb(name);
  }
});

test.skip('浏览器 Web Locks / BroadcastChannel 真机行为：未运行（Safari/Android 需 V-03 真机实验）', () => {
  // Intentionally skipped: Chrome is covered by tests/browser/run-experiment.mjs;
  // Safari/iPad/Android remain a real-device gap. Skipped tests are NOT passes.
});
