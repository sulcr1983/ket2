import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, convertV1Pool } from './helpers/conversion.mjs';

const V1 = {
  ver: 'v1-test',
  entries: [
    { slug: 'apple', w: 'apple', senses: [{ pos: 'n.', zh: '苹果' }] },
    { slug: 'book', w: 'book', senses: [{ pos: 'n.', zh: '书' }, { pos: 'v.', zh: '预订' }] },
  ],
};

test('转换必须带持久 registry；没有 registry 直接拒绝（防止每次重新生成 ID）', () => {
  assert.throws(() => convertV1Pool(V1, null), /registry/);
});

test('同一 registry 重复转换：eid/sid 完全一致；第二次不再分配', () => {
  const registry = createRegistry();
  const first = convertV1Pool(V1, registry);
  const second = convertV1Pool(V1, registry);
  assert.deepEqual(second.pool.entries, first.pool.entries);
  assert.equal(first.report.assignedEids.length, 2);
  assert.equal(first.report.assignedSids.length, 3);
  assert.equal(second.report.assignedEids.length, 0);
  assert.equal(second.report.assignedSids.length, 0);
  for (const e of second.pool.entries) {
    assert.match(e.eid, /^e_[a-z2-7]{8}$/);
    for (const s of e.senses) assert.match(s.sid, /^s_[a-z2-7]{4}$/);
  }
});

test('新增词条不改变旧 eid；义项顺序变化不换 sid；重复 slug 报告不静默合并', () => {
  const registry = createRegistry();
  const first = convertV1Pool(V1, registry);
  const appleBefore = first.pool.entries.find((e) => e.slug === 'apple');
  const bookBefore = first.pool.entries.find((e) => e.slug === 'book');
  const sidBySense = Object.fromEntries(bookBefore.senses.map((s) => [`${s.pos}|${s.zh}`, s.sid]));

  const V2 = {
    entries: [
      ...V1.entries.map((e) => e.slug === 'book' ? { ...e, senses: [...e.senses].reverse() } : e),
      { slug: 'cat', w: 'cat', senses: [{ pos: 'n.', zh: '猫' }] },
      { slug: 'apple', w: 'apple', senses: [{ pos: 'n.', zh: '苹果' }] },
    ],
  };
  const second = convertV1Pool(V2, registry);
  const appleAfter = second.pool.entries.find((e) => e.slug === 'apple' && e.w === 'apple');
  const bookAfter = second.pool.entries.find((e) => e.slug === 'book');
  assert.equal(appleAfter.eid, appleBefore.eid);
  assert.equal(bookAfter.eid, bookBefore.eid);
  for (const s of bookAfter.senses) assert.equal(s.sid, sidBySense[`${s.pos}|${s.zh}`]);
  assert.equal(second.report.assignedEids.length, 2, 'cat + duplicate apple occurrence are new');
  assert.ok(second.report.duplicates.some((d) => d.slug === 'apple'));
  const apples = second.pool.entries.filter((e) => e.slug === 'apple');
  assert.equal(new Set(apples.map((e) => e.eid)).size, 2, 'duplicate slug is not silently merged');
});
