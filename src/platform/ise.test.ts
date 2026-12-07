import { afterEach, describe, expect, it } from 'vitest'
import { evaluateWord } from './ise'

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
