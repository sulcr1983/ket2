<script setup lang="ts">
/**
 * 词库商店（spec 12 §4.3 / 契约 §6.3.1 / 原型 screen="packs"）
 *
 * 对齐原型的结构：
 * - 头部：返回 + 「词库商店」+ 「官方与拓展学习包 · 离线可用」
 * - 搜索
 * - 三段 tab：全部 / 已安装 / 可安装（原型 segmented）
 * - 排序：默认 / 名称 / 最近更新
 * - 分组列表：已安装（N）在前，可安装（N）在后，可安装支持「加载更多」
 * - 底部包计数
 *
 * 数据只走 listAvailablePacks（契约要求），不自己扫目录、不自己比版本。
 *
 * 注意：原型有「阶段」分类筛选（KET/PET/YLE），但 pack-catalog 与 pack.json
 * 都没有 category/stage 字段（实测 83 个包全部 undefined），
 * 因此本页不提供分类筛选，避免用包名前缀臆造分类。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { downloadPack } from '@/services/content/download'
import { setCurrentPack } from '@/services/content/catalog'
import { useApp } from '@/ui/composables/useApp'

const router = useRouter()
const app = useApp()

const loading = ref(true)
const error = ref('')
const packs = ref<AvailablePack[]>([])
const keyword = ref('')
const tab = ref<'all' | 'installed' | 'available'>('all')
const sort = ref<'default' | 'name' | 'recent'>('default')
const visibleCount = ref(8)
const busyId = ref('')
const notice = ref('')

const currentId = computed(() => app.currentPackId.value)

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let rows = packs.value
  if (tab.value === 'installed') rows = rows.filter((p) => p.state !== 'available')
  else if (tab.value === 'available') rows = rows.filter((p) => p.state === 'available')
  if (kw) rows = rows.filter((p) => p.name.toLowerCase().includes(kw))

  const out = [...rows]
  if (sort.value === 'name') out.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
  else if (sort.value === 'recent') out.sort((a, b) => (b.installedAt ?? 0) - (a.installedAt ?? 0))
  return out
})

/** 已安装（含待更新）与可安装分两组，和原型一致 */
const installedRows = computed(() => filtered.value.filter((p) => p.state !== 'available'))
const availableRows = computed(() => filtered.value.filter((p) => p.state === 'available'))
const shownAvailable = computed(() => availableRows.value.slice(0, visibleCount.value))
const hasMore = computed(() => availableRows.value.length > visibleCount.value)

const totalLine = computed(() => {
  const n = filtered.value.length
  return n === packs.value.length ? `共 ${n} 个词库` : `筛选出 ${n} 个 / 共 ${packs.value.length} 个词库`
})

function stateChips(p: AvailablePack): Array<{ text: string; tone: string }> {
  const chips: Array<{ text: string; tone: string }> = []
  if (p.packId === currentId.value) chips.push({ text: '正在使用', tone: 'mint' })
  if (p.state === 'installed') chips.push({ text: '已安装', tone: 'plain' })
  if (p.state === 'available') chips.push({ text: '未安装', tone: 'outline' })
  if (p.state === 'needsUpdate') chips.push({ text: '有新版本', tone: 'amber' })
  return chips
}

function descLine(p: AvailablePack): string {
  const parts = p.partCount ? ` · ${p.partCount} 个 Part` : ''
  return `${p.count} 词${parts}`
}

async function load() {
  loading.value = true
  error.value = ''
  notice.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    packs.value = await listAvailablePacks(db)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

async function install(pack: AvailablePack) {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = pack.packId
  notice.value = ''
  try {
    const result = await downloadPack(db, {
      packId: pack.packId,
      version: pack.version,
      baseUrl: pack.baseUrl,
    })
    if (result.reason === 'cellular-confirmation') {
      notice.value = '当前不在 Wi-Fi，确认后可用流量下载'
    } else if (result.reason === 'insufficient-space') {
      const need = result.requiredBytes ? `${(result.requiredBytes / 1048576).toFixed(1)} MB` : '未知'
      const free = result.freeBytes ? `${(result.freeBytes / 1048576).toFixed(1)} MB` : '未知'
      notice.value = `空间不足：需要 ${need}，可用 ${free}`
    } else {
      await load()
      notice.value = `已安装「${pack.name}」`
    }
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
}

async function useThis(pack: AvailablePack) {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = pack.packId
  try {
    const view = await setCurrentPack(db, pack.packId)
    app.applyCurrent(view)
    await router.push({ name: 'pack', params: { packId: pack.packId } })
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <!-- 头部：对齐原型 hero + topbar -->
    <header class="store-hero">
      <div class="store-hero__bar">
        <UButton
          color="neutral"
          variant="ghost"
          square
          aria-label="返回"
          icon="i-ph-caret-left"
          @click="router.push({ name: 'words' })"
        />
        <span class="store-hero__title">词库商店</span>
      </div>
      <p class="store-hero__meta">官方与拓展学习包 · 离线可用</p>
    </header>

    <div class="store-body">
      <UInput
        v-model="keyword"
        class="store-search"
        icon="i-ph-magnifying-glass"
        placeholder="搜索词库名称"
        size="md"
        :ui="{ base: 'w-full' }"
      />

      <!-- 三段 tab（原型 segmented） -->
      <div class="segmented" role="tablist" aria-label="筛选">
        <button
          v-for="t in ([['all', '全部'], ['installed', '已安装'], ['available', '可安装']] as const)"
          :key="t[0]"
          type="button"
          role="tab"
          class="segmented__item"
          :class="{ 'is-on': tab === t[0] }"
          :aria-selected="tab === t[0]"
          @click="tab = t[0]"
        >
          {{ t[1] }}
        </button>
      </div>

      <!-- 排序（原型 chip--outline） -->
      <div class="chips-row" role="group" aria-label="排序">
        <button
          v-for="s in ([['default', '默认排序'], ['name', '名称'], ['recent', '最近更新']] as const)"
          :key="s[0]"
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': sort === s[0] }"
          @click="sort = s[0]"
        >
          {{ s[1] }}
        </button>
      </div>

      <p v-if="notice" class="notice">
        <UIcon name="i-ph-info" />
        <span>{{ notice }}</span>
      </p>

      <div v-if="loading" class="skeletons" aria-busy="true">
        <div v-for="i in 5" :key="i" class="skeleton" />
      </div>

      <div v-else-if="error" class="error-box">
        <p class="error-box__text">{{ error }}</p>
        <UButton color="primary" variant="solid" label="重试" @click="load" />
      </div>

      <div v-else-if="!filtered.length" class="empty-box">
        <img class="empty-box__art" src="/assets/generated/emptyshelf@2x.webp" alt="" />
        <p class="empty-box__title">{{ keyword ? '没有匹配的词库' : '这里还没有词库' }}</p>
        <p class="empty-box__text">
          {{ keyword ? '换个关键词试试。' : '词库目录暂时读不到，稍后重试。' }}
        </p>
        <UButton
          color="primary"
          variant="solid"
          :label="keyword ? '清空搜索' : '重试'"
          @click="keyword ? (keyword = '') : load()"
        />
      </div>

      <template v-else>
        <template v-if="installedRows.length">
          <p class="section-title">已安装（{{ installedRows.length }}）</p>
          <button
            v-for="p in installedRows"
            :key="p.packId"
            type="button"
            class="pack"
            :class="{ 'is-current': p.packId === currentId }"
            @click="router.push({ name: 'pack', params: { packId: p.packId } })"
          >
            <img class="pack__cover" src="/assets/generated/pack@2x.webp" alt="" />
            <span class="pack__body">
              <span class="pack__name">{{ p.name }}</span>
              <span class="pack__desc">{{ descLine(p) }}</span>
              <span class="pack__chips">
                <span
                  v-for="c in stateChips(p)"
                  :key="c.text"
                  class="chip"
                  :class="`chip--${c.tone}`"
                >
                  {{ c.text }}
                </span>
              </span>
            </span>
          </button>
        </template>

        <template v-if="availableRows.length">
          <p class="section-title">可安装（{{ availableRows.length }}）</p>
          <div v-for="p in shownAvailable" :key="p.packId" class="pack pack--row">
            <button
              type="button"
              class="pack__tap"
              @click="router.push({ name: 'pack', params: { packId: p.packId } })"
            >
              <img class="pack__cover" src="/assets/generated/pack@2x.webp" alt="" />
              <span class="pack__body">
                <span class="pack__name">{{ p.name }}</span>
                <span class="pack__desc">{{ descLine(p) }}</span>
                <span class="pack__chips">
                  <span
                    v-for="c in stateChips(p)"
                    :key="c.text"
                    class="chip"
                    :class="`chip--${c.tone}`"
                  >
                    {{ c.text }}
                  </span>
                </span>
              </span>
            </button>
            <UButton
              color="primary"
              variant="outline"
              size="sm"
              :loading="busyId === p.packId"
              :disabled="Boolean(busyId)"
              label="安装"
              @click="install(p)"
            />
          </div>

          <UButton
            v-if="hasMore"
            color="neutral"
            variant="outline"
            block
            label="加载更多"
            @click="visibleCount += 12"
          />
        </template>

        <p class="total">{{ totalLine }}</p>
      </template>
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

/* ---------- 头部（对齐原型 hero） ---------- */
.store-hero {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: calc(var(--space-3) + env(safe-area-inset-top, 0px)) var(--page-pad) var(--space-4);
  background: var(--color-primary);
}

.store-hero__bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.store-hero__title {
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-on-primary);
}

.store-hero__meta {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-on-dark-base);
}

/* ---------- 内容 ---------- */
.store-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
  overflow-y: auto;
}

.store-search {
  width: 100%;
}

/* 三段 tab（原型 .segmented） */
.segmented {
  display: flex;
  padding: 3px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
}

.segmented__item {
  flex: 1;
  min-height: 36px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  cursor: pointer;
}

.segmented__item.is-on {
  background: var(--color-surface);
  color: var(--color-primary);
  box-shadow: var(--shadow-card);
}

/* 排序 chips（原型 .chip--outline） */
.chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  white-space: nowrap;
}

button.chip {
  min-height: 34px;
  cursor: pointer;
}

.chip--outline {
  background: transparent;
  border-color: var(--color-line-strong);
}

button.chip.is-on {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.chip--mint {
  background: var(--color-accent-mint-container);
  color: var(--color-primary);
}

.chip--amber {
  background: var(--color-accent-amber-container);
  color: var(--color-accent-amber);
}

.notice {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-accent-sky-container);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
}

/* 分组标题（原型 .section-title） */
.section-title {
  margin: var(--space-1) 2px 0;
  font-size: var(--fs-body);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
}

/* 卡片行（原型 .card--row） */
.pack {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  text-align: left;
  cursor: pointer;
}

.pack.is-current {
  border-color: var(--color-primary);
  box-shadow: inset 0 0 0 1px var(--color-primary);
}

.pack--row {
  gap: var(--space-2);
  cursor: default;
}

.pack__tap {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.pack__cover {
  width: var(--ill-cover);
  height: var(--ill-cover);
  border-radius: var(--radius-ctl);
  object-fit: contain;
  background: var(--color-surface-muted);
  flex: 0 0 auto;
}

.pack__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.pack__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pack__desc {
  font-size: var(--fs-meta);
  color: var(--color-text-muted);
}

.pack__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  margin-top: 2px;
}

.total {
  margin: var(--space-2) 0 0;
  text-align: center;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

/* 骨架 / 空 / 错误 */
.skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.skeleton {
  height: 80px;
  border-radius: var(--radius-card);
  background: var(--color-surface-muted);
  animation: pulse 1.6s var(--ease-out) infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.empty-box,
.error-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-6) 0;
  text-align: center;
}

.empty-box__art {
  width: var(--ill-empty);
  height: var(--ill-empty);
  object-fit: contain;
}

.empty-box__title {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.empty-box__text,
.error-box__text {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}
</style>
