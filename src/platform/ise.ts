export interface IseKeys {
  appid: string
  apikey: string
  apisecret: string
}

export interface IseWordScore {
  word: string
  score: number | null
  dpMessage: number | null
}

export interface IseResult {
  score: number
  accuracy: number | null
  fluency: number | null
  completeness: number | null
  standard: number | null
  words: IseWordScore[]
}

const TO100 = (value: number): number => Math.max(0, Math.min(100, Math.round(value * 20)))

function attrOf(source: string, name: string): string | null {
  const match = new RegExp(`(?:^|[\\s])${name}="([^"]*)"`).exec(source)
  return match ? match[1] : null
}

function numOf(value: string | null): number | null {
  if (value === null) return null
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function parseIseXml(xml: string): IseResult | null {
  const source = String(xml ?? '')
  const scoreTag = /<(read_\w+)\b([^>]*\btotal_score="[^"]*"[^>]*)>/.exec(source)
  if (!scoreTag) return null
  const attributes = scoreTag[2]
  const total = numOf(attrOf(attributes, 'total_score'))
  if (total === null) return null

  const accuracy = numOf(attrOf(attributes, 'accuracy_score'))
  const fluency = numOf(attrOf(attributes, 'fluency_score'))
  const integrity = numOf(attrOf(attributes, 'integrity_score'))
  const standard = numOf(attrOf(attributes, 'standard_score'))

  const words: IseWordScore[] = []
  const wordPattern = /<word\b([^>]*)>/g
  for (;;) {
    const match = wordPattern.exec(source)
    if (!match) break
    const wordAttributes = match[1]
    const globalIndex = numOf(attrOf(wordAttributes, 'global_index'))
    const hasScore = /(?:^|[\s])total_score="/.test(wordAttributes)
    if (globalIndex === null && !hasScore) continue
    const score = numOf(attrOf(wordAttributes, 'total_score'))
    words.push({
      word: attrOf(wordAttributes, 'content') ?? '',
      score: score === null ? null : TO100(score),
      dpMessage: numOf(attrOf(wordAttributes, 'dp_message')),
    })
  }

  return {
    score: TO100(total),
    accuracy: accuracy === null ? TO100(total) : TO100(accuracy),
    fluency: fluency === null ? null : TO100(fluency),
    completeness: integrity === null ? null : TO100(integrity),
    standard: standard === null ? null : TO100(standard),
    words,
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

export async function evaluateWord(
  input: EvaluateWordInput,
  options: EvaluateWordOptions = {},
): Promise<IseOutcome> {
  return evaluate(input, options, { category: 'read_word', marker: '[word]' })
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
