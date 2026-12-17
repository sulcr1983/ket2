import { afterEach, describe, expect, it } from 'vitest'
import { __resetWordCategoryFallback, evaluateSentence, evaluateWord, parseIseXml } from './ise'

const XML = `<read_word version="1.1" total_score="4.5" accuracy_score="4.2" fluency_score="4.7" integrity_score="4.0" standard_score="4.3">
  <word content="apple" total_score="4.5" global_index="0" dp_message="0"/>
</read_word>`

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  static reply: 'ok' | '48195' = 'ok'

  url: string
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: (() => void) | null = null
  bufferedAmount = 0
  sent: Array<Record<string, unknown>> = []

  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
    setTimeout(() => this.onopen?.(), 0)
  }

  send(raw: string): void {
    const message = JSON.parse(raw) as {
      common?: Record<string, unknown>
      data?: { status?: number }
    }
    this.sent.push(message)
    if (FakeWebSocket.reply === '48195' && message.common) {
      setTimeout(
        () =>
          this.onmessage?.({
            data: JSON.stringify({ code: 48195, message: 'service not opened' }),
          }),
        0,
      )
      return
    }
    if (message.data?.status === 2) {
      setTimeout(
        () =>
          this.onmessage?.({
            data: JSON.stringify({
              code: 0,
              data: { status: 2, data: Buffer.from(XML, 'utf8').toString('base64') },
            }),
          }),
        0,
      )
    }
  }

  close(): void {
    // no-op
  }
}

const keys = { appid: 'appid123', apikey: 'key456', apisecret: 'secret789' }

afterEach(() => {
  FakeWebSocket.instances = []
  FakeWebSocket.reply = 'ok'
  __resetWordCategoryFallback()
})

describe('iFlytek ISE XML parser', () => {
  const FULL = `<?xml version="1.0" encoding="utf-8"?>
<xml>
  <read_word version="1.1" total_score="4.5" accuracy_score="4.2" fluency_score="4.7" integrity_score="4.0" standard_score="4.3" word_count="1">
    <word content="apple" total_score="4.5" global_index="0" dp_message="0" beg_pos="10" end_pos="55"/>
    <word content="sil" beg_pos="0" end_pos="10"/>
  </read_word>
</xml>`

  it('parses word-level scores and skips silence nodes', () => {
    expect(parseIseXml(FULL)).toEqual({
      score: 90,
      accuracy: 84,
      fluency: 94,
      completeness: 80,
      standard: 86,
      coverage: 1,
      isRejected: false,
      tag: 'read_word',
      words: [
        {
          word: 'apple',
          score: 90,
          dpMessage: 0,
          accuracy: null,
          error: null,
          syllables: [],
          phonemes: [],
        },
      ],
    })
  })

  it('parses official syllable/phoneme detail and sentence breakdown', () => {
    const XML = `<xml><read_chapter version="1.1" total_score="4.0" accuracy_score="4.2" fluency_score="3.8" integrity_score="4.0" standard_score="4.1" word_count="3">
      <sentence index="0" content="I see a cat." total_score="4.0" accuracy_score="4.2" fluency_score="3.8" standard_score="4.1" word_count="4">
        <word content="see" total_score="4.5" global_index="1" dp_message="0" beg_pos="10" end_pos="40">
          <syll syll_score="4.5" content="see" syll_accent="1" serr_msg="0"/>
          <phone dp_message="0" content="s" beg_pos="10" end_pos="20"/>
          <phone dp_message="128" content="iy" beg_pos="20" end_pos="40"/>
        </word>
        <word content="a" total_score="3.0" global_index="2" dp_message="16">
          <syll syll_score="3.0" content="a" syll_accent="0" serr_msg="1"/>
        </word>
      </sentence>
    </read_chapter></xml>`
    const parsed = parseIseXml(XML)
    expect(parsed).toMatchObject({
      score: 80,
      completeness: 80,
      coverage: 2 / 3,
      sentences: [{ index: 0, content: 'I see a cat.', score: 80 }],
    })
    expect(parsed?.words[0]).toMatchObject({
      word: 'see',
      score: 90,
      syllables: [{ text: 'see', score: 90, accent: true, error: null }],
      phonemes: [
        { text: 's', dpMessage: 0 },
        { text: 'iy', dpMessage: 128 },
      ],
    })
    expect(parsed?.words[1]).toMatchObject({ word: 'a', score: 60, error: 'Omission' })
  })

  it('returns null when there is no total score', () => {
    expect(parseIseXml('<xml><read_word version="1.1"></read_word></xml>')).toBeNull()
    expect(parseIseXml('')).toBeNull()
  })

  it('keeps missing sub-scores as null', () => {
    const parsed = parseIseXml(
      '<read_word version="1.1" total_score="3.9"><word content="pear" total_score="3.9" global_index="0"/></read_word>',
    )
    expect(parsed).toMatchObject({
      score: 78,
      accuracy: 78,
      fluency: null,
      completeness: null,
      standard: null,
      words: [{ word: 'pear', score: 78, dpMessage: null }],
    })
  })
})

describe('iFlytek ISE evaluator', () => {
  it('signs the URL, sends word-level PCM and parses the score', async () => {
    const outcome = await evaluateWord(
      { refText: 'apple', pcm: new ArrayBuffer(6400) },
      { keys, webSocket: FakeWebSocket as unknown as typeof WebSocket },
    )

    expect(outcome).toMatchObject({
      ok: true,
      result: { score: 90, accuracy: 84, words: [{ word: 'apple', score: 90 }] },
    })
    const socket = FakeWebSocket.instances[0]
    expect(socket.url).toContain('wss://ise-api.xfyun.cn/v2/open-ise?authorization=')
    expect(socket.url).toContain('host=ise-api.xfyun.cn')
    expect(socket.sent[0]).toMatchObject({
      common: { app_id: 'appid123' },
      business: { category: 'read_word', text: '\uFEFF[word]\napple' },
    })
    expect(socket.sent.at(-1)).toMatchObject({
      business: { cmd: 'auw', aus: 4 },
      data: { status: 2 },
    })
  })

  it('reports the 48195 category error instead of faking a score', async () => {
    FakeWebSocket.reply = '48195'
    const outcome = await evaluateWord(
      { refText: 'apple', pcm: new ArrayBuffer(6400) },
      { keys, webSocket: FakeWebSocket as unknown as typeof WebSocket },
    )
    expect(outcome).toEqual({ ok: false, reason: '48195' })
  })

  it('degrades without keys or with too-short audio', async () => {
    await expect(
      evaluateWord({ refText: 'apple', pcm: new ArrayBuffer(6400) }, {}),
    ).resolves.toEqual({ ok: false, reason: 'no-key' })
    await expect(
      evaluateWord(
        { refText: 'apple', pcm: new ArrayBuffer(100) },
        { keys, webSocket: FakeWebSocket as unknown as typeof WebSocket },
      ),
    ).resolves.toEqual({ ok: false, reason: 'invalid-audio' })
  })
})

describe('iFlytek ISE sentence evaluator (课文跟读)', () => {
  it('sends read_sentence with the [content] marker and parses the score', async () => {
    const outcome = await evaluateSentence(
      { refText: 'This is an example of sentence test.', pcm: new ArrayBuffer(6400) },
      { keys, webSocket: FakeWebSocket as unknown as typeof WebSocket },
    )

    expect(outcome).toMatchObject({ ok: true, result: { score: 90 } })
    const socket = FakeWebSocket.instances[0]
    expect(socket.sent[0]).toMatchObject({
      business: {
        category: 'read_sentence',
        text: '\uFEFF[content]\nThis is an example of sentence test.',
      },
    })
  })

  it('refuses sentences outside the official limits without opening a socket', async () => {
    const tooManyWords = new Array(101).fill('word').join(' ')
    const tooLong = 'a'.repeat(32)
    for (const refText of ['', '   ', tooManyWords, tooLong]) {
      await expect(
        evaluateSentence(
          { refText, pcm: new ArrayBuffer(6400) },
          { keys, webSocket: FakeWebSocket as unknown as typeof WebSocket },
        ),
      ).resolves.toEqual({ ok: false, reason: 'invalid-text' })
    }
    expect(FakeWebSocket.instances).toHaveLength(0)
  })
})
