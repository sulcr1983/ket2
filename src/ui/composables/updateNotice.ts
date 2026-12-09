import { ref } from 'vue'

export type UpdateNoticeKind =
  | 'checking'
  | 'latest'
  | 'found'
  | 'updating'
  | 'offline'
  | 'error'

export interface UpdateNotice {
  kind: UpdateNoticeKind
  title: string
  text: string
  /** checking/updating 为持续态；其余默认 2.6s 自动收起 */
  persist?: boolean
}

const notice = ref<UpdateNotice | null>(null)
let timer: number | undefined

export function useUpdateNotice() {
  return { notice }
}

export function hideUpdateNotice(): void {
  window.clearTimeout(timer)
  timer = undefined
  notice.value = null
}

/** 全站统一更新提示：不阻塞操作，不含按钮；自动更新由壳负责。 */
export function showUpdateNotice(
  kind: UpdateNoticeKind,
  title: string,
  text: string,
  options: { persist?: boolean; durationMs?: number } = {},
): void {
  window.clearTimeout(timer)
  const persist = options.persist ?? (kind === 'checking' || kind === 'updating')
  notice.value = { kind, title, text, persist }
  if (!persist) {
    timer = window.setTimeout(() => {
      notice.value = null
      timer = undefined
    }, options.durationMs ?? 2600)
  }
}
