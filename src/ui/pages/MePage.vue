<script setup lang="ts">
/**
 * 我的 / 设置（原型 jade-v3.html `data-screen="me"` / spec 12 §4.16 / 契约 §9.1）
 *
 * 结构**直接采用原型**（hero--settings / content--float content--split /
 * card--tint 学习目标 / card list list__item / 版本卡），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * - 学习设置：每日新词额度、复习上限（离散值用 chips，不上 stepper 避免越界）
 * - 存储：占用 / 自检 / 持久化申请
 * - 备份：导出 / 导入（校验后二次确认，导入前由服务层自动快照）
 * - 入口：词库商店 / 词汇表 / 错题本；版本信息
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { applyFontSize } from '@/ui/composables/useFontSize'
import { checkForUpdate, applyAppUpdate } from '@/shell/pwa'
import { APP_CHANGELOG } from '@/shell/changelog'
import { getLearningSettings, updateLearningSettings, type LearningSettings } from '@/services/settings'
import { getStorageInfo, requestPersistentStorage, type StorageInfo } from '@/services/system/storage'
import { readStorageStatus } from '@/services/system/status'
import { getAppInfo } from '@/services/system/app-info'
import {
  backupFileName,
  exportBackup,
  importBackup,
  parseBackupJson,
  serializeBackup,
  BackupVersionError,
  type BackupDocument,
} from '@/services/backup'

const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const loading = ref(true)
const settings = ref<LearningSettings>()
const storage = ref<StorageInfo>()
const checkOk = ref<boolean | null>(null)
const checkDetail = ref('')
const message = ref('')
const busy = ref(false)

const importInput = ref<HTMLInputElement | null>(null)
// shallowRef：备份文档是纯数据，深层 ref 会把它包成 Proxy，
// IDBObjectStore.put 无法结构化克隆 Proxy（实测导入报 "could not be cloned"）。
const pendingImport = shallowRef<{ document: BackupDocument; fileName: string } | null>(null)
const importMode = ref<'merge' | 'replace'>('merge')
const importing = ref(false)
const importError = ref('')
const importSummary = ref('')

const quotaOptions = [10, 15, 20, 30, 50]
const revOptions: Array<{ label: string; value: number | null }> = [
  { label: '20', value: 20 },
  { label: '40', value: 40 },
  { label: '80', value: 80 },
  { label: '不限', value: null },
]

const version = computed(() => getAppInfo().version ?? '0.0.0')

const checking = ref(false)
const updateMsg = ref('')
const updateFound = ref(false)
const applying = ref(false)

/** 设置页「检查更新」（spec 10 §4.3）：与定期/回到前台检查共用同一入口 */
async function checkUpdate(): Promise<void> {
  if (checking.value) return
  checking.value = true
  updateMsg.value = ''
  updateFound.value = false
  try {
    const result = await checkForUpdate(true)
    updateFound.value = result === 'updated'
    updateMsg.value =
      result === 'updated'
        ? '发现新版本，可以立即更新'
        : result === 'latest'
          ? '已是最新版本'
          : result === 'offline'
            ? '当前离线，联网后再试'
            : '检查失败，请稍后重试'
  } finally {
    checking.value = false
  }
}

/** 手动立即更新：skipWaiting 后由壳重新加载页面 */
async function applyUpdate(): Promise<void> {
  if (applying.value) return
  applying.value = true
  updateMsg.value = '正在更新…'
  try {
    await applyAppUpdate()
  } catch {
    applying.value = false
    updateMsg.value = '更新失败，请稍后重试'
  }
}

const storageLine = computed(() => {
  const s = storage.value
  if (!s) return '读取中…'
  if (!s.supported) return '浏览器不支持存储估算'
  const used = typeof s.usage === 'number' ? `${(s.usage / 1048576).toFixed(1)} MB` : '未知'
  const free = typeof s.free === 'number' ? `${(s.free / 1048576).toFixed(1)} MB` : '未知'
  return `已用 ${used} · 可用 ${free}`
})

async function load() {
  loading.value = true
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const [s, info] = await Promise.all([getLearningSettings(db), getStorageInfo()])
    settings.value = s
    storage.value = info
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
    message.value = '已保存'
    setTimeout(() => (message.value = ''), 1500)
  } catch (e) {
    message.value = e instanceof Error ? e.message : '保存失败'
  } finally {
    busy.value = false
  }
}

async function checkStorage() {
  const r = await readStorageStatus()
  checkOk.value = r.ok
  checkDetail.value = r.error ?? `本机共 ${r.cards} 张学习卡`
}

async function persist() {
  const ok = await requestPersistentStorage()
  message.value = ok ? '已申请持久化存储' : '浏览器未授予持久化'
  await load()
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
  message.value = '备份已导出'
  setTimeout(() => (message.value = ''), 2000)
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
  return text
}

onMounted(load)
</script>

<template>
  <section class="screen screen--page">
    <div class="hero hero--img hero--settings">
      <div class="topbar">
        <button class="iconbtn" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">我的</div>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <p class="hero__meta">学习节奏与数据</p>
        </div>
      </div>
    </div>

    <div v-if="loading" class="content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取设置…</p>
      </div>
    </div>

    <div v-else class="content content--float content--split">
      <div class="col-a">
        <section class="card card--tint">
          <span class="card__title">学习目标</span>

          <div class="row row--between">
            <span>每天新词</span>
          </div>
          <div class="row">
            <button
              v-for="n in quotaOptions"
              :key="n"
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': settings?.wordPerDay === n }"
              @click="patch({ wordPerDay: n })"
            >
              {{ n }}
            </button>
          </div>

          <div class="row row--between">
            <span>每次复习上限</span>
          </div>
          <div class="row">
            <button
              v-for="o in revOptions"
              :key="o.label"
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': settings?.revLimit === o.value }"
              @click="patch({ revLimit: o.value })"
            >
              {{ o.label }}
            </button>
          </div>

          <p class="meta">改完立即生效，按自己的节奏来。</p>
          <p v-if="message" class="meta">{{ message }}</p>
        </section>

        <section class="card">
          <span class="card__title">存储</span>
          <p class="meta">{{ storageLine }}</p>
          <div class="row">
            <button class="btn btn--secondary btn--sm" type="button" @click="checkStorage">
              自检
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="persist">
              申请持久化
            </button>
          </div>
          <p v-if="checkOk !== null" class="meta">
            <UIcon :name="checkOk ? 'i-ph-check-circle-fill' : 'i-ph-warning-circle-fill'" />
            {{ checkDetail }}
          </p>
        </section>

        <section class="card">
          <span class="card__title">备份</span>
          <p class="meta">导出一份本机学习数据，换设备时再导回来。导入前会自动在本机留一份快照。</p>
          <div class="row">
            <button class="btn btn--primary btn--sm" type="button" @click="doExport">
              导出备份文件
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="openImportPicker">
              导入备份文件
            </button>
          </div>
          <input
            ref="importInput"
            type="file"
            accept=".json,application/json"
            hidden
            @change="onImportFile"
          />

          <div v-if="pendingImport" class="banner banner--warn">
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
                @click="importMode = 'merge'"
              >
                合并（推荐）
              </button>
              <button
                type="button"
                class="chip chip--outline"
                :class="{ 'is-on': importMode === 'replace' }"
                @click="importMode = 'replace'"
              >
                完整替换
              </button>
            </div>
            <p v-if="importMode === 'replace'" class="meta">
              完整替换会覆盖本机当前学习记录（导入前仍会留快照）。
            </p>
            <div class="row">
              <button
                class="btn btn--primary btn--sm"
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

          <div v-if="importError" class="banner banner--error">{{ importError }}</div>
          <div v-if="importSummary" class="banner banner--ok">{{ importSummary }}</div>
        </section>
      </div>

      <div class="col-b">
        <section class="card list">
          <button class="list__item" type="button" @click="router.push({ name: 'packs' })">
            <span class="tileicon tileicon--sky"><UIcon name="i-ph-package" /></span>
            <span class="grow">词库商店</span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'vocab' })">
            <span class="tileicon tileicon--violet"><UIcon name="i-ph-book-open" /></span>
            <span class="grow">词汇表</span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'wrongbook' })">
            <span class="tileicon tileicon--amber"><UIcon name="i-ph-warning-circle" /></span>
            <span class="grow">错题本</span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'xunfei' })">
            <span class="tileicon tileicon--violet"><UIcon name="i-ph-speaker-high" /></span>
            <span class="grow">讯飞服务</span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <section class="card">
          <div class="row">
            <img class="brand__logo brand__logo--lg" src="/assets/generated/logo@2x.webp" alt="小S英语" />
            <span class="grow">
              <span class="card__title">小S英语</span>
              <span class="meta">我家的私人英语教练 · v{{ version }}</span>
            </span>
          </div>

          <div class="row">
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="checking || applying"
              @click="checkUpdate"
            >
              {{ checking ? '正在检查…' : '检查更新' }}
            </button>
            <button
              v-if="updateFound"
              class="btn btn--primary btn--sm"
              type="button"
              :disabled="applying"
              @click="applyUpdate"
            >
              {{ applying ? '正在更新…' : '立即更新' }}
            </button>
          </div>
          <p v-if="updateMsg" class="meta">{{ updateMsg }}</p>

          <p class="card__title">更新记录</p>
          <div v-for="entry in APP_CHANGELOG" :key="entry.version">
            <div class="row row--between">
              <span class="meta"><b>v{{ entry.version }}</b> · {{ entry.title }}</span>
              <span class="meta">{{ entry.date }}</span>
            </div>
            <p v-for="item in entry.items" :key="item" class="meta">· {{ item }}</p>
          </div>
        </section>
      </div>
    </div>
  </section>
</template>
