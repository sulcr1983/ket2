import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('cloud sync UI wiring (T-104b / D-207)', () => {
  const card = read('src/ui/components/CloudSyncCard.vue')
  const me = read('src/ui/pages/MePage.vue')
  const app = read('src/ui/composables/useApp.ts')

  it('offers create / join / sync / backup / restore / delete on the settings page', () => {
    expect(me).toContain('<CloudSyncCard @restored="onCloudRestored" />')
    for (const text of [
      '创建家庭空间',
      '用绑定码加入',
      '立即同步',
      '立即备份',
      '从云端恢复',
      '生成绑定码',
      '删除云端数据',
      '退出同步（仅本机）',
    ]) {
      expect(card).toContain(text)
    }
  })

  it('never claims end-to-end encryption (AC-Y09)', () => {
    expect(card).toContain('不是端到端加密')
  })

  it('requires typed confirmation before deleting cloud data and explains the impact (AC-Y07)', () => {
    expect(card).toContain('deleteConfirm.value.trim() !== binding.familyId')
    expect(card).toContain('所有设备都会停止同步；本机学习记录保留')
  })

  it('goes through the services and never touches IDB or fetch directly', () => {
    for (const name of [
      'syncWithCloud',
      'createFamily',
      'bindFamily',
      'regenerateBindCode',
      'revokeDevice',
      'deleteCloudData',
      'uploadCloudBackup',
      'restoreCloudBackup',
    ]) {
      expect(card).toContain(name)
    }
    expect(card).not.toContain('indexedDB')
    expect(card).not.toContain('fetch(')
  })

  it('starts background sync on boot and when the network comes back, without blocking', () => {
    expect(app).toContain('syncWithCloud(database)')
    expect(app).toContain("window.addEventListener('online'")
    expect(app).toContain('void backgroundSync()')
  })
})
