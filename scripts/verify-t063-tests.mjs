import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const files = [
  'src/ui/pages/pack-update-ui.test.ts',
  'src/ui/pages/home-library-visual.test.ts',
  'src/ui/pages/PackPage.vue',
  'src/ui/pages/PacksPage.vue',
  'src/ui/pages/HomePage.vue',
]
const missing = files.filter((f) => !existsSync(resolve(root, f)))
const packTest = readFileSync(resolve(root, files[0]), 'utf8')
const homeTest = readFileSync(resolve(root, files[1]), 'utf8')
const packPage = readFileSync(resolve(root, files[2]), 'utf8')
const packsPage = readFileSync(resolve(root, files[3]), 'utf8')
const homePage = readFileSync(resolve(root, files[4]), 'utf8')

const checks = {
  'no-missing-files': missing.length === 0,
  'update-tests-present': packTest.includes("from '@/services/content/update'") && packTest.includes('deferApply: true'),
  'home-visual-tests-present': homeTest.includes('card--tile card--sky') && homeTest.includes('card--tile card--violet'),
  'update-flow-implemented': packPage.includes('applyPendingUpdate') && packsPage.includes('discardPendingUpdate'),
  'home-visual-implemented': homePage.includes('card--tile card--sky') && homePage.includes('card--tile card--violet') && !homePage.includes('class="card list list--compact"'),
}
const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name)
console.log(JSON.stringify({ ok: failed.length === 0, checks, failed, missing }, null, 2))
process.exit(failed.length === 0 ? 0 : 1)
