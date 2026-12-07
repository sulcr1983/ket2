import { get, put } from '@/platform/idb'

export const LEARNING_GATES = ['recognition', 'card', 'reading', 'spelling'] as const
export type LearningGate = (typeof LEARNING_GATES)[number]
export type SpellMode = 'tiles' | 'keyboard'
export type FontSize = 'small' | 'medium' | 'large'

export interface LearningSettings {
  wordPerDay: number
  revLimit: number | null
  stepOrder: LearningGate[]
  spellMode: SpellMode
  autoSpeak: boolean
  fontSize: FontSize
  currentPackId?: string
}

export const DEFAULT_LEARNING_SETTINGS: LearningSettings = {
  wordPerDay: 15,
  revLimit: 40,
  stepOrder: ['recognition', 'card', 'reading', 'spelling'],
  spellMode: 'tiles',
  autoSpeak: true,
  fontSize: 'medium',
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function normalize(value: unknown): LearningSettings {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const stepOrder = Array.isArray(raw.stepOrder)
    ? raw.stepOrder.filter((gate): gate is LearningGate => LEARNING_GATES.includes(gate as LearningGate))
    : []
  const uniqueSteps = [...new Set(stepOrder)]
  return {
    wordPerDay: isPositiveInt(raw.wordPerDay) ? raw.wordPerDay : DEFAULT_LEARNING_SETTINGS.wordPerDay,
    revLimit:
      raw.revLimit === null
        ? null
        : isPositiveInt(raw.revLimit)
          ? raw.revLimit
          : DEFAULT_LEARNING_SETTINGS.revLimit,
    stepOrder: uniqueSteps.length ? uniqueSteps : [...DEFAULT_LEARNING_SETTINGS.stepOrder],
    spellMode: raw.spellMode === 'keyboard' ? 'keyboard' : 'tiles',
    autoSpeak: typeof raw.autoSpeak === 'boolean' ? raw.autoSpeak : DEFAULT_LEARNING_SETTINGS.autoSpeak,
    fontSize:
      raw.fontSize === 'small' || raw.fontSize === 'large' ? raw.fontSize : DEFAULT_LEARNING_SETTINGS.fontSize,
    currentPackId: typeof raw.currentPackId === 'string' && raw.currentPackId ? raw.currentPackId : undefined,
  }
}

function assertPatch(patch: Partial<LearningSettings>): void {
  if (patch.wordPerDay !== undefined && !isPositiveInt(patch.wordPerDay)) {
    throw new Error('wordPerDay must be a positive integer')
  }
  if (patch.revLimit !== undefined && patch.revLimit !== null && !isPositiveInt(patch.revLimit)) {
    throw new Error('revLimit must be a positive integer or null')
  }
  if (patch.stepOrder !== undefined) {
    if (!Array.isArray(patch.stepOrder) || patch.stepOrder.length === 0) {
      throw new Error('stepOrder must be a non-empty array')
    }
    if (patch.stepOrder.some((gate) => !LEARNING_GATES.includes(gate))) {
      throw new Error('stepOrder contains an unknown gate')
    }
  }
  if (patch.spellMode !== undefined && patch.spellMode !== 'tiles' && patch.spellMode !== 'keyboard') {
    throw new Error('spellMode must be tiles or keyboard')
  }
  if (patch.autoSpeak !== undefined && typeof patch.autoSpeak !== 'boolean') {
    throw new Error('autoSpeak must be boolean')
  }
  if (patch.fontSize !== undefined && !['small', 'medium', 'large'].includes(patch.fontSize)) {
    throw new Error('fontSize must be small, medium or large')
  }
}

export async function getLearningSettings(db: IDBDatabase): Promise<LearningSettings> {
  return normalize(await get<Record<string, unknown>>(db, 'settings', 'learning'))
}

export async function updateLearningSettings(
  db: IDBDatabase,
  patch: Partial<LearningSettings>,
): Promise<LearningSettings> {
  assertPatch(patch)
  const existing = (await get<Record<string, unknown>>(db, 'settings', 'learning')) ?? { k: 'learning' }
  const next = normalize({ ...existing, ...patch })
  await put(db, 'settings', { ...existing, ...next, k: 'learning' })
  return next
}
