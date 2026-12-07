/**
 * RECURRING: convert the real V1 pool to V3 identities; rerunnable with the registry.
 *
 * S3 pre-work / S2.2 validation: convert the real V1 pool to V3 identities.
 *
 * Read-only input: <--input=...> or KET_V1_POOL (no hardcoded machine path)
 * Writable outputs: ket2/content/registry/identity-registry.json,
 *                   ket2/content/pool/<ver>.json, manifest, report.
 *
 * Identity rules (D-025/D-026/D-054):
 * - eid/sid are assigned once and persisted in the registry; subsequent runs reuse.
 * - No registry => refuse (unless --init explicitly creates a new one).
 * - Duplicate slug / duplicate word / entries without senses are reported, not merged.
 * - Entries without senses get ONE synthesized fallback sense from entry.zh/kidZh,
 *   marked synthesized:true in the report; this is not silently presented as full data.
 *
 * Usage:
 *   node content/scripts/convert-v1-pool.mjs --init --input=<V1 pool json> --ver=2026.12.5.1
 *   KET_V1_POOL=<V1 pool json> node content/scripts/convert-v1-pool.mjs
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../..');
const inputPath = process.argv.find((a) => a.startsWith('--input='))?.split('=')[1]
  || process.env.KET_V1_POOL;
if (!inputPath) throw new Error('missing --input=<V1 pool .json> or KET_V1_POOL');
const outVer = process.argv.find((a) => a.startsWith('--ver='))?.split('=')[1] || '2026.12.5.1';
const init = process.argv.includes('--init');
const registryPath = resolve(root, 'content/registry/identity-registry.json');
const poolOutPath = resolve(root, `content/pool/${outVer}.json`);
const manifestPath = resolve(root, `content/pool/${outVer}.manifest.json`);
const reportPath = resolve(root, `content/reports/convert-${outVer}.json`);

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
const EID_RE = /^e_[a-z2-7]{8}$/;
const SID_RE = /^s_[a-z2-7]{4}$/;

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const randomId = (prefix, len) => {
  const bytes = randomBytes(len);
  let s = '';
  for (let i = 0; i < len; i += 1) s += B32[bytes[i] % 32];
  return `${prefix}${s}`;
};

function loadRegistry() {
  if (!existsSync(registryPath)) {
    if (!init) throw new Error(`registry missing: ${registryPath}; use --init only for first conversion`);
    return { schemaVersion: 1, eids: {}, sids: {}, counters: { eid: 0, sid: 0 }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  }
  return JSON.parse(readFileSync(registryPath, 'utf8'));
}

function nextUnique(used, registry, kind, prefix, len) {
  for (let i = 0; i < 100; i += 1) {
    const id = randomId(prefix, len);
    if (!used.has(id)) {
      used.add(id);
      registry.counters[kind] += 1;
      return id;
    }
  }
  throw new Error(`cannot allocate unique ${kind}`);
}

const raw = readFileSync(inputPath);
const sourceSha = sha(raw);
const src = JSON.parse(raw.toString('utf8'));
const registry = loadRegistry();
const usedEids = new Set(Object.values(registry.eids));
const usedSids = new Set(Object.values(registry.sids));
const report = {
  source: { path: inputPath, ver: src.ver, count: src.count, sha256: sourceSha, rawBytes: raw.length },
  output: { ver: outVer },
  assignedEids: 0,
  reusedEids: 0,
  assignedSids: 0,
  reusedSids: 0,
  synthesizedSenses: 0,
  noSenseEntries: 0,
  duplicateSlugs: [],
  duplicateWords: [],
  emptyW: [],
  invalidSenses: [],
  entriesWithNoSenses: [],
  inputCount: src.count,
  outputCount: 0,
};

const slugSeen = new Map();
const wordSeen = new Map();
const entries = [];

for (const old of src.entries || []) {
  const slug = old.slug || old.w;
  if (!slug) throw new Error('entry without slug/w');
  if (!old.w) report.emptyW.push({ slug });
  const occ = slugSeen.get(slug) || 0;
  slugSeen.set(slug, occ + 1);
  if (occ > 0) report.duplicateSlugs.push({ slug, occurrence: occ + 1 });
  const wordOcc = wordSeen.get(old.w) || 0;
  wordSeen.set(old.w, wordOcc + 1);
  if (wordOcc > 0) report.duplicateWords.push({ w: old.w, occurrence: wordOcc + 1, slug });

  const stableKey = occ === 0 ? slug : `${slug}#${occ}`;
  let eid = old.eid || registry.eids[stableKey];
  if (eid) {
    if (!EID_RE.test(eid)) throw new Error(`invalid eid for ${stableKey}: ${eid}`);
    report.reusedEids += 1;
  } else {
    eid = nextUnique(usedEids, registry, 'eid', 'e_', 8);
    report.assignedEids += 1;
  }
  registry.eids[stableKey] = eid;

  const oldSenses = Array.isArray(old.senses) ? old.senses : [];
  if (!oldSenses.length) {
    report.noSenseEntries += 1;
    report.entriesWithNoSenses.push({ slug, w: old.w });
  }
  const senses = oldSenses.length
    ? oldSenses.map((s, i) => ({ raw: s, index: i }))
    : [{ raw: { pos: '', zh: old.zh, kidZh: old.kidZh, synthesizedFrom: 'entry.zh' }, index: 0, synthesized: true }];

  const senseKeys = new Map();
  const outSenses = senses.map(({ raw: s, index, synthesized }) => {
    const baseKey = s.sid ? `sid:${s.sid}` : `${s.pos || ''}|${s.zh || ''}`;
    const occ2 = senseKeys.get(baseKey) || 0;
    senseKeys.set(baseKey, occ2 + 1);
    const senseKey = occ2 === 0 ? baseKey : `${baseKey}#${occ2}`;
    const regKey = `${eid}|${senseKey}`;
    let sid = s.sid || registry.sids[regKey];
    if (sid) {
      if (!SID_RE.test(sid)) throw new Error(`invalid sid for ${regKey}: ${sid}`);
      report.reusedSids += 1;
    } else {
      sid = nextUnique(usedSids, registry, 'sid', 's_', 4);
      report.assignedSids += 1;
    }
    registry.sids[regKey] = sid;
    if (synthesized) report.synthesizedSenses += 1;
    return { ...s, sid };
  });
  if (!outSenses.length) report.invalidSenses.push({ slug, reason: 'no-sense-after-conversion' });

  const aliases = Array.isArray(old.aliases) ? [...old.aliases] : [];
  if (slug !== old.w && !aliases.includes(slug)) aliases.push(slug);

  entries.push({ ...old, eid, aliases, senses: outSenses });
}

report.outputCount = entries.length;
if (entries.length !== src.count) throw new Error(`count mismatch: input ${src.count}, output ${entries.length}`);

const eidSet = new Set();
for (const e of entries) {
  if (!EID_RE.test(e.eid)) throw new Error(`bad eid: ${e.eid}`);
  if (eidSet.has(e.eid)) throw new Error(`duplicate eid: ${e.eid}`);
  eidSet.add(e.eid);
  const sids = new Set();
  for (const s of e.senses || []) {
    if (!SID_RE.test(s.sid)) throw new Error(`bad sid: ${s.sid} in ${e.eid}`);
    if (sids.has(s.sid)) throw new Error(`duplicate sid in entry ${e.eid}: ${s.sid}`);
    sids.add(s.sid);
  }
}

const body = {
  poolId: 'lexicon',
  ver: outVer,
  schemaVersion: 1,
  sourceVer: src.ver,
  sourceSha256: sourceSha,
  count: entries.length,
  entries,
};
const bodyBytes = Buffer.from(JSON.stringify(body), 'utf8');
const bodySha = sha(bodyBytes);
const gzBytes = gzipSync(bodyBytes, { level: 9 }).length;
registry.updatedAt = new Date().toISOString();
registry.source = { path: inputPath, ver: src.ver, sha256: sourceSha, count: src.count };

writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');
/* 落盘必须与 bodyBytes 逐字节一致：契约要求下载后按整文件 SHA 校验，审美化缩进会让文件 SHA 与 manifest 不符，gzip 也会超出 4MB 门禁。 */
writeFileSync(poolOutPath, bodyBytes);
const manifest = {
  ver: outVer,
  count: entries.length,
  sourceVer: src.ver,
  sourceSha256: sourceSha,
  sha256: bodySha,
  rawBytes: bodyBytes.length,
  gzipBytes: gzBytes,
  generatedAt: new Date().toISOString(),
};
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
report.output = { ...report.output, ...manifest, path: poolOutPath };
report.registry = { path: registryPath, eids: Object.keys(registry.eids).length, sids: Object.keys(registry.sids).length };
report.checks = {
  countMatches: entries.length === src.count,
  allEidsValid: true,
  allSidsValid: true,
  gzipUnder4MB: gzBytes <= 4 * 1024 * 1024,
  duplicateSlugCount: report.duplicateSlugs.length,
  duplicateWordCount: report.duplicateWords.length,
  noSenseEntries: report.noSenseEntries,
  synthesizedSenses: report.synthesizedSenses,
};
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');

console.log(JSON.stringify({
  ver: outVer,
  count: entries.length,
  sha256: bodySha,
  rawBytes: bodyBytes.length,
  gzipBytes: gzBytes,
  eidsAssigned: report.assignedEids,
  eidsReused: report.reusedEids,
  sidsAssigned: report.assignedSids,
  sidsReused: report.reusedSids,
  noSenseEntries: report.noSenseEntries,
  synthesizedSenses: report.synthesizedSenses,
  duplicateSlugs: report.duplicateSlugs.length,
  duplicateWords: report.duplicateWords.length,
  report: reportPath,
}, null, 2));
