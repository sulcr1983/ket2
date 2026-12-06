import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { grade, ratingFor, Rating, scheduler, FSRSVersion } from './helpers/fsrs.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/fsrs/expected-cards.json'), 'utf8'));

test('FSRS 版本与 V1 实读一致（ts-fsrs 5.4.2 / FSRS-6.0）', () => {
  assert.equal(fixture.source.vendoredVersion, 'v5.4.2 using FSRS-6.0');
  assert.equal(FSRSVersion, fixture.source.vendoredVersion);
});

test('调度参数与 V1 一致：fuzz off / 1m+1d / 默认 retention 与上限', () => {
  const p = scheduler.parameters;
  assert.equal(p.enable_fuzz, false);
  assert.deepEqual(p.learning_steps, ['1m', '1d']);
  assert.equal(p.request_retention, fixture.source.schedulerParameters.request_retention);
  assert.equal(p.maximum_interval, fixture.source.schedulerParameters.maximum_interval);
  assert.deepEqual(p.w, fixture.source.schedulerParameters.w);
});

test('两档评分映射：答对 Good / 答错 Again', () => {
  assert.equal(ratingFor(true), Rating.Good);
  assert.equal(ratingFor(false), Rating.Again);
});

test('V1 期望值回归：13 个序列步骤逐字段一致', () => {
  for (const point of fixture.sequences) {
    const actual = grade(point.input ?? undefined, point.correct, point.now);
    assert.deepEqual(actual, point.expected, `${point.name} step ${point.step}`);
  }
});

test('真实 V1 样本卡：Good / Again 与旧版逐字段一致', () => {
  const s = fixture.sample;
  assert.deepEqual(grade(s.input, true, s.goodAt), s.expectedGood);
  assert.deepEqual(grade(s.input, false, s.againAt), s.expectedAgain);
});

test('残卡归一：缺 due / 非法 last_review / 缺 stability / 非法 state / 仅收藏卡', () => {
  for (const r of fixture.residuals) {
    const actual = grade(r.input, r.correct, r.now);
    assert.deepEqual(actual, r.expected, r.name);
  }
});

test('确定性：同一输入重复计算逐字段相等（fuzz off）', () => {
  const s = fixture.sample;
  const a = grade(s.input, true, s.goodAt);
  const b = grade(s.input, true, s.goodAt);
  assert.deepEqual(a, b);
  const c = grade(undefined, true, 1700000000000);
  const d = grade(undefined, true, 1700000000000);
  assert.deepEqual(c, d);
});

test('新卡首答：答对 due +1 天，答错 due +1 分钟（已验证行为）', () => {
  const t = Date.parse('2026-12-06T00:00:00.000Z');
  const good = grade(undefined, true, t);
  const again = grade(undefined, false, t);
  assert.equal(Date.parse(good.due) - t, 86_400_000);
  assert.equal(Date.parse(again.due) - t, 60_000);
  assert.equal(good.reps, 1);
  assert.equal(again.reps, 1);
  assert.equal(good.lapses, 0);
  assert.equal(again.lapses, 0);
});

test('评分后状态字段完整，日期均为 ISO 字符串', () => {
  const s = grade(undefined, true, Date.parse('2026-12-06T00:00:00.000Z'));
  for (const k of ['due', 'last_review']) {
    assert.equal(typeof s[k], 'string');
    assert.ok(!Number.isNaN(Date.parse(s[k])));
  }
  for (const k of ['stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps']) {
    assert.equal(typeof s[k], 'number');
    assert.ok(Number.isFinite(s[k]), k);
  }
  assert.ok([0, 1, 2, 3].includes(s.state));
});
