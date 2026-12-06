/**
 * S2.1 test-only V1→V3 identity conversion reference.
 * Production MUST persist a registry (eid/sid); a fresh conversion without the
 * registry is not allowed because it would mint new IDs and break progress.
 */
import { createHash } from 'node:crypto';

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';

function hashChars(seed, n) {
  const h = createHash('sha256').update(seed).digest();
  let out = '';
  for (let i = 0; i < n; i += 1) out += B32[h[i] % 32];
  return out;
}

export function createRegistry() {
  return { eids: {}, sids: {}, nextEid: 0, nextSid: 0 };
}

function allocEid(registry, stableKey) {
  let salt = 0;
  while (true) {
    const eid = `e_${hashChars(`eid:${stableKey}:${registry.nextEid}:${salt}`, 8)}`;
    if (!Object.values(registry.eids).includes(eid)) {
      registry.nextEid += 1;
      return eid;
    }
    salt += 1;
  }
}

function allocSid(registry, stableKey) {
  let salt = 0;
  while (true) {
    const sid = `s_${hashChars(`sid:${stableKey}:${registry.nextSid}:${salt}`, 4)}`;
    if (!Object.values(registry.sids).includes(sid)) {
      registry.nextSid += 1;
      return sid;
    }
    salt += 1;
  }
}

/**
 * Convert a V1-like pool ({slug,w,senses:[{pos,zh}]}) to V3-like entries.
 * - stable slug identity: registry.eids[slug]
 * - duplicate slug occurrences get separate occurrence keys + report
 * - sense key: pos|zh (V1 has no sid); registry.sids[slug|pos|zh]
 * - repeat run with same registry is idempotent
 */
export function convertV1Pool(pool, registry = null, { report = true } = {}) {
  if (!registry) throw new Error('conversion requires a persistent eid/sid registry');
  const seenSlug = new Map();
  const duplicates = [];
  const entries = [];
  const assignedEids = [];
  const assignedSids = [];

  for (const old of pool.entries || []) {
    const slug = old.slug || old.w;
    const occurrence = seenSlug.get(slug) || 0;
    seenSlug.set(slug, occurrence + 1);
    const stableKey = occurrence === 0 ? slug : `${slug}#${occurrence}`;
    if (occurrence > 0) duplicates.push({ slug, occurrence: occurrence + 1 });

    let eid = registry.eids[stableKey];
    if (!eid) {
      eid = allocEid(registry, stableKey);
      registry.eids[stableKey] = eid;
      assignedEids.push({ stableKey, eid });
    }

    const senses = (old.senses || []).map((sense) => {
      const senseKey = `${sense.pos || ''}|${sense.zh || ''}`;
      const key = `${stableKey}|${senseKey}`;
      let sid = registry.sids[key];
      if (!sid) {
        sid = allocSid(registry, key);
        registry.sids[key] = sid;
        assignedSids.push({ key, sid });
      }
      return { ...sense, sid };
    });

    entries.push({ ...old, eid, senses });
  }

  return {
    pool: { ...pool, entries },
    registry,
    report: report ? { assignedEids, assignedSids, duplicates } : null,
  };
}
