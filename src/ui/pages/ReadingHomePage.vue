<script setup lang="ts">
/**
 * 读课文模块首页（原型 10 / 17 屏 / spec 04 §3 / spec 14 §4.2；T-156）
 *
 * 结构沿用原型（hero--reading / content--float content--split / 继续卡 / 课文单行卡 /
 * 今日阅读 / 重点词 / 横屏最近阅读与完成口径），样式全部来自 `src/ui/components.css`，
 * 本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 状态稿（加载 / 空 / 错误）走 `.app[data-state]` + `.state-view`（spec 14 §3.14）；
 * 离线由 App 的 `.offline-bar` 负责，不阻断已装课文。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { usePageState, type PageState } from '@/ui/composables/usePageState'
import { confirmedKeyWords, type ReadingPassage } from '@/core/reading'
import {
  installReadingPackFromUrl,
  listReadingPassages,
  uninstallReadingPack,
} from '@/services/content/reading'
import { listAvailableReadingPacks, type AvailableReadingPack } from '@/services/content/reading-source'
import { listReadingProgress, type ReadingProgress } from '@/services/reading/progress'
import { analyzePassageDifficulty } from '@/services/reading/difficulty'
import type { ReadingDifficultyReport } from '@/core/reading-difficulty'
import { userText } from '@/ui/composables/errorText'
import { getLearningSettings, updateLearningSettings } from '@/services/settings'

const router = useRouter()
const app = useApp()

const PAGE_SIZE = 20

const loading = ref(true)
const error = ref('')
const packs = ref<AvailableReadingPack[]>([])
const currentPackId = ref('')
const passages = ref<ReadingPassage[]>([])
const progress = ref<ReadingProgress[]>([])
const continueDifficulty = ref<ReadingDifficultyReport>()
const installing = ref(false)
const installError = ref('')
const confirmUninstall = ref(false)
const helpOpen = ref(false)
const uninstalling = ref(false)
const uninstallError = ref('')
const visibleLimit = ref(PAGE_SIZE)

/** 已安装（或是旧版本）的课文包；多于一个时首页提供切换器，没有就进空态。 */
const installedPacks = computed(() => packs.value.filter((pack) => pack.state !== 'available'))
const installed = computed(
  () =>
    installedPacks.value.find((pack) => pack.packId === currentPackId.value) ??
    installedPacks.value[0],
)
const installable = computed(() => packs.value.find((pack) => pack.state !== 'installed'))
const packId = computed(() => installed.value?.packId ?? '')
const packMeta = computed(() => installed.value?.installed)

const pageState = computed<PageState>(() =>
  loading.value ? 'loading' : error.value ? 'error' : installed.value ? '' : 'empty',
)
usePageState(pageState)

const progressById = computed(() => new Map(progress.value.map((item) => [item.passageId, item])))
const doneCount = computed(() => progress.value.filter((item) => item.completedAt !== undefined).length)
const todayCount = computed(() => {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return progress.value.filter((item) => (item.completedAt ?? 0) >= start).length
})

/** 继续上次：最近更新且没读完的篇；没有就第一篇没读过的；全读完则回到第一篇。 */
const continuePassage = computed<ReadingPassage | undefined>(() => {
  const inProgress = progress.value.find((item) => item.completedAt === undefined)
  if (inProgress) {
    const found = passages.value.find((item) => item.passageId === inProgress.passageId)
    if (found) return found
  }
  return passages.value.find((item) => !progressById.value.has(item.passageId)) ?? passages.value[0]
})

const continueProgress = computed(() =>
  continuePassage.value ? progressById.value.get(continuePassage.value.passageId) : undefined,
)
const continuePct = computed(() => {
  const passage = continuePassage.value
  const item = continueProgress.value
  if (!passage) return 0
  if (item?.completedAt !== undefined) return 100
  if (!item) return 0
  return Math.round(((item.sentenceIndex + 1) / passage.sentences.length) * 100)
})
/** 继续卡上的生词密度（复用 D-249 词汇难度分析，只算当前这一篇，成本低）。 */
const continueNewWordPct = computed(() =>
  continueDifficulty.value ? Math.round(continueDifficulty.value.newWordRatio * 100) : null,
)
async function refreshContinueDifficulty(db: IDBDatabase): Promise<void> {
  continueDifficulty.value = undefined
  const passage = continuePassage.value
  if (!passage) return
  continueDifficulty.value = await analyzePassageDifficulty(db, passage).catch(() => undefined)
}

const unread = computed(() =>
  passages.value.filter((item) => !progressById.value.has(item.passageId)),
)

/** 「换一篇」：当前篇之后第一篇没读过的；没有就回到第一篇没读过的。 */
const anotherPassage = computed<ReadingPassage | undefined>(() => {
  const current = continuePassage.value
  if (!current) return undefined
  const index = passages.value.findIndex((item) => item.passageId === current.passageId)
  const after = passages.value.slice(index + 1).find((item) => !progressById.value.has(item.passageId))
  return after ?? unread.value[0]
})

const todayRows = computed(() => {
  const rows: ReadingPassage[] = []
  const current = continuePassage.value
  if (current) rows.push(current)
  for (const item of unread.value) {
    if (rows.length >= 3) break
    if (item.passageId !== current?.passageId) rows.push(item)
  }
  return rows
})

const visibleRows = computed(() => passages.value.slice(0, visibleLimit.value))
const keyWordCount = computed(() =>
  continuePassage.value ? confirmedKeyWords(continuePassage.value).length : 0,
)

const heroSub = computed(() => {
  const meta = packMeta.value
  return meta ? `${meta.name} · ${meta.passageCount} 篇 · 逐句中英对照` : 'KET 阅读课文'
})
const headline = computed(() => `今天读了 ${todayCount.value} 篇`)
const heroMeta = computed(() =>
  passages.value.length
    ? `共 ${passages.value.length} 篇 · 已读完 ${doneCount.value} 篇 · ${packMeta.value?.audioOkCount ?? 0} 篇有逐句音频`
    : '装一个课文包，离线也能读',
)

function passageMeta(passage: ReadingPassage): string {
  return `${passage.level} · ${passage.sentences.length} 句 · ${passage.words} 词`
}

function stateOf(passage: ReadingPassage): 'done' | 'reading' | 'new' {
  const item = progressById.value.get(passage.passageId)
  if (item?.completedAt !== undefined) return 'done'
  return item ? 'reading' : 'new'
}

function stateLabel(passage: ReadingPassage): string {
  const state = stateOf(passage)
  if (state === 'done') return '已读完'
  if (state === 'new') return '未读'
  const item = progressById.value.get(passage.passageId)
  return `读到第 ${(item?.sentenceIndex ?? 0) + 1} 句`
}

function pctOf(passage: ReadingPassage): number {
  const state = stateOf(passage)
  if (state === 'done') return 100
  if (state === 'new') return 0
  const item = progressById.value.get(passage.passageId)
  return Math.round((((item?.sentenceIndex ?? 0) + 1) / passage.sentences.length) * 100)
}

function open(passageId: string | undefined): void {
  if (!passageId || !packId.value) return
  void router.push({ name: 'readingPassage', params: { packId: packId.value, passageId } })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    packs.value = await listAvailableReadingPacks(db)
    const installedList = packs.value.filter((pack) => pack.state !== 'available')
    const settings = await getLearningSettings(db)
    const wanted = settings.currentReadingPackId
    currentPackId.value =
      wanted && installedList.some((pack) => pack.packId === wanted)
        ? wanted
        : (installedList[0]?.packId ?? '')
    if (!currentPackId.value) {
      passages.value = []
      progress.value = []
      return
    }
    const [list, items] = await Promise.all([
      listReadingPassages(db, currentPackId.value),
      listReadingProgress(db, currentPackId.value),
    ])
    passages.value = list
    progress.value = items
    visibleLimit.value = PAGE_SIZE
    await refreshContinueDifficulty(db)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function install(): Promise<void> {
  const db = app.db.value
  const source = installable.value
  if (!db || !source || installing.value) return
  installing.value = true
  installError.value = ''
  try {
    await installReadingPackFromUrl(db, { baseUrl: source.baseUrl })
    await load()
  } catch (e) {
    installError.value = `安装失败：${userText(e)}`
  } finally {
    installing.value = false
  }
}

/** D-268：切换当前课文包（多包时），并持久化到 settings.currentReadingPackId。 */
async function switchPack(id: string): Promise<void> {
  if (!id || id === currentPackId.value) return
  const db = app.db.value
  if (!db) return
  currentPackId.value = id
  error.value = ''
  try {
    await updateLearningSettings(db, { currentReadingPackId: id })
    const [list, items] = await Promise.all([listReadingPassages(db, id), listReadingProgress(db, id)])
    passages.value = list
    progress.value = items
    visibleLimit.value = PAGE_SIZE
    await refreshContinueDifficulty(db)
  } catch (e) {
    error.value = userText(e)
  }
}

onMounted(load)

/** 卸载课文包（D-194）：删包与课文，阅读进度保留，重装后原样回来。 */
async function uninstall(): Promise<void> {
  const db = app.db.value
  const id = packId.value
  if (!db || !id || uninstalling.value) return
  uninstalling.value = true
  uninstallError.value = ''
  try {
    await uninstallReadingPack(db, id)
    confirmUninstall.value = false
    await load()
  } catch (e) {
    uninstallError.value = userText(e)
  } finally {
    uninstalling.value = false
  }
}
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--reading">
      <div class="topbar">
        <div class="topbar__title">
          读课文
          <span class="topbar__sub">{{ heroSub }}</span>
        </div>
        <div class="row">
          <button
            class="iconbtn"
            type="button"
            aria-label="模块说明"
            @click="helpOpen = true"
          >
            <UIcon name="i-ph-question" />
          </button>
          <button
            v-if="installed"
            class="btn btn--secondary btn--sm"
            type="button"
            aria-label="卸载课文包"
          @click="confirmUninstall = true"
        >
            <UIcon name="i-ph-trash" />
            卸载
          </button>
        </div>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <h1 class="hero__headline">{{ headline }}</h1>
          <p class="hero__meta">{{ heroMeta }}</p>
        </div>
      </div>
    </div>

    <div class="content content--float content--split content--col-b-plain content--module-home">
      <div class="col-a" data-reveal style="--i: 0">
        <div
          v-if="installedPacks.length >= 1"
          class="section-switch"
          role="tablist"
          aria-label="选择课文包"
        >
          <button
            v-for="pack in installedPacks"
            :key="pack.packId"
            class="section-switch__item"
            :class="{ 'is-on': pack.packId === currentPackId }"
            type="button"
            role="tab"
            :aria-selected="pack.packId === currentPackId"
            @click="switchPack(pack.packId)"
          >
            {{ pack.name }}
          </button>
          <button
            class="section-switch__item"
            type="button"
            aria-label="更多内容包"
            @click="router.push({ name: 'packs', query: { section: 'reading' } })"
          >
            ＋ 更多内容包
          </button>
        </div>

        <section v-if="continuePassage" class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">继续上次</span>
            <img class="card-banner__art" src="/assets/generated/reading@2x.webp" alt="" width="68" height="68" loading="lazy" decoding="async" />
          </div>
          <div class="row row--between">
            <span class="card__title">{{ continuePassage.title }}</span>
            <span
              class="chip"
              :class="{
                'chip--mint': stateOf(continuePassage) === 'done',
                'chip--amber': stateOf(continuePassage) === 'reading',
              }"
            >
              {{ stateLabel(continuePassage) }}
            </span>
          </div>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': continuePct + '%' }" />
          </div>
          <p class="meta">
            {{ passageMeta(continuePassage) }} · 已读 {{ continuePct }}%<template v-if="continueNewWordPct !== null"> · 生词约 {{ continueNewWordPct }}%</template>
          </p>
          <button
            class="btn btn--primary btn--block"
            type="button"
            @click="open(continuePassage.passageId)"
          >
            {{ stateOf(continuePassage) === 'reading' ? '继续阅读' : '开始阅读' }}
          </button>
          <button
            v-if="anotherPassage"
            class="btn btn--secondary btn--block"
            type="button"
            @click="open(anotherPassage.passageId)"
          >
            换一篇
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <p class="section-title">课文</p>
        <div class="parts-grid">
          <button
            v-for="passage in visibleRows"
            :key="passage.passageId"
            class="card card--row"
            type="button"
            @click="open(passage.passageId)"
          >
            <span class="grow">
              <b class="entry__name">{{ passage.title }}</b>
              <span class="entry__sub">{{ passageMeta(passage) }}</span>
            </span>
            <span class="stack stack--sm part__right">
              <span
                class="chip"
                :class="{
                  'chip--mint': stateOf(passage) === 'done',
                  'chip--amber': stateOf(passage) === 'reading',
                }"
              >
                {{ stateLabel(passage) }}
              </span>
              <span class="part__pct">{{ pctOf(passage) }}%</span>
            </span>
          </button>
        </div>
        <button
          v-if="visibleLimit < passages.length"
          class="btn btn--secondary btn--block"
          type="button"
          @click="visibleLimit += PAGE_SIZE"
        >
          显示更多（剩余 {{ passages.length - visibleLimit }} 篇）
        </button>
      </div>

      <div class="col-b" data-reveal style="--i: 1">
        <section v-if="todayRows.length" class="card">
          <p class="section-title">今日阅读</p>
          <button
            v-for="passage in todayRows"
            :key="passage.passageId"
            class="task-row"
            type="button"
            @click="open(passage.passageId)"
          >
            <span class="grow">
              <span class="entry__name">{{ passage.title }}</span>
              <span class="entry__sub">{{ passageMeta(passage) }}</span>
            </span>
            <span
              class="chip"
              :class="{
                'chip--mint': stateOf(passage) === 'done',
                'chip--amber': stateOf(passage) === 'reading',
              }"
            >
              {{ stateOf(passage) === 'reading' ? '继续' : stateOf(passage) === 'done' ? '已读完' : '新篇' }}
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <section v-if="keyWordCount > 0 && continuePassage" class="card card--row card--violet">
          <span class="tileicon tileicon--violet"><UIcon name="i-ph-bookmark-simple" /></span>
          <span class="grow">
            <span class="entry__name">重点词</span>
            <span class="entry__sub">本篇 {{ keyWordCount }} 个重点词 · 可在阅读器里加入背词</span>
          </span>
          <button
            class="btn btn--secondary btn--sm"
            type="button"
            @click="open(continuePassage.passageId)"
          >
            查看
          </button>
        </section>
      </div>


      <div class="state-view" data-state="loading" role="status" aria-live="polite">
        <span v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取课文…</p>
      </div>

      <div class="state-view" data-state="empty">
        <div class="empty">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">还没有课文</p>
          <p class="meta">装一个课文包，下载后离线也能读。</p>
          <button
            class="btn btn--primary"
            type="button"
            @click="router.push({ name: 'packs', query: { section: 'reading' } })"
          >
            去词库商店选课文包
          </button>
          <p v-if="!installable" class="meta">暂时没有可安装的课文包。</p>
          <p v-if="installError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ installError }}</span>
          </p>
        </div>
      </div>

      <div class="state-view" data-state="error">
        <div class="empty" role="alert">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">课文读取失败</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="load">重试</button>
        </div>
      </div>
    </div>

    <!-- 危险操作走 Sheet（spec 14 §3.9）：写明影响与可恢复方式 -->
    <SheetShell v-model:open="confirmUninstall" title="卸载课文包">
      <span class="card__title">卸载「{{ packMeta?.name ?? packId }}」？</span>
      <p class="meta">
        只删除课文文件，阅读进度会保留。重新安装后「读到第几句 / 已读完」原样回来。
      </p>
      <p v-if="uninstallError" class="banner banner--error" role="alert">
        <UIcon name="i-ph-warning-circle-fill" />
        <span>{{ uninstallError }}</span>
      </p>
      <div class="row">
        <button
          class="btn btn--danger btn--sm grow"
          type="button"
          :disabled="uninstalling"
          @click="uninstall"
        >
          {{ uninstalling ? '正在卸载…' : '确认卸载' }}
        </button>
        <button
          class="btn btn--secondary btn--sm grow"
          type="button"
          :disabled="uninstalling"
          @click="confirmUninstall = false"
        >
          取消
        </button>
      </div>
    </SheetShell>
    <SheetShell v-model:open="helpOpen" title="读课文模块说明">
      <div class="stack stack--sm">
        <section class="card card--tint stack stack--sm">
          <p class="section-title">读完就算完成</p>
          <p class="meta">读完一篇 = 完成一次阅读任务，结算星星与能量。</p>
          <p class="meta">不按阅读时长估算；阅读完成不代表词汇已掌握。</p>
        </section>
      </div>
    </SheetShell>
  </section>
</template>
