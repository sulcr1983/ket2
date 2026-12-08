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
 * - 备份：导出
 * - 入口：词库商店 / 词汇表 / 错题本；版本信息
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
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

function back(): void {
  router.push({ name: 'home' })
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
      <div class="empty">
        <p class="empty__title">正在读取设置…</p>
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
          <p class="meta">导出一份本机学习数据，换设备时可以导回来。</p>
          <button class="btn btn--primary btn--sm" type="button" @click="doExport">
            导出备份文件
          </button>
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
        </section>
      </div>
    </div>
  </section>
</template>
