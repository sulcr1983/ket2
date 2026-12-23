import { ref } from 'vue'
import { applyAppUpdate, checkForUpdate, type UpdateCheckResult } from '@/shell/pwa'
import { getAppInfo } from '@/services/system/app-info'
import { showUpdateNotice } from '@/ui/composables/updateNotice'

/**
 * 共享的更新检查入口（D-258）：设置页与更新记录页共用。
 * 负责「正在检查 → 发现新版本 / 已是最新 / 后台检查 / 离线 / 失败」浮层提示与自动刷新，
 * 不向用户提供「立即更新 / 稍后」按钮（D-103）。
 */
const checking = ref(false)

export function useUpdateCheck() {
  return { checking }
}

export async function runUpdateCheck(): Promise<UpdateCheckResult | undefined> {
  if (checking.value) return undefined
  checking.value = true
  showUpdateNotice('checking', '正在检查更新', '通常几秒内完成', { persist: true })
  try {
    const result = await checkForUpdate(true, {
      onFound: () => {
        showUpdateNotice('found', '发现新版本', '正在下载更新，完成后自动刷新', { persist: true })
      },
    })
    if (result === 'updated') {
      showUpdateNotice('found', '发现新版本', '正在为你更新，不需要操作', { persist: true })
      await applyAppUpdate()
    } else if (result === 'latest') {
      showUpdateNotice('latest', '已是最新版本', `当前 v${getAppInfo().version ?? '0.0.0'}`)
    } else if (result === 'downloading') {
      showUpdateNotice('found', '发现新版本', '正在下载更新，完成后自动刷新', { durationMs: 5000 })
    } else if (result === 'pending') {
      showUpdateNotice('checking', '正在后台检查', '如果有新版本会自动更新', { durationMs: 3200 })
    } else if (result === 'offline') {
      showUpdateNotice('offline', '当前离线', '联网后再检查就好')
    } else {
      showUpdateNotice('error', '检查失败', '稍后再试一次就好')
    }
    return result
  } catch {
    showUpdateNotice('error', '更新失败', '稍后再试一次就好')
    return undefined
  } finally {
    checking.value = false
  }
}
