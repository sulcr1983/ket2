import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('查词页接线（D-242）', () => {
  it('查词页查全池、只读详情、复用 WordDetailPanel', () => {
    const page = read('src/ui/pages/LookupPage.vue')
    expect(page).toContain('lookupWord(db, kw)')
    expect(page).toContain('<WordDetailPanel')
    expect(page).toContain(':examples="examples"')
    // 查词不写学习数据，收藏沿用 setFavorite 的当前包口径
    expect(page).toContain('setFavorite(db, { packId, eid: item.eid, fav: !fav.value })')
    expect(page).not.toContain('addWordsToPack')
  })

  it('全池查词有独立路由', () => {
    const router = read('src/shell/router.ts')
    expect(router).toContain("path: '/words/lookup'")
    expect(router).toContain("name: 'lookup'")
    expect(router).toContain("import('@/ui/pages/LookupPage.vue')")
  })

  it('查词页不自建 store、不直接 openDatabase', () => {
    const page = read('src/ui/pages/LookupPage.vue')
    expect(page).not.toContain('openDatabase(')
    expect(page).not.toContain('createRouter')
  })

  it('首页底部有半透明玻璃查词入口直达查词页', () => {
    const home = read('src/ui/pages/HomePage.vue')
    expect(home).toContain('class="lookup-dock card card--float card--sky"')
    expect(home).toContain("router.push({ name: 'lookup' })")
    expect(home).toContain('查单词')
    expect(home).toContain('全词池')
    const css = read('src/ui/components.css')
    expect(css).toContain('.lookup-dock {')
    expect(css).toContain('var(--glass-fill-sky)')
  })
})
