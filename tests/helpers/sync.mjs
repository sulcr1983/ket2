/**
 * S2 reference sync model (test-only).
 * Implements the S1 contract: reviews/events union by opId, deterministic
 * (ts, opId) replay for cards, no LWW loss of review history, settings not
 * auto-merged, cloud revision with If-Match semantics.
 */
import { grade, replayReviews, fsrsBaseHash, FSRS_VERSION } from './fsrs.mjs';

export const OP = (device, seq, rand) => `op_${String(device).replace(/[^a-z0-9]/g, '').slice(0, 8)}_${String(seq).padStart(4, '0')}_${rand}`;

const clone = (v) => structuredClone(v);

export function emptyState(deviceId) {
  return {
    deviceId,
    cards: new Map(),
    reviews: new Map(),
    events: new Map(),
    settings: { learning: {}, pet: {} },
    pet: null,
  };
}

export function cloneState(s) {
  return {
    deviceId: s.deviceId,
    cards: new Map([...s.cards].map(([k, v]) => [k, clone(v)])),
    reviews: new Map([...s.reviews].map(([k, v]) => [k, clone(v)])),
    events: new Map([...s.events].map(([k, v]) => [k, clone(v)])),
    settings: clone(s.settings),
    pet: s.pet ? clone(s.pet) : null,
  };
}

export function putLegacyCard(state, cardKey, base, snapshot = { w: 'legacy', zh: 'n. 旧' }) {
  const card = {
    key: cardKey,
    ...base,
    seen: base.seen || 0,
    wrong: base.wrong || false,
    wrongCount: base.wrongCount || 0,
    wrongStreak: base.wrongStreak || 0,
    wrongUpdatedAt: base.wrongUpdatedAt || 0,
    fav: base.fav || false,
    favUpdatedAt: base.favUpdatedAt || 0,
    archived: false,
    legacy: true,
    legacyBase: { ...base },
    legacyBaseHash: fsrsBaseHash(base),
    legacySnapshot: snapshot,
    createdAt: 0,
    updatedAt: 0,
  };
  state.cards.set(cardKey, card);
  return card;
}

export function reviewCard(state, {
  cardKey, correct, ts, opId, snapshot = { w: 'word', zh: 'n. 词', poolVer: 'test-v1' }, mode = 'review',
}) {
  if (state.reviews.has(opId)) {
    return { duplicate: true, review: state.reviews.get(opId), card: state.cards.get(cardKey) };
  }
  const prev = state.cards.get(cardKey);
  const baseRef = prev?.legacy ? prev.legacyBaseHash : 'empty';
  const nextFsrs = grade(prev, correct, ts);
  const card = {
    ...(prev || { key: cardKey, packId: cardKey.split(':')[1], eid: cardKey.split(':')[2], task: null, createdAt: ts }),
    ...nextFsrs,
    key: cardKey,
    seen: (prev?.seen || 0) + 1,
    updatedAt: ts,
    legacy: prev?.legacy || false,
  };
  const review = {
    opId, cardKey, module: 'words', ts,
    rating: correct ? 'good' : 'again',
    mode,
    nextState: nextFsrs,
    fsrsVersion: FSRS_VERSION,
    deviceId: state.deviceId,
    poolVer: snapshot.poolVer,
    snapshot,
    baseRef,
  };
  state.cards.set(cardKey, card);
  state.reviews.set(opId, review);
  return { duplicate: false, review, card };
}

export function addEvent(state, event) {
  if (state.events.has(event.opId)) return false;
  state.events.set(event.opId, clone(event));
  return true;
}

function unionByOpId(aMap, bMap) {
  const out = new Map();
  const conflicts = [];
  for (const [k, v] of aMap) out.set(k, clone(v));
  for (const [k, v] of bMap) {
    if (!out.has(k)) out.set(k, clone(v));
    else if (JSON.stringify(out.get(k)) !== JSON.stringify(v)) {
      const aJson = JSON.stringify(out.get(k));
      const bJson = JSON.stringify(v);
      // Deterministic conflict retention: keep the lexicographically smaller
      // canonical JSON, so merge(A,B) and merge(B,A) keep the same record.
      conflicts.push({ opId: k, a: clone(out.get(k)), b: clone(v), kept: aJson <= bJson ? 'a' : 'b' });
      if (bJson < aJson) out.set(k, clone(v));
    }
  }
  return { map: out, conflicts };
}

function unionWrongSrcs(a = [], b = []) {
  const out = [];
  const seen = new Set();
  for (const s of [...a, ...b]) {
    if (!s || !s.id || seen.has(s.id)) continue;
    seen.add(s.id);
    out.push(clone(s));
  }
  return out.slice(0, 5);
}

function newer(a, b, field) {
  const av = a?.[field] || 0;
  const bv = b?.[field] || 0;
  if (av !== bv) return av > bv ? a : b;
  // deterministic tie-break
  return JSON.stringify(a || {}) >= JSON.stringify(b || {}) ? a : b;
}

function mergeBusiness(aCard, bCard, target) {
  const out = { ...(target ? clone(target) : {}) };
  out.seen = Math.max(aCard?.seen || 0, bCard?.seen || 0);
  const fav = newer(aCard, bCard, 'favUpdatedAt');
  out.fav = fav?.fav || false;
  out.favUpdatedAt = fav?.favUpdatedAt || 0;
  out.favSrc = fav?.favSrc || null;
  const wrong = newer(aCard, bCard, 'wrongUpdatedAt');
  out.wrong = wrong?.wrong || false;
  out.wrongUpdatedAt = wrong?.wrongUpdatedAt || 0;
  out.wrongStreak = wrong?.wrongStreak || 0;
  out.wrongCount = Math.max(aCard?.wrongCount || 0, bCard?.wrongCount || 0);
  out.wrongSrcs = unionWrongSrcs(aCard?.wrongSrcs, bCard?.wrongSrcs);
  out.wrongSnapshot = wrong?.wrongSnapshot || null;
  const archived = !!(aCard?.archived || bCard?.archived);
  out.archived = archived;
  out.archivedAt = Math.max(aCard?.archivedAt || 0, bCard?.archivedAt || 0) || null;
  out.archiveReason = (aCard?.archived && aCard.archiveReason) || (bCard?.archived && bCard.archiveReason) || null;
  return out;
}

function cardFsrsFields(card) {
  if (!card) return null;
  const out = {};
  for (const k of ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps', 'state', 'last_review']) {
    if (card[k] !== undefined) out[k] = card[k];
  }
  return out;
}

function replayFor(Reviews, aCard, bCard) {
  if (!Reviews.length) return { ok: true, card: null, baseRef: null };
  const baseRefs = new Set(Reviews.map((r) => r.baseRef));
  if (baseRefs.size !== 1) return { ok: false, reason: 'base-ref-mismatch' };
  const baseRef = [...baseRefs][0];
  if (baseRef === 'empty') {
    return { ok: true, card: replayReviews(Reviews, { kind: 'empty' }), baseRef };
  }
  const aBase = aCard?.legacyBase;
  const bBase = bCard?.legacyBase;
  if (!aBase && !bBase) return { ok: false, reason: 'missing-legacy-base' };
  const base = aBase || bBase;
  if (aBase && bBase && fsrsBaseHash(aBase) !== fsrsBaseHash(bBase)) return { ok: false, reason: 'legacy-base-mismatch' };
  if (fsrsBaseHash(base) !== baseRef) return { ok: false, reason: 'legacy-base-hash-mismatch' };
  return { ok: true, card: replayReviews(Reviews, { kind: 'card', card: base }), baseRef };
}

/**
 * Merge two states. target decides which settings survive (settings are never
 * auto-merged). The returned cards/reviews/events are order-independent.
 */
export function mergeStates(a, b, { target = 'a' } = {}) {
  const reviewsUnion = unionByOpId(a.reviews, b.reviews);
  const eventsUnion = unionByOpId(a.events, b.events);
  const conflicts = [];
  const reports = { cards: [], settings: null, opIdConflicts: [...reviewsUnion.conflicts, ...eventsUnion.conflicts] };
  const cards = new Map();

  const keys = new Set([...a.cards.keys(), ...b.cards.keys()]);
  for (const key of keys) {
    const ac = a.cards.get(key);
    const bc = b.cards.get(key);
    const Reviews = [...reviewsUnion.map.values()].filter((r) => r.cardKey === key);
    const versions = new Set(Reviews.map((r) => r.fsrsVersion));
    if (versions.size > 1 || (versions.size === 1 && !versions.has(FSRS_VERSION))) {
      conflicts.push({ cardKey: key, reason: 'fsrs-version-mismatch' });
      cards.set(key, { ...(newer(ac, bc, 'last_review') || ac || bc) });
      continue;
    }
    if (!Reviews.length) {
      const chosen = newer(ac, bc, 'last_review') || ac || bc;
      const merged = mergeBusiness(ac, bc, chosen);
      cards.set(key, { ...clone(chosen), ...merged, key });
      continue;
    }
    const replay = replayFor(Reviews, ac, bc);
    if (!replay.ok) {
      conflicts.push({ cardKey: key, reason: replay.reason });
      const chosen = newer(ac, bc, 'last_review') || ac || bc;
      const merged = mergeBusiness(ac, bc, chosen);
      cards.set(key, { ...clone(chosen), ...merged, key });
      continue;
    }
    const base = newer(ac, bc, 'last_review') || ac || bc || {};
    const mergedBusiness = mergeBusiness(ac, bc, base);
    const merged = {
      ...clone(base),
      ...mergedBusiness,
      ...(replay.card || {}),
      key,
      legacy: ac?.legacy || bc?.legacy || false,
      legacyBase: ac?.legacyBase || bc?.legacyBase || null,
      legacyBaseHash: ac?.legacyBaseHash || bc?.legacyBaseHash || null,
      legacySnapshot: ac?.legacySnapshot || bc?.legacySnapshot || null,
      createdAt: Math.min(ac?.createdAt || Infinity, bc?.createdAt || Infinity),
      updatedAt: Math.max(ac?.updatedAt || 0, bc?.updatedAt || 0),
    };
    if (!Number.isFinite(merged.createdAt)) merged.createdAt = 0;
    // verify replay agrees with stored FSRS fields where both sides have them
    for (const side of [ac, bc]) {
      const stored = cardFsrsFields(side);
      if (stored && replay.card) {
        for (const k of ['reps', 'lapses']) {
          if (stored[k] !== undefined && stored[k] !== replay.card[k]) {
            reports.cards.push({ cardKey: key, reason: `replay-${k}-mismatch`, stored: stored[k], replay: replay.card[k] });
          }
        }
      }
    }
    cards.set(key, merged);
  }

  const settingsA = a.settings || {};
  const settingsB = b.settings || {};
  const settings = clone(target === 'b' ? settingsB : settingsA);
  if (JSON.stringify(settingsA) !== JSON.stringify(settingsB)) {
    reports.settings = { kept: target === 'b' ? 'b' : 'a', a: clone(settingsA), b: clone(settingsB) };
  }

  const out = {
    deviceId: target === 'b' ? b.deviceId : a.deviceId,
    cards,
    reviews: reviewsUnion.map,
    events: eventsUnion.map,
    settings,
    pet: a.pet || b.pet || null,
  };
  return { state: out, report: { ...reports, conflicts } };
}

export function sortedReviews(state) {
  return [...state.reviews.values()].sort((x, y) => x.opId < y.opId ? -1 : x.opId > y.opId ? 1 : 0);
}

export function sortedEvents(state) {
  return [...state.events.values()].sort((x, y) => x.opId < y.opId ? -1 : x.opId > y.opId ? 1 : 0);
}

export function sortedCards(state) {
  return [...state.cards.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

export function observable(state) {
  return {
    cards: sortedCards(state).map(([k, v]) => [k, clone(v)]),
    reviews: sortedReviews(state).map(clone),
    events: sortedEvents(state).map(clone),
  };
}

export class Cloud {
  constructor() {
    this.revision = 0;
    this.snapshot = null;
  }
  push(state, baseRevision) {
    if (baseRevision !== this.revision) return { ok: false, code: 412, headRevision: this.revision };
    this.snapshot = cloneState(state);
    this.revision += 1;
    return { ok: true, revision: this.revision };
  }
  pull() {
    return { revision: this.revision, state: this.snapshot ? cloneState(this.snapshot) : null };
  }
}

export function syncDevice(device, cloud) {
  const pulled = cloud.pull();
  if (!pulled.state) {
    if (!device.reviews.size && !device.cards.size) return { ok: true, action: 'empty-no-push' };
    const pushed = cloud.push(device, pulled.revision);
    return { ok: pushed.ok, action: 'initial-push', revision: cloud.revision };
  }
  const merged = mergeStates(device, pulled.state, { target: 'a' });
  const pushed = cloud.push(merged.state, pulled.revision);
  if (!pushed.ok) {
    // 412: pull again, merge, retry once
    const again = cloud.pull();
    const retryMerged = mergeStates(device, again.state, { target: 'a' });
    const retry = cloud.push(retryMerged.state, again.revision);
    return { ok: retry.ok, action: retry.ok ? 'retry-after-412' : 'failed', revision: cloud.revision };
  }
  return { ok: true, action: 'merged-push', revision: cloud.revision };
}
