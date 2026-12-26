import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import { getStatsDashboard } from '@/services/stats'
import { canUseStatsWorker, loadStatsDashboard } from '@/services/stats-worker-client'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-stats-worker-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('stats worker client (P2 性能专项)', () => {
  it('wires the stats page through the worker loader with a main-thread fallback', () => {
    const page = read('src/ui/pages/StatsPage.vue')
    expect(page).toContain("from '@/services/stats-worker-client'")
    expect(page).toContain('loadStatsDashboard(db, {')
    expect(page).not.toContain('getStatsDashboard(db, {')
    expect(read('src/services/stats-worker-client.ts')).toContain(
      "new Worker(new URL('./stats.worker.ts', import.meta.url), { type: 'module' })",
    )
    expect(read('src/services/stats.worker.ts')).toContain('getStatsDashboard(db, request.options')
  })

  it('falls back to main-thread getStatsDashboard when Worker is unavailable (node/vitest)', async () => {
    expect(canUseStatsWorker()).toBe(false)
    const now = Date.parse('2026-12-26T10:00:00.000Z')
    const viaLoader = await loadStatsDashboard(db, { range: '7d', now })
    const direct = await getStatsDashboard(db, { range: '7d', now })
    expect(viaLoader.range).toBe('7d')
    expect(viaLoader.rangeLabel).toBe(direct.rangeLabel)
    expect(viaLoader.modules.length).toBe(direct.modules.length)
    expect(viaLoader.generatedAt).toBe(direct.generatedAt)
  })
})
