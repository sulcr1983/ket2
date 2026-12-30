/**
 * RECURRING: 生成阅读/口语模块的内容包目录（D-268）。
 *
 * 扫描 public/content/packs/<packId>/<version>/{manifest.json,pack.json}，按 pack.modules 归类，
 * 每个 packId 取最高版本，输出：
 *   public/content/reading-catalog.json
 *   public/content/speaking-catalog.json
 * 前端 `reading-source.ts` / `speaking-source.ts` 读取这两个目录（失败回退常量）。
 *
 * Usage:
 *   node content/scripts/build-module-catalogs.mjs [--packs=public/content/packs] [--out=public/content]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const packsRoot = resolve(root, arg('packs', 'public/content/packs'))
const outRoot = resolve(root, arg('out', 'public/content'))
const rel = (p) => relative(root, p).replace(/\\/g, '/')

/** 数字段版本比较（2026.12.10 > 2026.12.5）。 */
function compareVersions(a, b) {
  const left = String(a).split('.').map(Number)
  const right = String(b).split('.').map(Number)
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i += 1) {
    const x = left[i] ?? 0
    const y = right[i] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

if (!existsSync(packsRoot)) {
  console.error(`FAIL packs root not found: ${rel(packsRoot)}`)
  process.exit(1)
}

/**
 * 每个模块内容包的一句话简介（商店/切换器展示，避免只看名字不知内容）。
 * 新增内容包时在此补一行；缺失的包前端回退通用说明。
 */
const PACK_INTROS = {
  // 读课文
  'ket-reading-a2-2026': 'A2 级精选双语课文，逐句音频 + 点词查义，起步更轻松',
  'ket-reading-b1-2026': 'B1 进阶双语课文，逐句音频 + 点词查义，练 KET 长句阅读',
  // 口语
  'ket-speaking-2026': 'KET Part 1 问答 + Part 2 看图说话，录音回答、逐轮反馈',
  'elllo-speaking-2026': '真实双人对话（ELLLO），先听对方说，再用参考表达接话',
  // 真题（与旧 quiz-source 常量 intro 保持一致，展示不变）
  'ket-reading-2026': 'KET 阅读 Part 1–5 真题，一题一页带中文解析，可整卷模拟考',
  'a2key-2022-sample': 'A2 Key 2022 官方样卷阅读 Part 2–5，用真实题型预热',
  'cloze-passages-a2': '用课文自动生成的完形填空，专练 KET 阅读 Part 4–5',
  'a2-mocktest': 'A2 Key 阅读全真题库 Part 1–5，适合整卷限时模拟',
}

/**
 * 下架（不再进商店目录）的包：已发布内容不可变，但可停止推荐安装。
 * ket-passages-2026 为 A2–B1 全集，已按级别拆为 ket-reading-a2-2026 + ket-reading-b1-2026（D-268），
 * 保留其 passageId 会与拆分包重叠，故从目录移除；已装设备可继续使用，卸载后改装拆分包。
 */
const RETIRED_PACKS = new Set(['ket-passages-2026'])

/** @type {Map<string, {packId:string, version:string, module:'reading'|'speaking'|'quiz', name:string, intro?:string, level?:string, baseUrl:string}>} */
const best = new Map()

let scanned = 0
for (const packId of readdirSync(packsRoot)) {
  if (RETIRED_PACKS.has(packId)) continue
  const packIdDir = join(packsRoot, packId)
  let versions
  try {
    versions = readdirSync(packIdDir)
  } catch {
    continue
  }
  for (const version of versions) {
    const dir = join(packIdDir, version)
    const manifestPath = join(dir, 'manifest.json')
    if (!existsSync(manifestPath)) continue
    let manifest
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch {
      continue
    }
    const packPath = join(dir, manifest.path ?? 'pack.json')
    if (!existsSync(packPath)) continue
    let pack
    try {
      pack = JSON.parse(readFileSync(packPath, 'utf8'))
    } catch {
      continue
    }
    scanned += 1
    const modules = Array.isArray(pack.modules) ? pack.modules : []
    const module = modules.includes('reading')
      ? 'reading'
      : modules.includes('speaking')
        ? 'speaking'
        : modules.includes('quiz')
          ? 'quiz'
          : null
    if (!module) continue

    let level = typeof pack.level === 'string' && pack.level ? pack.level : undefined
    if (!level && module === 'reading' && Array.isArray(pack.passages)) {
      const levels = [...new Set(pack.passages.map((p) => p?.level).filter(Boolean))]
      if (levels.length === 1) level = levels[0]
    }

    const intro = PACK_INTROS[packId]
    const entry = {
      packId,
      version,
      module,
      name: manifest.name ?? pack.title ?? packId,
      ...(intro ? { intro } : {}),
      ...(level ? { level } : {}),
      baseUrl: `/content/packs/${packId}/${version}`,
    }
    const key = `${module}:${packId}`
    const current = best.get(key)
    if (!current || compareVersions(version, current.version) > 0) best.set(key, entry)
  }
}

const reading = [...best.values()]
  .filter((e) => e.module === 'reading')
  .sort((a, b) => a.packId.localeCompare(b.packId))
  .map(({ module, ...rest }) => rest)
const speaking = [...best.values()]
  .filter((e) => e.module === 'speaking')
  .sort((a, b) => a.packId.localeCompare(b.packId))
  .map(({ module, ...rest }) => rest)
const quiz = [...best.values()]
  .filter((e) => e.module === 'quiz')
  .sort((a, b) => a.packId.localeCompare(b.packId))
  .map(({ module, ...rest }) => rest)

const generatedAt = new Date().toISOString()
mkdirSync(outRoot, { recursive: true })
const readingCatalog = { schemaVersion: 1, generatedAt, packs: reading }
const speakingCatalog = { schemaVersion: 1, generatedAt, packs: speaking }
const quizCatalog = { schemaVersion: 1, generatedAt, packs: quiz }
writeFileSync(join(outRoot, 'reading-catalog.json'), `${JSON.stringify(readingCatalog, null, 2)}\n`)
writeFileSync(join(outRoot, 'speaking-catalog.json'), `${JSON.stringify(speakingCatalog, null, 2)}\n`)
writeFileSync(join(outRoot, 'quiz-catalog.json'), `${JSON.stringify(quizCatalog, null, 2)}\n`)

console.log(
  JSON.stringify(
    {
      scannedVersions: scanned,
      reading: reading.map((p) => `${p.packId}@${p.version}`),
      speaking: speaking.map((p) => `${p.packId}@${p.version}`),
      quiz: quiz.map((p) => `${p.packId}@${p.version}`),
      out: [
        rel(join(outRoot, 'reading-catalog.json')),
        rel(join(outRoot, 'speaking-catalog.json')),
        rel(join(outRoot, 'quiz-catalog.json')),
      ],
    },
    null,
    2,
  ),
)
