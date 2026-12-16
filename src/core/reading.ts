/**
 * 课文纯逻辑：课文契约、重点词确认过滤、进度键。
 *
 * core 约束：只依赖 kernel，不碰 DOM / IDB / 网络。服务层与页面只消费这里的口径，
 * 不自己判断「哪些重点词可以高亮」。
 */

export type ReadingReview = 'pending' | 'confirmed'

/** 重点词候选（docs/spec/04 §10.4）：`review=pending` 的不高亮、不进「重点词」列表。 */
export interface ReadingKeyWord {
  eid: string
  w: string
  review: ReadingReview
}

export interface ReadingSentence {
  sid: string
  i: number
  en: string
  zh: string
  /** 音频根下的相对路径（`passage/<passageId>/<i>.mp3`）；整篇无音频时为空串。 */
  audio: string
  keyWords: ReadingKeyWord[]
}

export interface ReadingPassageAudio {
  status: 'ok' | 'none'
  /** `none` 时必填：降级原因（D-176 第 5 条）。 */
  reason?: string
}

export interface ReadingPassage {
  passageId: string
  title: string
  titleSource: 'manual'
  level: string
  topic: string
  words: number
  audio: ReadingPassageAudio
  sentences: ReadingSentence[]
}

export interface ReadingKeyWordRef {
  eid: string
  w: string
  /** 首次出现的句子。 */
  sid: string
}

/**
 * 句内片段：点词查词与重点词高亮共用（docs/spec/04 §3.3 / §3.4）。
 *
 * - `word=true` 的片段可点（查词）；
 * - `eid` / `w` 只在片段命中**已确认**重点词时给出，未确认的候选不高亮（§10.4、D-187 第 2 条）。
 */
export interface ReadingToken {
  text: string
  word: boolean
  eid?: string
  w?: string
}

const PASSAGE_ID = /^[a-z0-9][a-z0-9-]{1,63}$/
const LEVEL = /^[A-C][12]$/
const EID = /^e_[a-z2-7]{8}$/
const AUDIO_PATH = /^passage\/[a-z0-9][a-z0-9-]{1,63}\/\d+\.mp3$/
const REVIEW_STATES: readonly string[] = ['pending', 'confirmed']

function fail(message: string): never {
  throw new Error(`reading contract: ${message}`)
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be object`)
  return value as Record<string, unknown>
}

function string(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value) fail(`${label} must be non-empty string`)
  return value
}

/** 课文契约（docs/spec/04 §10.1）：字段形状与包内规则一致，`sid` 必须是 `<passageId>-s<i>`。 */
export function assertReadingPassage(value: unknown, label = 'passage'): asserts value is ReadingPassage {
  const passage = object(value, label)
  const id = string(passage.passageId, `${label}.passageId`)
  if (!PASSAGE_ID.test(id)) fail(`${label}.passageId is invalid`)
  string(passage.title, `${label}.title`)
  if (passage.titleSource !== 'manual') fail(`${label}.titleSource must be manual`)
  if (!LEVEL.test(String(passage.level ?? ''))) fail(`${label}.level is invalid`)
  string(passage.topic, `${label}.topic`)
  if (!Number.isInteger(passage.words) || (passage.words as number) <= 0) {
    fail(`${label}.words must be a positive integer`)
  }

  const audio = object(passage.audio, `${label}.audio`)
  if (audio.status !== 'ok' && audio.status !== 'none') fail(`${label}.audio.status must be ok or none`)
  if (audio.status === 'none') string(audio.reason, `${label}.audio.reason`)

  const sentences = passage.sentences
  if (!Array.isArray(sentences) || sentences.length === 0) fail(`${label}.sentences must be a non-empty array`)
  const sids = new Set<string>()
  sentences.forEach((raw, index) => {
    const sentence = object(raw, `${label}.sentences[${index}]`)
    const sid = string(sentence.sid, `${label}.sentences[${index}].sid`)
    if (sid !== `${id}-s${index}`) fail(`${label}.sentences[${index}].sid must be ${id}-s${index}`)
    if (sids.has(sid)) fail(`${label} has duplicate sid: ${sid}`)
    sids.add(sid)
    if (sentence.i !== index) fail(`${label}.sentences[${index}].i must be ${index}`)
    string(sentence.en, `${sid}.en`)
    string(sentence.zh, `${sid}.zh`)
    if (audio.status === 'ok') {
      if (sentence.audio !== `passage/${id}/${index}.mp3` || !AUDIO_PATH.test(String(sentence.audio))) {
        fail(`${sid}.audio must be passage/${id}/${index}.mp3`)
      }
    } else if (sentence.audio !== '') {
      fail(`${sid}.audio must be empty when the passage has no audio`)
    }
    const keyWords = sentence.keyWords
    if (!Array.isArray(keyWords)) fail(`${sid}.keyWords must be array`)
    const eids = new Set<string>()
    keyWords.forEach((rawWord, wordIndex) => {
      const word = object(rawWord, `${sid}.keyWords[${wordIndex}]`)
      const eid = string(word.eid, `${sid}.keyWords[${wordIndex}].eid`)
      if (!EID.test(eid)) fail(`${sid}.keyWords[${wordIndex}].eid is invalid`)
      string(word.w, `${sid}.keyWords[${wordIndex}].w`)
      if (typeof word.review !== 'string' || !REVIEW_STATES.includes(word.review)) {
        fail(`${sid}.keyWords[${wordIndex}].review must be pending or confirmed`)
      }
      if (eids.has(eid)) fail(`${sid} has duplicate keyWord eid: ${eid}`)
      eids.add(eid)
    })
  })
}

/** 阅读进度键（docs/spec/04 §10.3）：`packId:passageId`。 */
export function readingProgressKey(packId: string, passageId: string): string {
  return `${packId}:${passageId}`
}

/** 「重点词」列表：只有人工确认过的候选；同一 eid 只出现一次（取首次出现的句子）。 */
export function confirmedKeyWords(passage: ReadingPassage): ReadingKeyWordRef[] {
  const seen = new Set<string>()
  const out: ReadingKeyWordRef[] = []
  for (const sentence of passage.sentences) {
    for (const word of sentence.keyWords) {
      if (word.review !== 'confirmed' || seen.has(word.eid)) continue
      seen.add(word.eid)
      out.push({ eid: word.eid, w: word.w, sid: sentence.sid })
    }
  }
  return out
}

/** 词片段：字母、数字与撇号；与内容管线 `build-reading-pack.mjs` 的切词口径一致。 */
const WORD_RUN = /[A-Za-z0-9']+/g

/**
 * 重点词匹配键：与内容管线 `matchKey` 同口径（忽略大小写、弯引号折成 ASCII、连字符视为空格）。
 * 前端只按词头 `w` 匹配（D-187 第 2 条），不猜别名。
 */
function matchKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/-/g, ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 把一句英文切成「可点词 / 重点词 / 纯文本」片段（纯函数，不碰 DOM）。
 *
 * 切词与重点词匹配都与内容管线同口径：按 `[A-Za-z0-9']+` 取词，**贪心最长匹配**已确认重点词的词头，
 * 命中短语时整段作为一个可点片段（不再拆成单词）；所有格 `xxx's` 同时尝试 `xxx`。
 * 同一匹配键对应多个 eid（歧义词头）时不高亮，与管线「歧义词头不生成候选」一致。
 */
export function tokenizeSentence(
  sentence: Pick<ReadingSentence, 'en' | 'keyWords'>,
): ReadingToken[] {
  const en = sentence.en
  const runs: Array<{ start: number; end: number; key: string }> = []
  for (const match of en.matchAll(WORD_RUN)) {
    const raw = match[0].replace(/[\u2018\u2019]/g, "'")
    const key = raw.toLowerCase().replace(/^'+|'+$/g, '')
    if (!key) continue
    const start = match.index ?? 0
    runs.push({ start, end: start + match[0].length, key })
  }

  const byKey = new Map<string, { eid: string; w: string }>()
  const ambiguous = new Set<string>()
  for (const word of sentence.keyWords) {
    if (word.review !== 'confirmed') continue
    const key = matchKey(word.w)
    if (!key || ambiguous.has(key)) continue
    const current = byKey.get(key)
    if (current && current.eid !== word.eid) {
      byKey.delete(key)
      ambiguous.add(key)
      continue
    }
    byKey.set(key, { eid: word.eid, w: word.w })
  }
  const maxPhrase = Math.max(1, ...[...byKey.keys()].map((key) => key.split(' ').length))

  const tokens: ReadingToken[] = []
  let cursor = 0
  const pushText = (text: string): void => {
    if (text) tokens.push({ text, word: false })
  }

  for (let index = 0; index < runs.length; ) {
    let length = Math.min(maxPhrase, runs.length - index)
    let hit: { eid: string; w: string } | undefined
    for (; length >= 1; length -= 1) {
      const phrase = runs
        .slice(index, index + length)
        .map((run) => run.key)
        .join(' ')
      const keys = length === 1 && /'s$/.test(phrase) ? [phrase, phrase.slice(0, -2)] : [phrase]
      hit = keys.map((key) => byKey.get(key)).find((value) => value !== undefined)
      if (hit) break
    }

    const first = runs[index] as { start: number; end: number; key: string }
    if (!hit) {
      pushText(en.slice(cursor, first.start))
      tokens.push({ text: en.slice(first.start, first.end), word: true })
      cursor = first.end
      index += 1
      continue
    }

    const last = runs[index + length - 1] as { start: number; end: number; key: string }
    pushText(en.slice(cursor, first.start))
    tokens.push({
      text: en.slice(first.start, last.end),
      word: true,
      eid: hit.eid,
      w: hit.w,
    })
    cursor = last.end
    index += length
  }

  pushText(en.slice(cursor))
  return tokens
}
