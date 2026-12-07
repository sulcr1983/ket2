import { describe, expect, it } from 'vitest'
import {
  filterResumeItems,
  isSessionExpired,
  RESUME_TTL_MS,
  sessionConfigKey,
  type DrillSessionRecord,
} from './session-state'

function record(overrides: Partial<DrillSessionRecord> = {}): DrillSessionRecord {
  return {
    k: 'drillSession',
    packId: 'demo-pack',
    kind: 'new',
    items: [{ eid: 'e_aaaaaaaa' }, { eid: 'e_aaaaaaab' }],
    savedAt: 1000,
    activeMs: 0,
    config: { stepOrder: ['recognition', 'card', 'reading', 'spelling'], spellMode: 'tiles' },
    ...overrides,
  }
}

describe('drill session state', () => {
  it('expires after 48 hours', () => {
    expect(isSessionExpired(record(), 1000 + RESUME_TTL_MS)).toBe(false)
    expect(isSessionExpired(record(), 1000 + RESUME_TTL_MS + 1)).toBe(true)
  })

  it('builds a stable config key', () => {
    expect(sessionConfigKey({ stepOrder: ['recognition', 'spelling'], spellMode: 'keyboard' })).toBe(
      'recognition>spelling|keyboard',
    )
  })

  it('filters remaining items by valid eids', () => {
    expect(filterResumeItems(record().items, new Set(['e_aaaaaaab']))).toEqual([{ eid: 'e_aaaaaaab' }])
  })
})
