/**
 * 版本一致性检查（D-135）
 *
 * 版本号散落在三处，历史上多次出现「改了 package.json 忘了 changelog」或反之，
 * 导致界面显示旧版本、更新记录对不上。这里一次性校验：
 *   1. package.json `version`
 *   2. src/shell/changelog.ts 第一条 `version:`
 *   3. CHANGELOG 中不得出现重复版本号
 *
 * 用法：node scripts/check-version.mjs
 * 退出码：0 一致；1 不一致（打印差异）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const changelog = readFileSync(resolve(root, 'src/shell/changelog.ts'), 'utf8')
const changelogJsonPath = resolve(root, 'public/content/changelog.json')

const versions = [...changelog.matchAll(/version:\s*'([0-9]+\.[0-9]+\.[0-9]+)'/g)].map((m) => m[1])
const latest = versions[0]
const fails = []

if (!latest) fails.push('changelog 里没有找到任何 version 条目')
if (latest && latest !== pkg.version) {
  fails.push(`package.json=${pkg.version} 与 changelog 最新=${latest} 不一致`)
}

const dupes = versions.filter((v, i) => versions.indexOf(v) !== i)
if (dupes.length) fails.push(`changelog 存在重复版本：${[...new Set(dupes)].join(', ')}`)

const sorted = [...versions].sort(compareVersion).reverse()
if (versions.join(',') !== sorted.join(',')) {
  fails.push(`changelog 版本未按从新到旧排列：${versions.slice(0, 5).join(' > ')}`)
}

/* D-258：服务器更新记录 JSON 必须存在且与 package.json / changelog.ts 一致 */
if (!existsSync(changelogJsonPath)) {
  fails.push('public/content/changelog.json 不存在（先运行 node scripts/build-changelog-json.mjs）')
} else {
  try {
    const entries = JSON.parse(readFileSync(changelogJsonPath, 'utf8'))
    if (!Array.isArray(entries) || entries.length === 0) {
      fails.push('public/content/changelog.json 不是非空数组')
    } else {
      const jsonVersions = entries.map((entry) => String(entry?.version ?? ''))
      if (jsonVersions[0] !== pkg.version) {
        fails.push(
          `public/content/changelog.json 首条版本=${jsonVersions[0] || '空'} 与 package.json=${pkg.version} 不一致`,
        )
      }
      if (jsonVersions.join(',') !== versions.join(',')) {
        fails.push('public/content/changelog.json 版本列表与 src/shell/changelog.ts 不一致')
      }
    }
  } catch (error) {
    fails.push(`public/content/changelog.json 解析失败：${error instanceof Error ? error.message : String(error)}`)
  }
}

function compareVersion(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

if (fails.length) {
  console.error('版本一致性检查失败：')
  for (const f of fails) console.error(`  ✗ ${f}`)
  process.exit(1)
}

console.log(`版本一致性检查通过：v${pkg.version}（changelog ${versions.length} 条，最新在前）`)
