import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EID_RE, SID_RE, PACK_ID_RE, SENTENCE_ID_RE, QID_RE, PID_RE, SPID_RE, TASK_RE,
  CARD_KEY_RE, OP_ID_RE, isPhase1EventModule, isReservedEventModule,
  BACKUP_INCLUDE_KEYS, BACKUP_EXCLUDE_KEYS, isCardKeyForPhase1,
  RECOGNITION_DIRECTIONS, cardKeyFor,
} from './helpers/ids.mjs';

test('eid：合法 base32 通过；S1 旧示例中带 9 的形式不合法', () => {
  assert.match('e_k7f3a2b6', EID_RE);
  assert.match('e_aaaaaa22', EID_RE);
  assert.doesNotMatch('e_k7f3a2b9', EID_RE);
  assert.doesNotMatch('e_12345678', EID_RE);
  assert.doesNotMatch('e_abc', EID_RE);
});

test('senseId / 包内 ID / packId 形状', () => {
  assert.match('s_a2b3', SID_RE);
  assert.doesNotMatch('s_2a3', SID_RE);
  assert.match('ket-1500', PACK_ID_RE);
  assert.doesNotMatch('ket_1500', PACK_ID_RE);
  assert.doesNotMatch('KET-1500', PACK_ID_RE);
  assert.match('sn_abc234', SENTENCE_ID_RE);
  assert.match('q_abc234', QID_RE);
  assert.match('p_abc234', PID_RE);
  assert.match('sp_abc234', SPID_RE);
  assert.match('part1', TASK_RE);
  assert.doesNotMatch('part:1', TASK_RE);
});

test('卡键：只允许 w: 前缀；task 可选；拒绝 slug/下标风格', () => {
  assert.match('w:ket-1500:e_k7f3a2b6', CARD_KEY_RE);
  assert.match('w:ket-1500:e_k7f3a2b6:part1', CARD_KEY_RE);
  assert.equal(isCardKeyForPhase1('w:ket-1500:e_k7f3a2b6'), true);
  assert.equal(isCardKeyForPhase1('w:ket-1500:tourist'), false);
  assert.equal(isCardKeyForPhase1('w:ket-1500:12'), false);
  assert.equal(isCardKeyForPhase1('q:ket-1500:e_k7f3a2b6'), false);
});

test('识别方向：phase1 支持 en2zh + zh2en；方向不改变卡身份', () => {
  assert.deepEqual(RECOGNITION_DIRECTIONS, ['en2zh', 'zh2en']);
  const a = cardKeyFor({ packId: 'ket-1500', eid: 'e_k7f3a2b6', direction: 'en2zh' });
  const b = cardKeyFor({ packId: 'ket-1500', eid: 'e_k7f3a2b6', direction: 'zh2en' });
  assert.equal(a, 'w:ket-1500:e_k7f3a2b6');
  assert.equal(b, a);
  assert.throws(() => cardKeyFor({ packId: 'ket-1500', eid: 'e_k7f3a2b6', direction: 'audio2word' }));
});

test('opId 形状：设备短标识 + 时间基 + 随机', () => {
  assert.match('op_deva_0001_aaaa', OP_ID_RE);
  assert.match('op_devb_0002_bbbb', OP_ID_RE);
  assert.doesNotMatch('op_dev-a_0001_aaaa', OP_ID_RE);
  assert.doesNotMatch('rid_1', OP_ID_RE);
});

test('事件命名空间：phase1 words/pet；预留 quiz/passage/speaking/writing；禁 exam/reading', () => {
  for (const v of ['words', 'pet']) assert.equal(isPhase1EventModule(v), true, v);
  for (const v of ['quiz', 'passage', 'speaking', 'writing']) assert.equal(isReservedEventModule(v), true, v);
  for (const v of ['exam', 'reading']) {
    assert.equal(isPhase1EventModule(v), false, v);
    assert.equal(isReservedEventModule(v), false, v);
  }
});

test('备份白名单：包含学习事实；排除 secrets/deviceId/媒体/池/录音', () => {
  for (const k of ['cards', 'reviews', 'events', 'pet', 'settings', 'wordDay', 'packs']) {
    assert.ok(BACKUP_INCLUDE_KEYS.includes(k), k);
  }
  for (const k of ['secrets', 'deviceId', 'media', 'pool', 'recordings']) {
    assert.ok(BACKUP_EXCLUDE_KEYS.includes(k), k);
    assert.equal(BACKUP_INCLUDE_KEYS.includes(k), false, k);
  }
});
