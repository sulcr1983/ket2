export interface IseKeys {
  appid: string
  apikey: string
  apisecret: string
}

export interface IseSyllableScore {
  text: string
  score: number | null
  /** 官方 serr_msg：音节读错 / 未重读等 */
  error: string | null
  accent: boolean
}

export interface IsePhonemeScore {
  text: string
  score: number | null
  dpMessage: number | null
}

export interface IseWordScore {
  word: string
  score: number | null
  dpMessage: number | null
  /** 词级准确度（部分题型只给 total_score） */
  accuracy?: number | null
  /** 官方 dp_message 语义：Omission / Insertion / Repeat / Replace */
  error?: string | null
  syllables?: IseSyllableScore[]
  phonemes?: IsePhonemeScore[]
}

export interface IseSentenceScore {
  index: number
  content: string
  score: number | null
  accuracy: number | null
  fluency: number | null
  standard: number | null
}

export interface IseResult {
  score: number
  accuracy: number | null
  fluency: number | null
  completeness: number | null
  standard: number | null
  words: IseWordScore[]
  /** 句子/篇章题型按句汇总（单词题型为空数组） */
  sentences?: IseSentenceScore[]
  category?: string | null
  tag?: string | null
  isRejected?: boolean
  coverage?: number | null
}

const TO100 = (value: number): number => Math.max(0, Math.min(100, Math.round(value * 20)))

/** 官方 dp_message：16 漏读 / 32 增读 / 64 回读 / 128 替换 */
const ISE_DP: Record<number, string> = {
  16: 'Omission',
  32: 'Insertion',
  64: 'Repeat',
  128: 'Replace',
}

function attrOf(source: string, name: string): string | null {
  const match = new RegExp(`(?:^|[\\s])${name}="([^"]*)"`).exec(source)
  return match ? match[1] : null
}

function numOf(value: string | null): number | null {
  if (value === null) return null
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}

function to100(value: number | null): number | null {
  return value === null ? null : TO100(value)
}

/**
 * 讯飞语音评测（流式版）英文结果解析（按官方「语音评测试题格式及结果说明」层级）：
 *   read_word / read_sentence / read_chapter → sentence（按句）→ word（按词）→ syll / phone。
 * 伪词 sil / fil（静音 / 噪音）无 global_index 也无 total_score，直接跳过（官方注意事项）。
 * 与 V1 speech.js 的 parseIseXml 同口径；任何字段缺失都按 null 处理，拿不到总分才返回 null。
 */
export function parseIseXml(xml: string): IseResult | null {
  const source = String(xml ?? '')
  const scoreTag = /<(read_\w+)\b([^>]*\btotal_score="[^"]*"[^>]*)>/.exec(source)
  if (!scoreTag) return null
  const tag = scoreTag[1]
  const attributes = scoreTag[2]
  const total = numOf(attrOf(attributes, 'total_score'))
  if (total === null) return null

  const accuracy = numOf(attrOf(attributes, 'accuracy_score'))
  const fluency = numOf(attrOf(attributes, 'fluency_score'))
  const integrity = numOf(attrOf(attributes, 'integrity_score'))
  const standard = numOf(attrOf(attributes, 'standard_score'))
  const wordCount = numOf(attrOf(attributes, 'word_count'))

  const words: IseWordScore[] = []
  const sentences: IseSentenceScore[] = []

  const buildWord = (wordAttrs: string, inner: string): IseWordScore | null => {
    const gi = numOf(attrOf(wordAttrs, 'global_index'))
    const hasScore = /(?:^|[\s])total_score="/.test(wordAttrs)
    if (gi === null && !hasScore) return null
    const dp = numOf(attrOf(wordAttrs, 'dp_message'))
    const score5 = numOf(attrOf(wordAttrs, 'total_score'))
    const acc5 = numOf(attrOf(wordAttrs, 'accuracy_score'))
    const syllables: IseSyllableScore[] = []
    const phonemes: IsePhonemeScore[] = []

    const syllRe = /<syll\b([^>]*?)\/>|<syll\b([^>]*)>([\s\S]*?)<\/syll>/g
    let sm: RegExpExecArray | null
    while ((sm = syllRe.exec(inner))) {
      const sa = sm[1] ?? sm[2] ?? ''
      const syllInner = sm[3] ?? ''
      const syllScore = numOf(attrOf(sa, 'syll_score'))
      const serr = attrOf(sa, 'serr_msg')
      syllables.push({
        text: attrOf(sa, 'content') ?? '',
        score: to100(syllScore),
        error: !serr || serr === '0' ? null : serr,
        accent: attrOf(sa, 'syll_accent') === '1',
      })
      const phoneRe = /<phone\b([^>]*?)\/?>/g
      let pm: RegExpExecArray | null
      while ((pm = phoneRe.exec(syllInner))) {
        phonemes.push({
          text: attrOf(pm[1], 'content') ?? '',
          score: null,
          dpMessage: numOf(attrOf(pm[1], 'dp_message')),
        })
      }
    }
    if (!phonemes.length) {
      const phoneRe = /<phone\b([^>]*?)\/?>/g
      let pm: RegExpExecArray | null
      while ((pm = phoneRe.exec(inner))) {
        phonemes.push({
          text: attrOf(pm[1], 'content') ?? '',
          score: null,
          dpMessage: numOf(attrOf(pm[1], 'dp_message')),
        })
      }
    }

    return {
      word: attrOf(wordAttrs, 'content') ?? '',
      score: to100(score5),
      dpMessage: dp,
      accuracy: to100(acc5),
      error: dp === null || dp === 0 ? null : (ISE_DP[dp] ?? 'Error'),
      syllables,
      phonemes,
    }
  }

  // ① 按 <sentence> 分块（官方 read_sentence / read_chapter 结果结构）
  const sentenceRe = /<sentence\b([^>]*)>([\s\S]*?)<\/sentence>/g
  let sm2: RegExpExecArray | null
  while ((sm2 = sentenceRe.exec(source))) {
    const sa = sm2[1]
    const body = sm2[2]
    const indexRaw = numOf(attrOf(sa, 'index'))
    const sentence: IseSentenceScore = {
      index: indexRaw === null ? sentences.length : Math.round(indexRaw),
      content: attrOf(sa, 'content') ?? '',
      score: to100(numOf(attrOf(sa, 'total_score')) ?? numOf(attrOf(sa, 'score'))),
      accuracy: to100(numOf(attrOf(sa, 'accuracy_score'))),
      fluency: to100(numOf(attrOf(sa, 'fluency_score'))),
      standard: to100(numOf(attrOf(sa, 'standard_score'))),
    }
    const wordRe = /<word\b([^>]*)>([\s\S]*?)<\/word>/g
    let wm: RegExpExecArray | null
    while ((wm = wordRe.exec(body))) {
      const word = buildWord(wm[1], wm[2])
      if (word) words.push(word)
    }
    sentences.push(sentence)
  }

  // ② 单词题型 / 旧格式：没有 <sentence> 包裹，或 <word> 自闭合
  if (!words.length) {
    const wordRe = /<word\b([^>]*)>([\s\S]*?)<\/word>|<word\b([^>]*?)\/>/g
    let wm: RegExpExecArray | null
    while ((wm = wordRe.exec(source))) {
      const word = buildWord(wm[1] ?? wm[3] ?? '', wm[2] ?? '')
      if (word) words.push(word)
    }
  }

  // 覆盖率按官方口径：漏读（dp=16）不算已读；插入/回读/替换不算漏读
  const refCount =
    wordCount ?? words.filter((word) => word.dpMessage !== 32).length ?? words.length
  const omitted = words.filter((word) => word.dpMessage === 16).length
  const coverage = refCount > 0 ? Math.max(0, Math.min(1, (refCount - omitted) / refCount)) : null

  return {
    score: TO100(total),
    accuracy: accuracy === null ? TO100(total) : TO100(accuracy),
    fluency: fluency === null ? null : TO100(fluency),
    completeness: integrity === null ? null : TO100(integrity),
    standard: standard === null ? null : TO100(standard),
    words,
    ...(sentences.length ? { sentences } : {}),
    tag,
    isRejected: attrOf(attributes, 'is_rejected') === 'true',
    coverage,
  }
}


export type IseFailureReason =
  | 'no-key'
  | 'offline'
  | '48195'
  | 'network'
  | 'invalid-audio'
  /** 句子超出讯飞官方限制（词数 / 字节数 / 单词长度），不送评（不假造分数）。 */
  | 'invalid-text'

export type IseOutcome =
  | { ok: true; result: IseResult }
  | { ok: false; reason: IseFailureReason }

export interface EvaluateWordInput {
  refText: string
  pcm: ArrayBuffer
}

export interface EvaluateWordOptions {
  keys?: IseKeys | null
  webSocket?: typeof WebSocket
  timeoutMs?: number
}

const ISE_HOST = 'ise-api.xfyun.cn'
const ISE_PATH = '/v2/open-ise'
const MIN_PCM_BYTES = 3200

/**
 * 英文句子评测的官方限制（讯飞「语音评测试题格式及结果说明」· 英文句子评测 · 注意事项）：
 * 每句单词数 ≤100、每句字节数 ≤1024、每个单词字节数 ≤31。超限不送评。
 */
const SENTENCE_MAX_WORDS = 100
const SENTENCE_MAX_BYTES = 1024
const WORD_MAX_BYTES = 31

const textEncoder = new TextEncoder()

function sentenceWithinLimits(text: string): boolean {
  if (!text) return false
  if (textEncoder.encode(text).length > SENTENCE_MAX_BYTES) return false
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length > SENTENCE_MAX_WORDS) return false
  return words.every((word) => textEncoder.encode(word).length <= WORD_MAX_BYTES)
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64Utf8(value: string): string {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new TextDecoder('utf-8').decode(bytes)
}

async function signUrl(keys: IseKeys): Promise<string> {
  const date = new Date().toUTCString()
  const origin = `host: ${ISE_HOST}\ndate: ${date}\nGET ${ISE_PATH} HTTP/1.1`
  const encoder = new TextEncoder()
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(keys.apisecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(origin))
  const authOrigin = `api_key="${keys.apikey}", algorithm="hmac-sha256", headers="host date request-line", signature="${toBase64(new Uint8Array(signature))}"`
  const authorization = toBase64(encoder.encode(authOrigin))
  return `wss://${ISE_HOST}${ISE_PATH}?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${encodeURIComponent(ISE_HOST)}`
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/** read_word 未开通时按 V1 口径降级到 read_sentence，并记住结果避免每次再试错。 */
let wordCategoryFallback = false

export function __resetWordCategoryFallback(): void {
  wordCategoryFallback = false
}

export async function evaluateWord(
  input: EvaluateWordInput,
  options: EvaluateWordOptions = {},
): Promise<IseOutcome> {
  if (!wordCategoryFallback) {
    const primary = await evaluate(input, options, { category: 'read_word', marker: '[word]' })
    if (primary.ok || primary.reason !== '48195') return primary
    wordCategoryFallback = true
  }
  return evaluate(input, options, { category: 'read_sentence', marker: '[content]' })
}

/**
 * 句子级评测（课文跟读，docs/spec/04 §3.2）：题型 `read_sentence`，试卷首行用 `[content]` 标记
 * （讯飞官方「英文句子评测」格式）。超限直接返回 `invalid-text`，不送评、不假造分数。
 */
export async function evaluateSentence(
  input: EvaluateWordInput,
  options: EvaluateWordOptions = {},
): Promise<IseOutcome> {
  const refText = String(input.refText ?? '').trim()
  if (!sentenceWithinLimits(refText)) return { ok: false, reason: 'invalid-text' }
  return evaluate({ refText, pcm: input.pcm }, options, {
    category: 'read_sentence',
    marker: '[content]',
  })
}

async function evaluate(
  input: EvaluateWordInput,
  options: EvaluateWordOptions,
  paper: { category: 'read_word' | 'read_sentence'; marker: string },
): Promise<IseOutcome> {
  if (!options.keys?.appid || !options.keys.apikey || !options.keys.apisecret) {
    return { ok: false, reason: 'no-key' }
  }
  if (isOffline()) return { ok: false, reason: 'offline' }
  if (!input.pcm || input.pcm.byteLength < MIN_PCM_BYTES) {
    return { ok: false, reason: 'invalid-audio' }
  }

  const WebSocketImpl = options.webSocket ?? (globalThis as { WebSocket?: typeof WebSocket }).WebSocket
  if (!WebSocketImpl) return { ok: false, reason: 'network' }

  let url: string
  try {
    url = await signUrl(options.keys)
  } catch {
    return { ok: false, reason: 'network' }
  }

  return new Promise<IseOutcome>((resolve) => {
    let settled = false
    let socket: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    const finish = (outcome: IseOutcome): void => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      try {
        socket?.close()
      } catch {
        // ignore close errors
      }
      resolve(outcome)
    }

    try {
      socket = new WebSocketImpl(url)
    } catch {
      finish({ ok: false, reason: 'network' })
      return
    }

    timer = setTimeout(() => finish({ ok: false, reason: 'network' }), options.timeoutMs ?? 15000)

    socket.onopen = () => {
      if (!socket) return
      socket.send(
        JSON.stringify({
          common: { app_id: options.keys?.appid },
          business: {
            category: paper.category,
            sub: 'ise',
            ent: 'en_vip',
            tte: 'utf-8',
            cmd: 'ssb',
            auf: 'audio/L16;rate=16000',
            aue: 'raw',
            text: `\uFEFF${paper.marker}\n` + input.refText,
          },
          data: { status: 0, data: '' },
        }),
      )

      const chunkSize = 1280
      let offset = 0
      let first = true
      const pump = (): void => {
        if (settled || !socket) return
        if (socket.bufferedAmount > 262144) {
          setTimeout(pump, 8)
          return
        }
        const size = Math.min(chunkSize, input.pcm.byteLength - offset)
        const chunk = new Uint8Array(input.pcm, offset, size)
        offset += size
        socket.send(
          JSON.stringify({
            business: { cmd: 'auw', aus: first ? 1 : 2, aue: 'raw' },
            data: {
              status: 1,
              data: toBase64(chunk),
              data_type: 1,
              encoding: 'raw',
            },
          }),
        )
        first = false
        if (offset >= input.pcm.byteLength) {
          socket.send(
            JSON.stringify({
              business: { cmd: 'auw', aus: 4, aue: 'raw' },
              data: { status: 2, data: '', data_type: 1, encoding: 'raw' },
            }),
          )
          return
        }
        setTimeout(pump, 0)
      }
      setTimeout(pump, 0)
    }

    socket.onmessage = (event: MessageEvent) => {
      let message: {
        code?: number
        message?: string
        data?: { status?: number; data?: string }
      }
      try {
        message = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (message.code !== 0) {
        finish({ ok: false, reason: message.code === 48195 ? '48195' : 'network' })
        return
      }
      if (message.data?.status === 2) {
        let xml = ''
        try {
          xml = fromBase64Utf8(message.data.data ?? '')
        } catch {
          finish({ ok: false, reason: 'network' })
          return
        }
        const result = parseIseXml(xml)
        if (!result) {
          finish({ ok: false, reason: 'network' })
          return
        }
        finish({ ok: true, result })
      }
    }

    socket.onerror = () => finish({ ok: false, reason: 'network' })
    socket.onclose = () => finish({ ok: false, reason: 'network' })
  })
}
