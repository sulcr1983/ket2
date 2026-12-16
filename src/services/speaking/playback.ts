import { pcm16kToWavBlob } from '@/platform/recorder'

export interface SpeakingPlayback {
  /** 交给 `<audio src>` 的 Blob URL（只在结果页内存里存在）。 */
  url: string
  /** 离开结果页时调用：吊销 Blob URL，原始录音随之删除；可重复调用。 */
  release(): void
}

export interface SpeakingPlaybackDeps {
  createObjectURL?: (blob: Blob) => string
  revokeObjectURL?: (url: string) => void
}

/**
 * 结果页回听（docs/spec/03 §5）：PCM → WAV Blob → Blob URL，只在内存里；
 * `release()` 吊销 URL 即删除录音，**不写 IDB、不进备份 / 同步 / 日志**。
 */
export function createSpeakingPlayback(
  pcm: ArrayBuffer,
  deps: SpeakingPlaybackDeps = {},
): SpeakingPlayback {
  const create = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob))
  const revoke = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url))
  const url = create(pcm16kToWavBlob(pcm))
  let released = false
  return {
    url,
    release() {
      if (released) return
      released = true
      revoke(url)
    },
  }
}
