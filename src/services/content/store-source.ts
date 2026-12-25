import { listAvailablePacks, type AvailablePackState } from './catalog-source'
import { listAvailableQuizPacks } from './quiz-source'
import { listAvailableReadingPacks } from './reading-source'
import { listAvailableSpeakingPacks } from './speaking-source'

export type StoreModuleKind = 'quiz' | 'reading' | 'speaking'

/**
 * 词库商店统一列表项：词包 + 真题 / 读课文 / 口语三个模块包。
 * 词包来自在线目录与本地已装包；模块包来自各自常量来源与本机状态（D-215）。
 */
export interface StorePack {
  packId: string
  name: string
  version: string
  baseUrl: string
  state: AvailablePackState
  /** 词包：词数；模块包为 0（列表描述直接读 desc） */
  count: number
  partCount?: number
  intro?: string
  group?: string
  sub?: string
  order?: number
  updatedAt?: number
  installedAt?: number
  /** 列表副标题（服务层算好，页面直接显示） */
  desc: string
  /** 模块包类型；词包为 undefined */
  module?: StoreModuleKind
}

/** 词库商店完整数据：一次取齐词包与三模块内容包，页面不再分别拼装。 */
export async function listStorePacks(db: IDBDatabase): Promise<StorePack[]> {
  const [wordPacks, quizPacks, readingPacks, speakingPacks] = await Promise.all([
    listAvailablePacks(db),
    listAvailableQuizPacks(db),
    listAvailableReadingPacks(db),
    listAvailableSpeakingPacks(db),
  ])

  const words: StorePack[] = wordPacks.map((pack) => ({
    packId: pack.packId,
    name: pack.name,
    version: pack.version,
    baseUrl: pack.baseUrl,
    state: pack.state,
    count: pack.count,
    ...(pack.partCount === undefined ? {} : { partCount: pack.partCount }),
    ...(pack.intro ? { intro: pack.intro } : {}),
    ...(pack.group ? { group: pack.group } : {}),
    ...(pack.sub ? { sub: pack.sub } : {}),
    ...(pack.order === undefined ? {} : { order: pack.order }),
    ...(pack.updatedAt === undefined ? {} : { updatedAt: pack.updatedAt }),
    ...(pack.installedAt === undefined ? {} : { installedAt: pack.installedAt }),
    desc: `${pack.count} 词${pack.partCount ? ` · ${pack.partCount} Part` : ''}`,
  }))

  const quiz: StorePack[] = quizPacks.map((pack, index) => {
    const meta = pack.installed
    return {
      packId: pack.packId,
      name: pack.name,
      version: pack.version,
      baseUrl: pack.baseUrl,
      state: pack.state,
      count: 0,
      intro: pack.intro ?? 'KET 阅读真题 · 练习与模拟考',
      group: 'modules',
      sub: 'quiz',
      order: index,
      ...(meta
        ? { installedAt: meta.installedAt, updatedAt: meta.installedAt }
        : {}),
      desc: meta
        ? `${meta.questionCount} 题 · ${meta.partCount} 个 Part`
        : `阅读真题 · v${pack.version}`,
      module: 'quiz',
    }
  })

  const reading: StorePack[] = readingPacks.map((pack, index) => {
    const meta = pack.installed
    return {
      packId: pack.packId,
      name: pack.name,
      version: pack.version,
      baseUrl: pack.baseUrl,
      state: pack.state,
      count: 0,
      intro: pack.intro ?? '读课文 · 双语对照 · 逐句音频',
      group: 'modules',
      sub: 'reading',
      order: index,
      ...(meta ? { installedAt: meta.installedAt, updatedAt: meta.installedAt } : {}),
      desc: meta
        ? `${meta.passageCount} 篇 · ${meta.sentenceCount} 句`
        : `${pack.level ? `${pack.level} · ` : ''}v${pack.version}`,
      module: 'reading',
    }
  })

  const speaking: StorePack[] = speakingPacks.map((pack, index) => {
    const meta = pack.installed
    return {
      packId: pack.packId,
      name: pack.name,
      version: pack.version,
      baseUrl: pack.baseUrl,
      state: pack.state,
      count: 0,
      intro: pack.intro ?? '口语 · 情景对话练习',
      group: 'modules',
      sub: 'speaking',
      order: index,
      ...(meta ? { installedAt: meta.installedAt, updatedAt: meta.installedAt } : {}),
      desc: meta
        ? `${meta.sceneCount} 个场景 · ${meta.turnCount} 轮`
        : `${pack.level ? `${pack.level} · ` : ''}v${pack.version}`,
      module: 'speaking',
    }
  })

  return [...words, ...quiz, ...reading, ...speaking]
}
