import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, deleteDb, applyReview, getCard, req, txDone } from './helpers/idb.mjs';
import { localDayKey } from './helpers/pet.mjs';

const T1 = new Date(2026, 11, 6, 10, 0, 0);
const T2 = new Date(2026, 11, 6, 20, 0, 0);
const T3 = new Date(2026, 11, 7, 10, 0, 0);
const KEY = 'w:pack-a:e_aaaaaa22';

function isNewWordCard(card) {
  return !card || card.state === undefined || card.state === 0;
}

async function wordDay(db, dayKey) {
  const key = `wordDay:pack-a:${dayKey}`;
  const tx = db.transaction('meta', 'readonly');
  const done = txDone(tx);
  const v = await req(tx.objectStore('meta').get(key));
  await done;
  return v;
}

test('同一 pack/eid 同一自然日新词额度只计一次；重新进入可再次评分', async () => {
  const name = `quota-${Date.now()}`;
  const db = await openDb(name);
  try {
    const day1 = localDayKey(T1);
    assert.equal(isNewWordCard(await getCard(db, KEY)), true);
    await applyReview(db, {
      cardKey: KEY, correct: true, now: T1.getTime(),
      opId: 'op_quota_0001_aaaa', isNew: true, wordDayKey: `wordDay:pack-a:${day1}`,
    });
    assert.equal((await wordDay(db, day1)).learned, 1);
    const after1 = await getCard(db, KEY);
    assert.equal(isNewWordCard(after1), false);

    // Re-enter the same day: same word is no longer "new"; a new session may
    // grade again, but the new-word quota must not increment.
    await applyReview(db, {
      cardKey: KEY, correct: false, now: T2.getTime(),
      opId: 'op_quota_0002_bbbb', isNew: false,
    });
    const after2 = await getCard(db, KEY);
    assert.equal(after2.reps, 2);
    assert.equal((await wordDay(db, day1)).learned, 1);

    // Next local day is a separate quota bucket.
    const day2 = localDayKey(T3);
    assert.notEqual(day2, day1);
    await applyReview(db, {
      cardKey: KEY, correct: true, now: T3.getTime(),
      opId: 'op_quota_0003_cccc', isNew: false,
    });
    assert.equal(await wordDay(db, day2), undefined);
  } finally { db.close(); await deleteDb(name); }
});

test('本地自然日 key 以本地时区为准：23:59 与次日 00:00 分属两天', () => {
  const late = new Date(2026, 11, 6, 23, 59, 59);
  const next = new Date(2026, 11, 7, 0, 0, 0);
  assert.equal(localDayKey(late), '2026-12-06');
  assert.equal(localDayKey(next), '2026-12-07');
  assert.notEqual(localDayKey(late), localDayKey(next));
});
