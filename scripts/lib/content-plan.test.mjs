import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { CATALOG_KEYS, sha256Hex } from './r2-s3.mjs'
import { buildContentPlan, isPathInside, validatePlanManifest, verifyObjectFile } from './content-plan.mjs'

const created = []
const createdFiles = []

afterEach(() => {
  for (const file of createdFiles.splice(0)) {
    try {
      fs.rmSync(file, { force: true })
    } catch {
      // ignore
    }
  }
  for (const dir of created.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

function writeFile(root, rel, content) {
  const abs = path.join(root, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content)
  return abs
}

function makeFixture(options = {}) {
  const { missingImage = false, badCatalogRef = false, badPoolSha = false, badPoolRef = false } = options
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ket2-phase2-plan-'))
  created.push(root)

  // pool：两个版本（2026.1.1 被引用；2025.1.1 未被任何 catalog 引用，也必须入清单）
  const poolRaw = Buffer.from(JSON.stringify({ ver: '2026.1.1', entries: [] }))
  const poolSha = sha256Hex(poolRaw)
  const poolGzipBytes = gzipSync(poolRaw, { level: 9 }).length
  writeFile(root, 'public/content/pool/2026.1.1.json', poolRaw)
  writeFile(
    root,
    'public/content/pool/2026.1.1.manifest.json',
    `${JSON.stringify(
      {
        ver: '2026.1.1',
        count: 0,
        sha256: badPoolSha ? '0'.repeat(64) : poolSha,
        rawBytes: poolRaw.length,
        gzipBytes: 123, // 故意与真实 gzip 长度不同：派生 manifest 必须改写为实际长度
        generatedAt: '2026-01-01T00:00:00.000Z',
      },
      null,
      2,
    )}\n`,
  )
  const oldPoolRaw = Buffer.from(JSON.stringify({ ver: '2025.1.1', entries: [] }))
  writeFile(root, 'public/content/pool/2025.1.1.json', oldPoolRaw)
  writeFile(
    root,
    'public/content/pool/2025.1.1.manifest.json',
    `${JSON.stringify(
      { ver: '2025.1.1', count: 0, sha256: sha256Hex(oldPoolRaw), rawBytes: oldPoolRaw.length },
      null,
      2,
    )}\n`,
  )

  // packs：p1 两个版本（2026.1.1 被 catalog 引用；2025.1.1 为未被引用的历史版本）+ p-old（含包内 media）
  const poolRef = { ver: '2026.1.1', sha256: poolSha }
  function writePack(id, version, extra = {}) {
    const pack = { packId: id, version, schemaVersion: 1, name: id, modules: ['words'], poolRef, words: [] }
    const packBytes = Buffer.from(JSON.stringify(pack))
    writeFile(root, `public/content/packs/${id}/${version}/pack.json`, packBytes)
    const manifest = {
      packId: id,
      version,
      schemaVersion: 1,
      name: id,
      count: 0,
      sha256: sha256Hex(packBytes),
      rawBytes: packBytes.length,
      path: 'pack.json',
      poolRef,
      pool: {
        manifestPath: '/content/pool/2026.1.1.manifest.json',
        path: '/content/pool/2026.1.1.json',
      },
      ...extra,
    }
    writeFile(
      root,
      `public/content/packs/${id}/${version}/manifest.json`,
      `${JSON.stringify(manifest, null, 2)}\n`,
    )
  }
  writePack('p1', '2026.1.1')
  writePack('p1', '2025.1.1')
  writePack('p-old', '2024.1.1')
  writeFile(root, 'public/content/packs/p-old/2024.1.1/media/img_a.png', Buffer.from('png-bytes'))
  if (badPoolRef) {
    writePack('p-bad', '2026.1.1', {
      pool: {
        manifestPath: '/content/pool/9.9.9.manifest.json',
        path: '/content/pool/9.9.9.json',
      },
    })
  }

  // images/w
  writeFile(root, 'public/content/images/w/a.svg', '<svg/>')

  // catalogs
  writeFile(
    root,
    'public/content/pack-catalog.json',
    `${JSON.stringify(
      {
        schemaVersion: 3,
        packs: [
          {
            packId: 'p1',
            version: '2026.1.1',
            name: 'p1',
            baseUrl: badCatalogRef ? '/content/packs/missing/1.0.0' : '/content/packs/p1/2026.1.1',
            poolVer: '2026.1.1',
          },
        ],
      },
      null,
      2,
    )}\n`,
  )
  writeFile(
    root,
    'public/content/reading-catalog.json',
    `${JSON.stringify({ schemaVersion: 1, packs: [] }, null, 2)}\n`,
  )
  writeFile(
    root,
    'public/content/speaking-catalog.json',
    `${JSON.stringify({ schemaVersion: 1, packs: [] }, null, 2)}\n`,
  )
  writeFile(
    root,
    'public/content/quiz-catalog.json',
    `${JSON.stringify({ schemaVersion: 1, packs: [] }, null, 2)}\n`,
  )
  writeFile(
    root,
    'public/content/media-index.json',
    `${JSON.stringify(
      {
        schemaVersion: 1,
        entries: {
          a: {
            image: missingImage ? '/content/images/w/missing.svg' : '/content/images/w/a.svg',
            wordAudio: 'https://ket2-audio.example/w/a.mp3',
          },
          b: {
            image: 'https://ket2-audio.example/img/b.webp',
            exampleAudio: 'https://ket2-audio.example/e2/b_0.mp3',
          },
        },
      },
      null,
      2,
    )}\n`,
  )
  writeFile(
    root,
    'public/content/image-choice-words.json',
    `${JSON.stringify(
      {
        schemaVersion: 1,
        entries: [
          { slug: 'a', image: '/content/images/w/a.svg', wordAudio: 'https://ket2-audio.example/w/a.mp3' },
          ...(missingImage
            ? [{ slug: 'x', image: '/content/images/w/nope.svg', wordAudio: 'https://ket2-audio.example/w/x.mp3' }]
            : []),
        ],
      },
      null,
      2,
    )}\n`,
  )

  // 应被排除（不进入清单）的内容
  writeFile(root, 'public/content/quiz/x/1/pack.json', '{}')
  writeFile(root, 'public/content/audio/w/a.mp3', Buffer.from('mp3'))
  writeFile(root, 'public/content/changelog.json', '[]')

  return { root, poolRaw, poolSha, poolGzipBytes }
}

describe('buildContentPlan：完整内容清单', () => {
  it('无错误时生成完整对象清单（catalog、全部 packs 含历史版本与 media、pool 三件套、全部 images、排除 quiz/audio/changelog）', () => {
    const { root, poolRaw, poolSha, poolGzipBytes } = makeFixture()
    const { plan, derivedFiles, errors, summary } = buildContentPlan({
      root,
      outDir: 'delivery/r2-content',
      now: new Date('2026-01-01T00:00:00.000Z'),
    })
    expect(errors).toEqual([])
    expect(plan.schemaVersion).toBe(1)
    expect(plan.bucket).toBe('ket2-cloud-packs')
    expect(plan.outDir).toBe('delivery/r2-content')

    const keys = plan.objects.map((o) => o.key)
    // catalog 固定（CATALOG_KEYS 个）且在最后（orderObjects）
    expect(keys.slice(-CATALOG_KEYS.length)).toEqual(CATALOG_KEYS)
    for (const name of CATALOG_KEYS) expect(keys).toContain(name)

    // packs：含未被 catalog 引用的历史版本与包内 media
    expect(keys).toContain('packs/p1/2026.1.1/manifest.json')
    expect(keys).toContain('packs/p1/2026.1.1/pack.json')
    expect(keys).toContain('packs/p1/2025.1.1/pack.json')
    expect(keys).toContain('packs/p-old/2024.1.1/media/img_a.png')
    expect(keys.filter((k) => k.startsWith('packs/')).length).toBe(7)
    expect(summary.packs.versions).toBe(3)

    // pool：每个版本 → 原始 json + 派生 gz + 派生 manifest
    expect(keys.filter((k) => k.startsWith('pool/')).length).toBe(6)
    for (const ver of ['2026.1.1', '2025.1.1']) {
      expect(keys).toContain(`pool/${ver}.json`)
      expect(keys).toContain(`pool/${ver}.json.gz`)
      expect(keys).toContain(`pool/${ver}.manifest.json`)
    }
    expect(summary.poolVersions).toEqual(['2025.1.1', '2026.1.1'])

    // images/w 全部
    expect(keys).toContain('images/w/a.svg')
    expect(summary.images.files).toBe(1)

    // 排除项不出现
    for (const k of keys) {
      expect(k.startsWith('quiz/'), k).toBe(false)
      expect(k.startsWith('audio/'), k).toBe(false)
      expect(k).not.toBe('changelog.json')
    }

    // 计数与引用摘要
    expect(summary.objects).toBe(plan.objects.length)
    expect(summary.groups.packs.files).toBe(7)
    expect(summary.references.mediaIndex).toEqual({
      relativeImages: 1,
      absoluteImages: 1,
      relativeOther: 0,
      absoluteOther: 2,
    })
    expect(summary.references.imageChoice).toEqual({
      relativeImages: 1,
      absoluteImages: 0,
      relativeOther: 0,
      absoluteOther: 1,
    })
    expect(summary.references.packManifestsChecked).toBe(3)
    expect(summary.references.packManifestsWithPool).toBe(3)
    expect(summary.references.catalogs).toMatchObject({
      'pack-catalog.json': 1,
      'reading-catalog.json': 0,
      'speaking-catalog.json': 0,
    })

    // 派生 gzip 与派生 manifest（源文件不改写）
    const gzObj = plan.objects.find((o) => o.key === 'pool/2026.1.1.json.gz')
    expect(gzObj.group).toBe('pool')
    expect(gzObj.immutable).toBe(true)
    expect(gzObj.contentType).toBe('application/gzip')
    expect(gzObj.cacheControl).toContain('immutable')
    expect(gzObj.size).toBe(poolGzipBytes)
    expect(gzObj.file).toBe('delivery/r2-content/pool/2026.1.1.json.gz')

    const gzDerived = derivedFiles.find((f) => f.file.endsWith('2026.1.1.json.gz'))
    expect(gzDerived).toBeTruthy()
    expect(gunzipSync(gzDerived.bytes).equals(poolRaw)).toBe(true)

    const manifestDerived = derivedFiles.find((f) => f.file.endsWith('2026.1.1.manifest.json'))
    expect(manifestDerived).toBeTruthy()
    expect(manifestDerived.bytes.toString('utf8').endsWith('\n')).toBe(true)
    const derivedManifest = JSON.parse(manifestDerived.bytes.toString('utf8'))
    expect(derivedManifest).toMatchObject({
      ver: '2026.1.1',
      count: 0,
      sha256: poolSha,
      rawBytes: poolRaw.length,
      encoding: 'gzip',
      gzipBytes: poolGzipBytes,
    })
    const sourceManifest = JSON.parse(
      fs.readFileSync(path.join(root, 'public/content/pool/2026.1.1.manifest.json'), 'utf8'),
    )
    expect(sourceManifest.encoding).toBeUndefined()
    expect(sourceManifest.gzipBytes).toBe(123)

    // catalog 对象策略
    const catalogObj = plan.objects.find((o) => o.key === 'pack-catalog.json')
    expect(catalogObj.immutable).toBe(false)
    expect(catalogObj.contentType).toBe('application/json')
    expect(catalogObj.cacheControl).toContain('must-revalidate')

    // 清单结构校验通过
    expect(validatePlanManifest(plan, { outDir: 'delivery/r2-content' })).toEqual({ ok: true, errors: [] })
  })

  it('media-index 相对图片缺失 → 报错（image-choice-words 同）', () => {
    const { root } = makeFixture({ missingImage: true })
    const { errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    expect(errors.some((e) => e.includes('media-index') && e.includes('missing.svg'))).toBe(true)
    expect(errors.some((e) => e.includes('image-choice-words') && e.includes('nope.svg'))).toBe(true)
  })

  it('catalog baseUrl 指向缺失 pack → 报错', () => {
    const { root } = makeFixture({ badCatalogRef: true })
    const { errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    expect(errors.some((e) => e.includes('pack-catalog.json') && e.includes('/content/packs/missing/1.0.0'))).toBe(true)
  })

  it('pool 原始 JSON sha256 与 manifest 不一致 → 报错', () => {
    const { root } = makeFixture({ badPoolSha: true })
    const { errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    expect(errors.some((e) => e.includes('pool 原始 JSON sha256 与 manifest 不一致'))).toBe(true)
  })

  it('pack manifest 指向的 pool 文件缺失 → 报错', () => {
    const { root } = makeFixture({ badPoolRef: true })
    const { errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    expect(errors.some((e) => e.includes('pool.manifestPath 缺失') && e.includes('9.9.9'))).toBe(true)
    expect(errors.some((e) => e.includes('pool.path 缺失') && e.includes('9.9.9'))).toBe(true)
  })

  it('catalog 缺失 → 报错且 validate 指出缺少 catalog 对象', () => {
    const { root } = makeFixture()
    fs.rmSync(path.join(root, 'public/content/pack-catalog.json'))
    const { plan, errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    expect(errors.some((e) => e.includes('pack-catalog.json'))).toBe(true)
    const validation = validatePlanManifest(plan, { outDir: 'delivery/r2-content' })
    expect(validation.ok).toBe(false)
    expect(validation.errors.some((e) => e.includes('缺少 catalog 对象: pack-catalog.json'))).toBe(true)
  })
})

describe('validatePlanManifest：结构安全校验', () => {
  it('拒绝未知 key / 错误缓存策略 / 重复 key / 越界 file / 缺少 catalog', () => {
    const { root } = makeFixture()
    const { plan } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    const clone = JSON.parse(JSON.stringify(plan))

    const badKey = { ...clone.objects.find((o) => o.key === 'packs/p1/2026.1.1/pack.json'), key: 'audio/w/a.mp3', file: 'public/content/audio/w/a.mp3' }
    const badCache = { ...clone.objects.find((o) => o.key === 'pack-catalog.json'), cacheControl: 'public, max-age=31536000, immutable' }
    const badFile = { ...clone.objects.find((o) => o.key === 'images/w/a.svg'), file: '../outside.svg' }
    const dup = { ...clone.objects.find((o) => o.key === 'images/w/a.svg') }
    const noCatalog = clone.objects.filter((o) => o.key !== 'speaking-catalog.json')
    const mutated = { ...clone, objects: [...clone.objects, badKey, badCache, badFile, dup] }
    const result = validatePlanManifest(mutated, { outDir: 'delivery/r2-content' })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.includes('key 不在允许的白名单'))).toBe(true)
    expect(result.errors.some((e) => e.includes('cacheControl 不匹配'))).toBe(true)
    expect(result.errors.some((e) => e.includes('file 必须是仓库内相对 POSIX 路径'))).toBe(true)
    expect(result.errors.some((e) => e.includes('重复 key'))).toBe(true)

    const missing = validatePlanManifest({ ...clone, objects: noCatalog }, { outDir: 'delivery/r2-content' })
    expect(missing.ok).toBe(false)
    expect(missing.errors).toContain('manifest 缺少 catalog 对象: speaking-catalog.json')
  })
})

describe('verifyObjectFile：上传前重读源文件 + realpath 限制', () => {
  it('校验通过；写入派生文件后派生对象也通过；篡改内容 → sha256-mismatch；越界路径 → realpath-escape', () => {
    const { root } = makeFixture()
    const { plan, derivedFiles, errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
    expect(errors).toEqual([])
    const outDir = 'delivery/r2-content'
    for (const file of derivedFiles) {
      fs.mkdirSync(path.dirname(file.absPath), { recursive: true })
      fs.writeFileSync(file.absPath, file.bytes)
    }

    const gzObj = plan.objects.find((o) => o.key === 'pool/2026.1.1.json.gz')
    const vGz = verifyObjectFile({ root, outDir, object: gzObj })
    expect(vGz.ok).toBe(true)
    expect(vGz.buffer.length).toBe(gzObj.size)

    const packObj = plan.objects.find((o) => o.key === 'packs/p1/2026.1.1/pack.json')
    expect(verifyObjectFile({ root, outDir, object: packObj }).ok).toBe(true)

    // 同长度篡改 → sha256-mismatch
    const abs = path.join(root, packObj.file)
    const original = fs.readFileSync(abs)
    const tampered = Buffer.from(original)
    tampered[0] = tampered[0] === 0x7b ? 0x5b : 0x7b
    fs.writeFileSync(abs, tampered)
    expect(verifyObjectFile({ root, outDir, object: packObj })).toEqual({ ok: false, reason: 'sha256-mismatch' })
    fs.writeFileSync(abs, original)

    // 长度变化 → size-mismatch
    fs.writeFileSync(abs, original.subarray(0, Math.max(1, original.length - 1)))
    expect(verifyObjectFile({ root, outDir, object: packObj })).toEqual({ ok: false, reason: 'size-mismatch' })
    fs.writeFileSync(abs, original)

    // 文件缺失
    expect(verifyObjectFile({ root, outDir, object: { ...packObj, file: 'public/content/packs/nope.json' } })).toEqual({
      ok: false,
      reason: 'missing-file',
    })

    // realpath 越界（仓库外文件，或 public/content 内的符号链接指向外部）
    const outside = path.join(path.dirname(root), `ket2-phase2-outside-${Date.now()}.txt`)
    createdFiles.push(outside)
    fs.writeFileSync(outside, 'outside')
    const outsideRel = path.relative(root, outside).split(path.sep).join('/')
    expect(verifyObjectFile({ root, outDir, object: { ...packObj, file: outsideRel } })).toEqual({
      ok: false,
      reason: 'realpath-escape',
    })
  })
})

describe('isPathInside', () => {
  it('只认严格位于目录内部的路径', () => {
    expect(isPathInside('/a/b', '/a/b/c')).toBe(true)
    expect(isPathInside('/a/b', '/a/b')).toBe(false)
    expect(isPathInside('/a/b', '/a/bc')).toBe(false)
    expect(isPathInside('/a/b', '/a')).toBe(false)
    expect(isPathInside('D:/repo/public/content', 'D:/repo/public/content/packs/x')).toBe(true)
    expect(isPathInside('D:/repo/public/content', 'D:/repo/public/content2/x')).toBe(false)
  })
})
