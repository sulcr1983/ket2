import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const packsPage = readFileSync(resolve(root, 'src/ui/pages/PacksPage.vue'), 'utf8')
const packPage = readFileSync(resolve(root, 'src/ui/pages/PackPage.vue'), 'utf8')

describe('content pack update UI wiring', () => {
  it('offers update, apply and defer actions in the pack store', () => {
    expect(packsPage).toContain("from '@/services/content/update'")
    expect(packsPage).toContain('deferApply: true')
    expect(packsPage).toContain('applyPendingUpdate(db, pack.packId)')
    expect(packsPage).toContain('discardPendingUpdate(db, pack.packId)')
    expect(packsPage).toMatch(/>\s*更新\s*<\/button>/)
    expect(packsPage).toContain('立即更新')
    expect(packsPage).toContain('稍后')
  })

  it('offers update, apply and defer actions in pack detail', () => {
    expect(packPage).toContain("from '@/services/content/download'")
    expect(packPage).toContain('deferApply: true')
    expect(packPage).toContain('applyPendingUpdate(db, packId.value)')
    expect(packPage).toContain('discardPendingUpdate(db, packId.value)')
    expect(packPage).toContain('有新版本')
    expect(packPage).toContain('下载更新')
    expect(packPage).toContain('立即更新')
    expect(packPage).toContain('稍后')
  })

  it('keeps destructive update behavior explicit', () => {
    expect(packPage).toContain('更新会先下载暂存，切换前保留旧版快照')
    expect(packPage).toContain('confirmUninstall = true')
  })

  it('confirms uninstall in a sheet that states impact and how to recover', () => {
    // spec 14 §3.9：危险操作走 Sheet，必须写明影响与可恢复方式
    expect(packPage).toContain("import SheetShell from '@/ui/components/SheetShell.vue'")
    expect(packPage).toContain('v-model:open="confirmUninstall"')
    expect(packPage).toContain('只删除这个词库的文件，学习记录会保留')
    expect(packPage).toContain('重新安装恢复')
    // 旧的内联确认卡不应残留
    expect(packPage).not.toContain('卸载只删除词库文件，学习记录会保留。确定卸载？')
  })
})
