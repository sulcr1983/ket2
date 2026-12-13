import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const readPage = readFileSync(resolve(process.cwd(), 'src/ui/pages/ReadPage.vue'), 'utf8')

describe('reading gate Xunfei setup entry (D-170)', () => {
  it('offers a direct setup link when no key is configured', () => {
    expect(readPage).toContain("router.push({ name: 'xunfei' })")
    expect(readPage).toContain('v-if="!keys"')
    expect(readPage).toContain('去配置讯飞服务')
  })

  it('keeps the key as reactive state so the entry disappears after saving', () => {
    expect(readPage).toContain('const keys = ref<IseKeys | null>(null)')
    expect(readPage).not.toContain('let keys: IseKeys | null = null')
  })
})
