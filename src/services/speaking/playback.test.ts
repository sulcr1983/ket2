import { describe, expect, it } from 'vitest'
import { createSpeakingPlayback } from './playback'

describe('speaking playback', () => {
  it('wraps PCM in a WAV blob and revokes the URL exactly once (AC-S04)', () => {
    const created: Blob[] = []
    const revoked: string[] = []
    const playback = createSpeakingPlayback(new ArrayBuffer(8), {
      createObjectURL: (blob) => {
        created.push(blob)
        return 'blob:fake'
      },
      revokeObjectURL: (url) => revoked.push(url),
    })

    expect(playback.url).toBe('blob:fake')
    expect(created).toHaveLength(1)
    expect(created[0]?.type).toBe('audio/wav')
    // 44 字节 RIFF/WAVE 头 + 原始 PCM
    expect(created[0]?.size).toBe(52)

    playback.release()
    playback.release()
    expect(revoked).toEqual(['blob:fake'])
  })
})
