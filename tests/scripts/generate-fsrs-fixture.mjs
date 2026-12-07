/**
 * ONE-OFF: one-time oracle generator for S2; rerun only on decision/FSRS version change.
 *
 * One-time oracle generator for S2.
 * Imports the ACTUAL V1 srs.js + vendored ts-fsrs (read-only) and records
 * expected card states. The generated fixture is committed; normal tests do
 * not import ket at runtime.
 *
 * Run from tests/: KET_V1_ROOT=<path-to-ket> node scripts/generate-fsrs-fixture.mjs
 * (or pass --ket-root=<path-to-ket>; no hardcoded machine path)
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsRoot = resolve(__dirname, '..');
const v1RootRaw = process.argv.find((a) => a.startsWith('--ket-root='))?.split('=')[1]
  || process.env.KET_V1_ROOT;
if (!v1RootRaw) throw new Error('missing --ket-root=<path-to-ket> or KET_V1_ROOT');
const v1Root = v1RootRaw.replace(/\\/g, '/').replace(/\/$/, '');

const srs = await import(`file:///${v1Root}/srs.js`);
const vendor = await import(`file:///${v1Root}/assets/vendor/ts-fsrs.js`);

const DAY = 86_400_000;
const t0 = Date.parse('2026-12-06T00:00:00.000Z');

function runSequence(name, steps, start) {
  let current = start;
  const points = [];
  for (const step of steps) {
    const input = current ? JSON.parse(JSON.stringify(current)) : null;
    const expected = srs.grade(current, step.correct, step.at);
    points.push({
      name,
      step: points.length + 1,
      correct: step.correct,
      now: step.at,
      input,
      expected,
    });
    current = expected;
  }
  return points;
}

const sequences = [];

/* 1. 新词：对 → 对 → 对 */
sequences.push(...runSequence('new-good-good-good', [
  { correct: true, at: t0 },
  { correct: true, at: t0 + DAY },
  { correct: true, at: t0 + 4 * DAY },
], undefined));

/* 2. 新词：错 → 1分钟后对 → 次日对 */
sequences.push(...runSequence('new-again-then-good', [
  { correct: false, at: t0 },
  { correct: true, at: t0 + 10 * 60_000 },
  { correct: true, at: t0 + DAY + 10 * 60_000 },
], undefined));

/* 3. 新词：对 → 到期后错 → 再对 */
sequences.push(...runSequence('new-good-then-again', [
  { correct: true, at: t0 },
  { correct: false, at: t0 + DAY },
  { correct: true, at: t0 + DAY + 10 * 60_000 },
], undefined));

/* 4. 混合序列：对/错交替（时间按实际 due 附近推进） */
sequences.push(...runSequence('mixed-four-reviews', [
  { correct: true, at: t0 },
  { correct: false, at: t0 + DAY },
  { correct: true, at: t0 + DAY + 10 * 60_000 },
  { correct: false, at: t0 + 3 * DAY },
], undefined));

/* 5. 真实 V1 样本卡：用 mid.json 里的一张已有卡推进 */
const mid = JSON.parse(readFileSync(resolve(testsRoot, 'fixtures/v1-idb/mid.json'), 'utf8'));
const sampleKey = Object.keys(mid.progress).find((k) => k.startsWith('w:'));
if (!sampleKey) throw new Error('mid.json has no word card');
const sampleCard = mid.progress[sampleKey];
const sampleGood = srs.grade(sampleCard, true, t0 + 30 * DAY);
const sampleAgain = srs.grade(sampleCard, false, t0 + 30 * DAY);

const residualScenarios = [
  {
    name: 'missing-due',
    input: { state: 2, stability: 1.2, difficulty: 5, elapsed_days: 1, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0, last_review: '2026-11-01T00:00:00.000Z' },
    correct: true,
  },
  {
    name: 'invalid-last-review',
    input: { due: '2026-12-01T00:00:00.000Z', state: 2, stability: 1.2, difficulty: 5, elapsed_days: 1, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0, last_review: 'not-a-date' },
    correct: true,
  },
  {
    name: 'missing-stability',
    input: { due: '2026-12-01T00:00:00.000Z', state: 2, difficulty: 5, elapsed_days: 1, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0, last_review: '2026-11-01T00:00:00.000Z' },
    correct: true,
  },
  {
    name: 'invalid-state',
    input: { due: '2026-12-01T00:00:00.000Z', state: 99, stability: 1.2, difficulty: 5, elapsed_days: 1, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0, last_review: '2026-11-01T00:00:00.000Z' },
    correct: true,
  },
  {
    name: 'favorite-only-card',
    input: { fav: true, favUpdatedAt: 1765000000000, wrong: false, wrongCount: 0 },
    correct: true,
  },
];

const residuals = residualScenarios.map((s) => ({
  ...s,
  now: t0,
  expected: srs.grade(s.input, s.correct, t0),
}));

const vendorScheduler = vendor.fsrs({ enable_fuzz: false, learning_steps: ['1m', '1d'] });
const payload = {
  generatedAt: new Date().toISOString(),
  source: {
    v1Srs: 'ket/srs.js (read-only import)',
    vendoredVersion: vendor.FSRSVersion,
    vendoredFileSha256: createHash('sha256').update(readFileSync(`${v1Root}/assets/vendor/ts-fsrs.js`)).digest('hex'),
    schedulerParameters: vendorScheduler.parameters,
  },
  sample: {
    key: sampleKey,
    input: sampleCard,
    goodAt: t0 + 30 * DAY,
    expectedGood: sampleGood,
    againAt: t0 + 30 * DAY,
    expectedAgain: sampleAgain,
  },
  sequences,
  residuals,
};

const out = resolve(testsRoot, 'fixtures/fsrs/expected-cards.json');
writeFileSync(out, JSON.stringify(payload, null, 2));
console.log(`wrote ${out}`);
console.log(`sequences=${sequences.length} residuals=${residuals.length} sample=${sampleKey}`);
