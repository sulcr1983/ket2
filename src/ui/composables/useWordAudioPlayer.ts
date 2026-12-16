/**
 * 单词音频播放器（单例，防止连点叠加）
 *
 * 背景：每个关卡原来各自 `new Audio(url).play()`，连续点“喇叭”会同时播放多份，
 * 听起来像“音频重复/停不下来”。这里统一持有当前 Audio 实例：
 * - 每次播放先停掉上一次；
 * - 同一 URL 点击即从头重播（不是静默忽略）；
 * - 页面卸载时释放，避免离开关卡后还在响。
 *
 * 依据：D-134；spec 12 §4.7/§4.8 发音按钮可重播、失败轻提示。
 */
import { getCurrentInstance, onUnmounted, ref } from 'vue'
import { getWordAudio } from '@/services/audio/word-audio'
import { whenAudioUnlocked } from './useAudioUnlock'

export type AudioPlayStatus = 'idle' | 'playing' | 'failed'

export interface PlayAudioOptions {
  /** 资源缺失时的轻提示；不传则静默 */
  missingHint?: string
  /** 浏览器拒绝播放时的提示 */
  blockedHint?: string
  /** 离线且这个发音还没缓存时的提示 */
  offlineHint?: string
  /** 取音频失败（网络 / 5xx，可重试）时的提示 */
  failedHint?: string
  /** 是否为自动播放；自动播放被用户手势策略拦截时静默登记补播 */
  auto?: boolean
}

function isAutoplayBlocked(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name
  const message = error instanceof Error ? error.message : String(error ?? '')
  return (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    /autoplay|user.{0,20}interact|play\(\) failed/i.test(message)
  )
}

/**
 * 每个页面调用一次，得到独立的播放器实例。
 * 同一实例内任意时刻只有一个 Audio 在播放；跨页面由 onUnmounted 释放。
 */
export function useWordAudioPlayer(db: () => IDBDatabase | undefined) {
  const status = ref<AudioPlayStatus>('idle')
  const hint = ref('')
  let current: HTMLAudioElement | null = null
  let playToken = 0
  let cancelPending: (() => void) | null = null

  function stop(): void {
    cancelPending?.()
    cancelPending = null
    playToken += 1
    if (!current) return
    current.pause()
    current.onended = null
    current.onerror = null
    current = null
  }

  async function play(eid: string, options: PlayAudioOptions = {}): Promise<boolean> {
    const database = db()
    if (!database || !eid) return false

    // 每次点击都先停旧音频，再从头播；Token 防止旧异步结果覆盖新播放状态
    stop()
    const token = playToken
    hint.value = ''
    status.value = 'playing'

    try {
      const res = await getWordAudio(database, eid)
      if (token !== playToken) return false

      /**
       * 只有「已缓存 / 刚取到」才交给 `<audio>`：离线未缓存（`offline`）、本机没有（`missing`）、
       * 取失败（`failed`）在**加载阶段**就判定并给对应提示——这些状态仍带 `url`，
       * 交给 `<audio>` 会退化成 `onerror` 的通用提示，分不清是没缓存、404 还是解码失败。
       */
      if (res.status !== 'cached' && res.status !== 'fetched') {
        status.value = 'failed'
        hint.value =
          res.status === 'offline'
            ? (options.offlineHint ?? '现在离线，这个词的发音还没缓存。')
            : res.status === 'missing'
              ? (options.missingHint ?? '这个词暂时没有发音。')
              : (options.failedHint ?? '发音暂时放不出来，点喇叭再试一次。')
        return false
      }

      const url = res.url ?? URL.createObjectURL(res.blob!)
      const audio = new Audio(url)
      current = audio
      audio.onended = () => {
        if (current === audio) {
          current = null
          status.value = 'idle'
        }
      }
      audio.onerror = () => {
        if (current === audio) {
          current = null
          status.value = 'failed'
        }
      }
      await audio.play()
      return true
    } catch (error) {
      if (token !== playToken) return false
      if (options.auto && isAutoplayBlocked(error)) {
        // D-139：首次自动播放被浏览器策略拦截时静默等待首个用户手势补播，不弹错误提示
        status.value = 'idle'
        cancelPending = whenAudioUnlocked(`auto-audio:${eid}:${token}`, () => {
          cancelPending = null
          void play(eid, { ...options, auto: false })
        })
        return false
      }
      status.value = 'failed'
      hint.value = options.blockedHint ?? '发音暂时放不出来，点喇叭再试一次。'
      return false
    }
  }

  if (getCurrentInstance()) onUnmounted(stop)

  return { status, hint, play, stop }
}
