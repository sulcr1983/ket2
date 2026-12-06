/**
 * S2 reference logic for the single-current-pool lifecycle (D-028/D-029).
 * Test-only; no UI. The real installer will use the same invariants.
 */
import { createHash } from 'node:crypto';
import { req, txDone } from './idb.mjs';

const EID_RE = /^e_[a-z2-7]{8}$/;

export function poolSha(pool) {
  const { sha256, ...rest } = pool;
  return createHash('sha256').update(JSON.stringify(rest)).digest('hex');
}

export function verifyPool(pool, manifest) {
  if (!pool || !manifest) return { ok: false, reason: 'missing' };
  if (pool.ver !== manifest.ver) return { ok: false, reason: 'version-mismatch' };
  if (pool.count !== pool.entries.length) return { ok: false, reason: 'count-mismatch' };
  if (manifest.count !== pool.entries.length) return { ok: false, reason: 'manifest-count-mismatch' };
  const sha = poolSha(pool);
  if (sha !== manifest.sha256) return { ok: false, reason: 'sha-mismatch', sha };
  return { ok: true, sha };
}

export function parsePool(pool) {
  const entries = new Map();
  const deprecated = new Set();
  for (const e of pool.entries || []) {
    if (!EID_RE.test(e.eid)) throw new Error(`bad eid: ${e.eid}`);
    if (entries.has(e.eid)) throw new Error(`duplicate eid: ${e.eid}`);
    for (const s of e.senses || []) {
      if (!/^s_[a-z2-7]{4}$/.test(s.sid || '')) throw new Error(`bad sid: ${s.sid}`);
    }
    entries.set(e.eid, e);
    if (e.deprecated) deprecated.add(e.eid);
  }
  if (entries.size !== pool.count) throw new Error('count mismatch');
  return { entries, deprecated };
}

export function eidsOf(pack) {
  return new Set((pack?.words || []).map((w) => w.eid));
}

export function comparePoolVer(a, b) {
  const norm = (v) => String(v || '').replace(/^test-v/i, '').split(/[.\-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  const aa = norm(a); const bb = norm(b);
  for (let i = 0; i < Math.max(aa.length, bb.length); i += 1) {
    const x = aa[i] ?? 0; const y = bb[i] ?? 0;
    if (x === y) continue;
    if (typeof x === 'number' && typeof y === 'number') return x > y ? 1 : -1;
    return String(x) > String(y) ? 1 : -1;
  }
  return 0;
}

export function requiredEids(packs, candidatePack) {
  const out = new Set();
  for (const p of [...packs, ...(candidatePack ? [candidatePack] : [])]) {
    for (const eid of eidsOf(p)) out.add(eid);
  }
  return out;
}

/**
 * S2.1 single-pool selection:
 * - The candidate pack must be fully covered by the chosen pool.
 * - Installed old packs may be left behind; they are reported as needsUpdate,
 *   but they MUST NOT block the new pack / new pool.
 * - Use local current pool only if it is >= candidate poolRef.ver and covers
 *   the candidate's eids (no downgrade).
 * - Otherwise choose the highest available pool >= candidate poolRef.ver that
 *   covers the candidate's eids.
 * - poolRef.sha256 is a build-time reference; the selected pool is verified
 *   against its own manifest SHA (newer version may have a different SHA).
 */
export function choosePoolForInstall({
  local, localEntries, installedPacks = [], candidatePack = null,
  availablePools = [], manifests = {},
}) {
  const candidateEids = [...eidsOf(candidatePack)];
  const required = candidatePack ? new Set(candidateEids) : requiredEids(installedPacks);
  const candidateVer = candidatePack?.poolRef?.ver;
  const covers = (entries) => [...required].every((eid) => entries.has(eid));

  if (local && localEntries && covers(localEntries)) {
    if (!candidateVer || comparePoolVer(local.ver, candidateVer) >= 0) {
      return {
        ok: true, source: 'local', pool: null, manifest: local,
        entries: localEntries,
        missingByPack: coverage(localEntries, installedPacks),
      };
    }
  }

  for (let i = availablePools.length - 1; i >= 0; i -= 1) {
    const pool = availablePools[i];
    if (candidateVer && comparePoolVer(pool.ver, candidateVer) < 0) continue;
    const manifest = manifests[pool.ver];
    const v = verifyPool(pool, manifest);
    if (!v.ok) continue;
    const parsed = parsePool(pool);
    if (covers(parsed.entries)) {
      return {
        ok: true, source: 'download', pool, manifest, parsed,
        entries: parsed.entries,
        missingByPack: coverage(parsed.entries, installedPacks),
      };
    }
  }

  return {
    ok: false,
    reason: 'incompatible',
    missingForCandidate: candidateEids.filter((eid) => !(localEntries?.has(eid))),
    missingByPack: coverage(localEntries || new Map(), installedPacks),
  };
}

export function isCardReviewable({ card, pack, entries }) {
  if (!card || !pack || !entries) return false;
  if (pack.status && !['installed', 'needsUpdate'].includes(pack.status)) return false;
  const packWords = pack.words || [];
  const inPack = card.task
    ? packWords.some((w) => w.eid === card.eid && w.task === card.task)
    : packWords.some((w) => w.eid === card.eid);
  if (!inPack) return false;
  return entries.has(card.eid);
}

export function isNewWordEligible({ entry, card }) {
  if (!entry || entry.deprecated) return false;
  return !card || card.state === undefined || card.state === 0;
}

export function coverage(entries, packs) {
  const report = {};
  for (const p of packs) {
    const missing = (p.words || []).map((w) => w.eid).filter((eid) => !entries.has(eid));
    if (missing.length) report[p.packId] = missing;
  }
  return report;
}

export async function commitPool(db, pool, manifest, { failBeforeCommit = false, failAfterEntries = false } = {}) {
  const v = verifyPool(pool, manifest);
  if (!v.ok) throw new Error(`pool verify failed: ${v.reason}`);
  const { entries, deprecated } = parsePool(pool);
  if (failBeforeCommit) throw new Error('simulated download failure');

  const tx = db.transaction(['entries', 'meta', 'packs'], 'readwrite');
  const done = txDone(tx);
  const store = tx.objectStore('entries');
  store.clear();
  for (const [eid, e] of entries) store.put(e);
  if (failAfterEntries) {
    tx.abort();
    try { await done; } catch { /* expected */ }
    throw new Error('simulated commit failure');
  }
  tx.objectStore('meta').put({
    k: 'pool', ver: pool.ver, sha256: v.sha, count: entries.size,
    importedAt: Date.now(), deprecatedCount: deprecated.size,
  });
  // Content service updates pack status from coverage; it never writes cards.
  const packs = await req(tx.objectStore('packs').getAll());
  for (const p of packs) {
    const missing = (p.words || []).some((w) => !entries.has(w.eid));
    const status = missing ? 'needsUpdate' : 'installed';
    if (p.status !== status) tx.objectStore('packs').put({ ...p, status });
  }
  await done;
  return { entries, deprecated, sha: v.sha };
}

export async function installPack(db, pack) {
  const tx = db.transaction('packs', 'readwrite');
  const done = txDone(tx);
  tx.objectStore('packs').put({ ...pack, status: 'installed', installedAt: Date.now() });
  await done;
}

export async function markNeedsUpdate(db, packId) {
  const tx = db.transaction('packs', 'readwrite');
  const done = txDone(tx);
  const s = tx.objectStore('packs');
  const p = await req(s.get(packId));
  if (p) s.put({ ...p, status: 'needsUpdate' });
  await done;
}

export async function uninstallPack(db, packId) {
  // Content-plane only: delete the pack record. Never touches entries,
  // cards, reviews, or events.
  const tx = db.transaction('packs', 'readwrite');
  const done = txDone(tx);
  tx.objectStore('packs').delete(packId);
  await done;
}

export async function poolState(db) {
  const metaTx = db.transaction(['meta', 'entries', 'packs'], 'readonly');
  const done = txDone(metaTx);
  const meta = await req(metaTx.objectStore('meta').get('pool'));
  const entries = await req(metaTx.objectStore('entries').getAll());
  const packs = await req(metaTx.objectStore('packs').getAll());
  await done;
  return {
    meta,
    entryIds: entries.map((e) => e.eid).sort(),
    entries,
    packs,
  };
}
