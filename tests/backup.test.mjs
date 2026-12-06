import test from 'node:test';
import assert from 'node:assert/strict';
import { exportBackup, emptyLearning, restoreMerge, createArchive } from './helpers/backup.mjs';
import { emptyState, reviewCard, addEvent, OP } from './helpers/sync.mjs';

const T = Date.parse('2026-12-06T00:00:00.000Z');
const KEY = 'w:pack-a:e_aaaaaa22';

function sampleState() {
  const s = emptyState('deva');
  reviewCard(s, { cardKey: KEY, correct: true, ts: T, opId: OP('deva', 1, 'aaaa') });
  reviewCard(s, { cardKey: KEY, correct: false, ts: T + 60_000, opId: OP('deva', 2, 'bbbb') });
  addEvent(s, { opId: OP('deva', 3, 'cccc'), ts: T + 2, module: 'words', type: 'spelling', correct: false, deviceId: 'deva' });
  addEvent(s, { opId: OP('deva', 4, 'dddd'), ts: T + 3, module: 'pet', type: 'settlement', stars: 2, deviceId: 'deva' });
  s.pet = { k: 'state', energy: 42, dayStreak: 3, lastSettledAt: new Date(T + 3).toISOString() };
  s.settings = { learning: { wordPerDay: 15 }, pet: { petEnabled: true } };
  s.secrets = { ise: { appId: 'secret' } };
  s.deviceId = 'deva';
  return s;
}

test('导出白名单：含学习数据/设置/wordDay，不含 secrets/deviceId/媒体/池', () => {
  const s = sampleState();
  const b = exportBackup(s, {
    wordDay: { 'wordDay:pack-a:2026-12-06': { learned: 1 } },
    packs: [{ packId: 'pack-a', version: '1.0.0' }],
    personal: { wordlists: [] },
  });
  for (const k of ['cards', 'reviews', 'events', 'pet', 'settings', 'wordDay', 'packs', 'personal']) assert.ok(k in b, k);
  for (const k of ['secrets', 'deviceId', 'media', 'pool', 'recordings']) assert.equal(k in b, false, k);
  assert.equal(b.schemaVersion, 1);
  assert.equal(b.fsrsVersion, 'ts-fsrs-5.4.2-fsrs6');
  // Current local deviceId is metadata, not exported; historical record
  // deviceIds inside reviews/events are facts and MUST be retained.
  assert.equal('deviceId' in b, false);
  assert.ok(b.reviews.every((r) => r.deviceId === 'deva'));
  assert.ok(b.events.every((e) => e.deviceId === 'deva'));
});

test('导出→清空→恢复：学习数据逐字段相等（E5）', () => {
  const s = sampleState();
  const backup = exportBackup(s, {
    exportedAt: 123,
    wordDay: { 'wordDay:pack-a:2026-12-06': { learned: 1 } },
    packs: [{ packId: 'pack-a', version: '1.0.0' }],
    personal: { wordlists: [{ id: 'uw_1' }] },
  });
  const empty = emptyLearning();
  const { state: restored } = restoreMerge(empty, backup);
  assert.deepEqual(restored.cards, backup.cards);
  assert.deepEqual(restored.reviews, backup.reviews);
  assert.deepEqual(restored.events, backup.events);
  assert.deepEqual(restored.pet, backup.pet);
  assert.deepEqual(restored.settings, backup.settings);
  assert.deepEqual(restored.wordDay, backup.wordDay);
  assert.deepEqual(restored.packs, backup.packs);
  assert.deepEqual(restored.personal, backup.personal);
  assert.equal('secrets' in restored, false);
  assert.equal('deviceId' in restored, false);
});

test('恢复不误删本机较新卡：本地 last_review 更新则保留本地 FSRS 状态', () => {
  const local = sampleState();
  const backup = exportBackup(local);
  const newerLocal = {
    ...local.cards.get(KEY),
    last_review: new Date(T + 10 * 86_400_000).toISOString(),
    due: new Date(T + 20 * 86_400_000).toISOString(),
    reps: 9,
  };
  local.cards.set(KEY, newerLocal);
  const { state } = restoreMerge({ ...emptyLearning(), cards: [newerLocal], reviews: [...local.reviews.values()] }, backup);
  const card = state.cards.find((c) => c.key === KEY);
  assert.equal(card.reps, 9);
  assert.equal(card.due, newerLocal.due);
});

test('reviews/events 按 opId 并集：重复不增，冲突确定性保留并报告', () => {
  const s = sampleState();
  const backup = exportBackup(s);
  const good = backup.reviews[0];
  const again = { ...good, rating: 'again' };
  const r1 = restoreMerge(
    { ...emptyLearning(), reviews: [again], events: [...backup.events] },
    backup,
  );
  const r2 = restoreMerge(
    { ...emptyLearning(), reviews: [good, backup.reviews[1]], events: [...backup.events] },
    { ...backup, reviews: [again, backup.reviews[1]] },
  );
  assert.equal(r1.state.reviews.length, 2);
  assert.equal(r2.state.reviews.length, 2);
  assert.equal(r1.report.conflicts.length, 1);
  assert.equal(r2.report.conflicts.length, 1);
  assert.deepEqual(r1.state.reviews, r2.state.reviews, 'same opId conflict keeps the same record regardless of side');
});

test('设置采用导入方；secrets 不导入；本机 deviceId 不变', () => {
  const local = { ...emptyLearning(), settings: { learning: { wordPerDay: 10 } } };
  const backup = exportBackup(sampleState());
  backup.settings = { learning: { wordPerDay: 20 } };
  const { state } = restoreMerge(local, backup);
  assert.equal(state.settings.learning.wordPerDay, 20);
  assert.equal('secrets' in state, false);
  assert.equal('deviceId' in state, false);
});

test('恢复固定规则：设置采用导入方；无结算事件时宠物取 lastSettledAt 较新', () => {
  const local = { ...emptyLearning(), settings: { learning: { wordPerDay: 10 } }, pet: { energy: 10, lastSettledAt: new Date(T).toISOString() } };
  const backup = { ...exportBackup(sampleState()), settings: { learning: { wordPerDay: 20 } }, pet: { energy: 30, lastSettledAt: new Date(T + 1000).toISOString() } };
  const { state } = restoreMerge(local, backup);
  assert.equal(state.settings.learning.wordPerDay, 20);
  assert.equal(state.pet.energy, 30);
});

test('legacy 卡无 reviews 允许恢复；不判损坏', () => {
  const legacy = {
    key: 'w:pack-a:e_cccccc22', packId: 'pack-a', eid: 'e_cccccc22', task: null,
    due: '2027-01-01T00:00:00.000Z', stability: 1.2, difficulty: 5,
    elapsed_days: 1, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0,
    state: 2, last_review: '2026-11-01T00:00:00.000Z',
    legacy: true, legacyBase: {}, legacySnapshot: { w: 'cat', zh: '猫' },
  };
  const backup = { schemaVersion: 1, cards: [legacy], reviews: [], events: [], settings: {}, wordDay: {}, packs: [], personal: null };
  const { state } = restoreMerge(emptyLearning(), backup);
  assert.equal(state.cards.length, 1);
  assert.equal(state.cards[0].legacy, true);
});

test('恢复失败：抛出且本机数据不变；归档对象可生成', () => {
  const local = sampleState();
  const backup = exportBackup(local);
  const archive = createArchive({ cards: [...local.cards.values()], reviews: [...local.reviews.values()], events: [...local.events.values()], settings: local.settings });
  assert.ok(archive.sha256);
  assert.throws(() => restoreMerge({ ...emptyLearning() }, backup, { fail: true }), /simulated restore failure/);
  assert.equal(local.reviews.size, 2);
});

test('schema 过新：拒绝合并/恢复', () => {
  const backup = { ...exportBackup(sampleState()), schemaVersion: 2 };
  assert.throws(() => restoreMerge(emptyLearning(), backup), /schema too new/);
});
