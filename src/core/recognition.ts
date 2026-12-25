import type { SessionKind } from './session'

export const RECOGNITION_VARIANTS = ['en2zh', 'zh2en', 'listening', 'cloze', 'imageChoice', 'audio2word', 'picture2word'] as const
export type RecognitionVariant = (typeof RECOGNITION_VARIANTS)[number]

export interface VariantInput {
  kind: SessionKind
  index: number
  reps?: number
  drillVariant?: RecognitionVariant
  /**
   * new 会话中英随机的稳定键（词 key/eid + 序号）。
   * 提供时按哈希在 en2zh/zh2en 间确定性二选一：同一词同一次会话内保持稳定，
   * 不同词约各半，避免「新词全是英→中」。缺省时回退 en2zh（保持旧行为）。
   */
  seedKey?: string
  /**
   * D-275：该词是否有「含目标词的可用例句」。语境选词（cloze）只在可用时参与分配，
   * 避免先选中再静默回退导致实际出现率被例句覆盖率（约 41%）打没。
   */
  clozeAvailable?: boolean
}

/** FNV-1a 32 位字符串哈希（末尾加雪崩混合，避免结构化键在低位偏向）。 */
function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  // 纯 FNV-1a 的最低位等于「奇数字节个数的奇偶」，对 `w:pack:e_N#N` 这类
  // 结构化键几乎恒定；做一轮 xorshift 雪崩后再取位才均匀。
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x21f0aaad)
  hash ^= hash >>> 15
  hash = Math.imul(hash, 0x735a2d97)
  hash ^= hash >>> 15
  return hash >>> 0
}

export interface FallbackResult {
  variant: RecognitionVariant
  degraded: boolean
}

export function isRecognitionVariant(value: unknown): value is RecognitionVariant {
  return typeof value === 'string' && (RECOGNITION_VARIANTS as readonly string[]).includes(value)
}

export function systemRecognitionVariant(input: VariantInput): RecognitionVariant {
  const index = Number.isInteger(input.index) && input.index > 0 ? input.index : 0
  if (input.kind === 'new') {
    // 中英随机（用户反馈）：按稳定键确定性二选一，约各半；无稳定键时保持 en2zh。
    if (!input.seedKey) return 'en2zh'
    // 以「英文→中文」为主（进入即自动发音），「中文→英文」做双向练习。
    const h = hashString(`${input.seedKey}#${index}`)
    // D-275：语境选词（cloze）改为「有可用例句才参与分配」，占约 1/3。
    // 此前是先按 1/8 选中、再因该词没有含目标词的例句静默回退，
    // 乘上例句覆盖率（约 41%）后实际出现率只剩 ~5%，用户几乎碰不到（用户反馈）。
    if (input.clozeAvailable && h % 3 === 0) return 'cloze'
    return h % 4 === 0 ? 'zh2en' : 'en2zh'
  }
  if (input.kind === 'review') {
    if ((index + 1) % 2 === 0) return 'listening'
    const reps = Number.isFinite(input.reps) ? Math.max(0, Math.floor(Number(input.reps))) : 0
    // D-275：复习的非听力位也给语境选词（例句可用时约 1/3），听力训练仍占一半。
    if (input.clozeAvailable && (index + reps) % 3 === 0) return 'cloze'
    return reps % 2 === 0 ? 'en2zh' : 'zh2en'
  }
  if (input.kind === 'drill') return input.drillVariant ?? 'en2zh'
  return 'en2zh'
}

export function variantForItem(
  systemVariant: RecognitionVariant,
  overrides: Readonly<Record<string, RecognitionVariant>>,
  itemKey: string,
): RecognitionVariant {
  return overrides[itemKey] ?? systemVariant
}

export function withVariantOverride(
  overrides: Readonly<Record<string, RecognitionVariant>>,
  itemKey: string,
  variant: RecognitionVariant | null,
): Record<string, RecognitionVariant> {
  const next = { ...overrides }
  if (variant === null) delete next[itemKey]
  else next[itemKey] = variant
  return next
}

export function applyListeningFallback(
  variant: RecognitionVariant,
  audioAvailable: boolean,
): FallbackResult {
  if (variant === 'listening' && !audioAvailable) {
    return { variant: 'en2zh', degraded: true }
  }
  return { variant, degraded: false }
}

/** D-274：语境选词（cloze）没有含目标词的例句时，优雅回退到 en2zh（不提示降级）。 */
export function applyClozeFallback(
  variant: RecognitionVariant,
  clozeAvailable: boolean,
): FallbackResult {
  if (variant === 'cloze' && !clozeAvailable) {
    return { variant: 'en2zh', degraded: false }
  }
  return { variant, degraded: false }
}

/** D-282：听音选图（imageChoice）当前词缺图或无音频时回退 en2zh，并提示降级。 */
export function applyImageFallback(
  variant: RecognitionVariant,
  imageAvailable: boolean,
): FallbackResult {
  if (variant === 'imageChoice' && !imageAvailable) {
    return { variant: 'en2zh', degraded: true }
  }
  return { variant, degraded: false }
}

/** D-284：看图选词（picture2word）缺图时回退到听音选词（audio2word）。 */
export function applyPictureFallback(
  variant: RecognitionVariant,
  imageAvailable: boolean,
): FallbackResult {
  if (variant === 'picture2word' && !imageAvailable) {
    return { variant: 'audio2word', degraded: false }
  }
  return { variant, degraded: false }
}

export type WordAudioPolicy = 'prompt' | 'hidden' | 'reinforce'

/**
 * 识别关的单词音频口径（D-203）。
 *
 * - `en2zh`：英文单词已经显示在题干上，音频只是发音辅助 → 作答前可用（`prompt`）。
 * - `listening`：音频就是题干 → 作答前可用（`prompt`）。
 * - `zh2en`（中文 → 英文）：作答前给音频等于直接报答案 → 一律关闭（`hidden`）；
 *   答对后播一次做发音强化（`reinforce`）。
 *
 * 依据：Anki 卡片通行做法——「阅读卡：文字在正面、音频在背面；听力卡：音频在正面、文字在背面；
 * 声音会泄露答案时不要在作答前播放」。
 */
export function wordAudioPolicy(variant: RecognitionVariant, answered: boolean): WordAudioPolicy {
  // audio2word：音频就是题干 → 作答前可播
  if (variant === 'audio2word') return 'prompt'
  // picture2word：图是题干，播词音会泄露答案 → 作答前不播，答对后强化
  if (variant === 'picture2word') return answered ? 'reinforce' : 'hidden'
  if (variant === 'zh2en' || variant === 'cloze') return answered ? 'reinforce' : 'hidden'
  return 'prompt'
}
