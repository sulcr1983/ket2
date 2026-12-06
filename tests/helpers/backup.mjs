/**
 * S2 test-only backup/restore reference. Implements the S1 whitelist and
 * merge-not-replace semantics. No media/pool/secrets/device identity.
 */
import { createHash } from 'node:crypto';

const clone = (v) => structuredClone(v);
const arr = (v) => Array.isArray(v) ? v : [...(v?.values?.() || [])];
const sortedBy = (list, key) => [...list].sort((a, b) => String(a[key]) < String(b[key]) ? -1 : String(a[key]) > String(b[key]) ? 1 : 0);

export function exportBackup(state, extras = {}) {
  return {
    schemaVersion: 1,
    exportedAt: extras.exportedAt || 0,
    appVersion: extras.appVersion || 's2-test',
    fsrsVersion: extras.fsrsVersion || 'ts-fsrs-5.4.2-fsrs6',
    poolVers: extras.poolVers || ['test-v1'],
    cards: sortedBy(arr(state.cards), 'key').map(clone),
    reviews: sortedBy(arr(state.reviews), 'opId').map(clone),
    events: sortedBy(arr(state.events), 'opId').map(clone),
    pet: state.pet ? clone(state.pet) : null,
    settings: state.settings ? clone(state.settings) : {},
    wordDay: extras.wordDay ? clone(extras.wordDay) : {},
    packs: extras.packs ? clone(extras.packs) : [],
    personal: extras.personal ? clone(extras.personal) : null,
  };
}

export function emptyLearning() {
  return { cards: [], reviews: [], events: [], pet: null, settings: {}, wordDay: {}, packs: [], personal: null };
}

function unionOp(listA, listB) {
  const out = new Map();
  const conflicts = [];
  for (const x of listA) out.set(x.opId, clone(x));
  for (const x of listB) {
    if (!out.has(x.opId)) out.set(x.opId, clone(x));
    else if (JSON.stringify(out.get(x.opId)) !== JSON.stringify(x)) {
      const a = JSON.stringify(out.get(x.opId));
      const b = JSON.stringify(x);
      if (b < a) out.set(x.opId, clone(x));
      conflicts.push(x.opId);
    }
  }
  return { list: sortedBy([...out.values()], 'opId'), conflicts };
}

function newer(a, b, field) {
  const av = a?.[field] || 0;
  const bv = b?.[field] || 0;
  if (av !== bv) return av > bv ? a : b;
  return JSON.stringify(a || {}) >= JSON.stringify(b || {}) ? a : b;
}

function mergeCard(a, b) {
  const base = newer(a, b, 'last_review');
  const out = { ...clone(base) };
  out.seen = Math.max(a?.seen || 0, b?.seen || 0);
  const fav = newer(a, b, 'favUpdatedAt');
  out.fav = fav?.fav || false;
  out.favUpdatedAt = fav?.favUpdatedAt || 0;
  out.favSrc = fav?.favSrc || null;
  const wrong = newer(a, b, 'wrongUpdatedAt');
  out.wrong = wrong?.wrong || false;
  out.wrongUpdatedAt = wrong?.wrongUpdatedAt || 0;
  out.wrongStreak = wrong?.wrongStreak || 0;
  out.wrongCount = Math.max(a?.wrongCount || 0, b?.wrongCount || 0);
  const srcs = [];
  for (const s of [...(a?.wrongSrcs || []), ...(b?.wrongSrcs || [])]) {
    if (s?.id && !srcs.some((x) => x.id === s.id)) srcs.push(clone(s));
  }
  out.wrongSrcs = srcs.slice(0, 5);
  return out;
}

function mergeCards(localCards, importCards) {
  const map = new Map();
  for (const c of localCards) map.set(c.key, clone(c));
  for (const c of importCards) {
    if (!map.has(c.key)) map.set(c.key, clone(c));
    else map.set(c.key, mergeCard(map.get(c.key), c));
  }
  return sortedBy([...map.values()], 'key');
}

function mergeWordDay(a = {}, b = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const av = a[k]?.learned || 0;
    const bv = b[k]?.learned || 0;
    out[k] = av >= bv ? clone(a[k]) : clone(b[k]);
    if (av === bv) out[k] = { ...(clone(a[k] || b[k])), learned: av };
  }
  return out;
}

function mergePacks(a = [], b = []) {
  const map = new Map();
  for (const p of a) map.set(p.packId, clone(p));
  for (const p of b) {
    if (!map.has(p.packId) || (p.version || '') >= (map.get(p.packId).version || '')) map.set(p.packId, clone(p));
  }
  return sortedBy([...map.values()], 'packId');
}

/**
 * Restore = preview/merge; never replace or delete local newer data.
 * settings are taken from the imported backup (V1 restore semantics).
 */
export function restoreMerge(local, backup, { fail = false } = {}) {
  if (backup.schemaVersion > 1) throw new Error('backup schema too new');
  if (fail) throw new Error('simulated restore failure');
  const reviews = unionOp(local.reviews || [], backup.reviews || []);
  const events = unionOp(local.events || [], backup.events || []);
  const cards = mergeCards(local.cards || [], backup.cards || []);
  const pet = newer(local.pet, backup.pet, 'lastSettledAt') || null;
  const settings = clone(backup.settings || {});
  const wordDay = mergeWordDay(local.wordDay, backup.wordDay);
  const packs = mergePacks(local.packs, backup.packs);
  return {
    state: {
      cards,
      reviews: reviews.list,
      events: events.list,
      pet,
      settings,
      wordDay,
      packs,
      personal: backup.personal || local.personal || null,
    },
    report: {
      cards: cards.length,
      reviews: reviews.list.length,
      events: events.list.length,
      conflicts: [...reviews.conflicts, ...events.conflicts],
    },
  };
}

export function createArchive(local) {
  return { key: 'archive:test', payload: exportBackup(local), sha256: createHash('sha256').update(JSON.stringify(exportBackup(local))).digest('hex') };
}
