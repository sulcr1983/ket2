import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  assertPack,
  assertPackCoverage,
  assertPackManifest,
  assertPackMatchesManifest,
  hasQuizModule,
  hasReadingModule,
  hasSpeakingModule,
  type PackManifest,
  type PoolData,
  type PoolManifest,
  type QuizPack,
  type QuizPackManifest,
  type ReadingPack,
  type ReadingPackManifest,
  type SpeakingPack,
  type SpeakingPackManifest,
  type WordPack,
} from '@/core/pack'

const root = process.cwd()
const packsRoot = resolve(root, 'public/content/packs')

function listPackDirs(): string[] {
  const dirs: string[] = []
  for (const packId of readdirSync(packsRoot)) {
    const packDir = join(packsRoot, packId)
    let versions: string[]
    try {
      versions = readdirSync(packDir)
    } catch {
      continue
    }
    for (const version of versions) {
      const dir = join(packDir, version)
      if (existsSync(join(dir, 'manifest.json'))) dirs.push(dir)
    }
  }
  return dirs
}

describe('shipped content packs', () => {
  // 全量扫描要解析多个 13.5MB 词池；整套测试并行时实测 61–63s，60s 的旧上限会被机器负载挤爆。
  it('match their manifests, the immutable pool and their own media', { timeout: 180_000 }, () => {
    const pools = new Map<string, { pool: PoolData; manifest: PoolManifest }>()
    const loadPool = (ver: string) => {
      const cached = pools.get(ver)
      if (cached) return cached
      const pool = JSON.parse(
        readFileSync(resolve(root, `public/content/pool/${ver}.json`), 'utf8'),
      ) as PoolData
      const manifest = JSON.parse(
        readFileSync(resolve(root, `public/content/pool/${ver}.manifest.json`), 'utf8'),
      ) as PoolManifest
      const value = { pool, manifest }
      pools.set(ver, value)
      return value
    }

    const dirs = listPackDirs()
    expect(dirs.length).toBeGreaterThanOrEqual(14)

    for (const dir of dirs) {
      const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as
        | PackManifest
        | QuizPackManifest
        | ReadingPackManifest
        | SpeakingPackManifest
      assertPackManifest(manifest)
      const packBytes = readFileSync(join(dir, manifest.path))
      expect(packBytes.byteLength).toBe(manifest.rawBytes)
      expect(createHash('sha256').update(packBytes).digest('hex')).toBe(manifest.sha256)

      const pack = JSON.parse(packBytes.toString('utf8')) as WordPack | QuizPack | ReadingPack | SpeakingPack
      assertPack(pack)
      assertPackMatchesManifest(pack, manifest)

      // 真题包（D-175）：没有词池，只核对包内图片是否齐全
      if (hasQuizModule(pack)) {
        const quiz = pack as QuizPack
        expect(Object.keys(quiz.media).length).toBeGreaterThan(0)
        for (const path of Object.values(quiz.media)) {
          expect(existsSync(join(dir, path)), `${manifest.packId} is missing media ${path}`).toBe(true)
        }
        continue
      }

      // 课文包（D-187）：没有词池；逐句音频在包外（/content/audio），不在这里核对
      if (hasReadingModule(pack)) {
        expect((pack as ReadingPack).passages.length).toBeGreaterThan(0)
        continue
      }

      // 口语包（T-158）：没有词池；核对 Part 2 场景图齐全，音频在包外（/content/audio/s）
      if (hasSpeakingModule(pack)) {
        const speaking = pack as SpeakingPack
        expect(speaking.scenes.length).toBeGreaterThan(0)
        for (const scene of speaking.scenes) {
          if (!scene.img) continue
          expect(existsSync(join(dir, scene.img)), `${manifest.packId} is missing image ${scene.img}`).toBe(true)
        }
        continue
      }

      const wordPack = pack as WordPack
      const wordManifest = manifest as PackManifest
      // 每个包引用它自己 manifest 声明的池版本：新旧内容版本可以共存
      const { pool, manifest: poolManifest } = loadPool(wordPack.poolRef.ver)
      expect(wordManifest.pool?.path).toBe(`/content/pool/${poolManifest.ver}.json`)
      expect(wordPack.poolRef.sha256).toBe(poolManifest.sha256)
      assertPackCoverage(wordPack, pool)

      for (const word of wordPack.words) {
        const extra = Object.keys(word).filter(
          (key) => !['eid', 'order', 'task', 'partId'].includes(key),
        )
        expect(extra, `${manifest.packId} embeds teaching fields: ${extra.join(',')}`).toEqual([])
      }
    }
  })
})
