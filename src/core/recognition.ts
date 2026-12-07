import type { SessionKind } from './session'

export const RECOGNITION_VARIANTS = ['en2zh', 'zh2en', 'listening'] as const
export type RecognitionVariant = (typeof RECOGNITION_VARIANTS)[number]

export interface VariantInput {
  kind: SessionKind
  index: number
  reps?: number
  drillVariant?: RecognitionVariant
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
  if (input.kind === 'new') return 'en2zh'
  if (input.kind === 'review') {
    if ((index + 1) % 2 === 0) return 'listening'
    const reps = Number.isFinite(input.reps) ? Math.max(0, Math.floor(Number(input.reps))) : 0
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
