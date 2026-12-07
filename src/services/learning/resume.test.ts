import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { localDayKey } from '@/kernel/day'
import { RESUME_TTL_MS } from '@/core/session-state'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { buildResumeSessionPlan } from '@/services/learning/queue'
import {
  clearDrillSession,
  evaluateResume,
  loadDrillSession,
  saveDrillSession,
} from '@/services/learning/resume'
import { updateLearningSettings } from '@/services/settings'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 2,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'book', w: 'book', senses: [{ sid: 's_aaab', zh: '书' }] },
  ],
}
const pack = {
  packId: 'resume-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Resume Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
  ],
}
const packManifest = {
  packId: 'resume-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 2,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 2, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-resume-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

const items = [{ eid: 'e_aaaaaaaa' }, { eid: 'e_aaaaaaab' }]

describe('drill session resume service', () => {
  it('saves, loads and resumes a valid session with active time', async () => {
    const saved = await saveDrillSession(db, {
      packId: 'resume-test',
      kind: 'new',
      items,
      activeMs: 1234,
      now: 1000,
    })
    expect(saved).toMatchObject({ packId: 'resume-test', activeMs: 1234, savedAt: 1000 })
    await expect(loadDrillSession(db)).resolves.toMatchObject({ items, activeMs: 1234 })

    const result = await evaluateResume(db, 2000)
    expect(result.status).toBe('ok')
    expect(result.session?.items).toEqual(items)
    const plan = await buildResumeSessionPlan(db, result.session!)
    expect(plan.kind).toBe('new')
    expect(plan.items.map((item) => item.word.eid)).toEqual(['e_aaaaaaaa', 'e_aaaaaaab'])
  })

  it('expires after 48 hours and clears the record', async () => {
    await saveDrillSession(db, { packId: 'resume-test', kind: 'review', items, now: 0 })
    const result = await evaluateResume(db, RESUME_TTL_MS + 1)
    expect(result.status).toBe('expired')
    await expect(loadDrillSession(db)).resolves.toBeUndefined()
  })

  it('rejects a changed gate configuration and clears the record', async () => {
    await saveDrillSession(db, {
      packId: 'resume-test',
      kind: 'new',
      items,
      now: 1000,
      config: { stepOrder: ['recognition'], spellMode: 'tiles' },
    })
    const result = await evaluateResume(db, 2000)
    expect(result.status).toBe('mismatch')
    await expect(loadDrillSession(db)).resolves.toBeUndefined()
  })

  it('empties a new session when today quota is already used', async () => {
    const now = Date.parse('2026-12-07T08:00:00.000Z')
    await updateLearningSettings(db, { wordPerDay: 1 })
    await submitFirstAnswer(db, {
      packId: 'resume-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0200_aaaaaa',
      deviceId: 'dev-test',
      now,
      wordDayKey: `wordDay:resume-test:${localDayKey(new Date(now))}`,
    })
    await saveDrillSession(db, { packId: 'resume-test', kind: 'new', items: [items[0]], now })
    const result = await evaluateResume(db, now)
    expect(result.status).toBe('empty')
    await expect(loadDrillSession(db)).resolves.toBeUndefined()
  })

  it('clears explicitly', async () => {
    await saveDrillSession(db, { packId: 'resume-test', kind: 'drill', items, now: 1000 })
    await clearDrillSession(db)
    await expect(loadDrillSession(db)).resolves.toBeUndefined()
  })
})
