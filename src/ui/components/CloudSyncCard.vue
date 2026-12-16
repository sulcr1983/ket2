<script setup lang="ts">
/**
 * 云同步（T-104b / D-207 / spec 08 §3.2、§5、§6）。
 *
 * - 未绑定：创建家庭空间（首台设备）或用另一台设备生成的绑定码加入。
 * - 已绑定：立即同步、生成/作废绑定码、设备列表与撤销、云端备份与恢复、退出同步、删除云端数据。
 * - 文案口径（D-074 / AC-Y09）：普通云端存储，不是端到端加密。
 * - 样式全部来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref } from 'vue'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import { getCloudStatus, syncWithCloud, type CloudStatus } from '@/services/sync/cloud'
import {
  bindFamily,
  clearSyncBinding,
  createFamily,
  defaultDeviceName,
  deleteCloudData,
  fetchFamilyInfo,
  getSyncBinding,
  regenerateBindCode,
  revokeDevice,
  saveSyncBinding,
  type FamilyDevice,
  type FamilyInfo,
} from '@/services/sync/family'
import {
  fetchCloudBackupIndex,
  restoreCloudBackup,
  uploadCloudBackup,
  type CloudBackupIndex,
} from '@/services/sync/cloud-backup'
import { clearSyncConflicts, getSyncReport } from '@/services/sync/queue'
import type { SyncConflict } from '@/core/sync-merge'

const emit = defineEmits<{ restored: [] }>()

const app = useApp()

const status = ref<CloudStatus>()
const info = ref<FamilyInfo>()
const cloudBackup = ref<CloudBackupIndex | null>(null)
const conflicts = ref<SyncConflict[]>([])
const deviceName = ref(defaultDeviceName())
const bindCodeInput = ref('')
const bindCode = ref<{ code: string; expiresAt: number }>()
const busy = ref(false)
const message = ref('')
const error = ref('')

const revokeTarget = ref<FamilyDevice>()
const restoreOpen = ref(false)
const restoreWhich = ref<'latest' | 'prev'>('latest')
const restoreMode = ref<'merge' | 'replace'>('merge')
const deleteOpen = ref(false)
const deleteConfirm = ref('')
const reportOpen = ref(false)

const revokeOpen = computed({
  get: () => Boolean(revokeTarget.value),
  set: (value: boolean) => {
    if (!value) revokeTarget.value = undefined
  },
})

function when(ts: number | undefined): string {
  if (!ts) return '还没有'
  return new Date(ts).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const statusLine = computed(() => {
  const current = status.value
  if (!current) return ''
  const last = Math.max(current.lastPushAt ?? 0, current.lastPullAt ?? 0)
  return last ? `上次同步：${when(last)}` : '还没有同步过，点「立即同步」开始。'
})

const backupLine = computed(() => {
  const current = status.value
  if (!current) return ''
  return current.backup.lastAt ? `上次备份：${when(current.backup.lastAt)}` : '还没有备份，同步成功后会自动备份。'
})

function notice(text: string): void {
  message.value = text
  error.value = ''
}

function fail(e: unknown, fallback = '同步没成功，稍后再试。'): void {
  error.value = userText(e, fallback)
  message.value = ''
}

async function run(action: () => Promise<void>): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    await action()
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

async function refresh(): Promise<void> {
  const db = app.db.value
  if (!db) return
  status.value = await getCloudStatus(db)
  conflicts.value = (await getSyncReport(db)).conflicts
  if (!status.value.bound) {
    info.value = undefined
    cloudBackup.value = null
    return
  }
  const binding = await getSyncBinding(db)
  if (!binding) return
  try {
    info.value = await fetchFamilyInfo(binding.deviceToken)
    cloudBackup.value = await fetchCloudBackupIndex(binding.deviceToken)
    // 绑定码已被用掉或已作废：不再显示。
    if (info.value && !info.value.bind) bindCode.value = undefined
  } catch (e) {
    // 令牌失效（被撤销 / 云端已删）：保留本机数据，提示重新绑定或退出同步。
    info.value = undefined
    cloudBackup.value = null
    fail(e)
  }
}

async function create(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    if (!db) return
    const family = await createFamily(deviceName.value)
    await saveSyncBinding(db, {
      familyId: family.familyId,
      deviceId: family.deviceId,
      deviceToken: family.deviceToken,
      deviceName: deviceName.value.trim() || defaultDeviceName(),
      boundAt: Date.now(),
    })
    bindCode.value = { code: family.bindCode, expiresAt: family.bindCodeExpiresAt }
    notice('家庭空间已创建。在另一台设备上输入这个绑定码就能加入。')
    await refresh()
  })
}

async function join(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    if (!db) return
    const joined = await bindFamily(bindCodeInput.value, deviceName.value)
    await saveSyncBinding(db, {
      familyId: joined.familyId,
      deviceId: joined.deviceId,
      deviceToken: joined.deviceToken,
      deviceName: deviceName.value.trim() || defaultDeviceName(),
      boundAt: Date.now(),
    })
    bindCodeInput.value = ''
    notice('已加入家庭空间，正在把云端记录合并到本机。')
    await refresh()
    await sync()
  })
}

async function sync(): Promise<void> {
  const db = app.db.value
  if (!db) return
  const result = await syncWithCloud(db)
  if (result.authFailed) {
    fail(new Error('sync unauthorized'))
    return
  }
  if (!result.ok) {
    error.value = `${userText(new Error(result.error ?? ''), '同步没成功。')}本机学习记录不受影响，稍后自动重试。`
    message.value = ''
    return
  }
  notice(
    result.pushed || result.pulled
      ? `同步完成：上传 ${result.pushed} 条，合并 ${result.pulled} 条。`
      : '已是最新，没有需要同步的记录。',
  )
}

async function syncNow(): Promise<void> {
  await run(async () => {
    await sync()
    await refresh()
  })
}

async function backupNow(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    if (!db || !binding) return
    await uploadCloudBackup(db, binding.deviceToken, { force: true })
    notice('云端备份已更新（保留最新两份）。')
    await refresh()
  })
}

async function makeBindCode(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    if (!binding) return
    const next = await regenerateBindCode(binding.deviceToken)
    if (next.bindCode) bindCode.value = { code: next.bindCode, expiresAt: next.bindCodeExpiresAt ?? 0 }
    notice('绑定码已生成，24 小时内有效，只能用一次。')
    await refresh()
  })
}

async function clearBindCode(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    if (!binding) return
    await regenerateBindCode(binding.deviceToken, { clear: true })
    bindCode.value = undefined
    notice('绑定码已作废。')
    await refresh()
  })
}

async function confirmRevoke(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    const target = revokeTarget.value
    if (!binding || !target) return
    await revokeDevice(binding.deviceToken, target.id)
    revokeTarget.value = undefined
    notice(`已撤销「${target.name}」。它的本机学习记录保留，但不再同步。`)
    await refresh()
  })
}

async function openRestore(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    if (!binding) return
    cloudBackup.value = await fetchCloudBackupIndex(binding.deviceToken)
    if (!cloudBackup.value) {
      fail(new Error('sync http 404: no-backup'))
      return
    }
    restoreWhich.value = 'latest'
    restoreMode.value = 'merge'
    restoreOpen.value = true
  })
}

async function confirmRestore(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    if (!db || !binding) return
    const restored = await restoreCloudBackup(db, binding.deviceToken, restoreWhich.value, {
      mode: restoreMode.value,
    })
    restoreOpen.value = false
    notice(
      `${restored.result.mode === 'replace' ? '已完整替换' : '已合并'}：卡 ${restored.result.cards} · 复习 ${restored.result.reviews} · 事件 ${restored.result.events}；恢复前已在本机留快照。`,
    )
    emit('restored')
    await refresh()
  })
}

async function leave(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    if (!db) return
    await clearSyncBinding(db)
    bindCode.value = undefined
    notice('这台设备已退出同步，本机学习记录都还在。')
    await refresh()
  })
}

async function confirmDelete(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    const binding = db ? await getSyncBinding(db) : null
    if (!db || !binding) return
    if (deleteConfirm.value.trim() !== binding.familyId) {
      fail(new Error('sync http 400: confirm-mismatch'))
      return
    }
    await deleteCloudData(binding.deviceToken, binding.familyId)
    await clearSyncBinding(db)
    deleteConfirm.value = ''
    deleteOpen.value = false
    bindCode.value = undefined
    notice('云端数据已删除，所有设备都会停止同步；本机学习记录保留。')
    await refresh()
  })
}

async function clearReport(): Promise<void> {
  await run(async () => {
    const db = app.db.value
    if (!db) return
    await clearSyncConflicts(db)
    reportOpen.value = false
    notice('差异记录已清空。')
    await refresh()
  })
}

onMounted(() => {
  void run(refresh)
})
</script>

<template>
  <section class="card">
    <div class="row row--between">
      <span class="card__title">云同步</span>
      <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="run(refresh)">
        刷新
      </button>
    </div>
    <p class="meta">
      两台设备交替学习时，用云同步把学习记录带到一起。数据保存在我们自己的云端空间里，不是端到端加密。
    </p>

    <!-- 未绑定 -->
    <template v-if="!status?.bound">
      <label class="field">
        <span class="field__label">这台设备的名字</span>
        <input
          v-model="deviceName"
          class="input--line"
          type="text"
          maxlength="40"
          placeholder="例如：平板"
        />
      </label>
      <div class="row row--wrap">
        <!-- D-125：整页只留一个主焦点（「我的」页的主按钮在备份卡），本卡用次级按钮。 -->
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="create">
          创建家庭空间
        </button>
      </div>
      <label class="field">
        <span class="field__label">已有家庭空间？输入另一台设备生成的绑定码</span>
        <input
          v-model="bindCodeInput"
          class="input--line"
          type="text"
          maxlength="12"
          placeholder="XXXX-XXXX"
          autocapitalize="characters"
        />
      </label>
      <div class="row row--wrap">
        <button
          class="btn btn--secondary btn--sm"
          type="button"
          :disabled="busy || !bindCodeInput.trim()"
          @click="join"
        >
          用绑定码加入
        </button>
      </div>
    </template>

    <!-- 已绑定 -->
    <template v-else>
      <p class="meta">已连接：{{ status.deviceName }}</p>
      <p class="meta">{{ statusLine }}</p>
      <div v-if="status.pending" class="banner banner--warn" role="status">
        <UIcon name="i-ph-warning-circle-fill" />
        <span>还有 {{ status.pending }} 条记录没同步上去，网络恢复后自动继续。</span>
      </div>
      <div v-if="status.conflicts" class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>有 {{ status.conflicts }} 处差异需要你确认，学习记录没有丢。</span>
      </div>
      <div v-if="status.backup.lastError" class="banner banner--warn" role="status">
        <UIcon name="i-ph-warning-circle-fill" />
        <span>上次云端备份没成功，点「立即备份」重试。</span>
      </div>
      <div class="row row--wrap">
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="syncNow">
          {{ busy ? '正在处理…' : '立即同步' }}
        </button>
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="backupNow">
          立即备份
        </button>
        <button
          v-if="status.conflicts"
          class="btn btn--secondary btn--sm"
          type="button"
          :disabled="busy"
          @click="reportOpen = true"
        >
          查看差异
        </button>
      </div>

      <p class="meta">绑定另一台设备</p>
      <div v-if="bindCode" class="banner banner--ok" role="status">
        <UIcon name="i-ph-check-circle-fill" />
        <span>绑定码 {{ bindCode.code }} · 24 小时内有效，只能用一次</span>
      </div>
      <div class="row row--wrap">
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="makeBindCode">
          生成绑定码
        </button>
        <button
          v-if="bindCode"
          class="btn btn--secondary btn--sm"
          type="button"
          :disabled="busy"
          @click="clearBindCode"
        >
          作废绑定码
        </button>
      </div>

      <p class="meta">已绑定的设备</p>
      <div v-for="device in info?.devices ?? []" :key="device.id" class="row row--between">
        <span>
          <span>{{ device.name }}</span>
          <span class="meta">
            {{ device.current ? ' · 本机' : device.revokedAt ? ' · 已撤销' : ` · 最近同步 ${when(device.lastSeenAt)}` }}
          </span>
        </span>
        <button
          v-if="!device.current && !device.revokedAt"
          class="btn btn--secondary btn--sm"
          type="button"
          :disabled="busy"
          @click="revokeTarget = device"
        >
          撤销
        </button>
      </div>
      <p v-if="info && !info.devices.length" class="meta">还没有设备信息。</p>

      <p class="meta">云端备份：{{ backupLine }}</p>
      <div class="row row--wrap">
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="openRestore">
          从云端恢复
        </button>
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="leave">
          退出同步（仅本机）
        </button>
        <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="deleteOpen = true">
          删除云端数据
        </button>
      </div>
    </template>

    <div v-if="message" class="banner banner--ok" role="status">{{ message }}</div>
    <div v-if="error" class="banner banner--error" role="alert">{{ error }}</div>
  </section>

  <SheetShell v-model:open="revokeOpen" title="撤销设备">
    <p class="card__title">撤销「{{ revokeTarget?.name }}」</p>
    <p class="meta">
      撤销后这台设备立即停止同步，它本机的学习记录保留、不会被远程清空。需要时可以重新用绑定码加入。
    </p>
    <div class="row">
      <button class="btn btn--primary btn--sm" type="button" :disabled="busy" @click="confirmRevoke">
        确认撤销
      </button>
      <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="revokeOpen = false">
        取消
      </button>
    </div>
  </SheetShell>

  <SheetShell v-model:open="restoreOpen" title="从云端恢复">
    <p class="card__title">从云端备份恢复</p>
    <p class="meta">
      最新备份：{{ when(cloudBackup?.latest.at) }}（{{ cloudBackup?.latest.bytes ?? 0 }} 字节）；上一份：{{
        when(cloudBackup?.prev?.at)
      }}。恢复前会自动在本机留一份快照。
    </p>
    <div class="row row--wrap">
      <button
        type="button"
        class="chip chip--outline"
        :class="{ 'is-on': restoreWhich === 'latest' }"
        @click="restoreWhich = 'latest'"
      >
        最新
      </button>
      <button
        type="button"
        class="chip chip--outline"
        :class="{ 'is-on': restoreWhich === 'prev' }"
        :disabled="!cloudBackup?.prev"
        @click="restoreWhich = 'prev'"
      >
        上一份
      </button>
    </div>
    <div class="row row--wrap">
      <button
        type="button"
        class="chip chip--outline"
        :class="{ 'is-on': restoreMode === 'merge' }"
        @click="restoreMode = 'merge'"
      >
        合并（推荐）
      </button>
      <button
        type="button"
        class="chip chip--outline"
        :class="{ 'is-on': restoreMode === 'replace' }"
        @click="restoreMode = 'replace'"
      >
        完整替换
      </button>
    </div>
    <p v-if="restoreMode === 'replace'" class="meta">
      完整替换会用备份覆盖本机当前学习记录（恢复前仍会留快照）。
    </p>
    <div class="row">
      <button class="btn btn--primary btn--sm" type="button" :disabled="busy" @click="confirmRestore">
        {{ restoreMode === 'replace' ? '确认完整替换' : '确认合并恢复' }}
      </button>
      <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="restoreOpen = false">
        取消
      </button>
    </div>
  </SheetShell>

  <SheetShell v-model:open="deleteOpen" title="删除云端数据">
    <p class="card__title">删除云端数据</p>
    <p class="meta">
      会删除云端所有同步记录和备份，所有设备都会停止同步；本机学习记录保留。这一步不能撤销。
    </p>
    <label class="field">
      <span class="field__label">输入家庭编号确认：{{ status?.familyId }}</span>
      <input
        v-model="deleteConfirm"
        class="input--line"
        type="text"
        placeholder="家庭编号"
        autocapitalize="none"
      />
    </label>
    <div class="row">
      <button class="btn btn--primary btn--sm" type="button" :disabled="busy" @click="confirmDelete">
        确认删除
      </button>
      <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="deleteOpen = false">
        取消
      </button>
    </div>
  </SheetShell>

  <SheetShell v-model:open="reportOpen" title="同步差异">
    <p class="card__title">需要确认的差异</p>
    <p class="meta">学习记录按规则自动合并；设置与词库这类不自动合并的内容只在这里报告，不会悄悄覆盖。</p>
    <div v-for="(conflict, index) in conflicts.slice(0, 20)" :key="`${conflict.kind}:${conflict.id}:${index}`" class="row row--between">
      <span class="meta">{{ conflict.kind }} · {{ conflict.id }}</span>
      <span class="meta">{{ conflict.reason }}</span>
    </div>
    <div class="row">
      <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="clearReport">
        知道了，清空
      </button>
      <button class="btn btn--secondary btn--sm" type="button" :disabled="busy" @click="reportOpen = false">
        关闭
      </button>
    </div>
  </SheetShell>
</template>
