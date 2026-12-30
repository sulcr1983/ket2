<script setup lang="ts">
/**
 * 词库商店（V2 五大类分组重构；D-101）
 *
 * 结构对齐 V2 商店设计：搜索 / 全部·已安装·未安装 / 五大类分组 / 组内卡片 / 折叠；
 * D-222：状态词统一为「已安装 / 未安装 / 使用中」，与「安装」动作同一套说法；标题不再截断。
 * D-215 起增加「专项练习」组，纳入真题 / 读课文 / 口语三个模块内容包。
 * 数据只走 listStorePacks（词包 + 三模块包）；分类来自 pack-taxonomy（D-100/D-101），不在前端猜。
 *
 * 性能：每组默认只渲染 4 张卡；分组可折叠；“显示全部”才展开该组。
 * 下载：词包使用 createDownloadQueue，允许多个包排队；模块包走各自安装函数。
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { listStorePacks, type StoreModuleKind, type StorePack } from '@/services/content/store-source'
import { setCurrentPack } from '@/services/content/catalog'
import { installQuizPackFromUrl } from '@/services/content/quiz'
import { installReadingPackFromUrl } from '@/services/content/reading'
import { installSpeakingPackFromUrl } from '@/services/content/speaking'
import { createDownloadQueue } from '@/services/content/download'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { userText } from '@/ui/composables/errorText'

const router = useRouter()
const route = useRoute()
const app = useApp()
const backNav = useBackNav()
const queue = createDownloadQueue()

const loading = ref(true)
const error = ref('')
const packs = ref<StorePack[]>([])
const keyword = ref('')
const tab = ref<'all' | 'installed' | 'available'>('all')
const sort = ref<'default' | 'name' | 'recent'>('default')
/** D-226：四分区切换（背单词 / 真题 / 读课文 / 口语），页内 ref，重进商店恢复默认。 */
type StoreSection = 'words' | 'quiz' | 'reading' | 'speaking'
const STORE_SECTIONS: StoreSection[] = ['words', 'quiz', 'reading', 'speaking']
/** 支持从 ?section= 进入指定分区（真题/读课文/口语首页「去词库商店」跳来时定位对应分区）。 */
const section = ref<StoreSection>(
  STORE_SECTIONS.includes(String(route.query.section ?? '') as StoreSection)
    ? (String(route.query.section) as StoreSection)
    : 'words',
)
const busyId = ref('')
const moduleBusy = ref('')
const notice = ref('')
/** D-218：商店操作反馈区分 info / ok / warn / error */
const noticeTone = ref<'info' | 'ok' | 'warn' | 'error'>('info')

function showNotice(text: string, tone: 'info' | 'ok' | 'warn' | 'error' = 'info'): void {
  notice.value = text
  noticeTone.value = tone
}

type DownloadState = { status: 'queued' | 'downloading'; pct: number }
const downloads = ref<Record<string, DownloadState>>({})

const TABS = [
  ['all', '全部'],
  ['installed', '已安装'],
  ['available', '未安装'],
] as const
const SORTS = [
  ['default', '默认排序'],
  ['name', '名称'],
  ['recent', '最近更新'],
] as const

/** T-201：排序收进单一「排序」按钮 + 下拉菜单，默认收起——原首屏 4 层筛选把包卡挤出首屏。 */
const sortOpen = ref(false)
const sortLabel = computed(() => SORTS.find(([key]) => key === sort.value)?.[1] ?? '默认排序')

/** D-226：四个模块分区，每个有独立名称与功能说明；模块包来自 listStorePacks 的 module 字段。 */
interface SectionDef {
  id: StoreSection
  name: string
  desc: string
  icon: string
}
const SECTIONS: SectionDef[] = [
  { id: 'words', name: '背单词', desc: '词库 · 识别 / 词卡 / 朗读 / 拼写', icon: 'i-ph-books-fill' },
  { id: 'quiz', name: '真题', desc: '按真实题型练习与模拟考', icon: 'i-ph-exam-fill' },
  { id: 'reading', name: '读课文', desc: '双语课文 · 逐句音频 · 点词查义', icon: 'i-ph-book-open-text-fill' },
  { id: 'speaking', name: '口语', desc: 'KET 场景对话 · 录音回答 · 逐轮反馈', icon: 'i-ph-chat-centered-fill' },
]
const SECTION_BY_ID = new Map(SECTIONS.map((s) => [s.id, s]))
/** 模块包在四分区里的显示名，复用 SUB_NAMES 的口径。 */
const SECTION_PACK_NAME: Record<Exclude<StoreSection, 'words'>, string> = {
  quiz: '真题',
  reading: '读课文',
  speaking: '口语',
}

interface GroupDef {
  id: string
  name: string
  desc: string
  icon: string
}
const GROUP_DEFS: GroupDef[] = [
  { id: 'modules', name: '专项练习', desc: '真题 · 读课文 · 口语', icon: 'i-ph-lightning-fill' },
  { id: 'cambridge', name: '剑桥考级', desc: 'YLE · KET · PET', icon: 'i-ph-target-fill' },
  { id: 'textbook', name: '教材同步', desc: '人教 · 外研社 · 北师大', icon: 'i-ph-graduation-cap-fill' },
  { id: 'exam-cn', name: '国内考试', desc: '四六级 · 考研 · 专四八', icon: 'i-ph-exam-fill' },
  { id: 'exam-abroad', name: '出国考试', desc: '雅思 · 托福 · GRE · BEC', icon: 'i-ph-airplane-fill' },
  { id: 'basics', name: '启蒙与高频', desc: 'Sight Words · 基础词', icon: 'i-ph-plant-fill' },
]
const OTHER_GROUP: GroupDef = { id: 'other', name: '其他词库', desc: '本机导入 / 未分类', icon: 'i-ph-books-fill' }
const GROUP_BY_ID = new Map([...GROUP_DEFS, OTHER_GROUP].map((g) => [g.id, g]))
const SUB_NAMES: Record<string, string> = {
  quiz: '真题',
  reading: '读课文',
  speaking: '口语',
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

/** D-170：首次使用没有已装词库时，把适合起步的三个包置顶并标注「推荐」。 */
const RECOMMENDED_IDS = new Set(['ket-core-parts', 'ket-1500', 'ket-topic-all'])
const wordPacks = computed(() => packs.value.filter((p) => !p.module))
const showFirstUseHint = computed(
  () =>
    section.value === 'words' &&
    wordPacks.value.length > 0 &&
    !wordPacks.value.some((p) => p.state !== 'available') &&
    !keyword.value.trim() &&
    tab.value === 'all',
)

const currentId = computed(() => app.currentPackId.value)
const currentRow = computed(() => packs.value.find((p) => p.packId === currentId.value))
const currentProgress = computed(() => {
  const detail = app.packDetail.value
  return detail ? Math.round(detail.overall.ratio * 100) : null
})

/** D-226：当前分区的候选包；背单词=词包，其余=对应模块包。 */
const sectionPacks = computed(() =>
  section.value === 'words'
    ? packs.value.filter((p) => !p.module)
    : packs.value.filter((p) => p.module === section.value),
)

/** D-226：模块分区只显示一个分组，词包分区沿用五大类 + 其他。 */
const sectionGroupDefs = computed<GroupDef[]>(() => {
  if (section.value === 'words') return [...GROUP_DEFS, OTHER_GROUP]
  const def = SECTION_BY_ID.get(section.value)!
  return [{ id: `section-${def.id}`, name: def.name, desc: def.desc, icon: def.icon }]
})

// D-351：按目录已有分组选择小封面；本机导入包继续使用默认图。
function packCover(p: StorePack): string {
  if (p.module) return `/assets/generated/${p.module === 'quiz' ? 'exam' : p.module}-44@2x.webp`
  if (p.packId === 'ket-core-parts') return '/assets/generated/store-core-44@2x.webp'
  if (p.packId === 'ket-topic-all') return '/assets/generated/store-topic-44@2x.webp'
  const category = p.group === 'cambridge' ? p.sub : p.group
  return category && ['yle', 'ket', 'pet', 'textbook', 'exam-cn', 'exam-abroad', 'basics'].includes(category)
    ? `/assets/generated/store-${category}-44@2x.webp`
    : '/assets/generated/pack-64@2x.webp'
}

function groupOf(p: StorePack): string {
  if (section.value !== 'words') return `section-${section.value}`
  return p.group && GROUP_BY_ID.has(p.group) ? p.group : 'other'
}

function subName(p: StorePack): string {
  return p.sub ? (SUB_NAMES[p.sub] ?? p.sub) : ''
}

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let rows = sectionPacks.value
  if (tab.value === 'installed') rows = rows.filter((p) => p.state !== 'available')
  else if (tab.value === 'available') rows = rows.filter((p) => p.state === 'available')
  if (kw) {
    const subHit = (p: StorePack) => (subName(p) || '').toLowerCase().includes(kw)
    rows = rows.filter(
      (p) =>
        p.name.toLowerCase().includes(kw) ||
        (p.intro ?? '').toLowerCase().includes(kw) ||
        subHit(p),
    )
  }
  return [...rows]
})

function compareRows(a: StorePack, b: StorePack): number {
  const aInstalled = a.state !== 'available' ? 0 : 1
  const bInstalled = b.state !== 'available' ? 0 : 1
  if (aInstalled !== bInstalled) return aInstalled - bInstalled
  if (showFirstUseHint.value) {
    const aRec = RECOMMENDED_IDS.has(a.packId) ? 0 : 1
    const bRec = RECOMMENDED_IDS.has(b.packId) ? 0 : 1
    if (aRec !== bRec) return aRec - bRec
  }
  if (sort.value === 'recent') {
    return (
      (b.updatedAt ?? b.installedAt ?? 0) - (a.updatedAt ?? a.installedAt ?? 0) ||
      a.name.localeCompare(b.name, 'zh-Hans-CN')
    )
  }
  if (sort.value === 'name') return a.name.localeCompare(b.name, 'zh-Hans-CN')
  // spec / BLUEPRINT §2.2：默认作者预设顺序（目录顺序），名称排序是可选项。
  return (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'zh-Hans-CN')
}

/** 分组总数/已安装数按完整目录算，不随 tab/search 改变。 */
const groupTotals = computed(() => {
  const totals = new Map<string, { total: number; installed: number }>()
  for (const p of sectionPacks.value) {
    const id = groupOf(p)
    const row = totals.get(id) ?? { total: 0, installed: 0 }
    row.total += 1
    if (p.state !== 'available') row.installed += 1
    totals.set(id, row)
  }
  return totals
})

const groups = computed(() => {
  const byGroup = new Map<string, StorePack[]>()
  for (const p of filtered.value) {
    const id = groupOf(p)
    const list = byGroup.get(id) ?? []
    list.push(p)
    byGroup.set(id, list)
  }
  return sectionGroupDefs.value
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
  const total = sectionPacks.value.length
  return n === total ? `共 ${n} 个内容包` : `筛选出 ${n} 个 / 共 ${total} 个内容包`
})

const hasFilters = computed(
  () => Boolean(keyword.value.trim()) || tab.value !== 'all',
)

function clearFilters(): void {
  keyword.value = ''
  tab.value = 'all'
  sort.value = 'default'
}

/** 审计修正：模块分区的分组 id（section-*）不在初始 expanded 表里，必须默认展开，
   否则「共 1 个内容包」却看不到卡片，用户无法安装 / 打开真题 / 读课文 / 口语包。 */
function isExpanded(id: string): boolean {
  return expanded.value[id] !== false
}

function toggleGroup(id: string): void {
  expanded.value = { ...expanded.value, [id]: !isExpanded(id) }
}

function toggleShowAll(id: string): void {
  showAll.value = { ...showAll.value, [id]: !showAll.value[id] }
}

/**
 * D-162：不再显示版本更新提示。
 *
 * 词库更新已改为全量静默（`WordsPage.autoUpdateInstalledPacks`），
 * 让用户为「版本号变了」做决策是多余的心智负担；旧版本在下次打开背单词时会自动升级。
 */
function stateChips(p: StorePack): Array<{ text: string; tone: string }> {
  const recommended =
    showFirstUseHint.value && RECOMMENDED_IDS.has(p.packId)
      ? [{ text: '推荐', tone: 'mint' }]
      : []
  if (p.packId === currentId.value) return [...recommended, { text: '使用中', tone: 'mint' }]
  if (p.state === 'installed' || p.state === 'needsUpdate') {
    return [...recommended, { text: '已安装', tone: 'outline' }]
  }
  return [...recommended, { text: '未安装', tone: 'outline' }]
}

async function load() {
  loading.value = true
  error.value = ''
  notice.value = ''
  noticeTone.value = 'info'
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    packs.value = await listStorePacks(db)
  } catch (e) {
    error.value = userText(e)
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
async function install(pack: StorePack) {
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
      showNotice('当前不在 Wi-Fi，确认后可用流量下载', 'warn')
    } else if (result.reason === 'insufficient-space') {
      const need = result.requiredBytes ? `${(result.requiredBytes / 1048576).toFixed(1)} MB` : '未知'
      const free = result.freeBytes ? `${(result.freeBytes / 1048576).toFixed(1)} MB` : '未知'
      showNotice(`空间不足：需要 ${need}，可用 ${free}`, 'warn')
    } else {
      await load()
      await app.reloadCurrent()
      const active = app.currentPackId.value === pack.packId
      showNotice(
        active ? `已安装「${pack.name}」并设为当前词库` : `已安装「${pack.name}」，点「使用」切换`,
        'ok',
      )
    }
  } catch (e) {
    showNotice(userText(e), 'error')
  } finally {
    setDownload(pack.packId, undefined)
  }
}

/** 模块包安装：真题 / 读课文 / 口语各自走 install*PackFromUrl。 */
async function installModule(pack: StorePack): Promise<void> {
  const db = app.db.value
  if (!db || !pack.module || moduleBusy.value) return
  const updating = pack.state !== 'available'
  moduleBusy.value = pack.packId
  notice.value = ''
  try {
    if (pack.module === 'quiz') await installQuizPackFromUrl(db, { baseUrl: pack.baseUrl })
    else if (pack.module === 'reading') await installReadingPackFromUrl(db, { baseUrl: pack.baseUrl })
    else await installSpeakingPackFromUrl(db, { baseUrl: pack.baseUrl })
    await load()
    showNotice(updating ? `已更新「${pack.name}」` : `已安装「${pack.name}」，可点「打开」进入`, 'ok')
  } catch (e) {
    showNotice(userText(e), 'error')
  } finally {
    moduleBusy.value = ''
  }
}

/* D-156：词库已改为自动更新（前后端分离），本文件不再提供手动更新入口。
   原 updatePack / applyUpdate / deferUpdate 三个函数仅服务于已删除的
   「更新 / 立即更新 / 稍后」按钮，已一并移除，避免无人调用的死代码。 */

function back(): void {
  backNav.back({ name: 'words' })
}

const MODULE_ROUTES: Record<StoreModuleKind, string> = {
  quiz: 'exam',
  reading: 'reading',
  speaking: 'speaking',
}

function openModule(p: StorePack): void {
  if (!p.module) return
  void router.push({ name: MODULE_ROUTES[p.module] })
}

function openRow(p: StorePack): void {
  if (p.module) openModule(p)
  else openPack(p)
}

/** D-109：安装 ≠ 使用。已安装但不是当前包时，由用户点「使用」显式切换。 */
async function usePack(p: StorePack): Promise<void> {
  const db = app.db.value
  if (!db || busyId.value) return
  busyId.value = p.packId
  notice.value = ''
  try {
    const view = await setCurrentPack(db, p.packId)
    app.applyCurrent(view)
    await router.replace({ name: 'home' })
  } catch (e) {
    showNotice(userText(e), 'error')
  } finally {
    busyId.value = ''
  }
}

function openPack(p: StorePack): void {
  router.push({ name: 'pack', params: { packId: p.packId } })
}

/** T-201：选中排序方式后收起下拉菜单。 */
function pickSort(value: 'default' | 'name' | 'recent'): void {
  sort.value = value
  sortOpen.value = false
}

function openParts(p: StorePack): void {
  router.push({ name: 'parts', params: { packId: p.packId } })
}

onMounted(load)
</script>

<template>
  <section class="screen">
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

    <div class="content content--float content--split content--packs">
      <div class="col-a" data-reveal style="--i: 0">
        <div class="section-switch" role="tablist" aria-label="内容模块">
          <button
            v-for="s in SECTIONS"
            :key="s.id"
            type="button"
            role="tab"
            class="section-switch__item"
            :class="{ 'is-on': section === s.id }"
            :aria-selected="section === s.id"
            :title="s.desc"
            @click="section = s.id"
          >
            <UIcon :name="s.icon" />
            <span>{{ s.name }}</span>
          </button>
        </div>

        <div class="pack-toolbar">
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
          <div class="pack-sort">
            <button
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': sortOpen }"
              aria-haspopup="true"
              :aria-expanded="sortOpen"
              aria-label="排序方式"
              @click="sortOpen = !sortOpen"
            >
              {{ sortLabel }}
            </button>
            <div v-if="sortOpen" class="pack-sort__menu" role="group" aria-label="排序方式">
              <button
                v-for="s in SORTS"
                :key="s[0]"
                type="button"
                class="chip chip--outline"
                :class="{ 'is-on': sort === s[0] }"
                :aria-pressed="sort === s[0]"
                @click="pickSort(s[0])"
              >
                {{ s[1] }}
              </button>
            </div>
          </div>
        </div>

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

        <div
          v-if="notice"
          class="banner"
          :class="
            noticeTone === 'error'
              ? 'banner--error'
              : noticeTone === 'ok'
                ? 'banner--ok'
                : noticeTone === 'warn'
                  ? 'banner--warn'
                  : ''
          "
          :role="noticeTone === 'error' ? 'alert' : 'status'"
        >
          <UIcon
            :name="
              noticeTone === 'error'
                ? 'i-ph-warning-circle-fill'
                : noticeTone === 'ok'
                  ? 'i-ph-check-circle-fill'
                  : 'i-ph-info'
            "
          />
          <span>{{ notice }}</span>
        </div>

        <p v-if="showFirstUseHint" class="banner banner--ok" role="status">
          <UIcon name="i-ph-sparkle-fill" />
          <span>
            第一次使用？推荐先装「必背核心词 · 多 Part」（82 词）或「KET 官方词库」（1711 词）。
          </span>
        </p>

        <div v-if="loading" class="packs" role="status" aria-live="polite" aria-busy="true">
          <div v-for="i in 5" :key="i" class="skeleton" />
          <p class="meta">正在读取词库…</p>
        </div>

        <div v-else-if="error" class="empty" role="alert">
          <p class="empty__title">商店没能加载</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="load">重试</button>
        </div>

        <div v-else-if="!filtered.length" class="empty">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">{{ hasFilters ? '没有匹配的词库' : '这里还没有词库' }}</p>
          <p class="meta">
            {{ hasFilters ? '换个关键词或安装状态试试。' : '词库目录暂时读不到，稍后重试。' }}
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
              :aria-expanded="isExpanded(g.id)"
              @click="toggleGroup(g.id)"
            >
              <span class="tileicon tileicon--sky"><UIcon :name="g.icon" /></span>
              <span class="grow">
                <b>{{ g.name }}</b>
                <span class="meta">{{ g.desc }}</span>
              </span>
              <span class="chip chip--mint">已安装 {{ g.installed }}/{{ g.total }}</span>
              <UIcon :name="isExpanded(g.id) ? 'i-ph-caret-up' : 'i-ph-caret-down'" />
            </button>

            <div v-if="isExpanded(g.id)" class="packs">
              <article v-for="p in g.visible" :key="p.packId" class="card pack-card">
                <!-- D-351：封面居中，状态放在操作下方，为长标题留宽。 -->
                <img class="ill ill--cover pack-card__cover" :src="packCover(p)" alt="" width="44" height="44" loading="lazy" decoding="async" />
                <button class="pack-card__main" type="button" @click="openRow(p)">
                  <span class="pack__name">{{ p.name }}</span>
                  <span class="pack__desc">
                    {{ p.intro || p.desc }}
                    <template v-if="p.packId === currentId && currentProgress !== null">
                      · 整体 {{ currentProgress }}%
                    </template>
                  </span>
                </button>
                <span class="pack-card__chips">
                  <span
                    v-for="c in stateChips(p)"
                    :key="c.text"
                    class="chip"
                    :class="`chip--${c.tone}`"
                  >
                    {{ c.text }}
                  </span>
                </span>
                <span class="pack-card__actions">
                  <template v-if="p.module">
                    <span v-if="moduleBusy === p.packId" class="chip chip--amber">安装中</span>
                    <button
                      v-else-if="p.state === 'available'"
                      class="btn btn--list btn--sm"
                      type="button"
                      :disabled="Boolean(moduleBusy)"
                      @click="installModule(p)"
                    >
                      安装
                    </button>
                    <button
                      v-else-if="p.state === 'needsUpdate'"
                      class="btn btn--list btn--sm"
                      type="button"
                      :disabled="Boolean(moduleBusy)"
                      @click="installModule(p)"
                    >
                      更新
                    </button>
                    <button
                      v-else
                      class="btn btn--secondary btn--sm"
                      type="button"
                      @click="openModule(p)"
                    >
                      打开
                    </button>
                  </template>
                  <template v-else-if="downloads[p.packId]">
                    <span class="chip chip--amber">
                      {{ downloads[p.packId].status === 'queued' ? '排队中' : `${downloads[p.packId].pct}%` }}
                    </span>
                  </template>
                  <button
                    v-else-if="p.state === 'available'"
                    class="btn btn--list btn--sm"
                    type="button"
                    @click="install(p)"
                  >
                    安装
                  </button>
                  <!-- D-156：词库支持自动更新（前后端分离），去掉手动「更新 / 立即更新 / 稍后」。
                       新版本状态由 stateChips 的 chip 表达，不再让用户做二次决策。 -->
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
                </span>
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
    </div>
  </section>
</template>
