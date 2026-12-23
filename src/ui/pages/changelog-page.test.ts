import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('changelog page (D-258)', () => {
  const page = read('src/ui/pages/ChangelogPage.vue')
  const router = read('src/shell/router.ts')
  const app = read('src/ui/App.vue')
  const me = read('src/ui/pages/MePage.vue')
  const components = read('src/ui/components.css')
  const patterns = read('src/ui/patterns.css')

  it('registers /me/changelog and opens it from Me instead of the old sheet', () => {
    expect(router).toContain("path: '/me/changelog', name: 'changelog'")
    expect(app).toContain("'changelog'")
    expect(me).toContain("router.push({ name: 'changelog' })")
    // 旧更新记录 Sheet 与样式已移除
    expect(me).not.toContain('update-log')
    expect(me).not.toContain('logsOpen')
    expect(components).not.toContain('.update-log')
  })

  it('renders built-in data first, replaces it with the server feed, and labels the source', () => {
    expect(page).toContain('APP_CHANGELOG')
    expect(page).toContain('fetchRemoteChangelog')
    expect(page).toContain('compareVersion')
    expect(page).toContain('数据来源：服务器最新记录')
    expect(page).toContain('数据来源：内置回退')
    expect(page).toContain('changelog-history')
    expect(page).toContain('显示更多历史版本')
  })

  it('shows a warn banner with the shared auto-update flow when the server is newer', () => {
    const template = page.slice(page.indexOf('<template>'))
    expect(page).toContain('banner banner--warn')
    expect(page).toContain('runUpdateCheck')
    expect(page).toContain("checking ? '正在检查…' : '检查更新'")
    expect(template).not.toContain('立即更新')
    expect(template).not.toContain('稍后')
  })

  it('uses registered changelog classes and three-breakpoint layout rules', () => {
    for (const cls of [
      '.changelog-overview',
      '.changelog-latest',
      '.changelog-items',
      '.changelog-item',
      '.changelog-entry__summary',
      '.changelog-more',
    ]) {
      expect(components).toContain(cls)
    }
    expect(patterns).toContain('.content--changelog')
    expect(patterns).toContain('@container app (min-width: 768px)')
    expect(patterns).toContain('@container app (min-width: 1024px) and (orientation: landscape)')
    expect(patterns).toContain('grid-area: overview')
  })
})
