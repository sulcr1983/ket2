<script setup lang="ts">
/**
 * 词库商店（原型 jade-v3.html `data-screen="packs"` / spec 12 §4.3 / 契约 §6.3.1）
 *
 * 结构**直接采用原型**（hero--store / search / segmented--full / chip--outline 排序 /
 * packs packs--master / card card--row / card--current / col-b--detail），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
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
import { applyPendingUpdate, discardPendingUpdate } from '@/services/content/update'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'

const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const loading = ref(true)
const error = ref('')
const packs = ref<AvailablePack[]>([])
const keyword = ref('')
const tab = ref<'all' | 'installed' | 'available'>('all')
const sort = ref<'default' | 'name' | 'recent'>('default')
const visibleCount = ref(8)
const busyId = ref('')
const notice = ref('')
const pendingPackId = ref('')

const STAGE_OPTIONS = ['全部', '小学', '初中', '高中', '大学', '出国', '剑桥', '成人', '基础']
const CATEGORY_OPTIONS = ['全部', '教材同步', '考试备考', '高频词', '综合词汇']
const stageFilter = ref('全部')
const categoryFilter = ref('全部')

const currentId = computed(() => app.currentPackId.value)
const currentProgress = computed(() => {
  const detail = app.packDetail.value
  return detail ? Math.round(detail.overall.ratio * 100) : null
})

/** 通用封面只有两张：按 packId 稳定分配，避免 83 个包视觉上完全一样。 */
const PACK_COVERS = [
  '/assets/generated/pack-a@2x.webp',
  '/assets/generated/pack-b@2x.webp',
]
function coverFor(packId: string): string {
  let sum = 0
  for (const ch of packId) sum += ch.charCodeAt(0)
  return PACK_COVERS[sum % PACK_COVERS.length]
}

const TABS = [
  ['all', '全部'],
  ['installed', '已安装'],
  ['available', '可安装'],
] as const

const SORTS = [
  ['default', '默认排序'],
  ['name', '名称'],
  ['recent', '最近更新'],
] as const

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let rows = packs.value
  if (stageFilter.value !== '全部') rows = rows.filter((p) => p.stage === stageFilter.value)
  if (categoryFilter.value !== '全部') {
    rows = rows.filter((p) => p.category === categoryFilter.value)
  }
  if (tab.value === 'installed') rows = rows.filter((p) => p.state !== 'available')
  else if (tab.value === 'available') rows = rows.filter((p) => p.state === 'available')
  if (kw) {
    rows = rows.filter(
      (p) => p.name.toLowerCase().includes(kw) || (p.intro ?? '').toLowerCase().includes(kw),
    )
  }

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

/** 横屏右侧详情用：当前内容包那一行 */
const currentRow = computed(() => packs.value.find((p) => p.packId === currentId.value))

const totalLine = computed(() => {
  const n = filtered.value.length
  return n === packs.value.length ? `共 ${n} 个词库` : `筛选出 ${n} 个 / 共 ${packs.value.length} 个词库`
})

const hasFilters = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    stageFilter.value !== '全部' ||
    categoryFilter.value !== '全部' ||
    tab.value !== 'all',
)

function clearFilters(): void {
  keyword.value = ''
  stageFilter.value = '全部'
  categoryFilter.value = '全部'
  tab.value = 'all'
}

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
      // 装包后刷新当前包，首页才能从「词池已就绪」切到背单词主卡
      await app.reloadCurrent()
      notice.value = `已安装「${pack.name}」`
    }
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
}

async function updatePack(pack: AvailablePack): Promise<void> {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = pack.packId
  notice.value = ''
  try {
    const result = await downloadPack(db, {
      packId: pack.packId,
      version: pack.version,
      baseUrl: pack.baseUrl,
      deferApply: true,
    })
    if (result.reason === 'cellular-confirmation') {
      notice.value = '当前不在 Wi-Fi，确认后可用流量下载'
    } else if (result.reason === 'insufficient-space') {
      const need = result.requiredBytes ? `${(result.requiredBytes / 1048576).toFixed(1)} MB` : '未知'
      const free = result.freeBytes ? `${(result.freeBytes / 1048576).toFixed(1)} MB` : '未知'
      notice.value = `空间不足：需要 ${need}，可用 ${free}`
    } else if (result.staged) {
      pendingPackId.value = pack.packId
      notice.value = `「${pack.name}」新版本已下载，点“立即更新”切换，或稍后处理。`
    } else if (result.skipped && result.reason === 'installed') {
      notice.value = '已经是最新版本'
    } else {
      await load()
      await app.reloadCurrent()
      notice.value = `已更新「${pack.name}」`
    }
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
}

async function applyUpdate(pack: AvailablePack): Promise<void> {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = pack.packId
  notice.value = ''
  try {
    const result = await applyPendingUpdate(db, pack.packId)
    if (!result.applied && result.reason === 'no-staged') {
      notice.value = '没有待应用的更新，请重新下载'
    } else {
      pendingPackId.value = ''
      await load()
      await app.reloadCurrent()
      notice.value = `已切换到「${pack.name}」新版本`
    }
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
}

async function deferUpdate(pack: AvailablePack): Promise<void> {
  const db = app.db.value
  if (!db) return
  await discardPendingUpdate(db, pack.packId)
  pendingPackId.value = ''
  notice.value = '已稍后处理，下次可继续更新'
}

function back(): void {
  // 有应用内历史就回真实来路（例如从「我的」进来的就回「我的」）
  backNav.back({ name: 'words' })
}

function openPack(p: AvailablePack): void {
  router.push({ name: 'pack', params: { packId: p.packId } })
}

function openParts(p: AvailablePack): void {
  router.push({ name: 'parts', params: { packId: p.packId } })
}

onMounted(load)
</script>

<template>
  <section class="screen screen--page">
    <div class="hero hero--img hero--store">
      <div class="topbar">
        <button class="iconbtn" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">词库商店</div>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <p class="hero__meta">官方与拓展学习包 · 离线可用</p>
        </div>
      </div>
    </div>

    <div class="content content--float content--split">
      <div class="col-a">
        <label class="search">
          <UIcon name="i-ph-magnifying-glass" />
          <input
            v-model="keyword"
            class="input"
            type="search"
            placeholder="搜索词库名称"
            aria-label="搜索词库名称"
          />
        </label>

        <!-- 三段 tab（原型 segmented） -->
        <div class="segmented segmented--full" role="tablist" aria-label="筛选">
          <button
            v-for="t in TABS"
            :key="t[0]"
            type="button"
            role="tab"
            :class="{ 'is-on': tab === t[0] }"
            :aria-selected="tab === t[0]"
            @click="tab = t[0]"
          >
            {{ t[1] }}
          </button>
        </div>

        <!-- 阶段 / 分类（D-100；数据来自 pack-taxonomy，不在前端猜） -->
        <div class="row row--wrap row--scroll" role="group" aria-label="学习阶段">
          <button
            v-for="s in STAGE_OPTIONS"
            :key="s"
            type="button"
            class="chip chip--outline"
            :class="{ 'is-on': stageFilter === s }"
            @click="stageFilter = s"
          >
            {{ s }}
          </button>
        </div>
        <div class="row row--wrap" role="group" aria-label="词库分类">
          <button
            v-for="c in CATEGORY_OPTIONS"
            :key="c"
            type="button"
            class="chip chip--outline"
            :class="{ 'is-on': categoryFilter === c }"
            @click="categoryFilter = c"
          >
            {{ c }}
          </button>
        </div>

        <!-- 排序（原型 chip--outline） -->
        <div class="row" role="group" aria-label="排序">
          <button
            v-for="s in SORTS"
            :key="s[0]"
            type="button"
            class="chip chip--outline"
            :class="{ 'is-on': sort === s[0] }"
            @click="sort = s[0]"
          >
            {{ s[1] }}
          </button>
        </div>

        <div v-if="notice" class="banner">
          <UIcon name="i-ph-info" />
          <span>{{ notice }}</span>
        </div>

        <div v-if="loading" class="packs" role="status" aria-live="polite" aria-busy="true">
          <div v-for="i in 5" :key="i" class="skeleton" />
          <p class="meta">正在读取词库…</p>
        </div>

        <div v-else-if="error" class="empty">
          <p class="empty__title">商店没能加载</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="load">重试</button>
        </div>

        <div v-else-if="!filtered.length" class="empty">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
          <p class="empty__title">{{ hasFilters ? '没有匹配的词库' : '这里还没有词库' }}</p>
          <p class="meta">
            {{ hasFilters ? '换个阶段、分类或关键词试试。' : '词库目录暂时读不到，稍后重试。' }}
          </p>
          <button
            class="btn btn--primary"
            type="button"
            @click="hasFilters ? clearFilters() : load()"
          >
            {{ hasFilters ? '清空筛选' : '重试' }}
          </button>
        </div>

        <template v-else>
          <div class="packs packs--master">
            <p v-if="installedRows.length" class="section-title">
              已安装（{{ installedRows.length }}）
            </p>
            <div v-for="p in installedRows" :key="p.packId" class="card">
              <button class="row" type="button" @click="openPack(p)">
                <img class="pack__cover" :src="coverFor(p.packId)" alt="" />
                <span class="grow">
                  <span class="pack__name">{{ p.name }}</span>
                  <span class="pack__desc">{{ descLine(p) }}</span>
                  <span v-if="p.intro" class="pack__intro">{{ p.intro }}</span>
                  <span class="row">
                    <span
                      v-for="c in stateChips(p)"
                      :key="c.text"
                      class="chip"
                      :class="`chip--${c.tone}`"
                    >
                      {{ c.text }}
                    </span>
                    <span v-if="p.stage" class="chip chip--outline">
                      {{ p.stage }} · {{ p.category }}
                    </span>
                  </span>
                  <span v-if="p.packId === currentId && currentProgress !== null" class="stack stack--sm">
                    <span class="progress">
                      <span class="progress__fill" :style="{ '--p': currentProgress + '%' }" />
                    </span>
                    <span class="meta">整体进度 {{ currentProgress }}%</span>
                  </span>
                </span>
              </button>
              <div v-if="p.state === 'needsUpdate'" class="row row--between">
                <span class="meta">有新版本，可先下载后切换</span>
                <span class="row">
                  <button
                    v-if="pendingPackId === p.packId"
                    class="btn btn--primary btn--sm"
                    type="button"
                    :disabled="Boolean(busyId)"
                    @click="applyUpdate(p)"
                  >
                    {{ busyId === p.packId ? '更新中…' : '立即更新' }}
                  </button>
                  <button
                    v-if="pendingPackId === p.packId"
                    class="btn btn--secondary btn--sm"
                    type="button"
                    :disabled="Boolean(busyId)"
                    @click="deferUpdate(p)"
                  >
                    稍后
                  </button>
                  <button
                    v-else
                    class="btn btn--secondary btn--sm"
                    type="button"
                    :disabled="Boolean(busyId)"
                    @click="updatePack(p)"
                  >
                    {{ busyId === p.packId ? '下载中…' : '更新' }}
                  </button>
                </span>
              </div>
            </div>

            <p v-if="availableRows.length" class="section-title">
              可安装（{{ availableRows.length }}）
            </p>
            <div v-for="p in shownAvailable" :key="p.packId" class="card">
              <button class="row" type="button" @click="openPack(p)">
                <img class="pack__cover" :src="coverFor(p.packId)" alt="" />
                <span class="grow">
                  <span class="pack__name">{{ p.name }}</span>
                  <span class="pack__desc">{{ descLine(p) }}</span>
                  <span v-if="p.intro" class="pack__intro">{{ p.intro }}</span>
                </span>
              </button>
              <div class="row row--between">
                <span class="row">
                  <span
                    v-for="c in stateChips(p)"
                    :key="c.text"
                    class="chip"
                    :class="`chip--${c.tone}`"
                  >
                    {{ c.text }}
                  </span>
                  <span v-if="p.stage" class="chip chip--outline">
                    {{ p.stage }} · {{ p.category }}
                  </span>
                </span>
                <button
                  class="btn btn--secondary btn--sm"
                  type="button"
                  :disabled="Boolean(busyId)"
                  @click="install(p)"
                >
                  {{ busyId === p.packId ? '安装中…' : '安装' }}
                </button>
              </div>
            </div>
          </div>

          <button
            v-if="hasMore"
            class="btn btn--secondary btn--block"
            type="button"
            @click="visibleCount += 12"
          >
            加载更多
          </button>
          <p class="meta center">{{ totalLine }}</p>
        </template>
      </div>

      <div class="col-b col-b--detail">
        <section v-if="currentRow" class="card card--current">
          <div class="row">
            <img class="pack__cover" src="/assets/generated/pack@2x.webp" alt="" />
            <span class="grow">
              <span class="pack__name">{{ currentRow.name }}</span>
              <span class="pack__desc">
                {{ descLine(currentRow) }} · v{{ currentRow.version }}
              </span>
            </span>
          </div>
          <div class="row">
            <button
              class="btn btn--primary btn--sm grow"
              type="button"
              @click="openParts(currentRow)"
            >
              查看 Part
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="openPack(currentRow)">
              详情
            </button>
          </div>
          <p class="meta">横屏下这里显示选中内容包摘要；竖屏走独立详情页。</p>
        </section>
      </div>
    </div>
  </section>
</template>
