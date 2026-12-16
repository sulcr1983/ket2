import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

describe('mid-session quota wiring', () => {
  const source = readFileSync(resolve(root, 'src/ui/components/LearnShell.vue'), 'utf8')

  it('shows quota controls only for new sessions and calls session.adjustQuota', () => {
    expect(source).toContain("session.plan.value?.kind === 'new'")
    expect(source).toContain('session.adjustQuota(')
    expect(source).toContain('isNewSession')
    expect(source).toContain('今日新词')
    expect(source).toContain('减少今日新词额度')
    expect(source).toContain('增加今日新词额度')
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
