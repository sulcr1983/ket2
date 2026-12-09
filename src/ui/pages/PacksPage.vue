<script setup lang="ts">
/**
 * 词库商店（V2 五大类分组重构；D-101）
 *
 * 结构对齐 V2 商店设计：搜索 / 全部·已下载·可下载 / 五大类分组 / 组内卡片 / 折叠。
 * 数据只走 listAvailablePacks；分类来自 pack-taxonomy（D-100/D-101），不在前端猜。
 *
 * 性能：每组默认只渲染 4 张卡；分组可折叠；“显示全部”才展开该组。
 * 下载：使用 createDownloadQueue，允许多个包排队；每行独立进度，不互相禁用。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { setCurrentPack } from '@/services/content/catalog'
import { createDownloadQueue, downloadPack } from '@/services/content/download'
import { applyPendingUpdate, discardPendingUpdate } from '@/services/content/update'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'

const router = useRouter()
const app = useApp()
const backNav = useBackNav()
const queue = createDownloadQueue()

const loading = ref(true)
const error = ref('')
const packs = ref<AvailablePack[]>([])
const keyword = ref('')
const tab = ref<'all' | 'installed' | 'available'>('all')
const sort = ref<'default' | 'name' | 'recent'>('default')
const busyId = ref('')
const notice = ref('')
const pendingPackId = ref('')

type DownloadState = { status: 'queued' | 'downloading'; pct: number }
const downloads = ref<Record<string, DownloadState>>({})

const TABS = [
  ['all', '全部'],
  ['installed', '已下载'],
  ['available', '可下载'],
] as const
const SORTS = [
  ['default', '默认排序'],
  ['name', '名称'],
  ['recent', '最近更新'],
] as const

interface GroupDef {
  id: string
  name: string
  desc: string
  icon: string
}
const GROUP_DEFS: GroupDef[] = [
  { id: 'cambridge', name: '剑桥考级', desc: 'YLE · KET · PET', icon: 'i-ph-target' },
  { id: 'textbook', name: '教材同步', desc: '人教 · 外研社 · 北师大', icon: 'i-ph-graduation-cap' },
  { id: 'exam-cn', name: '国内考试', desc: '四六级 · 考研 · 专四八', icon: 'i-ph-exam' },
  { id: 'exam-abroad', name: '出国考试', desc: '雅思 · 托福 · GRE · BEC', icon: 'i-ph-airplane' },
  { id: 'basics', name: '启蒙与高频', desc: 'Sight Words · 基础词', icon: 'i-ph-plant' },
]
const OTHER_GROUP: GroupDef = { id: 'other', name: '其他词库', desc: '本机导入 / 未分类', icon: 'i-ph-books' }
const GROUP_BY_ID = new Map([...GROUP_DEFS, OTHER_GROUP].map((g) => [g.id, g]))
const SUB_NAMES: Record<string, string> = {
  yle: '剑桥少儿',
  ket: 'KET · A2',
  pet: 'PET · B1',
  'pep-primary': '人教小学',
  'pep-junior': '人教初中',
  'pep-senior': '人教高中',
  'waiyanshe-junior': '外研社初中',
  'beishi-senior': '北师大高中',
  'zhongkao-gaokao': '中考高考',
  cet4: '四级',
  cet6: '六级',
  kaoyan: '考研',
  'zhuan4-8': '专四专八',
  ielts: '雅思',
  toefl: '托福',
  gre: 'GRE',
  gmat: 'GMAT',
  sat: 'SAT',
  bec: 'BEC',
  sight: 'Sight Words',
  vocab: '基础词',
}

const expanded = ref<Record<string, boolean>>(
  Object.fromEntries([...GROUP_DEFS, OTHER_GROUP].map((g) => [g.id, true])),
)
const showAll = ref<Record<string, boolean>>({})

const currentId = computed(() => app.currentPackId.value)
const currentRow = computed(() => packs.value.find((p) => p.packId === currentId.value))
const currentProgress = computed(() => {
  const detail = app.packDetail.value
  return detail ? Math.round(detail.overall.ratio * 100) : null
})

function groupOf(p: AvailablePack): string {
  return p.group && GROUP_BY_ID.has(p.group) ? p.group : 'other'
}

function subName(p: AvailablePack): string {
  return p.sub ? (SUB_NAMES[p.sub] ?? p.sub) : ''
}

function descLine(p: AvailablePack): string {
  const parts = p.partCount ? ` · ${p.partCount} 个 Part` : ''
  return `${p.count} 词${parts}`
}

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let rows = packs.value
  if (tab.value === 'installed') rows = rows.filter((p) => p.state !== 'available')
  else if (tab.value === 'available') rows = rows.filter((p) => p.state === 'available')
  if (kw) {
    const subHit = (p: AvailablePack) => (subName(p) || '').toLowerCase().includes(kw)
    rows = rows.filter(
      (p) =>
        p.name.toLowerCase().includes(kw) ||
        (p.intro ?? '').toLowerCase().includes(kw) ||
        subHit(p),
    )
  }
  return [...rows]
})

function compareRows(a: AvailablePack, b: AvailablePack): number {
  const aInstalled = a.state !== 'available' ? 0 : 1
  const bInstalled = b.state !== 'available' ? 0 : 1
  if (aInstalled !== bInstalled) return aInstalled - bInstalled
  if (sort.value === 'recent') return (b.installedAt ?? 0) - (a.installedAt ?? 0)
  return a.name.localeCompare(b.name, 'zh-Hans-CN')
}

/** 分组总数/已下载数按完整目录算，不随 tab/search 改变。 */
const groupTotals = computed(() => {
  const totals = new Map<string, { total: number; installed: number }>()
  for (const p of packs.value) {
    const id = groupOf(p)
    const row = totals.get(id) ?? { total: 0, installed: 0 }
    row.total += 1
    if (p.state !== 'available') row.installed += 1
    totals.set(id, row)
  }
  return totals
})

const groups = computed(() => {
  const byGroup = new Map<string, AvailablePack[]>()
  for (const p of filtered.value) {
    const id = groupOf(p)
    const list = byGroup.get(id) ?? []
    list.push(p)
    byGroup.set(id, list)
  }
  return [...GROUP_DEFS, OTHER_GROUP]
    .map((def) => {
      const rows = (byGroup.get(def.id) ?? []).sort(compareRows)
      const totals = groupTotals.value.get(def.id) ?? { total: rows.length, installed: 0 }
      return {
        ...def,
        rows,
        installed: totals.installed,
        total: totals.total,
        visible: showAll.value[def.id] ? rows : rows.slice(0, 4),
      }
    })
    .filter((g) => g.rows.length > 0)
})

const totalLine = computed(() => {
  const n = filtered.value.length
  return n === packs.value.length ? `共 ${n} 个词库` : `筛选出 ${n} 个 / 共 ${packs.value.length} 个词库`
})

const hasFilters = computed(
  () => Boolean(keyword.value.trim()) || tab.value !== 'all',
)

function clearFilters(): void {
  keyword.value = ''
  tab.value = 'all'
  sort.value = 'default'
}

function toggleGroup(id: string): void {
  expanded.value = { ...expanded.value, [id]: !expanded.value[id] }
}

function toggleShowAll(id: string): void {
  showAll.value = { ...showAll.value, [id]: !showAll.value[id] }
}

function stateChips(p: AvailablePack): Array<{ text: string; tone: string }> {
  const chips: Array<{ text: string; tone: string }> = []
  if (p.packId === currentId.value) chips.push({ text: '正在使用', tone: 'mint' })
  if (p.state === 'installed') chips.push({ text: '已下载', tone: 'plain' })
  if (p.state === 'available') chips.push({ text: '未下载', tone: 'outline' })
  if (p.state === 'needsUpdate') chips.push({ text: '有新版本', tone: 'amber' })
  return chips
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

function setDownload(packId: string, state: DownloadState | undefined): void {
  const next = { ...downloads.value }
  if (state) next[packId] = state
  else delete next[packId]
  downloads.value = next
}

/** 安装：走串行下载队列，但允许用户同时点多个包；每行独立进度。 */
async function install(pack: AvailablePack) {
  const db = app.db.value
  if (!db || downloads.value[pack.packId]) return
  setDownload(pack.packId, { status: 'queued', pct: 0 })
  notice.value = ''
  try {
    const result = await queue.enqueue(db, {
      packId: pack.packId,
      version: pack.version,
      baseUrl: pack.baseUrl,
      onProgress: (p) => {
        if (typeof p.total !== 'number' || p.total <= 0) return
        const ratio = p.received / p.total
        // D-112：下载阶段 0–90%，entries 写入阶段 90–99%
        const pct =
          p.phase === 'entries'
            ? 90 + Math.min(9, Math.round(ratio * 9))
            : Math.min(90, Math.round(ratio * 90))
        setDownload(pack.packId, { status: 'downloading', pct })
      },
    })
    if (result.reason === 'cellular-confirmation') {
      notice.value = '当前不在 Wi-Fi，确认后可用流量下载'
    } else if (result.reason === 'insufficient-space') {
      const need = result.requiredBytes ? `${(result.requiredBytes / 1048576).toFixed(1)} MB` : '未知'
      const free = result.freeBytes ? `${(result.freeBytes / 1048576).toFixed(1)} MB` : '未知'
      notice.value = `空间不足：需要 ${need}，可用 ${free}`
    } else {
      await load()
      await app.reloadCurrent()
      const active = app.currentPackId.value === pack.packId
      notice.value = active
        ? `已安装「${pack.name}」并设为当前词库`
        : `已安装「${pack.name}」，点「使用」切换`
    }
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    setDownload(pack.packId, undefined)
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
  backNav.back({ name: 'words' })
}

/** D-109：安装 ≠ 使用。已安装但不是当前包时，由用户点「使用」显式切换。 */
async function usePack(p: AvailablePack): Promise<void> {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = p.packId
  notice.value = ''
  try {
    const view = await setCurrentPack(db, p.packId)
    app.applyCurrent(view)
    await router.replace({ name: 'home' })
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e)
  } finally {
    busyId.value = ''
  }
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
      <div class="col-a" data-reveal style="--i: 0">
        <label class="search">
          <UIcon name="i-ph-magnifying-glass" />
          <input
            v-model="keyword"
            class="input"
            type="search"
            placeholder="搜索词库 / 分类 / 简介"
            aria-label="搜索词库名称、分类或简介"
          />
        </label>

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

        <div class="row row--wrap" role="group" aria-label="排序">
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
            {{ hasFilters ? '换个关键词或下载状态试试。' : '词库目录暂时读不到，稍后重试。' }}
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
          <section v-for="g in groups" :key="g.id" class="pack-group">
            <button
              class="pack-group__head"
              type="button"
              :aria-expanded="expanded[g.id]"
              @click="toggleGroup(g.id)"
            >
              <span class="tileicon tileicon--sky"><UIcon :name="g.icon" /></span>
              <span class="grow">
                <b>{{ g.name }}</b>
                <span class="meta">{{ g.desc }}</span>
              </span>
              <span class="chip chip--mint">已下载 {{ g.installed }}/{{ g.total }}</span>
              <UIcon :name="expanded[g.id] ? 'i-ph-caret-up' : 'i-ph-caret-down'" />
            </button>

            <div v-if="expanded[g.id]" class="packs">
              <article v-for="p in g.visible" :key="p.packId" class="card pack-card">
                <div class="row row--between">
                  <!-- D-111 / spec 14 §3.12：内容包卡恢复 64px 3D 封面 -->
                  <img class="ill ill--cover" src="/assets/generated/pack-64@2x.webp" alt="" />
                  <span class="grow">
                    <span class="pack__name">{{ p.name }}</span>
                    <span class="pack__desc">
                      {{ descLine(p) }}<template v-if="subName(p)"> · {{ subName(p) }}</template>
                    </span>
                    <span v-if="p.intro" class="pack__intro">{{ p.intro }}</span>
                  </span>
                  <span class="stack stack--sm pack-card__chips">
                    <span
                      v-for="c in stateChips(p)"
                      :key="c.text"
                      class="chip"
                      :class="`chip--${c.tone}`"
                    >
                      {{ c.text }}
                    </span>
                  </span>
                </div>

                <div class="row row--between pack-card__foot">
                  <span class="meta">
                    {{ p.count }} 词
                    <template v-if="p.partCount"> · {{ p.partCount }} 个 Part</template>
                    <template v-if="p.packId === currentId && currentProgress !== null">
                      · 整体 {{ currentProgress }}%
                    </template>
                  </span>
                  <span class="row pack-card__actions">
                    <template v-if="downloads[p.packId]">
                      <span class="chip chip--amber">
                        {{ downloads[p.packId].status === 'queued' ? '排队中' : `下载中 ${downloads[p.packId].pct}%` }}
                      </span>
                    </template>
                    <button
                      v-else-if="p.state === 'available'"
                      class="btn btn--primary btn--sm"
                      type="button"
                      @click="install(p)"
                    >
                      安装
                    </button>
                    <template v-else-if="p.state === 'needsUpdate'">
                      <button
                        v-if="pendingPackId === p.packId"
                        class="btn btn--primary btn--sm"
                        type="button"
                        :disabled="Boolean(busyId)"
                        @click="applyUpdate(p)"
                      >
                        立即更新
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
                        更新
                      </button>
                    </template>
                    <button
                      v-else-if="p.packId !== currentId"
                      class="btn btn--secondary btn--sm"
                      type="button"
                      :disabled="Boolean(busyId)"
                      @click="usePack(p)"
                    >
                      使用
                    </button>
                    <button
                      v-if="p.packId === currentId && p.state !== 'available'"
                      class="btn btn--secondary btn--sm"
                      type="button"
                      @click="openParts(p)"
                    >
                      学习
                    </button>
                    <button class="btn btn--secondary btn--sm" type="button" @click="openPack(p)">
                      详情
                    </button>
                  </span>
                </div>
              </article>

              <button
                v-if="g.rows.length > 4"
                class="link pack-group__more"
                type="button"
                @click="toggleShowAll(g.id)"
              >
                {{ showAll[g.id] ? '收起' : `显示全部 ${g.rows.length} 个` }}
              </button>
            </div>
          </section>

          <p class="meta center">{{ totalLine }}</p>
        </template>
      </div>

      <div class="col-b col-b--detail" data-reveal style="--i: 1">
        <section v-if="currentRow" class="card card--current">
          <div class="row">
            <span class="tileicon tileicon--sky"><UIcon name="i-ph-books" /></span>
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
