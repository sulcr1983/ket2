<script setup lang="ts">
/**
 * 我的 / 设置（spec 12 §4.16 / 契约 §9.1）
 * - 学习设置：每日新词额度、复习上限
 * - 存储：占用 / 持久化申请 / 自检
 * - 备份：导出 / 导入
 * - 关于：版本
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import { useApp } from '@/ui/composables/useApp'
import { getLearningSettings, updateLearningSettings, type LearningSettings } from '@/services/settings'
import { getStorageInfo, requestPersistentStorage, type StorageInfo } from '@/services/system/storage'
import { readStorageStatus } from '@/services/system/status'
import { getAppInfo } from '@/services/system/app-info'
import { backupFileName, exportBackup, serializeBackup } from '@/services/backup'

const router = useRouter()
const app = useApp()

const loading = ref(true)
const settings = ref<LearningSettings>()
const storage = ref<StorageInfo>()
const checkOk = ref<boolean | null>(null)
const checkDetail = ref('')
const message = ref('')
const busy = ref(false)

const quotaOptions = [10, 15, 20, 30, 50]
const revOptions: Array<{ label: string; value: number | null }> = [
  { label: '20', value: 20 },
  { label: '40', value: 40 },
  { label: '80', value: 80 },
  { label: '不限', value: null },
]

const version = computed(() => getAppInfo().version ?? '0.0.0')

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

onMounted(load)
</script>

<template>
  <div class="page">
    <AppBar back title="我的" />

    <div class="body">
      <section class="card">
        <div class="brand-row">
          <img class="brand-logo" src="/assets/generated/logo@2x.webp" alt="" />
          <span class="brand-text">
            <span class="brand-name">小S英语</span>
            <span class="brand-sub">我家的私人英语教练 · v{{ version }}</span>
          </span>
        </div>
      </section>

      <section class="card">
        <span class="card__title">学习设置</span>

        <div class="field">
          <span class="field__label">每天新词</span>
          <div class="chips">
            <button
              v-for="n in quotaOptions"
              :key="n"
              type="button"
              class="chip-btn"
              :class="{ 'is-on': settings?.wordPerDay === n }"
              @click="patch({ wordPerDay: n })"
            >
              {{ n }}
            </button>
          </div>
        </div>

        <div class="field">
          <span class="field__label">每次复习上限</span>
          <div class="chips">
            <button
              v-for="o in revOptions"
              :key="o.label"
              type="button"
              class="chip-btn"
              :class="{ 'is-on': settings?.revLimit === o.value }"
              @click="patch({ revLimit: o.value })"
            >
              {{ o.label }}
            </button>
          </div>
        </div>

        <p v-if="message" class="saved">{{ message }}</p>
      </section>

      <section class="card">
        <span class="card__title">存储</span>
        <p class="meta">{{ storageLine }}</p>
        <div class="row">
          <button class="btn btn--ghost btn--sm" type="button" @click="checkStorage">自检</button>
          <button class="btn btn--ghost btn--sm" type="button" @click="persist">申请持久化</button>
        </div>
        <p v-if="checkOk !== null" class="meta" :class="{ 'is-bad': !checkOk }">
          {{ checkOk ? '✅ ' : '⚠️ ' }}{{ checkDetail }}
        </p>
      </section>

      <section class="card">
        <span class="card__title">备份</span>
        <p class="meta">导出一份本机学习数据，换设备时可以导回来。</p>
        <button class="btn btn--primary btn--sm" type="button" @click="doExport">导出备份文件</button>
      </section>

      <section class="card">
        <span class="card__title">其他</span>
        <button class="list-row" type="button" @click="router.push({ name: 'packs' })">
          <span>词库商店</span>
          <UIcon name="i-ph-caret-right" />
        </button>
        <button class="list-row" type="button" @click="router.push({ name: 'vocab' })">
          <span>词汇表</span>
          <UIcon name="i-ph-caret-right" />
        </button>
        <button class="list-row" type="button" @click="router.push({ name: 'wrongbook' })">
          <span>错题本</span>
          <UIcon name="i-ph-caret-right" />
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
  overflow-y: auto;
}

.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.card__title {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.brand-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.brand-logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border-radius: var(--radius-ctl);
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand-name {
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.brand-sub {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.field__label {
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.chip-btn {
  min-height: 36px;
  min-width: 48px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  cursor: pointer;
}

.chip-btn.is-on {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.saved {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-primary);
}

.meta {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  line-height: 1.5;
}

.meta.is-bad {
  color: var(--color-accent-amber);
}

.row {
  display: flex;
  gap: var(--space-2);
}

.btn {
  min-height: var(--tap-min);
  padding: 0 var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.btn--sm {
  min-height: 38px;
  font-size: var(--fs-meta);
}

.btn--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn--ghost {
  background: transparent;
  border-color: var(--color-line);
  color: var(--color-text-muted);
}

.list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: var(--tap-min);
  padding: 0;
  border: 0;
  border-top: 1px solid var(--color-line);
  background: transparent;
  color: var(--color-text);
  font-size: var(--fs-body);
  cursor: pointer;
}

.list-row:first-of-type {
  border-top: 0;
}
</style>
