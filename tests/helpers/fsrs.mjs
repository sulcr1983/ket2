/**
 * S2 test adapter for the frozen FSRS contract (D-013).
 * This is a reference implementation for tests/simulations, not business UI.
 *
 * Behavior mirrors the verified V1 adapter:
 *   - ts-fsrs 5.4.2, FSRS-6
 *   - enable_fuzz: false
 *   - learning_steps: ['1m', '1d']
 *   - correct -> Good, incorrect -> Again
 *   - residual-card normalization (due/last_review/state/numeric fields)
 */
import { createHash } from 'node:crypto';
import { fsrs, createEmptyCard, Rating, State, FSRSVersion } from 'ts-fsrs';

export { Rating, State, FSRSVersion };
export const FSRS_VERSION = 'ts-fsrs-5.4.2-fsrs6';

const emptyKeys = Object.keys(createEmptyCard(new Date(0)));
const CARD_DATE_KEYS = ['due', 'last_review'];
const CARD_NUM_KEYS = emptyKeys.filter((k) => !CARD_DATE_KEYS.includes(k) && k !== 'state');
const CARD_STATES = [State.New, State.Learning, State.Review, State.Relearning];

const scheduler = fsrs({ enable_fuzz: false, learning_steps: ['1m', '1d'] });

const toDate = (v) => (v instanceof Date ? v : new Date(v));
const isValidDate = (d) => d instanceof Date && !Number.isNaN(d.getTime());

export function ratingFor(correct) {
  return correct ? Rating.Good : Rating.Again;
}

export function fromStored(rec, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const card = {};
  for (const k of emptyKeys) {
    if (rec?.[k] !== undefined && rec[k] !== null) card[k] = rec[k];
  }

  const due = card.due !== undefined ? toDate(card.due) : null;
  if (isValidDate(due)) card.due = due;
  else {
    const lr = card.last_review !== undefined ? toDate(card.last_review) : null;
    card.due = isValidDate(lr) ? lr : nowDate;
  }

  if (card.last_review !== undefined) {
    const lr = toDate(card.last_review);
    if (isValidDate(lr)) card.last_review = lr;
    else delete card.last_review;
  }

  const contractOk = CARD_STATES.includes(card.state)
    && CARD_NUM_KEYS.every((k) => Number.isFinite(card[k]));
  if (!contractOk) return createEmptyCard(nowDate);
  return card;
}

export function toStored(card) {
  const out = {};
  for (const k of emptyKeys) if (card[k] !== undefined) out[k] = card[k];
  for (const k of CARD_DATE_KEYS) {
    if (out[k] instanceof Date && Number.isNaN(out[k].getTime())) {
      throw new Error(`fsrs.toStored: ${k} is Invalid Date`);
    }
  }
  if (out.due instanceof Date) out.due = out.due.toISOString();
  if (out.last_review instanceof Date) out.last_review = out.last_review.toISOString();
  return out;
}

export function grade(rec, correct, now, sched = scheduler) {
  const card = rec ? fromStored(rec, now) : createEmptyCard(now instanceof Date ? now : new Date(now));
  const next = sched.next(card, now instanceof Date ? now : new Date(now), ratingFor(correct)).card;
  return toStored(next);
}

export function makeEmptyCard(now = new Date(0)) {
  return toStored(createEmptyCard(now instanceof Date ? now : new Date(now)));
}

const FSRS_HASH_KEYS = ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps', 'state', 'last_review'];

export function fsrsBaseHash(card) {
  const out = {};
  for (const k of FSRS_HASH_KEYS) out[k] = card?.[k] ?? null;
  return 'sha256:' + createHash('sha256').update(JSON.stringify(out)).digest('hex');
}

export function ratingFromString(s) {
  if (s === 'good') return true;
  if (s === 'again' || s === 'again') return false;
  throw new Error(`unknown rating: ${s}`);
}

/**
 * Replay reviews for one card. Reviews must have {ts, opId, rating:'good'|'again'}.
 * Order is deterministic: (ts, opId) ascending. Base:
 *   - {kind:'empty'} -> createEmptyCard(firstReview.ts)
 *   - {kind:'card', card} -> legacy/base card (stored form)
 */
export function replayReviews(reviews, base = { kind: 'empty' }) {
  const sorted = [...reviews].sort((a, b) => {
    if (a.ts !== b.ts) return a.ts - b.ts;
    return String(a.opId) < String(b.opId) ? -1 : String(a.opId) > String(b.opId) ? 1 : 0;
  });
  if (!sorted.length) return null;
  let card;
  if (base.kind === 'card') card = base.card;
  else card = makeEmptyCard(sorted[0].ts);
  for (const r of sorted) {
    card = grade(card, ratingFromString(r.rating), r.ts);
  }
  return card;
}

export { scheduler };
