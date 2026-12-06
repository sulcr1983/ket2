import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, deleteDb, count, req, txDone } from './helpers/idb.mjs';
import {
  settlePet, getPetPublic, localDayKey, previousDayKey, replayPetEvents, mergePetEvents,
} from './helpers/pet.mjs';
import { computeSessionResult } from './helpers/session-result.mjs';

const D1 = new Date(2026, 11, 6, 12, 0, 0);
const D2 = new Date(2026, 11, 7, 12, 0, 0);

test('words 只计算会话结果，不含宠物状态/写入字段', () => {
  assert.deepEqual(computeSessionResult({ right: 8, total: 10 }), {
    right: 8, total: 10, acc: 0.8, stars: 3,
  });
  assert.equal(computeSessionResult({ right: 6, total: 10 }).stars, 2);
  assert.equal(computeSessionResult({ right: 5, total: 10 }).stars, 1);
  const r = computeSessionResult({ right: 8, total: 10 });
  assert.deepEqual(Object.keys(r).sort(), ['acc', 'right', 'stars', 'total']);
});

test('pet 状态 + settlement event 同事务；重复 opId 幂等；公开视图只读字段', async () => {
  const name = `pet-settle-${Date.now()}`;
  const db = await openDb(name);
  try {
    const result = computeSessionResult({ right: 8, total: 10 });
    const r = await settlePet(db, { result, opId: 'op_pet_0001_aaaa', now: D1 });
    assert.equal(r.duplicate, false);
    assert.equal(r.energyDelta, 12);
    assert.equal(await count(db, 'pet'), 1);
    assert.equal(await count(db, 'events'), 1);
    const pub = await getPetPublic(db);
    assert.deepEqual(Object.keys(pub).sort(), ['dayStreak', 'energy', 'lastPlayDay']);
    assert.equal(pub.energy, 12);
    assert.equal(pub.dayStreak, 1);

    const dup = await settlePet(db, { result, opId: 'op_pet_0001_aaaa', now: D1 });
    assert.equal(dup.duplicate, true);
    assert.equal(await count(db, 'events'), 1);
    assert.equal((await getPetPublic(db)).energy, 12);
  } finally { db.close(); await deleteDb(name); }
});

test('结算中断：pet 与 event 要么都有要么都无', async () => {
  const name = `pet-abort-${Date.now()}`;
  const db = await openDb(name);
  try {
    const result = computeSessionResult({ right: 8, total: 10 });
    const r = await settlePet(db, {
      result, opId: 'op_pet_0002_bbbb', now: D1, failAfterPet: true,
    });
    assert.equal(r.aborted, true);
    assert.equal(await count(db, 'pet'), 0);
    assert.equal(await count(db, 'events'), 0);
  } finally { db.close(); await deleteDb(name); }
});

test('宠物关闭：不写 pet/event；跨天连签正确', async () => {
  const name = `pet-disabled-${Date.now()}`;
  const db = await openDb(name);
  try {
    const result = computeSessionResult({ right: 7, total: 10 });
    const off = await settlePet(db, {
      result, opId: 'op_pet_0003_cccc', now: D1, petEnabled: false,
    });
    assert.equal(off.disabled, true);
    assert.equal(await count(db, 'pet'), 0);
    assert.equal(await count(db, 'events'), 0);

    await settlePet(db, { result, opId: 'op_pet_0004_dddd', now: D1 });
    const pub1 = await getPetPublic(db);
    assert.equal(pub1.dayStreak, 1);
    await settlePet(db, { result, opId: 'op_pet_0005_eeee', now: D2 });
    const pub2 = await getPetPublic(db);
    assert.equal(pub2.dayStreak, 2);
    // same day second settlement does not increment streak
    await settlePet(db, { result, opId: 'op_pet_0006_ffff', now: D2 });
    assert.equal((await getPetPublic(db)).dayStreak, 2);
  } finally { db.close(); await deleteDb(name); }
});

test('本地自然日 key 与时区规则：同日同 key，次日不同 key', () => {
  assert.equal(localDayKey(new Date(2026, 11, 6, 0, 0, 0)), '2026-12-06');
  assert.equal(localDayKey(new Date(2026, 11, 6, 23, 59, 59)), '2026-12-06');
  assert.equal(localDayKey(new Date(2026, 11, 7, 0, 0, 0)), '2026-12-07');
  assert.equal(previousDayKey('2026-12-07'), '2026-12-06');
});

async function readEvents(db) {
  const tx = db.transaction('events', 'readonly');
  const done = txDone(tx);
  const out = await req(tx.objectStore('events').getAll());
  await done;
  return out;
}

test('宠物完整结算重放：两设备不同日结算，事件并集重放能量/连签/星数', async () => {
  const nameA = `pet-replay-a-${Date.now()}`;
  const nameB = `pet-replay-b-${Date.now()}`;
  const a = await openDb(nameA);
  const b = await openDb(nameB);
  try {
    await settlePet(a, { result: computeSessionResult({ right: 9, total: 10 }), opId: 'op_pet_1001_aaaa', now: D1 });
    await settlePet(b, { result: computeSessionResult({ right: 7, total: 10 }), opId: 'op_pet_1002_bbbb', now: D2 });
    const ea = await readEvents(a);
    const eb = await readEvents(b);
    const merged = mergePetEvents(ea, eb);
    const state = replayPetEvents(merged.events);
    assert.equal(state.energy, 18);
    assert.equal(state.dayStreak, 2);
    assert.equal(state.totalSettlements, 2);
    assert.equal(state.totalStars, 5);
    assert.equal(state.lastPlayDay, localDayKey(D2));
    // order-independent
    const reverse = replayPetEvents(mergePetEvents(eb, ea).events);
    assert.deepEqual(reverse, state);
  } finally {
    a.close(); b.close();
    await deleteDb(nameA); await deleteDb(nameB);
  }
});

test('宠物重放：重复 opId 不重复计；同日多次结算不加连签；断天归 1', async () => {
  const e1 = { opId: 'op_pet_2001_aaaa', ts: D1.getTime(), module: 'pet', type: 'settlement', stars: 3, energyDelta: 12, dayKey: '2026-12-06' };
  const e2 = { opId: 'op_pet_2002_bbbb', ts: D2.getTime(), module: 'pet', type: 'settlement', stars: 2, energyDelta: 6, dayKey: '2026-12-07' };
  const dup = { ...e1 };
  const merged = mergePetEvents([e1, e2], [dup]);
  assert.equal(merged.events.length, 2);
  assert.equal(merged.conflicts.length, 0);
  const state = replayPetEvents(merged.events);
  assert.equal(state.energy, 18);
  assert.equal(state.dayStreak, 2);
  assert.equal(state.totalSettlements, 2);

  const sameDay = replayPetEvents([
    { ...e1, opId: 'op_pet_3001_aaaa' },
    { ...e1, opId: 'op_pet_3002_bbbb', ts: e1.ts + 1000 },
  ]);
  assert.equal(sameDay.dayStreak, 1);
  assert.equal(sameDay.energy, 24);
  assert.equal(sameDay.totalSettlements, 2);

  const gap = replayPetEvents([
    { ...e1, opId: 'op_pet_4001_aaaa', dayKey: '2026-12-06' },
    { ...e2, opId: 'op_pet_4002_bbbb', dayKey: '2026-12-08' },
  ]);
  assert.equal(gap.dayStreak, 1);
});
