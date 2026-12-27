import {
  assertQuizPack,
  assertQuizPackManifest,
  assertQuizPackMatchesManifest,
  hasQuizModule,
  type QuizPack,
  type QuizPackManifest,
} from '@/core/pack'
import { isAnswerable, partIdOf, type QuizPackPart, type QuizQuestion } from '@/core/quiz'
import { fetchBytes, fetchJson, sha256Hex } from '@/platform/http'
import { get, getAll, getMany, idbRequest, txDone } from '@/platform/idb'
import { contentUrl } from '@/platform/content-base'

export interface QuizPackPartRecord extends QuizPackPart {
  /** 本 Part 可作答题数（不含文本块）。 */
  questionCount: number
}

/** `packs` 店里的真题包记录：与词包共用店，题目本体在 `quizQuestions`。 */
export interface QuizPackRecord {
  packId: string
  version: string
  schemaVersion: number
  name: string
  modules: string[]
  status: 'installed' | 'needsUpdate'
  installedAt: number
  level?: string
  parts: QuizPackPartRecord[]
  media: Record<string, string>
  questionCount: number
  /** 安装来源；题目配图按它拼 URL。 */
  baseUrl?: string
}

export interface QuizPartMeta {
  partId: string
  name: string
  type: string
  questionCount: number
}

export interface QuizPackMeta {
  packId: string
  version: string
  name: string
  level?: string
  status: QuizPackRecord['status']
  installedAt: number
  questionCount: number
  partCount: number
  parts: QuizPartMeta[]
  imageCount: number
}

export interface QuizQuestionRecord {
  key: string
  packId: string
  version: string
  qid: string
  order: number
  question: QuizQuestion
}

/** 题目物化键：带版本，旧会话才能继续读自己版本的题（docs/spec/02 §7）。 */
export function quizQuestionKey(packId: string, version: string, qid: string): string {
  return `${packId}@${version}:${qid}`
}

export function quizQuestionRange(packId: string, version: string): IDBKeyRange {
  const prefix = `${packId}@${version}:`
  return IDBKeyRange.bound(prefix, `${prefix}\uffff`)
}

export function quizMediaUrl(baseUrl: string, path: string): string {
  return `${contentUrl(baseUrl).replace(/\/$/, '')}/${path}`
}

export function quizPackMetaOf(pack: QuizPackRecord): QuizPackMeta {
  return {
    packId: pack.packId,
    version: pack.version,
    name: pack.name,
    ...(pack.level ? { level: pack.level } : {}),
    status: pack.status,
    installedAt: pack.installedAt,
    questionCount: pack.questionCount,
    partCount: pack.parts.length,
    parts: pack.parts.map((part) => ({
      partId: part.partId,
      name: part.name,
      type: part.type,
      questionCount: part.questionCount,
    })),
    imageCount: Object.keys(pack.media).length,
  }
}

export async function getInstalledQuizPack(
  db: IDBDatabase,
  packId: string,
): Promise<QuizPackRecord | undefined> {
  const pack = await get<QuizPackRecord>(db, 'packs', packId)
  return pack?.status === 'installed' && hasQuizModule(pack) ? pack : undefined
}

export async function getQuizPackMeta(
  db: IDBDatabase,
  packId: string,
): Promise<QuizPackMeta | undefined> {
  const pack = await getInstalledQuizPack(db, packId)
  return pack ? quizPackMetaOf(pack) : undefined
}

export async function listQuizPacks(db: IDBDatabase): Promise<QuizPackMeta[]> {
  const packs = await getAll<QuizPackRecord>(db, 'packs')
  return packs
    .filter(hasQuizModule)
    .map(quizPackMetaOf)
    .sort((a, b) => a.installedAt - b.installedAt || a.packId.localeCompare(b.packId))
}

export interface GetQuizQuestionsOptions {
  packId: string
  version: string
  /** 只取这些题（并带上它们引用的文本块）；不传取该版本全部。 */
  qids?: readonly string[]
}

export async function getQuizQuestions(
  db: IDBDatabase,
  options: GetQuizQuestionsOptions,
): Promise<QuizQuestion[]> {
  const { packId, version } = options
  if (!options.qids) {
    const records = await getAll<QuizQuestionRecord>(db, 'quizQuestions', quizQuestionRange(packId, version))
    return records.sort((a, b) => a.order - b.order).map((record) => record.question)
  }

  const qids = [...new Set(options.qids)]
  const found = (
    await getMany<QuizQuestionRecord>(
      db,
      'quizQuestions',
      qids.map((qid) => quizQuestionKey(packId, version, qid)),
    )
  ).filter((record): record is QuizQuestionRecord => Boolean(record))
  const stemIds = [...new Set(found.map((record) => record.question.setId).filter((id): id is string => Boolean(id)))]
  const stems = stemIds.length
    ? await getMany<QuizQuestionRecord>(
        db,
        'quizQuestions',
        stemIds.map((id) => quizQuestionKey(packId, version, id)),
      )
    : []
  const byQid = new Map(
    [...found, ...stems.filter((record): record is QuizQuestionRecord => Boolean(record))].map((record) => [
      record.qid,
      record.question,
    ]),
  )
  const requested = qids.map((qid) => byQid.get(qid)).filter((question): question is QuizQuestion => Boolean(question))
  const stemQuestions = stemIds
    .map((id) => byQid.get(id))
    .filter((question): question is QuizQuestion => Boolean(question))
  return [...requested, ...stemQuestions]
}

export interface QuizInstallData {
  pack: QuizPack
  packManifest: QuizPackManifest
  baseUrl?: string
  now?: number
  /** 测试用：写入一部分题目后中断，验证整包回滚。 */
  faultAfterQuestions?: boolean
}

export interface QuizInstallResult {
  installed: boolean
  duplicate: boolean
  aborted?: boolean
  packId: string
  version: string
  questions: number
}

/**
 * 安装真题包：只写 `packs` + `quizQuestions`，不写 `entries`、不碰 `meta.pool`、
 * 不改 `settings.learning.currentPackId`（真题不是词库）。旧版本的题目保留，
 * 让更新前开的会话继续用旧版本。
 */
export async function installQuizPackData(
  db: IDBDatabase,
  input: QuizInstallData,
): Promise<QuizInstallResult> {
  const { pack, packManifest, baseUrl, now = Date.now(), faultAfterQuestions = false } = input
  assertQuizPack(pack)
  assertQuizPackManifest(packManifest)
  assertQuizPackMatchesManifest(pack, packManifest)

  const tx = db.transaction(['packs', 'quizQuestions'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const questions = tx.objectStore('quizQuestions')

  try {
    const existing = (await idbRequest(packs.get(pack.bankId))) as
      | { version?: string; status?: string }
      | undefined
    if (existing?.version === pack.version && existing.status === 'installed') {
      await done
      return {
        installed: true,
        duplicate: true,
        packId: pack.bankId,
        version: pack.version,
        questions: pack.questions.length,
      }
    }

    if (faultAfterQuestions) {
      pack.questions
        .slice(0, Math.ceil(pack.questions.length / 2))
        .forEach((question, index) => questions.put(questionRecord(pack, question, index + 1)))
      tx.abort()
      try {
        await done
      } catch {
        // expected abort
      }
      return {
        installed: false,
        duplicate: false,
        aborted: true,
        packId: pack.bankId,
        version: pack.version,
        questions: 0,
      }
    }

    const requests: IDBRequest[] = pack.questions.map((question, index) =>
      questions.put(questionRecord(pack, question, index + 1)),
    )
    const parts: QuizPackPartRecord[] = pack.parts.map((part) => ({
      ...part,
      questionCount: pack.questions.filter(
        (question) => partIdOf(question) === part.partId && isAnswerable(question),
      ).length,
    }))
    requests.push(
      packs.put({
        packId: pack.bankId,
        version: pack.version,
        schemaVersion: pack.schemaVersion ?? 1,
        name: pack.title,
        modules: pack.modules,
        status: 'installed',
        installedAt: now,
        ...(pack.level ? { level: pack.level } : {}),
        parts,
        media: pack.media,
        questionCount: parts.reduce((sum, part) => sum + part.questionCount, 0),
        ...(baseUrl ? { baseUrl } : {}),
      }),
    )

    await Promise.all(requests.map((request) => idbRequest(request)))
    await done
    return {
      installed: true,
      duplicate: false,
      packId: pack.bankId,
      version: pack.version,
      questions: pack.questions.length,
    }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

function questionRecord(pack: QuizPack, question: QuizQuestion, order: number): QuizQuestionRecord {
  return {
    key: quizQuestionKey(pack.bankId, pack.version, question.id),
    packId: pack.bankId,
    version: pack.version,
    qid: question.id,
    order,
    question,
  }
}

export interface InstallQuizFromUrlOptions {
  baseUrl: string
  now?: number
}

/** 下载并安装真题包：manifest → pack 字节 → rawBytes / sha256 → 契约 → 入库。 */
export async function installQuizPackFromUrl(
  db: IDBDatabase,
  options: InstallQuizFromUrlOptions,
): Promise<QuizInstallResult> {
  const baseUrl = options.baseUrl.replace(/\/$/, '')
  const manifest = await fetchJson<QuizPackManifest>(contentUrl(`${baseUrl}/manifest.json`))
  assertQuizPackManifest(manifest)
  const bytes = await fetchBytes(contentUrl(`${baseUrl}/${manifest.path}`))
  if (bytes.byteLength !== manifest.rawBytes) throw new Error('pack rawBytes mismatch')
  if ((await sha256Hex(bytes)) !== manifest.sha256) throw new Error('pack sha256 mismatch')
  const pack = JSON.parse(new TextDecoder().decode(bytes)) as QuizPack
  return installQuizPackData(db, { pack, packManifest: manifest, baseUrl, now: options.now })
}

export interface UninstallQuizResult {
  uninstalled: boolean
  reason?: 'not-installed' | 'not-a-quiz-pack'
  packId: string
  questions: number
  sessions: number
  results: number
}

/**
 * 卸载真题包（D-194）：删 `packs` + 该包**全部版本**的 `quizQuestions` + 该包的会话与成绩。
 *
 * 会话 / 成绩必须一起删——它们按 `packId@version` 回读题目，题目没了就打不开，
 * 留着只会变成点进去报错的死条目。错题本由 `events(quiz/submit)` 聚合，不受影响；
 * 事件日志不动（与词包卸载保留学习记录同口径）。
 */
export async function uninstallQuizPack(
  db: IDBDatabase,
  packId: string,
): Promise<UninstallQuizResult> {
  const tx = db.transaction(['packs', 'quizQuestions', 'quizSessions', 'quizResults'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const questions = tx.objectStore('quizQuestions')
  const sessions = tx.objectStore('quizSessions')
  const results = tx.objectStore('quizResults')

  try {
    const pack = (await idbRequest(packs.get(packId))) as { modules?: string[] } | undefined
    if (!pack) {
      await done
      return { uninstalled: false, reason: 'not-installed', packId, questions: 0, sessions: 0, results: 0 }
    }
    if (!hasQuizModule(pack)) {
      await done
      return { uninstalled: false, reason: 'not-a-quiz-pack', packId, questions: 0, sessions: 0, results: 0 }
    }

    // 题目键是 `packId@version:qid`，按 `packId@` 前缀一次清掉所有版本。
    const questionKeys = (await idbRequest(
      questions.getAllKeys(IDBKeyRange.bound(`${packId}@`, `${packId}@\uffff`)),
    )) as IDBValidKey[]
    const sessionIds = (await idbRequest(sessions.index('packId').getAllKeys(packId))) as IDBValidKey[]
    const allResults = (await idbRequest(results.getAll())) as Array<{ sessionId: string; packId: string }>
    const resultIds = allResults.filter((row) => row.packId === packId).map((row) => row.sessionId)

    const writes: Promise<unknown>[] = [
      ...questionKeys.map((key) => idbRequest(questions.delete(key))),
      ...sessionIds.map((key) => idbRequest(sessions.delete(key))),
      ...resultIds.map((key) => idbRequest(results.delete(key))),
      idbRequest(packs.delete(packId)),
    ]
    await Promise.all(writes)
    await done
    return {
      uninstalled: true,
      packId,
      questions: questionKeys.length,
      sessions: sessionIds.length,
      results: resultIds.length,
    }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}
