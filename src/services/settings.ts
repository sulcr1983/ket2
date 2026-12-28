import {
  GATE_PRESETS,
  LEARNING_GATES,
  assertGateModules,
  assertStepOrder,
  normalizeGateModules,
  resolveGateConfig,
  type GateModules,
  type GatePreset,
  type LearningGate,
  type ResolvedGateConfig,
} from '@/core/gates'
import { get, put } from '@/platform/idb'

export type SpellMode = 'tiles' | 'keyboard'
export type FontSize = 'small' | 'medium' | 'large'

export interface LearningSettings {
  wordPerDay: number
  revLimit: number | null
  stepOrder: LearningGate[]
  modulesL1: GateModules
  byPack: Record<string, GateModules>
  spellMode: SpellMode
  autoSpeak: boolean
  /** D-274：真题题目音频自动读题（进入题目即自动播放）；默认开。 */
  quizAutoRead: boolean
  fontSize: FontSize
  currentPackId?: string
  /** D-268：读课文模块当前选中的内容包（不覆盖词库指针 currentPackId）。 */
  currentReadingPackId?: string
  /** D-268：口语模块当前选中的内容包（不覆盖词库指针 currentPackId）。 */
  currentSpeakingPackId?: string
  /** D-337：游戏中心当前选中的词库包（不覆盖词库指针 currentPackId，切包不影响背词进度）。 */
  currentGamePackId?: string
}

export const DEFAULT_LEARNING_SETTINGS: LearningSettings = {
  wordPerDay: 15,
  revLimit: 40,
  stepOrder: ['recognition', 'card', 'reading', 'spelling'],
  modulesL1: {},
  byPack: {},
  spellMode: 'tiles',
  autoSpeak: true,
  quizAutoRead: true,
  fontSize: 'medium',
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function normalizeByPack(value: unknown): Record<string, GateModules> {
  if (!value || typeof value !== 'object') return {}
  const byPack: Record<string, GateModules> = {}
  for (const [packId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!packId) continue
    const modules = normalizeGateModules(raw)
    if (Object.keys(modules).length) byPack[packId] = modules
  }
  return byPack
}

function normalize(value: unknown): LearningSettings {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const stepOrder = Array.isArray(raw.stepOrder)
    ? raw.stepOrder.filter((gate): gate is LearningGate => LEARNING_GATES.includes(gate as LearningGate))
    : []
  const uniqueSteps = [...new Set(stepOrder)]
  const baseSteps = uniqueSteps.length ? uniqueSteps : [...DEFAULT_LEARNING_SETTINGS.stepOrder]
  return {
    wordPerDay: isPositiveInt(raw.wordPerDay) ? raw.wordPerDay : DEFAULT_LEARNING_SETTINGS.wordPerDay,
    revLimit:
      raw.revLimit === null
        ? null
        : isPositiveInt(raw.revLimit)
          ? raw.revLimit
          : DEFAULT_LEARNING_SETTINGS.revLimit,
    stepOrder: baseSteps.includes('recognition') ? baseSteps : ['recognition', ...baseSteps],
    modulesL1: normalizeGateModules(raw.modulesL1),
    byPack: normalizeByPack(raw.byPack),
    spellMode: raw.spellMode === 'keyboard' ? 'keyboard' : 'tiles',
    autoSpeak: typeof raw.autoSpeak === 'boolean' ? raw.autoSpeak : DEFAULT_LEARNING_SETTINGS.autoSpeak,
    quizAutoRead:
      typeof raw.quizAutoRead === 'boolean' ? raw.quizAutoRead : DEFAULT_LEARNING_SETTINGS.quizAutoRead,
    fontSize:
      raw.fontSize === 'small' || raw.fontSize === 'large' ? raw.fontSize : DEFAULT_LEARNING_SETTINGS.fontSize,
    currentPackId: typeof raw.currentPackId === 'string' && raw.currentPackId ? raw.currentPackId : undefined,
    currentReadingPackId:
      typeof raw.currentReadingPackId === 'string' && raw.currentReadingPackId
        ? raw.currentReadingPackId
        : undefined,
    currentSpeakingPackId:
      typeof raw.currentSpeakingPackId === 'string' && raw.currentSpeakingPackId
        ? raw.currentSpeakingPackId
        : undefined,
    currentGamePackId:
      typeof raw.currentGamePackId === 'string' && raw.currentGamePackId
        ? raw.currentGamePackId
        : undefined,
  }
}

function assertByPack(value: unknown): asserts value is Record<string, GateModules> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('byPack must be an object')
  }
  for (const [packId, modules] of Object.entries(value as Record<string, unknown>)) {
    if (!packId) throw new Error('byPack packId must be non-empty')
    assertGateModules(modules)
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
    assertStepOrder(patch.stepOrder)
  }
  if (patch.modulesL1 !== undefined) {
    assertGateModules(patch.modulesL1)
  }
  if (patch.byPack !== undefined) {
    assertByPack(patch.byPack)
  }
  if (patch.spellMode !== undefined && patch.spellMode !== 'tiles' && patch.spellMode !== 'keyboard') {
    throw new Error('spellMode must be tiles or keyboard')
  }
  if (patch.autoSpeak !== undefined && typeof patch.autoSpeak !== 'boolean') {
    throw new Error('autoSpeak must be boolean')
  }
  if (patch.quizAutoRead !== undefined && typeof patch.quizAutoRead !== 'boolean') {
    throw new Error('quizAutoRead must be boolean')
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

export async function getGateConfig(
  db: IDBDatabase,
  packId?: string,
  sessionModules?: GateModules,
): Promise<ResolvedGateConfig> {
  const settings = await getLearningSettings(db)
  return resolveGateConfig({
    globalModules: settings.modulesL1,
    packModules: packId ? settings.byPack[packId] : undefined,
    sessionModules,
    stepOrder: settings.stepOrder,
  })
}

export async function updatePackGateModules(
  db: IDBDatabase,
  packId: string,
  modules: GateModules | null,
): Promise<LearningSettings> {
  if (!packId) throw new Error('packId is required')
  const current = await getLearningSettings(db)
  const byPack = { ...current.byPack }
  if (modules === null) {
    delete byPack[packId]
  } else {
    assertGateModules(modules)
    byPack[packId] = { ...modules }
  }
  return updateLearningSettings(db, { byPack })
}

export async function applyGatePreset(
  db: IDBDatabase,
  preset: GatePreset,
): Promise<LearningSettings> {
  if (!Object.prototype.hasOwnProperty.call(GATE_PRESETS, preset)) {
    throw new Error(`unknown gate preset: ${preset}`)
  }
  return updateLearningSettings(db, { modulesL1: { ...GATE_PRESETS[preset] } })
}

/** 把预设写入当前词库层（L2），不动全局层；传 null 可恢复跟随全局。 */
export async function applyPackGatePreset(
  db: IDBDatabase,
  packId: string,
  preset: GatePreset,
): Promise<LearningSettings> {
  if (!Object.prototype.hasOwnProperty.call(GATE_PRESETS, preset)) {
    throw new Error(`unknown gate preset: ${preset}`)
  }
  return updatePackGateModules(db, packId, { ...GATE_PRESETS[preset] })
}
