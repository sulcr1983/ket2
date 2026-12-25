import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const packsPage = readFileSync(resolve(root, 'src/ui/pages/PacksPage.vue'), 'utf8')
const packPage = readFileSync(resolve(root, 'src/ui/pages/PackPage.vue'), 'utf8')

describe('content pack update UI wiring', () => {
  /**
   * D-158：词库改为自动更新（前后端分离后，内容版本由服务端推进、客户端静默应用），
   * 商店**不再提供**手动「更新 / 立即更新 / 稍后」入口——用户明确要求删除，
   * 因为让用户为「版本号变了」做二次决策是多余的心智负担。
   * 本条测试因此从「必须有更新按钮」改为「必须不再有手动更新入口」，
   * 同时锁住自动更新仍由别处承担（D-132 的背包自动升级）。
   */
  /**
   * D-162：词库更新改为**全量静默**（`WordsPage.autoUpdateInstalledPacks` 升级所有已装包），
   * 前台不再出现「有新版本」提示与手动更新入口；测试从「必须有」改为「必须没有」。
   */
  it('no longer exposes manual update actions in the pack store', () => {
    expect(packsPage).not.toContain("from '@/services/content/update'")
    expect(packsPage).not.toContain('deferApply: true')
    expect(packsPage).not.toContain('applyPendingUpdate(')
    expect(packsPage).not.toContain('discardPendingUpdate(')
    expect(packsPage).not.toMatch(/>\s*立即更新\s*<\/button>/)
    expect(packsPage).not.toMatch(/>\s*稍后\s*<\/button>/)
    // D-162：商店列表不再出现「有新版本」chip
    expect(packsPage).not.toContain('有新版本')
  })

  it('auto-upgrades every installed pack when opening the words page (D-162 / D-276)', () => {
    const wordsPage = readFileSync(resolve(root, 'src/ui/pages/WordsPage.vue'), 'utf8')
    const autoUpdate = readFileSync(resolve(root, 'src/services/content/auto-update.ts'), 'utf8')
    const appShell = readFileSync(resolve(root, 'src/ui/App.vue'), 'utf8')
    expect(wordsPage).toContain('autoUpdateInstalledPacks')
    // 必须是遍历所有 needsUpdate，而不是只找当前包（D-276 起该遍历收敛到统一服务）
    expect(autoUpdate).toContain("pack.state === 'needsUpdate'")
    expect(wordsPage).not.toContain('autoUpdateCurrentPack')
    // D-276：自动升级不再只覆盖词库包——真题 / 读课文 / 口语模块包同样纳入，
    // 否则模块内容发新版后设备长期停在旧版（真题没有题目音频即由此而来）。
    expect(autoUpdate).toContain('installQuizPackFromUrl')
    expect(autoUpdate).toContain('installReadingPackFromUrl')
    expect(autoUpdate).toContain('installSpeakingPackFromUrl')
    // 触发点补到应用启动，用户不进背词页也会升级；学习路由中不重载，避免打断会话
    expect(appShell).toContain('autoUpdateInstalledPacks')
    expect(appShell).toContain('!isLearningRoute.value')
  })

  it('no longer exposes manual update actions in pack detail', () => {
    expect(packPage).not.toContain('deferApply: true')
    expect(packPage).not.toContain('applyPendingUpdate(')
    expect(packPage).not.toContain('discardPendingUpdate(')
    expect(packPage).not.toContain('有新版本')
    expect(packPage).not.toContain('下载更新')
    expect(packPage).not.toContain('立即更新')
        })

  it('still supports installing an uninstalled pack from detail', () => {
    expect(packPage).toContain("from '@/services/content/download'")
    expect(packPage).toContain('installFromDetail')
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
