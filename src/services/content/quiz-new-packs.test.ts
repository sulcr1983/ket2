import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  assertQuizPack,
  assertQuizPackMatchesManifest,
  type QuizPack,
  type QuizPackManifest,
} from '@/core/pack'
import { gradeQuestion } from '@/core/quiz'
import { QUIZ_PACK_SOURCES } from './quiz-source'

function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), rel), 'utf8')) as T
}

const NEW_PACKS = [
  { packId: 'a2key-2022-sample', version: '2026.12.24.1', partIds: ['p2', 'p3', 'p4', 'p5'] },
  { packId: 'cloze-passages-a2', version: '2026.12.24.1', partIds: ['p4', 'p5'] },
  { packId: 'a2-mocktest', version: '2026.12.24.1', partIds: ['p1', 'p2', 'p3', 'p4', 'p5'] },
] as const

describe('new quiz packs compatibility', () => {
  for (const spec of NEW_PACKS) {
    it(`${spec.packId}: 已登记来源、产物通过契约与答题卡校验`, () => {
      const source = QUIZ_PACK_SOURCES.find((s) => s.packId === spec.packId)
      expect(source).toBeDefined()
      expect(source).toMatchObject({
        version: spec.version,
        baseUrl: `/content/packs/${spec.packId}/${spec.version}`,
      })
      const dir = `public${source?.baseUrl}`
      expect(existsSync(resolve(process.cwd(), dir, 'manifest.json'))).toBe(true)
      const manifest = readJson<QuizPackManifest>(`${dir}/manifest.json`)
      const pack = readJson<QuizPack>(`${dir}/pack.json`)
      assertQuizPack(pack)
      assertQuizPackMatchesManifest(pack, manifest)
      expect(pack.parts.map((part) => part.partId)).toEqual([...spec.partIds])
      const types = new Set(pack.questions.map((question) => question.type))
      expect(types.has('mc3')).toBe(true)
      expect(types.has('set-stem')).toBe(true)
      expect(types.has('cloze')).toBe(true)
      // 答题卡：每个 Part 的题目数与该 Part 声明的 count 一致
      for (const part of pack.parts) {
        const inPart = pack.questions.filter((question) => `p${question.part}` === part.partId)
        expect(inPart.length).toBe(part.count)
      }
    })
  }

  it('A2 Key 样卷：Part 2 匹配与 Part 5 完形判分正确（答题卡口径）', () => {
    const pack = readJson<QuizPack>('public/content/packs/a2key-2022-sample/2026.12.24.1/pack.json')
    const solid = pack.questions.find((question) => question.id === 'a2k22r2q7')
    expect(solid?.type).toBe('mc3')
    expect(solid?.options).toEqual(['Tasha', 'Danni', 'Chrissie'])
    expect(gradeQuestion(solid!, 2).correct).toBe(true)
    expect(gradeQuestion(solid!, 0).correct).toBe(false)

    const cloze = pack.questions.find((question) => question.id === 'a2k22r5s1')
    expect(cloze?.type).toBe('cloze')
    const gaps = cloze?.gaps ?? []
    const allRight: Record<string, string> = Object.fromEntries(
      gaps.map((gap) => [String(gap.n), gap.answer]),
    )
    expect(gradeQuestion(cloze!, allRight).correct).toBe(true)
    // 判分规范化：大小写/空白不敏感；accept 备选（this / during）同样算对
    const variants: Record<string, string> = { ...allRight, '1': '  This ', '2': 'DURING' }
    expect(gradeQuestion(cloze!, variants).correct).toBe(true)
    const wrong: Record<string, string> = { ...allRight, '3': 'to' }
    expect(gradeQuestion(cloze!, wrong).correct).toBe(false)
  })

  it('课文自动完形：Part 4 选项含原文答案，Part 5 完形判分可用', () => {
    const pack = readJson<QuizPack>('public/content/packs/cloze-passages-a2/2026.12.24.1/pack.json')
    const mc = pack.questions.find((question) => question.type === 'mc3')
    expect(mc).toBeDefined()
    expect(mc?.options?.[mc?.answer ?? -1]).toBe(mc?.answerText)
    expect(gradeQuestion(mc!, mc?.answer ?? -1).correct).toBe(true)

    const cloze = pack.questions.find((question) => question.type === 'cloze')
    expect(cloze).toBeDefined()
    const allRight: Record<string, string> = Object.fromEntries(
      (cloze?.gaps ?? []).map((gap) => [String(gap.n), gap.answer]),
    )
    expect(gradeQuestion(cloze!, allRight).correct).toBe(true)
  })
})
