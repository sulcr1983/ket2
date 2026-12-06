import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  eidForSlug, buildAliasMap, migrateCards, migrateEvents, migrationSummary,
} from './helpers/migration.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sample = (name) => JSON.parse(readFileSync(resolve(__dirname, `fixtures/v1-idb/${name}.json`), 'utf8'));
const mid = sample('mid');
const full = sample('full');

test('测试 eid 生成器：稳定、唯一、符合 base32 正则', () => {
  const slugs = new Set();
  for (const k of Object.keys(full.progress)) {
    if (k.startsWith('w:')) slugs.add(k.slice(k.indexOf(':', 2) + 1));
  }
  const eids = new Set();
  for (const s of slugs) {
    const a = eidForSlug(s);
    const b = eidForSlug(s);
    assert.equal(a, b);
    assert.match(a, /^e_[a-z2-7]{8}$/);
    eids.add(a);
  }
  assert.equal(eids.size, slugs.size, 'no eid collision in fixture mapping');
});

test('mid 迁移：65 卡、151 事件全部可推断、无 reviews、0 丢失', () => {
  const alias = buildAliasMap(mid.progress);
  const summary = migrationSummary(mid, alias);
  assert.deepEqual(summary, {
    cardCount: 65, unmapped: 0, ignoredKeys: 5,
    eventCount: 151, pendingEvents: 0,
    modules: { pet: 12, words: 139 },
  });
  const cards = migrateCards(mid.progress, alias);
  assert.ok(cards.cards.every((c) => c.key.startsWith('w:') && c.eid.startsWith('e_')));
  assert.ok(cards.cards.every((c) => c.legacy === true));
  assert.ok(cards.cards.every((c) => c.legacyBase && typeof c.legacyBase === 'object'));
});

test('full 迁移：363 卡、1865 事件、模块分布正确、0 丢失', () => {
  const alias = buildAliasMap(full.progress);
  const summary = migrationSummary(full, alias);
  assert.deepEqual(summary, {
    cardCount: 363, unmapped: 0, ignoredKeys: 5,
    eventCount: 1865, pendingEvents: 0,
    modules: { pet: 64, words: 1674, quiz: 7, passage: 40, speaking: 40, writing: 40 },
  });
  const { events } = migrateEvents(full.events);
  assert.equal(new Set(events.map((e) => e.opId)).size, events.length, 'opId unique');
  assert.ok(events.every((e) => e.module && e.opId));
});

test('迁移保留 FSRS 字段与业务字段：抽查 mid 词卡逐字段一致', () => {
  const alias = buildAliasMap(mid.progress);
  const oldKey = Object.keys(mid.progress).find((k) => k.startsWith('w:'));
  const old = mid.progress[oldKey];
  const migrated = migrateCards({ [oldKey]: old }, alias).cards[0];
  for (const k of ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps', 'state', 'last_review', 'seen', 'wrong', 'wrongCount', 'wrongStreak', 'wrongUpdatedAt']) {
    if (old[k] !== undefined) assert.deepEqual(migrated[k], old[k], k);
  }
  assert.equal(migrated.legacy, true);
  assert.equal(migrated.legacySnapshot.poolVer, 'v1-migrated');
});

test('迁移幂等：同一输入重复运行输出逐字段相等', () => {
  const a1 = buildAliasMap(full.progress);
  const a2 = buildAliasMap(full.progress);
  const c1 = migrateCards(full.progress, a1).cards;
  const c2 = migrateCards(full.progress, a2).cards;
  assert.deepEqual(c1, c2);
  const e1 = migrateEvents(full.events).events;
  const e2 = migrateEvents(full.events).events;
  assert.deepEqual(e1, e2);
});

test('映射缺失：进入 unmapped，不静默丢弃', () => {
  const alias = buildAliasMap(mid.progress);
  const key = 'w:ket-core:__unknown_slug__';
  const out = migrateCards({ [key]: { reps: 1 } }, alias);
  assert.equal(out.cards.length, 0);
  assert.equal(out.unmapped.length, 1);
  assert.equal(out.unmapped[0].reason, 'slug-not-mapped');
});

test('事件 module 推断：w→words、pet→pet、q/part→quiz；未知进 pending', () => {
  const out = migrateEvents([
    { eventId: 'a', itemId: 'w:ket-core:apple', ts: 1, correct: true },
    { eventId: 'b', itemId: 'pet:lumi', ts: 2 },
    { eventId: 'c', itemId: 'q:ket:q1', ts: 3 },
    { eventId: 'd', itemId: '1:q001', ts: 4 },
    { eventId: 'e', itemId: 'mystery', ts: 5 },
  ]);
  assert.equal(out.events.length, 4);
  assert.deepEqual(out.events.map((e) => e.module), ['words', 'pet', 'quiz', 'quiz']);
  assert.equal(out.pending.length, 1);
  assert.equal(out.pending[0].reason, 'module-unknown');
});
