import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openDb, deleteDb, putCard, getCard, count, baseCard } from './helpers/idb.mjs';
import {
  verifyPool, parsePool, choosePoolForInstall, coverage,
  commitPool, installPack, uninstallPack, markNeedsUpdate, poolState,
  isCardReviewable, isNewWordEligible, eidsOf, comparePoolVer,
} from './helpers/pool.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fx = (name) => JSON.parse(readFileSync(resolve(__dirname, 'fixtures/pool', name), 'utf8'));

const V1 = fx('pool-v1.json');
const V2 = fx('pool-v2.json');
const V3 = fx('pool-v3-missing-book.json');
const V4 = fx('pool-v4-newpack-only.json');
const MANIFESTS = fx('manifests.json');
const PACKS = fx('packs.json');
const EIDS = fx('eids.json');

const CARD_BOOK = `w:pack-a:${EIDS.book}`;
const CARD_APPLE = `w:pack-a:${EIDS.apple}`;

async function fresh(name) {
  return openDb(name);
}

test('词池版本比较：日期版本按数字段比较，不做字符串排序', () => {
  assert.ok(comparePoolVer('2026.12.10', '2026.12.5') > 0);
  assert.ok(comparePoolVer('2026.12.5', '2026.12.10') < 0);
  assert.ok(comparePoolVer('test-v10', 'test-v2') > 0);
  assert.equal(comparePoolVer('2026.12.5', '2026.12.5'), 0);
  assert.ok(comparePoolVer('2026.12', '2026.12.5') < 0, 'missing segment = 0');
  assert.equal(comparePoolVer('2026.12.0', '2026.12'), 0, 'trailing zero segment equals missing');
});

test('首次下载：SHA 校验 → 解析 → entries+meta 提交 → 装包不写 cards', async () => {
  const name = `pool-first-${Date.now()}`;
  const db = await fresh(name);
  try {
    const v = verifyPool(V1, MANIFESTS['test-v1']);
    assert.equal(v.ok, true);
    const { entries } = parsePool(V1);
    assert.equal(entries.size, 4);
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    const st = await poolState(db);
    assert.equal(st.meta.ver, 'test-v1');
    assert.equal(st.meta.sha256, MANIFESTS['test-v1'].sha256);
    assert.equal(st.entryIds.length, 4);
    assert.equal(st.packs[0].status, 'installed');
    assert.equal(await count(db, 'cards'), 0);
  } finally { db.close(); await deleteDb(name); }
});

test('新版本更新：entries 替换、旧池不保留、卡片逐字段不变', async () => {
  const name = `pool-update-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    const card = { ...baseCard(CARD_BOOK), reps: 5, due: '2027-01-01T00:00:00.000Z', stability: 3.2 };
    await putCard(db, card);

    await commitPool(db, V2, MANIFESTS['test-v2']);
    const st = await poolState(db);
    assert.equal(st.meta.ver, 'test-v2');
    assert.equal(st.entryIds.length, 5);
    const book = st.entries.find((e) => e.eid === EIDS.book);
    assert.equal(book.senses[0].zh, '书；书籍');
    const cat = st.entries.find((e) => e.eid === EIDS.cat);
    assert.equal(cat.deprecated, true);
    const after = await getCard(db, CARD_BOOK);
    assert.deepEqual(after, card);
    assert.equal(st.packs[0].status, 'installed');
  } finally { db.close(); await deleteDb(name); }
});

test('SHA 不一致：拒绝使用，旧池与旧卡保持可用', async () => {
  const name = `pool-badsha-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await putCard(db, baseCard(CARD_BOOK));
    const badManifest = { ...MANIFESTS['test-v2'], sha256: '0'.repeat(64) };
    const v = verifyPool(V2, badManifest);
    assert.equal(v.ok, false);
    assert.equal(v.reason, 'sha-mismatch');
    await assert.rejects(() => commitPool(db, V2, badManifest), /pool verify failed/);
    const st = await poolState(db);
    assert.equal(st.meta.ver, 'test-v1');
    assert.equal(st.entryIds.length, 4);
    assert.ok(await getCard(db, CARD_BOOK));
  } finally { db.close(); await deleteDb(name); }
});

test('更新中断：entries 写入后 abort，旧池/旧 meta 完整回滚', async () => {
  const name = `pool-abort-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await assert.rejects(
      () => commitPool(db, V2, MANIFESTS['test-v2'], { failAfterEntries: true }),
      /simulated commit failure/,
    );
    const st = await poolState(db);
    assert.equal(st.meta.ver, 'test-v1');
    assert.equal(st.entryIds.length, 4);
    assert.equal(st.entries.find((e) => e.eid === EIDS.book).senses[0].zh, '书');
  } finally { db.close(); await deleteDb(name); }
});

test('下载失败：不提交任何内容，旧池可用', async () => {
  const name = `pool-dlfail-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await assert.rejects(
      () => commitPool(db, V2, MANIFESTS['test-v2'], { failBeforeCommit: true }),
      /simulated download failure/,
    );
    const st = await poolState(db);
    assert.equal(st.meta.ver, 'test-v1');
    assert.equal(st.entryIds.length, 4);
  } finally { db.close(); await deleteDb(name); }
});

test('新池缺旧 eid：包标记 needsUpdate、卡片保持不变、按覆盖推导不可复习', async () => {
  const name = `pool-missing-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    await installPack(db, PACKS['pack-b']);
    await putCard(db, { ...baseCard(CARD_BOOK), reps: 4 });
    await putCard(db, { ...baseCard(CARD_APPLE), reps: 2 });

    const beforeBook = await getCard(db, CARD_BOOK);
    const beforeApple = await getCard(db, CARD_APPLE);
    await commitPool(db, V3, MANIFESTS['test-v3']);
    const st = await poolState(db);
    const entryMap = new Map(st.entries.map((e) => [e.eid, e]));
    const cov = coverage(entryMap, st.packs);
    assert.deepEqual(cov['pack-a'], [EIDS.book]);
    assert.deepEqual(cov['pack-b'], [EIDS.book]);
    await markNeedsUpdate(db, 'pack-a');
    const after = await poolState(db);
    assert.equal(after.packs.find((p) => p.packId === 'pack-a').status, 'needsUpdate');

    // Content update must not write cards.
    const bookCard = await getCard(db, CARD_BOOK);
    const appleCard = await getCard(db, CARD_APPLE);
    assert.deepEqual(bookCard, beforeBook);
    assert.deepEqual(appleCard, beforeApple);
    assert.equal(bookCard.archived, false);

    const packA = after.packs.find((p) => p.packId === 'pack-a');
    assert.equal(isCardReviewable({ card: bookCard, pack: packA, entries: entryMap }), false);
    assert.equal(isCardReviewable({ card: appleCard, pack: packA, entries: entryMap }), true);
    assert.equal(await count(db, 'cards'), 2);
  } finally { db.close(); await deleteDb(name); }
});

test('S2.1 单池：新包完整、旧包缺 eid 时仍可切换新池；输出缺 eid 并标记旧包', async () => {
  const name = `pool-oldpack-missing-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    await installPack(db, PACKS['pack-b']);
    const cardBook = { ...baseCard(CARD_BOOK), reps: 4 };
    const cardApple = { ...baseCard(CARD_APPLE), reps: 2 };
    await putCard(db, cardBook);
    await putCard(db, cardApple);

    const first = choosePoolForInstall({
      local: { ver: 'test-v1', sha256: MANIFESTS['test-v1'].sha256 },
      localEntries: parsePool(V1).entries,
      installedPacks: [PACKS['pack-a'], PACKS['pack-b']],
      candidatePack: PACKS['pack-c'],
      availablePools: [V1, V2, V3, V4],
      manifests: MANIFESTS,
    });
    assert.equal(first.ok, true);
    assert.equal(first.source, 'download');
    assert.equal(first.pool.ver, 'test-v4');
    assert.deepEqual(first.missingByPack['pack-a'], [EIDS.book]);
    assert.deepEqual(first.missingByPack['pack-b'], [EIDS.book, EIDS.cat]);

    await commitPool(db, first.pool, first.manifest);
    await installPack(db, PACKS['pack-c']);
    // commitPool updates installed pack status from coverage automatically.
    const afterPool = await poolState(db);
    assert.equal(afterPool.packs.find((p) => p.packId === 'pack-a').status, 'needsUpdate');
    assert.equal(afterPool.packs.find((p) => p.packId === 'pack-b').status, 'needsUpdate');
    const st = afterPool;
    assert.equal(st.meta.ver, 'test-v4');
    assert.equal(st.packs.find((p) => p.packId === 'pack-c').status, 'installed');
    assert.equal(st.packs.find((p) => p.packId === 'pack-a').status, 'needsUpdate');
    assert.equal(st.packs.find((p) => p.packId === 'pack-b').status, 'needsUpdate');
    assert.deepEqual(await getCard(db, CARD_BOOK), cardBook);
    assert.deepEqual(await getCard(db, CARD_APPLE), cardApple);
    assert.equal(await count(db, 'cards'), 2);
  } finally { db.close(); await deleteDb(name); }
});

test('卸载词库只删包记录：entries/卡/历史不删除；重装后恢复可复习', async () => {
  const name = `pool-uninstall-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    await putCard(db, { ...baseCard(CARD_APPLE), reps: 1 });
    const before = await poolState(db);
    const card = await getCard(db, CARD_APPLE);
    await uninstallPack(db, 'pack-a');
    const after = await poolState(db);
    assert.equal(after.entryIds.length, before.entryIds.length);
    assert.deepEqual(await getCard(db, CARD_APPLE), card);
    assert.equal(after.packs.length, 0);
    assert.equal(isCardReviewable({
      card,
      pack: null,
      entries: new Map(after.entries.map((e) => [e.eid, e])),
    }), false);

    await installPack(db, PACKS['pack-a']);
    const reinstalled = await poolState(db);
    assert.equal(isCardReviewable({
      card,
      pack: reinstalled.packs.find((p) => p.packId === 'pack-a'),
      entries: new Map(reinstalled.entries.map((e) => [e.eid, e])),
    }), true);
  } finally { db.close(); await deleteDb(name); }
});

test('单池选择：新包要求 v2 时下载 v2；旧包要求 v1 时不降级', async () => {
  const name = `pool-choose-${Date.now()}`;
  const db = await fresh(name);
  try {
    await commitPool(db, V1, MANIFESTS['test-v1']);
    await installPack(db, PACKS['pack-a']);
    const local = { ver: 'test-v1', sha256: MANIFESTS['test-v1'].sha256 };
    const localEntries = parsePool(V1).entries;
    const first = choosePoolForInstall({
      local, localEntries,
      installedPacks: [PACKS['pack-a']],
      candidatePack: PACKS['pack-c'],
      availablePools: [V1, V2, V3],
      manifests: MANIFESTS,
    });
    assert.equal(first.ok, true);
    assert.equal(first.source, 'download');
    assert.equal(first.pool.ver, 'test-v2');

    await commitPool(db, first.pool, first.manifest);
    await installPack(db, PACKS['pack-c']);
    const nowLocal = { ver: 'test-v2', sha256: MANIFESTS['test-v2'].sha256 };
    const nowEntries = parsePool(V2).entries;
    const second = choosePoolForInstall({
      local: nowLocal, localEntries: nowEntries,
      installedPacks: [PACKS['pack-a'], PACKS['pack-b']],
      candidatePack: PACKS['pack-a'],
      availablePools: [V1, V2, V3],
      manifests: MANIFESTS,
    });
    assert.equal(second.ok, true);
    assert.equal(second.source, 'local');
    assert.equal(second.manifest.ver, 'test-v2');
    const st = await poolState(db);
    assert.equal(st.meta.ver, 'test-v2');
    assert.equal(st.entryIds.length, 5);
  } finally { db.close(); await deleteDb(name); }
});

test('无兼容池：明确 incompatible 并给出缺 eid，不反复降级', () => {
  const localEntries = parsePool(V1).entries;
  const r = choosePoolForInstall({
    local: { ver: 'test-v1', sha256: MANIFESTS['test-v1'].sha256 },
    localEntries,
    installedPacks: [PACKS['pack-a']],
    candidatePack: PACKS['pack-c'],
    availablePools: [V1],
    manifests: MANIFESTS,
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'incompatible');
  assert.deepEqual(r.missingForCandidate, [EIDS.egg]);
  assert.deepEqual(r.missingByPack, {});
});

test('墓碑：deprecated 条目保留、仍覆盖旧包；不作为新学习候选', () => {
  const parsed = parsePool(V2);
  assert.ok(parsed.entries.has(EIDS.cat));
  assert.ok(parsed.deprecated.has(EIDS.cat));
  const cov = coverage(parsed.entries, [PACKS['pack-b']]);
  assert.deepEqual(cov, {});
});
