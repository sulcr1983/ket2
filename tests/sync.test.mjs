import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyState, cloneState, putLegacyCard, reviewCard, addEvent,
  mergeStates, observable, OP, Cloud, syncDevice,
} from './helpers/sync.mjs';
import { replayReviews, fsrsBaseHash, FSRS_VERSION } from './helpers/fsrs.mjs';

const T = (h) => Date.parse('2026-12-06T00:00:00.000Z') + h * 3_600_000;
const KEY = 'w:pack-a:e_aaaaaa22';
const KEY2 = 'w:pack-a:e_bbbbbb22';
const KEY3 = 'w:pack-a:e_cccccc22';

function assertObservableEqual(a, b, msg = '') {
  assert.deepEqual(observable(a), observable(b), msg);
}

function newPair() {
  return { A: emptyState('deva'), B: emptyState('devb') };
}

test('场景 1/2：同一初始状态，两台设备同时复习同一张卡 → 两条 review 都在，重放结果一致', () => {
  const { A, B } = newPair();
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  reviewCard(B, { cardKey: KEY, correct: false, ts: T(1), opId: OP('devb', 1, 'bbbb') });

  const ab = mergeStates(A, B, { target: 'a' });
  const ba = mergeStates(B, A, { target: 'b' });
  assert.equal(ab.state.reviews.size, 2);
  assert.equal(ba.state.reviews.size, 2);
  assertObservableEqual(ab.state, ba.state, 'merge order must not change observable data');

  const expected = replayReviews([...ab.state.reviews.values()], { kind: 'empty' });
  const card = ab.state.cards.get(KEY);
  for (const k of ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps', 'state', 'last_review']) {
    assert.deepEqual(card[k], expected[k], k);
  }
});

test('场景 3：两台设备复习不同卡 → 两张卡都保留，互不覆盖', () => {
  const { A, B } = newPair();
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  reviewCard(B, { cardKey: KEY2, correct: true, ts: T(0), opId: OP('devb', 1, 'bbbb') });
  const { state } = mergeStates(A, B);
  assert.equal(state.cards.size, 2);
  assert.equal(state.reviews.size, 2);
  assert.equal(state.cards.get(KEY).reps, 1);
  assert.equal(state.cards.get(KEY2).reps, 1);
});

test('场景 4：同一条 review 重复上传/重复合并 → 幂等，一条 review', () => {
  const { A, B } = newPair();
  const r = reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  B.cards.set(KEY, structuredClone(A.cards.get(KEY)));
  B.reviews.set(r.review.opId, structuredClone(r.review));
  const { state, report } = mergeStates(A, B);
  assert.equal(state.reviews.size, 1);
  assert.equal(state.cards.get(KEY).reps, 1);
  assert.equal(report.opIdConflicts.length, 0);
});

test('场景 4b：同 opId 不同内容 → 不静默覆盖；保留一条并报告冲突', () => {
  const { A, B } = newPair();
  const r = reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  B.reviews.set(r.review.opId, { ...r.review, rating: 'again' });
  B.cards.set(KEY, structuredClone(A.cards.get(KEY)));
  const ab = mergeStates(A, B);
  const ba = mergeStates(B, A);
  assert.equal(ab.state.reviews.size, 1);
  assert.equal(ab.report.opIdConflicts.length, 1);
  assertObservableEqual(ab.state, ba.state, 'same-opId conflict must retain deterministically');
});

test('场景 5：reviews 乱序到达 → 按 (ts, opId) 排序重放，结果与顺序到达一致', () => {
  const { A, B } = newPair();
  const ops = [
    { ts: T(0), opId: OP('deva', 1, 'aaaa') },
    { ts: T(2), opId: OP('deva', 2, 'bbbb') },
    { ts: T(4), opId: OP('deva', 3, 'cccc') },
  ];
  for (const o of ops) reviewCard(A, { cardKey: KEY, correct: true, ...o });
  // Same review records arrive at B in reverse order; B has no card yet.
  // (Do NOT regenerate the same opId with a different nextState: that is a conflict.)
  for (const o of [...ops].reverse()) B.reviews.set(o.opId, structuredClone(A.reviews.get(o.opId)));
  const ab = mergeStates(A, B);
  const ba = mergeStates(B, A);
  assert.equal(ab.state.reviews.size, 3);
  assertObservableEqual(ab.state, ba.state);
  const sorted = replayReviews(ops.map((o) => A.reviews.get(o.opId)), { kind: 'empty' });
  assert.deepEqual(ab.state.cards.get(KEY).reps, sorted.reps);
  assert.deepEqual(ab.state.cards.get(KEY).due, sorted.due);
});

test('场景 6：同步中断/设备离线 → 各自本地记录保留，恢复后合并不丢', () => {
  const { A, B } = newPair();
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  reviewCard(B, { cardKey: KEY, correct: false, ts: T(1), opId: OP('devb', 1, 'bbbb') });
  // no network: do not merge until later
  assert.equal(A.reviews.size, 1);
  assert.equal(B.reviews.size, 1);
  const { state } = mergeStates(A, B);
  assert.equal(state.reviews.size, 2);
  assert.equal(state.cards.get(KEY).reps, 2);
});

test('场景 7：云端条件写 412 → 先拉取合并再重传，最终收敛', () => {
  const { A, B } = newPair();
  const cloud = new Cloud();
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  const pushA = syncDevice(A, cloud);
  assert.equal(pushA.ok, true);

  reviewCard(B, { cardKey: KEY, correct: false, ts: T(1), opId: OP('devb', 1, 'bbbb') });
  const stale = cloud.push(B, 0);
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 412);

  const syncB = syncDevice(B, cloud);
  assert.equal(syncB.ok, true);
  const pulled = cloud.pull();
  assert.equal(pulled.state.reviews.size, 2);

  const syncA = syncDevice(A, cloud);
  assert.equal(syncA.ok, true);
  const final = cloud.pull();
  assert.equal(final.state.reviews.size, 2);
  assert.equal(final.state.cards.get(KEY).reps, 2);
});

test('场景 8：一台设备长期离线后重新上线 → 所有离线 reviews 合并', () => {
  const ALPH = 'abcdefghijklmnopqrstuvwxyz234567';
  const testEid = (n) => {
    let x = n + 100;
    let s = '';
    for (let i = 0; i < 8; i += 1) { s = ALPH[x % 32] + s; x = Math.floor(x / 32); }
    return `e_${s}`;
  };
  const { A, B } = newPair();
  for (let i = 0; i < 10; i += 1) {
    reviewCard(A, { cardKey: `w:pack-a:${testEid(i)}`, correct: true, ts: T(i), opId: OP('deva', i + 1, 'aaaa') });
  }
  for (let i = 0; i < 10; i += 1) {
    reviewCard(B, { cardKey: `w:pack-a:${testEid(i + 50)}`, correct: true, ts: T(i), opId: OP('devb', i + 1, 'bbbb') });
  }
  const { state } = mergeStates(A, B);
  assert.equal(state.reviews.size, 20);
  assert.equal(state.cards.size, 20);
});

test('场景 9：legacy 卡无 reviews → 首次设备复习后按共同基线重放；基线不同则冲突', () => {
  const base = { due: '2026-12-01T00:00:00.000Z', stability: 1.2, difficulty: 5, elapsed_days: 1, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0, state: 2, last_review: '2026-11-01T00:00:00.000Z' };
  const { A, B } = newPair();
  putLegacyCard(A, KEY, base);
  putLegacyCard(B, KEY, base);
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  reviewCard(B, { cardKey: KEY, correct: false, ts: T(1), opId: OP('devb', 1, 'bbbb') });
  const ab = mergeStates(A, B);
  const ba = mergeStates(B, A);
  assert.equal(ab.state.reviews.size, 2);
  assertObservableEqual(ab.state, ba.state);
  const expected = replayReviews([...ab.state.reviews.values()], { kind: 'card', card: base });
  assert.deepEqual(ab.state.cards.get(KEY).reps, expected.reps);

  const B2 = cloneState(B);
  B2.cards.get(KEY).legacyBase = { ...base, stability: 9.9 };
  const conflict = mergeStates(A, B2);
  assert.ok(conflict.report.conflicts.some((c) => c.reason === 'base-ref-mismatch' || c.reason === 'legacy-base-mismatch'));
  assert.equal(conflict.state.reviews.size, 2);
});

test('场景 10：两台设备同时修改设置 → 不自动合并，保留目标方并报告差异', () => {
  const { A, B } = newPair();
  A.settings.learning = { wordPerDay: 15 };
  B.settings.learning = { wordPerDay: 20 };
  const ab = mergeStates(A, B, { target: 'a' });
  const ba = mergeStates(B, A, { target: 'a' });
  assert.equal(ab.state.settings.learning.wordPerDay, 15);
  assert.equal(ba.state.settings.learning.wordPerDay, 20);
  assert.ok(ab.report.settings);
  assertObservableEqual(ab.state, ba.state);
});

test('附加：同 ts 不同 opId → 按 opId 字典序确定性排序，合并顺序无关', () => {
  const { A, B } = newPair();
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'zzzz') });
  reviewCard(B, { cardKey: KEY, correct: false, ts: T(0), opId: OP('devb', 1, 'aaaa') });
  const ab = mergeStates(A, B);
  const ba = mergeStates(B, A);
  assertObservableEqual(ab.state, ba.state);
  const ordered = [...ab.state.reviews.values()].sort((x, y) => x.ts - y.ts || (x.opId < y.opId ? -1 : 1));
  assert.equal(ordered[0].opId, OP('deva', 1, 'zzzz'));
});

test('附加：设备时钟偏差 → 按记录的 ts 排序仍收敛；语义顺序以 ts 为准', () => {
  const { A, B } = newPair();
  // A clock is +1 day; B clock is normal. Their real order is unknowable locally,
  // but both devices must sort the same union deterministically.
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(24), opId: OP('deva', 1, 'aaaa') });
  reviewCard(B, { cardKey: KEY, correct: false, ts: T(0), opId: OP('devb', 1, 'bbbb') });
  const ab = mergeStates(A, B);
  const ba = mergeStates(B, A);
  assert.equal(ab.state.reviews.size, 2);
  assertObservableEqual(ab.state, ba.state);
  const sorted = [...ab.state.reviews.values()].sort((x, y) => x.ts - y.ts || (x.opId < y.opId ? -1 : 1));
  assert.equal(sorted[0].opId, OP('devb', 1, 'bbbb'), 'earlier ts is applied first');
  assert.ok(ab.report.settings === null || ab.report.settings === undefined);
});

test('附加：FSRS 版本不一致 → 拒绝自动重放，保留 reviews 与冲突报告', () => {
  const { A, B } = newPair();
  reviewCard(A, { cardKey: KEY, correct: true, ts: T(0), opId: OP('deva', 1, 'aaaa') });
  reviewCard(B, { cardKey: KEY, correct: false, ts: T(1), opId: OP('devb', 1, 'bbbb') });
  B.reviews.get(OP('devb', 1, 'bbbb')).fsrsVersion = 'ts-fsrs-9.9.9-fsrs9';
  const { state, report } = mergeStates(A, B);
  assert.equal(state.reviews.size, 2);
  assert.ok(report.conflicts.some((c) => c.reason === 'fsrs-version-mismatch'));
});

test('附加：随机操作序列 × 5 张卡 × 任意合并顺序 → 可观察结果一致', () => {
  let seed = 20261206;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const keys = Array.from({ length: 5 }, (_, i) => `w:pack-a:e_aaaaa${String(i + 2)}22`.replace(/[0189]/g, '2'));
  const { A, B } = newPair();
  for (let i = 0; i < 40; i += 1) {
    const key = keys[Math.floor(rnd() * keys.length)];
    reviewCard(A, { cardKey: key, correct: rnd() > 0.3, ts: T(i), opId: OP('deva', i + 1, 'aaaa') });
  }
  for (let i = 0; i < 40; i += 1) {
    const key = keys[Math.floor(rnd() * keys.length)];
    reviewCard(B, { cardKey: key, correct: rnd() > 0.3, ts: T(i + 0.5), opId: OP('devb', i + 1, 'bbbb') });
  }
  const m1 = mergeStates(A, B);
  const m2 = mergeStates(B, A);
  const m3 = mergeStates(m1.state, A);
  const m4 = mergeStates(m2.state, B);
  assert.equal(m1.state.reviews.size, 80);
  assertObservableEqual(m1.state, m2.state);
  assertObservableEqual(m1.state, m3.state);
  assertObservableEqual(m2.state, m4.state);
  assert.equal(m1.state.cards.size, 5);
});

test('附加：events 并集与重复 opId', () => {
  const { A, B } = newPair();
  addEvent(A, { opId: OP('deva', 1, 'eeee'), ts: T(0), module: 'words', type: 'spelling', correct: false });
  addEvent(B, { opId: OP('deva', 1, 'eeee'), ts: T(0), module: 'words', type: 'spelling', correct: false });
  addEvent(B, { opId: OP('devb', 1, 'ffff'), ts: T(1), module: 'pet', type: 'settlement', stars: 3 });
  const { state } = mergeStates(A, B);
  assert.equal(state.events.size, 2);
});
