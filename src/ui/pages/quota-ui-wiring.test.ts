import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

describe('read-only quota status in learning shell (D-252)', () => {
  const source = readFileSync(resolve(root, 'src/ui/components/LearnShell.vue'), 'utf8')

  it('keeps quota display read-only and delegates adjustments to settings', () => {
    expect(source).toContain('今日新词 剩')
    expect(source).toContain('session.remainingQuota.value')
    expect(source).toContain('session.wordPerDay.value')
    expect(source).not.toContain('session.adjustQuota(')
    expect(source).not.toContain('−1')
    expect(source).not.toContain('+1')
  })
})

describe('settings quota manual input wiring (D-206)', () => {
  for (const page of ['src/ui/pages/MePage.vue', 'src/ui/pages/WordSettingsPage.vue']) {
    const source = readFileSync(resolve(root, page), 'utf8')

    it(`${page} lets the user type any positive quota and has no max attribute`, () => {
      expect(source).toContain('parsePositiveCount')
      expect(source).toContain('parseRevLimitInput')
      expect(source).toContain('class="input--num"')
      expect(source).toContain(':value="settings?.wordPerDay"')
      expect(source).toContain(':value="settings?.revLimit ?? \'\'"')
      expect(source).toContain('@change="commitQuota"')
      expect(source).toContain('@change="commitRevLimit"')
      expect(source).not.toMatch(/<input[^>]*\smax=/)
    })
  }
})
