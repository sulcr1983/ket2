/**
 * 音频解锁（D-139）
 *
 * 浏览器会在用户首次手势前拦截 Audio.play()。首次进入背单词时自动发音失败、
 * 后面的词正常，就是这个原因。这里用成熟 PWA 的常见做法：
 * 1. 应用启动后注册一次性 pointerdown/touchstart/keydown；
 * 2. 首个用户手势里播放一段极短静音音频，解锁音频策略；
 * 3. 已登记的待播放回调在手势上下文中同步执行，保证补播有效。
 */
let unlocked = false
let installed = false
const pending = new Map<string, () => void>()
let activeListeners: Array<[string, EventListener]> = []

const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='

function cleanup(listeners: Array<[string, EventListener]>): void {
  if (typeof window === 'undefined') return
  for (const [type, handler] of listeners) {
    window.removeEventListener(type, handler, true)
  }
}

function playSilentAudio(): void {
  try {
    const audio = new Audio(SILENT_WAV)
    void audio.play().catch(() => {
      // 解锁音频失败不能阻断任何用户操作
    })
  } catch {
    // 不支持 Audio 时静默降级
  }
}

function markUnlocked(): void {
  if (unlocked) return
  unlocked = true
  installed = false
  cleanup(activeListeners)
  activeListeners = []
  playSilentAudio()
  const tasks = [...pending.values()]
  pending.clear()
  for (const task of tasks) {
    try {
      task()
    } catch {
      // 单个补播失败不影响其它任务
    }
  }
}

/** 应用启动时调用；只在首个真实用户手势上解锁一次 */
export function unlockAudioOnFirstGesture(): void {
  if (unlocked || installed || typeof window === 'undefined') return
  installed = true
  activeListeners = []
  const handler: EventListener = () => markUnlocked()
  for (const type of ['pointerdown', 'touchstart', 'keydown']) {
    window.addEventListener(type, handler, true)
    activeListeners.push([type, handler])
  }
}

export function isAudioUnlocked(): boolean {
  return unlocked
}

/**
 * 自动播放被拦截时登记补播；已解锁则立即执行。
 * 用 key 去重，并返回取消函数，避免换词后还补播旧词。
 */
export function whenAudioUnlocked(key: string, task: () => void): () => void {
  if (typeof task !== 'function') return () => undefined
  if (unlocked) {
    task()
    return () => undefined
  }
  pending.set(key, task)
  return () => {
    if (pending.get(key) === task) pending.delete(key)
  }
}

/** 仅用于测试隔离 */
export function resetAudioUnlockForTest(): void {
  cleanup(activeListeners)
  activeListeners = []
  pending.clear()
  unlocked = false
  installed = false
}

/** 仅用于测试：不依赖真实窗口事件地触发解锁流程 */
export function unlockAudioForTest(): void {
  markUnlocked()
}
