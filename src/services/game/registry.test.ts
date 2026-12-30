import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GAME_DEFS, GAME_ROUTE_NAMES, GAME_SHELL_IDS } from './registry'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

/**
 * 游戏注册表一致性（Phase 3A / D-348）
 *
 * registry.ts 是运行时唯一业务来源；.mjs 脚本环境不支持 TS，保留静态镜像，
 * 由这里断言两边一致，避免再次出现「加了游戏但脚本清单漏改」的漂移。
 */
describe('game registry (Phase 3A / D-348)', () => {
  it('exposes the 5 shipping games and no deprecated image-choice', () => {
    // 展示顺序由产品指定（2026-12-30）：听音连单词 → 打地鼠 → 连连看 → 小镇 → 翻牌
    expect(GAME_DEFS.map((g) => g.id)).toEqual([
      'listen-match',
      'whack-a-mole',
      'word-connect-3d',
      'town-3d',
      'memory-match',
    ])
    expect(GAME_DEFS.some((g) => g.id === ('image-choice' as string))).toBe(false)
  })

  it('keeps ids, route names and route paths unique and under /games/:packId/', () => {
    const ids = GAME_DEFS.map((g) => g.id)
    const names = GAME_DEFS.map((g) => g.routeName)
    const paths = GAME_DEFS.map((g) => g.routePath)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(names).size).toBe(names.length)
    expect(new Set(paths).size).toBe(paths.length)
    for (const g of GAME_DEFS) {
      expect(g.routePath).toBe(`/games/:packId/${g.id}`)
    }
    expect([...GAME_ROUTE_NAMES].sort()).toEqual([...names].sort())
  })

  it('keeps scripts static mirrors in sync with the registry', () => {
    const checkUi = read('scripts/check-ui.mjs')
    const pageAudit = read('scripts/lib/page-audit.mjs')
    for (const g of GAME_DEFS) {
      const path = `/games/ket-core-parts/${g.id}`
      expect(checkUi).toContain(`'${g.id}', '${path}'`)
      expect(pageAudit).toContain(`id: '${g.id}', path: '${path}'`)
    }
    // 旧听音连单词学习路径不再出现在页面审计清单；听音辨图已下架
    expect(checkUi).not.toContain('/learn/ket-core-parts/listen-match')
    expect(pageAudit).not.toContain('/learn/ket-core-parts/listen-match')
    expect(checkUi).not.toContain('/games/ket-core-parts/image-choice')
    expect(pageAudit).not.toContain('/games/ket-core-parts/image-choice')
  })

  it('keeps iframe shell preload keys in sync with the registry', () => {
    const preload = read('src/services/game/preload.ts')
    const block = preload.match(/const SHELLS[^{]*\{([\s\S]*?)\n\}/)
    expect(block).not.toBeNull()
    const keys = [...(block?.[1] ?? '').matchAll(/^\s*'([a-z0-9-]+)':/gm)].map((m) => m[1])
    expect(keys.sort()).toEqual([...GAME_SHELL_IDS].sort())
  })

  it('derives router routes and navigation sets from the registry with legacy redirects', () => {
    const routerSrc = read('src/shell/router.ts')
    expect(routerSrc).toContain('GAME_DEFS.map')
    expect(routerSrc).toContain('GAME_ROUTE_NAMES.has')
    expect(routerSrc).toContain('resolveGamePackForRoute')
    // 听音连单词旧学习路由只保留兼容跳转；听音辨图旧链接回游戏中心
    expect(routerSrc).toContain("path: '/learn/:packId/listen-match'")
    expect(routerSrc).toContain("path: '/games/:packId/image-choice'")
    expect(read('src/ui/App.vue')).toContain('GAME_ROUTE_NAMES')
    expect(read('src/ui/components/AppTabbar.vue')).toContain('GAME_ROUTE_NAMES')
  })
})
