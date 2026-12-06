/**
 * S2.1 pet settlement reference (test-only).
 * Words computes only a session result; the pet service owns pet state + event
 * in ONE transaction. Words must not import/write this module's pet state.
 */
import { req, txDone } from './idb.mjs';

export function localDayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function previousDayKey(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const prev = new Date(y, m - 1, d);
  prev.setDate(prev.getDate() - 1);
  return localDayKey(prev);
}

export function nextEnergy(energy, stars) {
  const delta = stars === 3 ? 12 : stars === 2 ? 6 : -8;
  return { delta, energy: Math.max(0, Math.min(100, energy + delta)) };
}

export function nextDayStreak(lastPlayDay, dayKey) {
  if (lastPlayDay === dayKey) return { dayStreak: null, isNewDay: false };
  if (lastPlayDay === previousDayKey(dayKey)) return { dayStreak: 1, isNewDay: true, increment: true };
  return { dayStreak: 1, isNewDay: true, increment: false };
}

/**
 * Atomic pet settlement. If failAfterPet is true, aborts after pet put so the
 * test can prove the event and pet state are both-or-neither.
 */
export async function settlePet(db, {
  result, opId, now = new Date(), petEnabled = true,
  failAfterPet = false, deviceId = 'deva',
}) {
  if (!petEnabled) return { disabled: true, duplicate: false };
  const ts = now instanceof Date ? now.getTime() : Number(now);
  const tx = db.transaction(['pet', 'events'], 'readwrite');
  const done = txDone(tx);
  const petStore = tx.objectStore('pet');
  const eventStore = tx.objectStore('events');

  const existing = await req(eventStore.get(opId));
  if (existing) {
    const pet = await req(petStore.get('state'));
    await done;
    return { duplicate: true, pet };
  }

  const prev = (await req(petStore.get('state'))) || {
    k: 'state', energy: 0, dayStreak: 0, lastPlayDay: null,
    lastSettledAt: null, lastSettlementOpId: null, totalSettlements: 0, totalStars: 0,
  };
  const dayKey = localDayKey(now);
  const energy = nextEnergy(prev.energy || 0, result.stars);
  const streak = nextDayStreak(prev.lastPlayDay, dayKey);
  const dayStreak = streak.increment ? (prev.dayStreak || 0) + 1 : (streak.isNewDay ? 1 : (prev.dayStreak || 0));
  const nextPet = {
    ...prev,
    k: 'state',
    energy: energy.energy,
    dayStreak,
    lastPlayDay: dayKey,
    lastSettledAt: new Date(ts).toISOString(),
    lastSettlementOpId: opId,
    totalSettlements: (prev.totalSettlements || 0) + 1,
    totalStars: (prev.totalStars || 0) + result.stars,
  };
  await req(petStore.put(nextPet));
  if (failAfterPet) {
    tx.abort();
    try { await done; } catch { /* expected */ }
    return { aborted: true };
  }
  await req(eventStore.add({
    opId, ts, module: 'pet', type: 'settlement',
    stars: result.stars, acc: result.acc, energyDelta: energy.delta,
    dayKey, deviceId, payload: { dayStreak },
  }));
  await done;
  return { duplicate: false, pet: nextPet, energyDelta: energy.delta };
}

export async function getPetPublic(db) {
  const tx = db.transaction('pet', 'readonly');
  const done = txDone(tx);
  const pet = await req(tx.objectStore('pet').get('state'));
  await done;
  if (!pet) return { energy: 0, dayStreak: 0, lastPlayDay: null };
  return { energy: pet.energy, dayStreak: pet.dayStreak, lastPlayDay: pet.lastPlayDay };
}

/**
 * Replay settlement events (test-only S2.2 validation).
 * Deterministic order: (dayKey, ts, opId). Same-day second settlement does not
 * increment dayStreak. Duplicate opId is ignored. Energy is clamped 0..100.
 */
export function replayPetEvents(events, base = {}) {
  const map = new Map();
  for (const e of events || []) {
    if (!e || e.module !== 'pet' || e.type !== 'settlement' || !e.opId) continue;
    if (!map.has(e.opId)) map.set(e.opId, e);
  }
  const sorted = [...map.values()].sort((a, b) => {
    const d = String(a.dayKey || '').localeCompare(String(b.dayKey || ''));
    if (d) return d;
    if (a.ts !== b.ts) return a.ts - b.ts;
    return String(a.opId) < String(b.opId) ? -1 : 1;
  });
  const state = {
    energy: Number(base.energy || 0),
    dayStreak: Number(base.dayStreak || 0),
    lastPlayDay: base.lastPlayDay || null,
    totalSettlements: Number(base.totalSettlements || 0),
    totalStars: Number(base.totalStars || 0),
    lastSettledAt: base.lastSettledAt || null,
    lastSettlementOpId: base.lastSettlementOpId || null,
  };
  for (const e of sorted) {
    const dayKey = e.dayKey;
    if (!dayKey) continue;
    if (state.lastPlayDay !== dayKey) {
      state.dayStreak = state.lastPlayDay && previousDayKey(dayKey) === state.lastPlayDay
        ? state.dayStreak + 1
        : 1;
      state.lastPlayDay = dayKey;
    }
    state.energy = Math.max(0, Math.min(100, state.energy + Number(e.energyDelta || 0)));
    state.totalSettlements += 1;
    state.totalStars += Number(e.stars || 0);
    state.lastSettledAt = new Date(e.ts).toISOString();
    state.lastSettlementOpId = e.opId;
  }
  return state;
}

export function mergePetEvents(a, b) {
  const map = new Map();
  const conflicts = [];
  for (const e of [...(a || []), ...(b || [])]) {
    if (!e || !e.opId) continue;
    if (!map.has(e.opId)) map.set(e.opId, e);
    else if (JSON.stringify(map.get(e.opId)) !== JSON.stringify(e)) {
      conflicts.push(e.opId);
    }
  }
  return { events: [...map.values()], conflicts };
}
