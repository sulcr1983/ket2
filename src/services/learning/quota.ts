import { updateLearningSettings, type LearningSettings } from '@/services/settings'
import { buildNewSessionPlan, type SessionPlan } from './queue'

export interface AdjustQuotaInput {
  packId: string
  partId?: string
  wordPerDay: number
  handledEids?: Iterable<string>
  now?: number
}

export interface AdjustQuotaResult {
  settings: LearningSettings
  plan: SessionPlan
}

export async function adjustNewSessionQuota(
  db: IDBDatabase,
  input: AdjustQuotaInput,
): Promise<AdjustQuotaResult> {
  if (!Number.isInteger(input.wordPerDay) || input.wordPerDay <= 0) {
    throw new Error('wordPerDay must be a positive integer')
  }
  const settings = await updateLearningSettings(db, { wordPerDay: input.wordPerDay })
  const plan = await buildNewSessionPlan(db, input.packId, {
    partId: input.partId,
    now: input.now,
    excludeEids: input.handledEids,
  })
  return { settings, plan }
}
