/**
 * S2 test-only migration mapper for V1 IDB samples.
 * Maps old w:<packId>:<slug> keys to w:<packId>:<eid>; never merges cards.
 */
import { createHash } from 'node:crypto';

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';

export function eidForSlug(slug) {
  const h = createHash('sha256').update(`s2-test:${slug}`).digest();
  let out = '';
  for (let i = 0; i < 8; i += 1) out += B32[h[i] % 32];
  return `e_${out}`;
}

export function buildAliasMap(progress) {
  const map = new Map();
  for (const k of Object.keys(progress || {})) {
    if (!k.startsWith('w:')) continue;
    const rest = k.slice(2);
    const idx = rest.indexOf(':');
    if (idx < 0) continue;
    const slug = rest.slice(idx + 1);
    if (!map.has(slug)) map.set(slug, eidForSlug(slug));
  }
  return map;
}

export function parseOldWordKey(key) {
  const m = /^w:([^:]+):(.+)$/.exec(key);
  return m ? { packId: m[1], slug: m[2] } : null;
}

export function inferModule(itemId) {
  const s = String(itemId || '');
  if (s.startsWith('w:')) return 'words';
  if (s.startsWith('pet:')) return 'pet';
  if (s.startsWith('q:') || /^part[:_]/.test(s) || /^\d+:/.test(s)) return 'quiz';
  if (s.includes('#')) return 'passage';
  return null;
}

const FSRS_KEYS = ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps', 'state', 'last_review'];

export function fsrsFields(rec) {
  const out = {};
  for (const k of FSRS_KEYS) if (rec[k] !== undefined) out[k] = rec[k];
  return out;
}

export function migrateCards(progress, aliasMap) {
  const cards = [];
  const unmapped = [];
  const ignored = [];
  for (const [oldKey, rec] of Object.entries(progress || {})) {
    if (!oldKey.startsWith('w:')) { ignored.push(oldKey); continue; }
    const p = parseOldWordKey(oldKey);
    if (!p) { unmapped.push({ oldKey, reason: 'bad-key' }); continue; }
    const eid = aliasMap.get(p.slug);
    if (!eid) { unmapped.push({ oldKey, reason: 'slug-not-mapped' }); continue; }
    const fsrs = fsrsFields(rec);
    cards.push({
      key: `w:${p.packId}:${eid}`,
      packId: p.packId,
      eid,
      task: null,
      ...rec,
      legacy: true,
      legacyBase: fsrs,
      legacyBaseHash: null,
      legacySnapshot: { w: p.slug.replace(/_/g, ' '), zh: '（测试夹具：迁移时无释义快照）', poolVer: 'v1-migrated' },
      archived: false,
      createdAt: rec.createdAt || 0,
      updatedAt: rec.wrongUpdatedAt || rec.last_review || 0,
    });
  }
  return { cards, unmapped, ignored };
}

export function migrateEvents(events) {
  const out = [];
  const pending = [];
  for (const e of events || []) {
    const module = e.module || inferModule(e.itemId);
    if (!module) {
      pending.push({ ...e, reason: 'module-unknown' });
      continue;
    }
    const type = e.type || (module === 'words' ? 'legacy_answer' : module === 'pet' ? 'settlement' : 'legacy');
    out.push({
      ...e,
      opId: e.eventId,
      module,
      type,
      migratedFrom: 'v1',
    });
  }
  return { events: out, pending };
}

export function migrationSummary(sample, aliasMap) {
  const cards = migrateCards(sample.progress, aliasMap);
  const events = migrateEvents(sample.events);
  return {
    cardCount: cards.cards.length,
    unmapped: cards.unmapped.length,
    ignoredKeys: cards.ignored.length,
    eventCount: events.events.length,
    pendingEvents: events.pending.length,
    modules: events.events.reduce((acc, e) => {
      acc[e.module] = (acc[e.module] || 0) + 1;
      return acc;
    }, {}),
  };
}
