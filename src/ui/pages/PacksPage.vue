<script setup lang="ts">
/**
 * 内容包列表（spec 12 §4.3 / 契约 §6.3 §6.4）
 * - 搜索 / 分类筛选 / 排序（每次进入恢复默认，不保留上次条件）
 * - 卡片：封面、名称、阶段、词数·Part 数、状态徽标、当前使用标记
 * - 点击进详情；「使用」直接切换当前包（走 setCurrentPack）
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { listPacks, setCurrentPack, type PackSummary } from '@/services/content/catalog'

const router = useRouter()
const app = useApp()

const loading = ref(true)
const error = ref('')
const packs = ref<PackSummary[]>([])
const keyword = ref('')
const sort = ref<'default' | 'name' | 'recent'>('default')
const busyId = ref('')

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let rows = packs.value
  if (kw) rows = rows.filter((p) => p.name.toLowerCase().includes(kw))
  const sorted = [...rows]
  if (sort.value === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
  else if (sort.value === 'recent') sorted.sort((a, b) => b.installedAt - a.installedAt)
  return sorted
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    packs.value = await listPacks(db)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

async function usePack(pack: PackSummary) {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = pack.packId
  try {
    const view = await setCurrentPack(db, pack.packId)
    app.applyCurrent(view)
    await router.push({ name: 'pack', params: { packId: pack.packId } })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
}

function statusLabel(p: PackSummary): string {
  const isCurrent = p.packId === app.currentPackId.value
  if (isCurrent) return '正在使用'
  return p.status === 'needsUpdate' ? '有新版本' : '已安装'
}

function statusClass(p: PackSummary): string {
  const isCurrent = p.packId === app.currentPackId.value
  if (isCurrent) return 'chip chip--mint'
  return p.status === 'needsUpdate' ? 'chip chip--amber' : 'chip'
}

onMounted(load)
</script>

<template>
  <div class="page">
    <AppBar back title="词库商店" />

    <p class="scope-note">
      <UIcon name="i-ph-info" />
      当前列出本机已安装的词库；在线词库目录待服务层开放。
    </p>

    <div class="toolbar">
      <label class="search">
        <UIcon name="i-ph-magnifying-glass" />
        <input v-model="keyword" type="search" placeholder="搜索词库名称" aria-label="搜索词库" />
      </label>
      <div class="sorts" role="group" aria-label="排序">
        <button
          v-for="opt in ([['default', '默认'], ['name', '名称'], ['recent', '最近']] as const)"
          :key="opt[0]"
          type="button"
          class="sort"
          :class="{ 'is-on': sort === opt[0] }"
          @click="sort = opt[0]"
        >
          {{ opt[1] }}
        </button>
      </div>
    </div>

    <AppStateView v-if="loading" state="loading" />
    <AppStateView
      v-else-if="error"
      state="error"
      :error-detail="error"
      @retry="load"
    />
    <AppStateView
      v-else-if="!filtered.length"
      state="empty"
      :empty-title="keyword ? '没有匹配的词库' : '还没有安装任何词库'"
      :empty-text="keyword ? '换个关键词试试。' : '当前只列出本机已安装的词库；可安装目录待服务层补齐后开放。'"
      :empty-action="keyword ? '清空搜索' : '重试'"
      @empty-action="keyword ? (keyword = '') : load()"
    />

    <div v-else class="list">
      <article v-for="p in filtered" :key="p.packId" class="pack" :class="{ 'is-current': p.packId === app.currentPackId.value }">
        <button class="pack__main" type="button" @click="router.push({ name: 'pack', params: { packId: p.packId } })">
          <img class="pack__cover" src="/assets/generated/pack@2x.webp" alt="" />
          <span class="pack__text">
            <span class="pack__name">{{ p.name }}</span>
            <span class="pack__desc">
              {{ p.wordCount }} 词{{ p.partCount ? ` · ${p.partCount} 个 Part` : '' }} · v{{ p.version }}
            </span>
            <span class="pack__chips">
              <span :class="statusClass(p)">{{ statusLabel(p) }}</span>
            </span>
          </span>
        </button>
        <button
          v-if="p.packId !== app.currentPackId.value"
          type="button"
          class="pack__use"
          :disabled="busyId === p.packId"
          @click="usePack(p)"
        >
          {{ busyId === p.packId ? '切换中…' : '使用' }}
        </button>
      </article>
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

.scope-note {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-2) var(--page-pad);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--page-pad);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
}

.search {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--tap-min);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-ctl);
  background: var(--color-surface-muted);
  color: var(--color-text-subtle);
}

.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--color-text);
  font-size: var(--fs-body);
  outline: none;
}

.sorts {
  display: flex;
  gap: var(--space-2);
}

.sort {
  min-height: 36px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  cursor: pointer;
}

.sort.is-on {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  flex: 1 1 auto;
  padding: var(--space-3) var(--page-pad) var(--space-6);
}

.pack {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.pack.is-current {
  border-color: var(--color-primary);
  box-shadow: inset 0 0 0 1px var(--color-primary);
}

.pack__main {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  padding: 0;
}

.pack__cover {
  width: var(--ill-card);
  height: var(--ill-card);
  object-fit: contain;
  flex: 0 0 auto;
}

.pack__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.pack__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pack__desc {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.pack__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  margin-top: 2px;
}

.chip {
  padding: 2px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
}

.chip--mint {
  background: var(--color-accent-mint-container);
  color: var(--color-primary);
}

.chip--amber {
  background: var(--color-accent-amber-container);
  color: var(--color-accent-amber);
}

.pack__use {
  flex: 0 0 auto;
  min-height: 36px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-primary);
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.pack__use:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
