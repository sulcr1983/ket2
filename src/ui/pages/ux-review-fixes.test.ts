import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')
const hash = (path: string): string =>
  createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex')

describe('UI/UX/PWA review fixes (D-214 / T-173 / T-174)', () => {
  const tokens = read('src/ui/tokens.css')
  const components = read('src/ui/components.css')
  const patterns = read('src/ui/patterns.css')
  const app = read('src/ui/App.vue')

  it('uses semantic heat tokens and accessible heat/calendar levels', () => {
    for (const i of [0, 1, 2, 3, 4]) expect(tokens).toContain(`--color-heat-${i}:`)
    expect(components).not.toContain('var(--c-mint-200)')
    expect(components).not.toContain('var(--c-mint-400)')
    expect(components).toContain('background: var(--color-heat-0)')
    expect(components).toContain('.stats-cal__cell[data-level="2"]::after')
    const calendar = read('src/ui/components/StatsCalendar.vue')
    expect(calendar).toContain('role="img"')
    expect(calendar).not.toContain('stats-cal__legend" aria-hidden')
  })

  it('gives interactive controls a >=3:1 border token and accessible gold', () => {
    expect(tokens).toContain('--color-control-border: var(--c-neutral-500)')
    expect(tokens).toContain('--color-accent-gold: var(--c-amber-700)')
    expect(tokens).toContain('--color-accent-gold-bright: var(--c-gold-500)')
    expect(components).toContain('border: 1px solid var(--color-control-border)')
    expect(components).toContain('border-bottom: calc(var(--border-w) * 2) solid var(--color-control-border)')
  })

  it('unlocks manifest orientation and ships distinct maskable icons', () => {
    const vite = read('vite.config.ts')
    expect(vite).toContain("orientation: 'any'")
    expect(vite).not.toContain("orientation: 'portrait-primary'")
    expect(hash('public/icons/icon-maskable-192.png')).not.toBe(hash('public/icons/icon-192.png'))
    expect(hash('public/icons/icon-maskable-512.png')).not.toBe(hash('public/icons/icon-512.png'))
  })

  it('keeps favicon brand colors aligned with design tokens (D-219)', () => {
    const favicon = read('public/favicon.svg')
    expect(favicon).toContain('fill="#0D3B2E"')
    expect(favicon).toContain('fill="#CFE7DB"')
    expect(favicon).not.toContain('#1f4d3f')
  })

  it('adds landmarks, skip link, distinct nav labels and aria-current', () => {
    expect(app).toContain('<a class="skip-link" href="#main" @click.prevent="skipToMain">')
    expect(app).toContain('function skipToMain(): void')
    expect(app).toContain('<main id="main" class="app__main" tabindex="-1">')
    expect(app).toContain('aria-label="侧边主导航"')
    expect(app).toContain(':aria-current="railActive === item.name ? \'page\' : undefined"')
    expect(read('src/ui/components/AppTabbar.vue')).toContain('aria-label="底部主导航"')
    expect(components).toContain('.skip-link:focus')
    expect(components).toContain('.app__main {')
  })

  it('handles landscape safe areas in rail, content and learning footers', () => {
    expect(patterns).toContain('env(safe-area-inset-left, 0px)')
    expect(patterns).toContain('env(safe-area-inset-bottom, 0px)')
    expect(patterns).toContain('env(safe-area-inset-right, 0px)')
    expect(patterns).toContain('calc(88px + env(safe-area-inset-left, 0px))')
  })

  it('removes unloaded Inter font and declares light color-scheme', () => {
    expect(tokens).not.toContain('"Inter"')
    expect(read('index.html')).toContain('<meta name="color-scheme" content="light" />')
    expect(read('src/ui/base.css')).toContain('color-scheme: light;')
  })

  it('maps raw line-height values to the five line-height tokens', () => {
    for (const v of ['1', '1.08', '1.25', '1.55', '1.65']) {
      expect(tokens).toContain(`--lh-${v === '1' ? 'flat' : v === '1.08' ? 'num' : v === '1.25' ? 'tight' : v === '1.55' ? 'body' : 'reading'}: ${v};`)
    }
    expect(tokens).toContain('--lh-prose: 1.8;')
    for (const file of ['src/ui/components.css', 'src/ui/patterns.css']) {
      const raw = read(file)
        .split('\n')
        .filter((line) => /line-height:\s*\d/.test(line))
      expect(raw).toEqual([])
    }
  })

  it('drops duplicated range copy from stats hero meta and adds calendar loading state', () => {
    const stats = read('src/ui/pages/StatsPage.vue')
    expect(stats).not.toContain('dashboard.value.rangeLabel')
    expect(components).toContain('text-wrap: pretty;')
    const calendar = read('src/ui/components/StatsCalendar.vue')
    expect(calendar).toContain(':aria-busy="loading"')
    expect(calendar).toContain('正在加载学习日历…')
    expect(calendar).toContain("'is-loading': loading && !!calendar")
    expect(components).toContain('.stats-cal__scroll.is-loading')
  })

  it('marks non-first-screen images lazy/async and keeps homepage hero eager', () => {
    const home = read('src/ui/pages/HomePage.vue')
    expect(home).toContain('src="/assets/generated/logo@2x.webp" alt="" width="44" height="44" decoding="async"')
    const pages = read('src/ui/pages/VocabPage.vue')
    expect(pages).toContain('class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async"')
  })

  it('keeps spec 14 free of the stepper size and emoji drift', () => {
    const spec = read('docs/spec/14-UI设计规范.md')
    expect(spec).not.toContain('按钮 36×36')
    expect(spec).not.toContain('🔊 听发音')
    expect(spec).toContain('按钮 44×44')
    expect(spec).toContain('orientation: any')
  })
})
