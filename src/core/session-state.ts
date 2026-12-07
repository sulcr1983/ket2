export type ResumeKind = 'new' | 'review' | 'drill'

export interface ResumeItem {
  eid: string
  task?: string
}

export interface ResumeConfig {
  stepOrder: string[]
  spellMode: string
}

export interface DrillSessionRecord {
  k: 'drillSession'
  packId: string
  partId?: string
  kind: ResumeKind
  items: ResumeItem[]
  savedAt: number
  activeMs: number
  config: ResumeConfig
}

export const RESUME_TTL_MS = 48 * 60 * 60 * 1000

export function sessionConfigKey(config: ResumeConfig): string {
  return `${config.stepOrder.join('>')}|${config.spellMode}`
}

export function isSessionExpired(record: DrillSessionRecord, now: number): boolean {
  return now - record.savedAt > RESUME_TTL_MS
}

export function filterResumeItems(items: ResumeItem[], validEids: ReadonlySet<string>): ResumeItem[] {
  return items.filter((item) => validEids.has(item.eid))
}
