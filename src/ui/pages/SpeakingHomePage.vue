<script setup lang="ts">
/**
 * 口语模块首页（原型 18 屏 / spec 03 §3 / spec 14 §4.2；T-160）
 *
 * 结构沿用原型（hero--speaking / content--float content--split / 继续卡 / 场景单行卡 /
 * 最近反馈 / 横屏评分口径与隐私），样式全部来自 `src/ui/components.css`，
 * 本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 状态稿（加载 / 空 / 错误）走 `.app[data-state]` + `.state-view`（spec 14 §3.14）；
 * 离线由 App 的 `.offline-bar` 负责，不阻断已装场景（文本流程可走完）。
 * 数字全部来自真实数据：完成记录（`listSpeakingResults`）与进行中的会话（`listActiveSpeakingSessions`）。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { usePageState, type PageState } from '@/ui/composables/usePageState'
import type { SpeakingScene } from '@/core/pack'
import type { SpeakingResult, SpeakingSession } from '@/core/speaking'
import {
  installSpeakingPackFromUrl,
  listSpeakingScenes,
  uninstallSpeakingPack,
} from '@/services/content/speaking'
import {
  listAvailableSpeakingPacks,
  type AvailableSpeakingPack,
} from '@/services/content/speaking-source'
import { listActiveSpeakingSessions, listSpeakingResults } from '@/services/speaking/session'
import { userText } from '@/ui/composables/errorText'
import { getLearningSettings, updateLearningSettings } from '@/services/settings'

const router = useRouter()
const app = useApp()

const PAGE_SIZE = 20

const loading = ref(true)
const error = ref('')
const packs = ref<AvailableSpeakingPack[]>([])
const currentPackId = ref('')
const scenes = ref<SpeakingScene[]>([])
const results = ref<SpeakingResult[]>([])
const sessions = ref<SpeakingSession[]>([])
const installing = ref(false)
const installError = ref('')
const confirmUninstall = ref(false)
const helpOpen = ref(false)
const uninstalling = ref(false)
const uninstallError = ref('')
const visibleLimit = ref(PAGE_SIZE)

/** 已安装（或是旧版本）的口语包；多于一个时首页提供切换器，没有就进空态。 */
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

const sessionByScene = computed(() => new Map(sessions.value.map((item) => [item.sceneId, item])))
/** 每个场景最近一次成绩（`listSpeakingResults` 已按完成时间倒序）。 */
const resultByScene = computed(() => {
  const map = new Map<string, SpeakingResult>()
  for (const result of results.value) if (!map.has(result.sceneId)) map.set(result.sceneId, result)
  return map
})

const todayStart = computed(() => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
})
const todayResults = computed(() =>
  results.value.filter((result) => result.completedAt >= todayStart.value),
)
/** 今天说了几句 = 今天完成的对话里走过的轮次总数。 */
const todayTurns = computed(() => todayResults.value.reduce((sum, item) => sum + item.total, 0))
const scoredResults = computed(() => results.value.filter((result) => result.score !== null))
const avgScore = computed(() =>
  scoredResults.value.length
    ? Math.round(
        scoredResults.value.reduce((sum, item) => sum + (item.score ?? 0), 0) /
          scoredResults.value.length,
      )
    : null,
)

/** 继续上次：最近更新的未完成会话。 */
const continueSession = computed(() => sessions.value[0])
const continueScene = computed(() =>
  continueSession.value
    ? scenes.value.find((scene) => scene.sceneId === continueSession.value?.sceneId)
    : undefined,
)
const continuePct = computed(() => {
  const session = continueSession.value
  if (!session || session.turnIds.length === 0) return 0
  return Math.round((session.turnIndex / session.turnIds.length) * 100)
})
const continueLabel = computed(() => {
  const session = continueSession.value
  if (!session) return ''
  return `第 ${Math.min(session.turnIndex + 1, session.turnIds.length)} / ${session.turnIds.length} 轮`
})

/** 「换个场景」：当前场景之后第一个没练过的；没有就回到第一个没练过的。 */
const anotherScene = computed<SpeakingScene | undefined>(() => {
  const current = continueScene.value
  if (!current) return undefined
  const untouched = (scene: SpeakingScene): boolean =>
    !sessionByScene.value.has(scene.sceneId) && !resultByScene.value.has(scene.sceneId)
  const index = scenes.value.findIndex((scene) => scene.sceneId === current.sceneId)
  return scenes.value.slice(index + 1).find(untouched) ?? scenes.value.find(untouched)
})

const visibleRows = computed(() => scenes.value.slice(0, visibleLimit.value))

const heroSub = computed(() => {
  const meta = packMeta.value
  return meta ? `${meta.name} · ${meta.sceneCount} 个场景 · ${meta.turnCount} 轮` : 'KET 口语 Part 1 · Part 2'
})
const headline = computed(() => {
  if (todayTurns.value > 0) return `今天说了 ${todayTurns.value} 句`
  if (results.value.length) return '今天还没开口'
  return '选一个场景开始说'
})
const heroMeta = computed(() => {
  if (!scenes.value.length) return '装一个口语包，离线也能练文本流程'
  const score = avgScore.value === null ? '' : ` · 平均 ${avgScore.value} 分`
  return `共 ${scenes.value.length} 个场景 · 已完成 ${results.value.length} 次对话${score}`
})

function modeLabel(scene: SpeakingScene): string {
  return scene.mode === 'part2' ? 'Part 2' : 'Part 1'
}

function sceneMeta(scene: SpeakingScene): string {
  return `${modeLabel(scene)} · ${scene.turns.length} 轮`
}

function stateOf(scene: SpeakingScene): 'active' | 'done' | 'new' {
  if (sessionByScene.value.has(scene.sceneId)) return 'active'
  return resultByScene.value.has(scene.sceneId) ? 'done' : 'new'
}

function stateLabel(scene: SpeakingScene): string {
  const state = stateOf(scene)
  if (state === 'active') {
    const session = sessionByScene.value.get(scene.sceneId)
    const total = session?.turnIds.length ?? scene.turns.length
    return `第 ${Math.min((session?.turnIndex ?? 0) + 1, total)} / ${total} 轮`
  }
  if (state === 'done') {
    const result = resultByScene.value.get(scene.sceneId)
    return result?.score === null || result?.score === undefined
      ? '已练 · 未评分'
      : `${result.score} 分`
  }
  return '未练'
}

function resultSub(result: SpeakingResult): string {
  const score = result.score === null ? '未评分' : `${result.score} 分`
  return `${result.topic} · ${score} · ${result.scoredCount}/${result.total} 轮已评分`
}

function openScene(sceneId: string | undefined): void {
  if (!sceneId || !packId.value) return
  void router.push({ name: 'speakingScene', params: { packId: packId.value, sceneId } })
}

function openSession(sessionId: string | undefined): void {
  if (!sessionId) return
  void router.push({ name: 'speakingSession', params: { sessionId } })
}

function openResult(sessionId: string): void {
  void router.push({ name: 'speakingResult', params: { sessionId } })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    packs.value = await listAvailableSpeakingPacks(db)
    const installedList = packs.value.filter((pack) => pack.state !== 'available')
    const settings = await getLearningSettings(db)
    const wanted = settings.currentSpeakingPackId
    currentPackId.value =
      wanted && installedList.some((pack) => pack.packId === wanted)
        ? wanted
        : (installedList[0]?.packId ?? '')
    if (!currentPackId.value) {
      scenes.value = []
      results.value = []
      sessions.value = []
      return
    }
    const [sceneList, resultList, sessionList] = await Promise.all([
      listSpeakingScenes(db, currentPackId.value),
      listSpeakingResults(db, { packId: currentPackId.value }),
      listActiveSpeakingSessions(db, currentPackId.value),
    ])
    scenes.value = sceneList
    results.value = resultList
    sessions.value = sessionList
    visibleLimit.value = PAGE_SIZE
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
    await installSpeakingPackFromUrl(db, { baseUrl: source.baseUrl })
    await load()
  } catch (e) {
    installError.value = `安装失败：${userText(e)}`
  } finally {
    installing.value = false
  }
}

/** D-268：切换当前口语包（多包时），并持久化到 settings.currentSpeakingPackId。 */
async function switchPack(id: string): Promise<void> {
  if (!id || id === currentPackId.value) return
  const db = app.db.value
  if (!db) return
  currentPackId.value = id
  error.value = ''
  try {
    await updateLearningSettings(db, { currentSpeakingPackId: id })
    const [sceneList, resultList, sessionList] = await Promise.all([
      listSpeakingScenes(db, id),
      listSpeakingResults(db, { packId: id }),
      listActiveSpeakingSessions(db, id),
    ])
    scenes.value = sceneList
    results.value = resultList
    sessions.value = sessionList
    visibleLimit.value = PAGE_SIZE
  } catch (e) {
    error.value = userText(e)
  }
}

onMounted(load)

/** 卸载口语包（D-198 第 6 条）：删场景与进行中的会话，成绩保留，重装后原样回来。 */
async function uninstall(): Promise<void> {
  const db = app.db.value
  const id = packId.value
  if (!db || !id || uninstalling.value) return
  uninstalling.value = true
  uninstallError.value = ''
  try {
    await uninstallSpeakingPack(db, id)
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
    <div class="hero hero--img hero--speaking">
      <div class="topbar">
        <div class="topbar__title">
          口语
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
            aria-label="卸载口语包"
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
        <section v-if="continueScene && continueSession" class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">继续上次</span>
            <img class="card-banner__art" src="/assets/generated/speaking@2x.webp" alt="" width="68" height="68" loading="lazy" decoding="async" />
          </div>
          <div class="row row--between">
            <span class="card__title">{{ continueScene.topic }}</span>
            <span class="chip chip--amber">{{ continueLabel }}</span>
          </div>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': continuePct + '%' }" />
          </div>
          <p class="meta">
            {{ sceneMeta(continueScene) }} · 已答 {{ continueSession.turnIndex }} 轮
          </p>
          <button
            class="btn btn--primary btn--block"
            type="button"
            @click="openSession(continueSession.sessionId)"
          >
            继续对话
          </button>
          <button
            v-if="anotherScene"
            class="btn btn--secondary btn--block"
            type="button"
            @click="openScene(anotherScene.sceneId)"
          >
            换个场景
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <p class="section-title">场景</p>
        <div class="parts-grid">
          <button
            v-for="scene in visibleRows"
            :key="scene.sceneId"
            class="card card--row"
            :class="{ 'card--current': continueScene?.sceneId === scene.sceneId }"
            type="button"
            @click="openScene(scene.sceneId)"
          >
            <span
              class="tileicon"
              :class="scene.mode === 'part2' ? 'tileicon--sky' : 'tileicon--mint'"
            >
              <UIcon :name="scene.mode === 'part2' ? 'i-ph-image' : 'i-ph-microphone'" />
            </span>
            <span class="grow">
              <b class="entry__name">{{ scene.topic }} · {{ modeLabel(scene) }}</b>
              <span class="part__theme">{{ scene.turns[0]?.prompt }}</span>
            </span>
            <span class="stack stack--sm part__right">
              <span
                class="chip"
                :class="{
                  'chip--mint': stateOf(scene) === 'done',
                  'chip--amber': stateOf(scene) === 'active',
                }"
              >
                {{ stateLabel(scene) }}
              </span>
              <span class="part__pct">{{ scene.turns.length }} 轮</span>
            </span>
          </button>
        </div>
        <button
          v-if="visibleLimit < scenes.length"
          class="btn btn--secondary btn--block"
          type="button"
          @click="visibleLimit += PAGE_SIZE"
        >
          显示更多（剩余 {{ scenes.length - visibleLimit }} 个）
        </button>
      </div>

      <div class="col-b" data-reveal style="--i: 1">
        <section class="card card--tint">
          <div class="row row--between">
            <span class="wordcard__block-title">
              <span class="wordcard__icon wordcard__icon--sky"><UIcon name="i-ph-microphone" /></span>
              <span class="wordcard__label">当前口语包</span>
            </span>
            <span class="chip chip--mint">正在使用</span>
          </div>
          <p class="card__title">{{ installed?.name || '尚未选择口语包' }}</p>
          <p class="meta">{{ packMeta?.sceneCount ?? scenes.length }} 个场景 · {{ packMeta?.turnCount ?? 0 }} 轮</p>
          <div v-if="installedPacks.length > 1" class="row row--wrap">
            <button
              v-for="pack in installedPacks"
              :key="pack.packId"
              class="chip"
              :class="{ 'chip--mint': pack.packId === currentPackId }"
              type="button"
              @click="switchPack(pack.packId)"
            >
              {{ pack.name }}
            </button>
          </div>
          <button
            class="link"
            type="button"
            @click="router.push({ name: 'packs', query: { section: 'speaking' } })"
          >
            更多内容包 →
          </button>
        </section>

        <section class="card">
          <p class="section-title">最近反馈</p>
          <template v-if="results.length">
            <button
              v-for="result in results.slice(0, 3)"
              :key="result.sessionId"
              class="task-row"
              type="button"
              @click="openResult(result.sessionId)"
            >
              <span class="grow">
                <span class="entry__name">{{ result.topic }}</span>
                <span class="entry__sub">{{ resultSub(result) }}</span>
              </span>
              <span class="chip chip--outline">看成绩</span>
              <UIcon name="i-ph-caret-right" />
            </button>
          </template>
          <p v-else class="meta">完成一次对话后，这里会显示评分与问题位置。</p>
        </section>
      </div>


      <div class="state-view" data-state="loading" role="status" aria-live="polite">
        <span v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取场景…</p>
      </div>

      <div class="state-view" data-state="empty">
        <div class="empty">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">还没有场景</p>
          <p class="meta">装一个口语包，下载后离线也能练文本流程。</p>
          <button
            class="btn btn--primary"
            type="button"
            @click="router.push({ name: 'packs', query: { section: 'speaking' } })"
          >
            去词库商店选口语包
          </button>
          <p v-if="!installable" class="meta">暂时没有可安装的口语包。</p>
          <p v-if="installError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ installError }}</span>
          </p>
        </div>
      </div>

      <div class="state-view" data-state="error">
        <div class="empty" role="alert">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">场景读取失败</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="load">重试</button>
        </div>
      </div>
    </div>

    <!-- 危险操作走 Sheet（spec 14 §3.9）：写明影响与可恢复方式 -->
    <SheetShell v-model:open="confirmUninstall" title="卸载口语包">
      <span class="card__title">卸载「{{ packMeta?.name ?? packId }}」？</span>
      <p class="meta">
        只删除场景和没走完的对话，成绩会保留。重新安装后「最近反馈」里的评分原样回来。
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
    <SheetShell v-model:open="helpOpen" title="口语模块说明">
      <div class="stack stack--sm">
        <section class="card card--tint stack stack--sm">
          <p class="section-title">怎么算完成</p>
          <p class="meta">把预设轮次说完就算完成，不要求发音满分。</p>
          <p class="meta">评分只作参考，不是唯一依据。</p>
        </section>
        <section class="card stack stack--sm">
          <p class="section-title">隐私</p>
          <p class="meta">录音只在结果页临时保留，可回听；离开即删除，不进备份与同步。</p>
        </section>
      </div>
    </SheetShell>
  </section>
</template>
