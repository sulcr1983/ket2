/**
 * RECURRING: real converted pool install smoke; rerunnable with the real pool.
 *
 * S2.2 / S3 pre-work: real converted pool install smoke.
 * Uses fake-indexeddb; no UI, no deployment.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openDb, deleteDb, count } from '../helpers/idb.mjs';
import { verifyPool, parsePool, commitPool, installPack, poolState, coverage } from '../helpers/pool.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsRoot = resolve(__dirname, '..');
const poolPath = resolve(testsRoot, '../content/pool/2026.12.5.1.json');
const manifestPath = resolve(testsRoot, '../content/pool/2026.12.5.1.manifest.json');
const outPath = resolve(testsRoot, 'results/real-pool-smoke.json');

const poolBytes = readFileSync(poolPath);
const manifestBytes = readFileSync(manifestPath);
const pool = JSON.parse(poolBytes.toString('utf8'));
const manifest = JSON.parse(manifestBytes.toString('utf8'));
const report = { startedAt: new Date().toISOString(), pool: { ver: pool.ver, count: pool.count, path: poolPath }, checks: {} };
/* 契约要求“下载后按整文件 SHA 校验”；这里必须校验落盘字节，而不是解析后再序列化。 */
const fileSha = createHash('sha256').update(poolBytes).digest('hex');
const fileGzipBytes = gzipSync(poolBytes, { level: 9 }).length;
report.checks.file = {
  sha256: fileSha,
  shaMatchesManifest: fileSha === manifest.sha256,
  rawBytes: poolBytes.length,
  rawBytesMatchesManifest: poolBytes.length === manifest.rawBytes,
  gzipBytes: fileGzipBytes,
  gzipMatchesManifest: fileGzipBytes === manifest.gzipBytes,
};
const t0 = performance.now();
const v = verifyPool(pool, manifest);
const parsed = parsePool(pool);
const tParse = performance.now() - t0;
report.checks.verify = v;
report.checks.parse = { ms: Number(tParse.toFixed(2)), entries: parsed.entries.size, deprecated: parsed.deprecated.size };
if (!v.ok) throw new Error(`manifest verify failed: ${v.reason}`);

const dbName = `real-pool-smoke-${Date.now()}`;
const db = await openDb(dbName);
try {
  const before = process.memoryUsage().heapUsed;
  const t1 = performance.now();
  await commitPool(db, pool, manifest);
  const tCommit = performance.now() - t1;
  const after = process.memoryUsage().heapUsed;
  report.checks.commit = {
    ms: Number(tCommit.toFixed(2)),
    heapDeltaMB: Number(((after - before) / 1024 / 1024).toFixed(2)),
  };
  const st = await poolState(db);
  report.checks.state = { metaVer: st.meta.ver, entries: st.entryIds.length, packs: st.packs.length };

  const firstEids = [...parsed.entries.keys()].slice(0, 100);
  const pack = {
    packId: 'ket2-smoke-100',
    version: '1.0.0',
    name: 'Real pool smoke 100',
    modules: ['words'],
    poolRef: { ver: pool.ver, sha256: manifest.sha256 },
    words: firstEids.map((eid, i) => ({ eid, order: i + 1 })),
  };
  const t2 = performance.now();
  await installPack(db, pack);
  const tPack = performance.now() - t2;
  const st2 = await poolState(db);
  const entryMap = new Map(st2.entries.map((e) => [e.eid, e]));
  const cov = coverage(entryMap, st2.packs);
  report.checks.pack = {
    installMs: Number(tPack.toFixed(2)),
    words: pack.words.length,
    status: st2.packs.find((p) => p.packId === pack.packId)?.status,
    missing: cov[pack.packId] || [],
  };
  report.checks.cardsAfterContentOps = await count(db, 'cards');

  // Real-pool abort on a fresh DB: entries must not remain, meta.pool absent.
  const db2Name = `real-pool-abort-${Date.now()}`;
  const db2 = await openDb(db2Name);
  try {
    let aborted = false;
    try {
      await commitPool(db2, pool, manifest, { failAfterEntries: true });
    } catch {
      aborted = true;
    }
    const stAbort = await poolState(db2);
    report.checks.abort = {
      aborted,
      entries: stAbort.entryIds.length,
      meta: stAbort.meta || null,
    };
  } finally {
    db2.close();
    await deleteDb(db2Name);
  }
} finally {
  db.close();
  await deleteDb(dbName);
}

report.finishedAt = new Date().toISOString();
report.ok = report.checks.file.shaMatchesManifest
  && report.checks.file.rawBytesMatchesManifest
  && report.checks.file.gzipMatchesManifest
  && report.checks.verify.ok
  && report.checks.state.entries === pool.count
  && report.checks.state.metaVer === pool.ver
  && report.checks.pack.missing.length === 0
  && report.checks.pack.status === 'installed'
  && report.checks.cardsAfterContentOps === 0
  && report.checks.abort.aborted === true
  && report.checks.abort.entries === 0
  && report.checks.abort.meta === null;
writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
