<script setup lang="ts">
/**
 * 我的 / 设置（原型 jade-v3.html `data-screen="me"` / spec 12 §4.16 / 契约 §9.1）
 *
 * 结构**直接采用原型**（hero--settings / content--float content--split /
 * card--tint 学习目标 / card list list__item / 版本卡），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * - 学习设置：每日新词额度、复习上限（预设 chips + 手动填写任意正整数，不设上限，D-206）
 * - 存储：占用 / 检查本机数据 / 长期保留（原“持久化”）
 * - 备份：导出 / 导入（校验后二次确认，导入前由服务层自动快照）
 * - 入口：词库商店 / 词汇表 / 错题本；版本信息
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import {
  QUOTA_OPTIONS,
  REV_OPTIONS,
  parsePositiveCount,
  parseRevLimitInput,
} from '@/ui/composables/learningOptions'
import { applyFontSize } from '@/ui/composables/useFontSize'
import { showUpdateNotice } from '@/ui/composables/updateNotice'
import SheetShell from '@/ui/components/SheetShell.vue'
import CloudSyncCard from '@/ui/components/CloudSyncCard.vue'
import { checkForUpdate, applyAppUpdate } from '@/shell/pwa'
import { APP_CHANGELOG } from '@/shell/changelog'
import { getLearningSettings, updateLearningSettings, type LearningSettings } from '@/services/settings'
import { getStorageInfo, requestPersistentStorage, type StorageInfo } from '@/services/system/storage'
import { readStorageStatus } from '@/services/system/status'
import { getAppInfo } from '@/services/system/app-info'
import {
  backupFileName,
  exportBackup,
  getLastBackupAt,
  importBackup,
  markBackupExported,
  parseBackupJson,
  serializeBackup,
  BackupVersionError,
  type BackupDocument,
} from '@/services/backup'
import { userText } from '@/ui/composables/errorText'
import { listVocabulary, listWrongBook } from '@/services/learning/library'
import { buildAnkiCsv } from '@/services/anki-csv'

const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const loading = ref(true)
const settings = ref<LearningSettings>()
const storage = ref<StorageInfo>()
const checkOk = ref<boolean | null>(null)
const checkDetail = ref('')
const message = ref('')
/** D-217：保存反馈区分成功 / 失败语义（banner--ok + status / banner--error + alert） */
const messageTone = ref<'ok' | 'error'>('ok')
let messageTimer: ReturnType<typeof setTimeout> | undefined
const busy = ref(false)

function showMessage(text: string, tone: 'ok' | 'error' = 'ok', duration = 1500): void {
  message.value = text
  messageTone.value = tone
  if (messageTimer) clearTimeout(messageTimer)
  if (tone === 'ok') {
    messageTimer = setTimeout(() => (message.value = ''), duration)
  }
}

const importInput = ref<HTMLInputElement | null>(null)
// shallowRef：备份文档是纯数据，深层 ref 会把它包成 Proxy，
// IDBObjectStore.put 无法结构化克隆 Proxy（实测导入报 "could not be cloned"）。
const pendingImport = shallowRef<{ document: BackupDocument; fileName: string } | null>(null)
const importMode = ref<'merge' | 'replace'>('merge')
const importing = ref(false)
const importError = ref('')
const importSummary = ref('')

const version = computed(() => getAppInfo().version ?? '0.0.0')

const checking = ref(false)
const logsOpen = ref(false)
const cloudOpen = ref(false)
const persisting = ref(false)
const storageNote = ref('')
const storageNoteTone = ref<'ok' | 'warn'>('ok')
/** D-170：备份提醒——只记录最近导出时间，不自动导出、不上传。 */
const lastBackupAt = ref<number | null>(null)
/** 按本地自然日计算，和统计/日历口径一致；页面加载时算一次即可。 */
function localDayDiff(from: number, to: number): number {
  const a = new Date(from)
  const b = new Date(to)
  a.setHours(0, 0, 0, 0)
  b.setHours(0, 0, 0, 0)
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000))
}
const backupDays = computed(() =>
  lastBackupAt.value === null ? null : localDayDiff(lastBackupAt.value, Date.now()),
)
const backupHint = computed(() => {
  const days = backupDays.value
  if (days === null) return '还没有导出过备份。建议每周导出一份，换设备或清理缓存时用。'
  if (days <= 0) return '今天已导出备份。'
  return `上次导出：${days} 天前。`
})
const backupStale = computed(() => backupDays.value === null || backupDays.value >= 7)
const latestLog = computed(() => APP_CHANGELOG[0])
const historyLogs = computed(() => APP_CHANGELOG.slice(1))

/** 设置页「检查更新」（spec 10 §4.3）：检查后自动更新，不再让用户点“立即更新” */
async function checkUpdate(): Promise<void> {
  if (checking.value) return
  checking.value = true
  showUpdateNotice('checking', '正在检查更新', '通常几秒内完成', { persist: true })
  try {
    const result = await checkForUpdate(true)
    if (result === 'updated') {
      showUpdateNotice('found', '发现新版本', '正在为你更新，不需要操作', { persist: true })
      await applyAppUpdate()
    } else if (result === 'latest') {
      showUpdateNotice('latest', '已是最新版本', `当前 v${version.value}`)
    } else if (result === 'pending') {
      showUpdateNotice('checking', '正在后台检查', '如果有新版本会自动更新', { durationMs: 3200 })
    } else if (result === 'offline') {
      showUpdateNotice('offline', '当前离线', '联网后再检查就好')
    } else {
      showUpdateNotice('error', '检查失败', '稍后再试一次就好')
    }
  } catch {
    showUpdateNotice('error', '更新失败', '稍后再试一次就好')
  } finally {
    checking.value = false
  }
}

/** 空间大小：超过 1 GB 用 GB 显示，避免家长读到「6144.0 MB」这种数字 */
function fmtSpace(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(1)} MB`
}

const storageLine = computed(() => {
  const s = storage.value
  if (!s) return '读取中…'
  if (!s.supported) return '这个浏览器查不到存储空间'
  const used = typeof s.usage === 'number' ? fmtSpace(s.usage / 1048576) : '未知'
  const free = typeof s.free === 'number' ? fmtSpace(s.free / 1048576) : '未知'
  const kept =
    s.persisted === true ? '长期保留已开启' : s.persisted === false ? '还没开启长期保留' : '长期保留状态未知'
  return `已用 ${used} / 可用 ${free} · ${kept}`
})

async function load() {
  loading.value = true
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const [s, info, backupAt] = await Promise.all([
      getLearningSettings(db),
      getStorageInfo(),
      getLastBackupAt(db).catch(() => null),
    ])
    settings.value = s
    storage.value = info
    lastBackupAt.value = backupAt
    applyFontSize(s.fontSize)
  } finally {
    loading.value = false
  }
}

async function patch(p: Partial<LearningSettings>) {
  const db = app.db.value
  if (!db || busy.value) return
  busy.value = true
  try {
    settings.value = await updateLearningSettings(db, p)
    showMessage('已保存')
  } catch (e) {
    showMessage(userText(e, '保存失败'), 'error')
  } finally {
    busy.value = false
  }
}

/** D-206：额度不设最高值，可手动填写任意正整数；失焦或回车提交。 */
async function commitQuota(event: Event) {
  const input = event.target as HTMLInputElement
  const value = parsePositiveCount(input.value)
  if (value === null) {
    showMessage(userText(new Error('wordPerDay must be a positive integer'), '保存失败'), 'error')
    input.value = String(settings.value?.wordPerDay ?? '')
    return
  }
  if (value !== settings.value?.wordPerDay) await patch({ wordPerDay: value })
}

/** D-206：复习上限同样可手动填写；留空 = 不限。 */
async function commitRevLimit(event: Event) {
  const input = event.target as HTMLInputElement
  const value = parseRevLimitInput(input.value)
  if (value === undefined) {
    showMessage(userText(new Error('revLimit must be a positive integer or null'), '保存失败'), 'error')
    input.value = settings.value?.revLimit == null ? '' : String(settings.value.revLimit)
    return
  }
  if (value !== (settings.value?.revLimit ?? null)) await patch({ revLimit: value })
}

async function checkStorage() {
  const r = await readStorageStatus()
  checkOk.value = r.ok
  checkDetail.value = r.error ?? `本机共 ${r.cards} 张学习卡`
  storage.value = await getStorageInfo()
}

async function persist() {
  if (persisting.value) return
  persisting.value = true
  storageNote.value = ''
  try {
    const granted = await requestPersistentStorage()
    storage.value = await getStorageInfo()
    const persisted = storage.value.persisted === true
    storageNoteTone.value = persisted ? 'ok' : 'warn'
    storageNote.value = persisted
      ? '长期保留已开启：系统清理缓存时更不容易删掉本机学习记录。'
      : granted
        ? '浏览器接受了申请，但还没正式生效；可以先把应用安装到主屏幕再试。'
        : '浏览器没有同意开启长期保留；可以把应用安装到主屏幕，或在浏览器站点设置里允许保存数据。'
  } finally {
    persisting.value = false
  }
}

async function doExport() {
  const db = app.db.value
  if (!db) return
  const doc = await exportBackup(db)
  const text = serializeBackup(doc)
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = backupFileName()
  a.click()
  URL.revokeObjectURL(url)
  await markBackupExported(db).catch(() => undefined)
  lastBackupAt.value = Date.now()
  showMessage('备份已导出', 'ok', 2000)
}

/** D-250：Anki CSV 导出——当前词库 / 错词本（只导词形·音标·释义·例句，不含 FSRS）。 */
async function doExportAnkiCsv(kind: 'words' | 'wrong'): Promise<void> {
  const db = app.db.value
  if (!db) return
  try {
    const items = kind === 'wrong' ? await listWrongBook(db) : await listVocabulary(db)
    if (items.length === 0) {
      showMessage(kind === 'wrong' ? '错词本还是空的。' : '当前词库还没有词。', 'error', 2000)
      return
    }
    const blob = new Blob([buildAnkiCsv(items)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = kind === 'wrong' ? 'ket2-wrong-words-anki.csv' : 'ket2-words-anki.csv'
    a.click()
    URL.revokeObjectURL(url)
    showMessage(`已导出 ${items.length} 个词的 CSV`, 'ok', 2000)
  } catch (e) {
    showMessage(`导出 CSV 失败：${userText(e)}`, 'error', 2000)
  }
}

function back(): void {
  // 有应用内历史就回真实来路（横屏从侧栏进入时不会被强行送回首页）
  backNav.back({ name: 'home' })
}

function openImportPicker(): void {
  importError.value = ''
  importSummary.value = ''
  importInput.value?.click()
}

async function onImportFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  importError.value = ''
  importSummary.value = ''
  pendingImport.value = null
  try {
    const document = parseBackupJson(await file.text())
    pendingImport.value = { document, fileName: file.name }
    importMode.value = 'merge'
  } catch (e) {
    importError.value = importErrorText(e)
  }
}

function cancelImport(): void {
  pendingImport.value = null
  importMode.value = 'merge'
}

async function confirmImport(): Promise<void> {
  const db = app.db.value
  const pending = pendingImport.value
  if (!db || !pending || importing.value) return
  importing.value = true
  importError.value = ''
  importSummary.value = ''
  try {
    const result = await importBackup(db, pending.document, { mode: importMode.value })
    importSummary.value = `${result.mode === 'replace' ? '已完整替换' : '已合并'}：卡 ${result.cards} · 复习 ${result.reviews} · 事件 ${result.events} · 设置 ${result.settings}；导入前快照 ${result.snapshotKey}`
    pendingImport.value = null
    await load()
    await app.reloadCurrent()
  } catch (e) {
    importError.value = importErrorText(e)
  } finally {
    importing.value = false
  }
}

function importErrorText(error: unknown): string {
  if (error instanceof BackupVersionError) return '备份来自更新版本的应用，请先升级再导入'
  const text = error instanceof Error ? error.message : String(error)
  if (text === 'invalid backup json') return '文件不是有效的 JSON'
  if (text === 'unsupported backup format') return '不是小S英语的备份文件'
  if (text.startsWith('invalid backup section')) return '备份文件缺少必要数据，已拒绝导入'
  return userText(error, '备份文件已损坏，导入已取消')
}

/** 云端恢复会改写本机数据：重新读设置与当前词库。 */
async function onCloudRestored(): Promise<void> {
  await load()
  await app.reloadCurrent()
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--settings">
      <div class="topbar">
        <button class="iconbtn" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">我的</div>
      </div>
    </div>

    <div v-if="loading" class="content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取设置…</p>
      </div>
    </div>

    <div v-else class="content content--float content--split content--col-b-plain content--col-b">
      <div class="col-a" data-reveal style="--i: 0">
        <section class="card card--tint">
          <span class="card__title">学习目标</span>

          <div class="row row--between">
            <span>每天新词</span>
            <input
              class="input--num"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              :value="settings?.wordPerDay"
              aria-label="每天新词数量，可手动填写，不限最高"
              :disabled="busy"
              @change="commitQuota"
              @keyup.enter="commitQuota"
            />
          </div>
          <div class="row">
            <button
              v-for="n in QUOTA_OPTIONS"
              :key="n"
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': settings?.wordPerDay === n }"
              :aria-pressed="settings?.wordPerDay === n"
              @click="patch({ wordPerDay: n })"
            >
              {{ n }}
            </button>
          </div>

          <div class="row row--between">
            <span>每次复习上限</span>
            <input
              class="input--num"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              placeholder="不限"
              :value="settings?.revLimit ?? ''"
              aria-label="每次复习上限，可手动填写，留空表示不限"
              :disabled="busy"
              @change="commitRevLimit"
              @keyup.enter="commitRevLimit"
            />
          </div>
          <div class="row">
            <button
              v-for="o in REV_OPTIONS"
              :key="o.label"
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': settings?.revLimit === o.value }"
              :aria-pressed="settings?.revLimit === o.value"
              @click="patch({ revLimit: o.value })"
            >
              {{ o.label }}
            </button>
          </div>

          <p class="meta">复习上限留空 = 不限。</p>
          <p
            v-if="message"
            class="banner"
            :class="messageTone === 'error' ? 'banner--error' : 'banner--ok'"
            :role="messageTone === 'error' ? 'alert' : 'status'"
          >
            <UIcon :name="messageTone === 'error' ? 'i-ph-warning-circle-fill' : 'i-ph-check-circle-fill'" />
            <span>{{ message }}</span>
          </p>
        </section>

        <section class="card">
          <span class="card__title">存储</span>
          <p class="meta">{{ storageLine }}</p>
          <div class="row row--wrap">
            <button class="btn btn--secondary btn--sm" type="button" @click="checkStorage">
              检查本机数据
            </button>
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="persisting || storage?.persisted === true"
              @click="persist"
            >
              {{
                storage?.persisted === true
                  ? '长期保留已开启'
                  : persisting
                    ? '正在开启…'
                    : '开启长期保留'
              }}
            </button>
          </div>
          <p v-if="checkOk !== null" class="meta">
            <UIcon :name="checkOk ? 'i-ph-check-circle-fill' : 'i-ph-warning-circle-fill'" />
            {{ checkDetail }}
          </p>
          <p v-if="storageNote" class="banner" :class="storageNoteTone === 'ok' ? 'banner--ok' : 'banner--warn'" role="status">
            <UIcon :name="storageNoteTone === 'ok' ? 'i-ph-check-circle-fill' : 'i-ph-info'" />
            <span>{{ storageNote }}</span>
          </p>
        </section>

        <section class="card">
          <span class="card__title">备份</span>
          <p class="meta">换设备时导出再导入；导入前会自动在本机留一份快照。</p>
          <p v-if="backupStale" class="banner banner--warn" role="status">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>
              {{
                backupDays === null
                  ? '还没有本机备份，建议现在导出一次。'
                  : `已经 ${backupDays} 天没有导出备份，建议现在备份。`
              }}
            </span>
          </p>
          <p v-else class="meta">{{ backupHint }}</p>
          <div class="row">
            <button class="btn btn--primary btn--sm" type="button" @click="doExport">
              导出备份文件
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="openImportPicker">
              导入备份文件
            </button>
          </div>
          <div class="row">
            <button class="btn btn--secondary btn--sm" type="button" @click="doExportAnkiCsv('words')">
              导出当前词库 CSV
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="doExportAnkiCsv('wrong')">
              导出错词 CSV
            </button>
          </div>
          <p class="meta">CSV 可导入 Anki（列：Word / Phonetic / Meaning / Example；不含学习进度）。</p>
          <input
            ref="importInput"
            type="file"
            accept=".json,application/json"
            hidden
            @change="onImportFile"
          />

          <div v-if="pendingImport" class="banner banner--warn banner--stack">
            <p>
              已读取「{{ pendingImport.fileName }}」：卡 {{ pendingImport.document.cards.length }} ·
              复习 {{ pendingImport.document.reviews.length }} · 事件
              {{ pendingImport.document.events.length }}
            </p>
            <div class="row">
              <button
                type="button"
                class="chip chip--outline"
                :class="{ 'is-on': importMode === 'merge' }"
                :aria-pressed="importMode === 'merge'"
                @click="importMode = 'merge'"
              >
                合并（推荐）
              </button>
              <button
                type="button"
                class="chip chip--outline"
                :class="{ 'is-on': importMode === 'replace' }"
                :aria-pressed="importMode === 'replace'"
                @click="importMode = 'replace'"
              >
                完整替换
              </button>
            </div>
            <p v-if="importMode === 'replace'" class="meta">
              完整替换会覆盖本机当前学习记录（导入前仍会留快照）。
            </p>
            <div class="row">
              <!-- D-217 / D-125：页面已有「导出备份文件」唯一主按钮；合并用 btn--list、完整替换用 btn--danger -->
              <button
                class="btn btn--sm"
                :class="importMode === 'replace' ? 'btn--danger' : 'btn--list'"
                type="button"
                :disabled="importing"
                @click="confirmImport"
              >
                {{ importing ? '正在导入…' : importMode === 'replace' ? '确认完整替换' : '确认合并导入' }}
              </button>
              <button
                class="btn btn--secondary btn--sm"
                type="button"
                :disabled="importing"
                @click="cancelImport"
              >
                取消
              </button>
            </div>
          </div>

          <div v-if="importError" class="banner banner--error" role="alert">{{ importError }}</div>
          <div v-if="importSummary" class="banner banner--ok" role="status">{{ importSummary }}</div>
        </section>
      </div>

      <div class="col-b" data-reveal style="--i: 1">
        <section class="card list">
          <span class="card__title">口语评分（讯飞 · 可选）</span>
          <button class="list__item" type="button" @click="router.push({ name: 'xunfei' })">
            <span class="tileicon tileicon--violet"><UIcon name="i-ph-microphone" /></span>
            <span class="grow">配置讯飞语音评测</span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <p class="meta">填写讯飞 AppID / APIKey / APISecret 后口语才计分；不配置也能正常学。</p>
        </section>

        <section class="card">
          <div class="row">
            <img class="brand__logo brand__logo--lg" src="/assets/generated/logo@2x.webp" alt="小S英语" width="48" height="48" loading="lazy" decoding="async" />
            <span class="grow stack stack--sm">
              <span class="card__title">小S英语</span>
              <span class="meta">我家的私人英语教练 · v{{ version }}</span>
            </span>
          </div>

          <div class="row">
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="checking"
              @click="checkUpdate"
            >
              {{ checking ? '正在检查…' : '检查更新' }}
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="logsOpen = true">
              更新记录
            </button>
          </div>
        </section>

        <section class="card list">
          <span class="card__title">云同步</span>
          <button class="list__item" type="button" @click="cloudOpen = true">
            <span class="tileicon tileicon--sky"><UIcon name="i-ph-cloud-arrow-up" /></span>
            <span class="grow">两台设备同步学习进度</span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>
      </div>
    </div>

    <SheetShell v-model:open="cloudOpen" title="云同步">
      <CloudSyncCard @restored="onCloudRestored" />
    </SheetShell>

    <SheetShell v-model:open="logsOpen" title="更新记录">
      <div v-if="latestLog" class="update-log">
        <div class="row row--between">
          <span class="chip chip--mint">v{{ latestLog.version }}</span>
          <span class="meta">{{ latestLog.date }}</span>
        </div>
        <p class="card__title">{{ latestLog.title }}</p>
        <p v-for="item in latestLog.items" :key="item" class="meta">· {{ item }}</p>
      </div>
      <details v-if="historyLogs.length" class="update-log__history">
        <summary>历史版本（{{ historyLogs.length }}）</summary>
        <div v-for="entry in historyLogs" :key="entry.version" class="row row--between">
          <span class="meta">v{{ entry.version }} · {{ entry.title }}</span>
          <span class="meta">{{ entry.date }}</span>
        </div>
      </details>
    </SheetShell>
  </section>
</template>
