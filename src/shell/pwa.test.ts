import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(process.cwd(), 'src/shell/pwa.ts'), 'utf8')

describe('service worker first-install reload guard (D-173)', () => {
  it('records whether the page was already controlled before registering', () => {
    expect(source).toContain('hadController = Boolean(navigator.serviceWorker.controller)')
  })

  it('does not reload on the first controllerchange', () => {
    expect(source).toContain('if (!hadController)')
    expect(source).toContain('hadController = true')
    // 首次接管只登记，不刷新；刷新会打断首启词池下载
    expect(source).toContain('D-173：首次安装接管')
  })

  it('only notifies an update when a previous controller existed', () => {
    expect(source).toContain("sw.state === 'installed' && hadController")
  })

  it('does not treat the first install as a pending update', () => {
    // 注册后立即 checkForUpdate(true) 会把 installing 当成新版本
    expect(source).toContain('if (!hadController) return false')
  })
})
