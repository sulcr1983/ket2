/** S2 executable contract helpers (test-only). */
export const EID_RE = /^e_[a-z2-7]{8}$/;
export const SID_RE = /^s_[a-z2-7]{4}$/;
export const PACK_ID_RE = /^[a-z][a-z0-9-]{2,39}$/;
export const SENTENCE_ID_RE = /^sn_[a-z2-7]{6}$/;
export const QID_RE = /^q_[a-z2-7]{6}$/;
export const PID_RE = /^p_[a-z2-7]{6}$/;
export const SPID_RE = /^sp_[a-z2-7]{6}$/;
export const TASK_RE = /^[a-z0-9-]{1,24}$/;
export const CARD_KEY_RE = /^w:[^:]+:e_[a-z2-7]{8}(:[a-z0-9-]{1,24})?$/;
export const OP_ID_RE = /^op_[a-z0-9]{4,8}_[a-z0-9]{4,12}_[a-z2-7]{4,8}$/;

export const RECOGNITION_DIRECTIONS = ['en2zh', 'zh2en'];

export function cardKeyFor({ packId, eid, task = null, direction = 'en2zh' }) {
  if (!RECOGNITION_DIRECTIONS.includes(direction)) throw new Error(`bad direction: ${direction}`);
  return `w:${packId}:${eid}${task ? `:${task}` : ''}`;
}

export const PHASE1_EVENT_NAMESPACES = ['words', 'pet'];
export const RESERVED_EVENT_NAMESPACES = ['quiz', 'passage', 'speaking', 'writing'];
export const FORBIDDEN_EVENT_NAMESPACES = ['exam', 'reading'];

export function isPhase1EventModule(v) {
  return PHASE1_EVENT_NAMESPACES.includes(v);
}

export function isReservedEventModule(v) {
  return RESERVED_EVENT_NAMESPACES.includes(v);
}

export const BACKUP_INCLUDE_KEYS = [
  'schemaVersion', 'exportedAt', 'appVersion', 'fsrsVersion', 'poolVers',
  'cards', 'reviews', 'events', 'pet', 'settings', 'wordDay', 'packs', 'personal',
];

export const BACKUP_EXCLUDE_KEYS = [
  'secrets', 'deviceId', 'media', 'pool', 'recordings', 'packBodies', 'cloudKey', 'backups',
];

export function isCardKeyForPhase1(v) {
  return CARD_KEY_RE.test(v) && v.startsWith('w:');
}
