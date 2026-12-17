<script setup lang="ts">
/**
 * 真题模块首页（原型 02 / spec 02 §3.1 / spec 14 §4.2；T-152）
 *
 * 结构沿用原型（hero--exam / content--float content--split / 继续卡 / 题库单行卡 /
 * 今日练习 / 模拟考 / 错题与词汇表入口 / 横屏最近成绩），样式全部来自
 * `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 状态稿（加载 / 空 / 错误）走 `.app[data-state]` + `.state-view`（spec 14 §3.14）；
 * 离线由 App 的 `.offline-bar` 负责，不阻断已装题库。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { usePageState, type PageState } from '@/ui/composables/usePageState'
import { formatDayLabel, formatDuration } from '@/ui/composables/quizFormat'
import { createOpId } from '@/kernel/opid'
import { MOCK_DURATION_MS, MOCK_QUESTION_COUNT, quizProgress, type QuizResult, type QuizSession } from '@/core/quiz'
import { installQuizPackFromUrl, uninstallQuizPack } from '@/services/content/quiz'
import { listAvailableQuizPacks, type AvailableQuizPack } from '@/services/content/quiz-source'
import {
  listDraftQuizSessions,
  listQuizResults,
  startMockQuizSession,
  startQuizSession,
} from '@/services/quiz/session'
import { listQuizWrongs, type QuizWrongEntry } from '@/services/quiz/wrongs'
import { userText } from '@/ui/composables/errorText'

const router = useRouter()
const app = useApp()

const loading = ref(true)
const error = ref('')
const packs = ref<AvailableQuizPack[]>([])
const drafts = ref<QuizSession[]>([])
const results = ref<QuizResult[]>([])
const wrongs = ref<QuizWrongEntry[]>([])
/** 正在安装的题库 id；空串表示空闲。 */
const installing = ref('')
const installError = ref('')
/** 正在开考的入口；空串表示空闲。 */
const starting = ref('')
const actionError = ref('')
const confirmUninstall = ref(false)
const uninstalling = ref(false)
const uninstallError = ref('')

const installed = computed(() => packs.value.filter((pack) => pack.installed))
const primary = computed(() => installed.value[0])
const packId = computed(() => primary.value?.packId ?? '')

const pageState = computed<PageState>(() =>
  loading.value ? 'loading' : error.value ? 'error' : primary.value ? '' : 'empty',
)
usePageState(pageState)

const packDrafts = computed(() => drafts.value.filter((session) => session.packId === packId.value))
const latestDraft = computed(() => packDrafts.value[0])
const mockDraft = computed(() => packDrafts.value.find((session) => session.mode === 'mock'))
const latestResult = computed(() => results.value.find((result) => result.packId === packId.value))
const packWrongs = computed(() => wrongs.value.filter((entry) => entry.packId === packId.value))

const heroSub = computed(() => {
  const meta = primary.value?.installed
  return meta ? `${meta.questionCount} 题 · ${meta.partCount} 个 Part` : 'KET 阅读'
})

const headline = computed(() => {
  if (!primary.value) return '还没有题库'
  const draft = latestDraft.value
  if (draft) return `上次做到第 ${draft.position + 1} 题`
  const result = latestResult.value
  if (result) return `最近一次 ${result.score} / ${result.total}`
  return '从 Part 1 开始'
})

const heroMeta = computed(() => {
  const draft = latestDraft.value
  if (draft) {
    const progress = quizProgress(draft)
    return `已答 ${progress.answered} / ${progress.total} 题 · ${draft.mode === 'mock' ? '模拟考' : '练习'}`
  }
  const result = latestResult.value
  if (result) {
    return `正确率 ${result.pct}% · 用时 ${formatDuration(result.durationMs)} · ${formatDayLabel(result.submittedAt)}`
  }
  const meta = primary.value?.installed
  return meta ? `${primary.value?.name} · 共 ${meta.questionCount} 题` : ''
})

const continueTitle = computed(() => {
  const draft = latestDraft.value
  if (!draft) return '整包练习'
  return partName(draft.partId) ?? '整包练习'
})

const continuePct = computed(() => {
  const draft = latestDraft.value
  if (!draft) return 0
  const progress = quizProgress(draft)
  return progress.total > 0 ? Math.round((progress.answered / progress.total) * 100) : 0
})

const continueMeta = computed(() => {
  const draft = latestDraft.value
  if (!draft) {
    const meta = primary.value?.installed
    return meta ? `共 ${meta.questionCount} 题 · 每题作答后可以看解析` : ''
  }
  const progress = quizProgress(draft)
  return `已答 ${progress.answered} / ${progress.total} 题 · 上次停在第 ${draft.position + 1} 题`
})

const primaryLabel = computed(() => {
  const draft = latestDraft.value
  if (!draft) return '开始练习'
  return draft.mode === 'mock' ? '继续模拟考' : '继续练习'
})

interface PartRow {
  partId: string
  name: string
  state: string
  sub: string
}

const partRows = computed<PartRow[]>(() => {
  const meta = primary.value?.installed
  if (!meta) return []
  return meta.parts.map((part) => {
    const draft = packDrafts.value.find(
      (session) => session.partId === part.partId && quizProgress(session).answered > 0,
    )
    const result = results.value.find(
      (item) => item.packId === meta.packId && item.partId === part.partId,
    )
    if (draft) {
      return {
        partId: part.partId,
        name: part.name,
        state: '进行中',
        sub: `已答 ${quizProgress(draft).answered} / ${part.questionCount} 题`,
      }
    }
    if (result) {
      return {
        partId: part.partId,
        name: part.name,
        state: '已练过',
        sub: `上次正确率 ${result.pct}% · 共 ${part.questionCount} 题`,
      }
    }
    return { partId: part.partId, name: part.name, state: '未开始', sub: `共 ${part.questionCount} 题` }
  })
})

const mockSub = `${MOCK_QUESTION_COUNT} 题 · ${Math.round(MOCK_DURATION_MS / 60_000)} 分钟 · 提交后锁定`

function partName(partId: string | undefined): string | undefined {
  if (!partId) return undefined
  return primary.value?.installed?.parts.find((part) => part.partId === partId)?.name
}

function packDesc(pack: AvailableQuizPack): string {
  const meta = pack.installed
  return meta ? `${meta.questionCount} 题 · ${meta.partCount} 个 Part` : `v${pack.version} · 还没安装`
}

function stateLabel(pack: AvailableQuizPack): string {
  if (pack.state === 'installed') return '已安装'
  if (pack.state === 'needsUpdate') return '有新版本'
  return '未安装'
}

function openSession(session: QuizSession): void {
  void router.push({
    name: session.mode === 'mock' ? 'examMock' : 'examPractice',
    params: { sessionId: session.sessionId },
  })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const [list, draftList, resultList, wrongList] = await Promise.all([
      listAvailableQuizPacks(db),
      listDraftQuizSessions(db),
      listQuizResults(db),
      listQuizWrongs(db),
    ])
    packs.value = list
    drafts.value = draftList
    results.value = resultList
    wrongs.value = wrongList
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function startPractice(partId?: string): Promise<void> {
  const db = app.db.value
  const pack = primary.value
  if (!db || !pack || starting.value) return
  starting.value = partId ?? 'all'
  actionError.value = ''
  try {
    const { session } = await startQuizSession(db, {
      packId: pack.packId,
      mode: 'practice',
      ...(partId ? { partId } : {}),
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    openSession(session)
  } catch (e) {
    actionError.value = `没能开始练习：${userText(e)}`
  } finally {
    starting.value = ''
  }
}

async function startMock(): Promise<void> {
  const db = app.db.value
  const pack = primary.value
  if (!db || !pack || starting.value) return
  const draft = mockDraft.value
  if (draft) {
    openSession(draft)
    return
  }
  starting.value = 'mock'
  actionError.value = ''
  try {
    const { session } = await startMockQuizSession(db, {
      packId: pack.packId,
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    openSession(session)
  } catch (e) {
    actionError.value = `没能开始模拟考：${userText(e)}`
  } finally {
    starting.value = ''
  }
}

/** 只练错题：用错题本里的 qid 开一次普通练习（spec 02 §10.5）。 */
async function practiceWrongs(): Promise<void> {
  const db = app.db.value
  const pack = primary.value
  if (!db || !pack || starting.value || packWrongs.value.length === 0) return
  starting.value = 'wrongs'
  actionError.value = ''
  try {
    const { session } = await startQuizSession(db, {
      packId: pack.packId,
      mode: 'practice',
      qids: packWrongs.value.map((entry) => entry.qid),
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    openSession(session)
  } catch (e) {
    actionError.value = `没能开始错题练习：${userText(e)}`
  } finally {
    starting.value = ''
  }
}

async function install(pack: AvailableQuizPack): Promise<void> {
  const db = app.db.value
  if (!db || installing.value) return
  installing.value = pack.packId
  installError.value = ''
  actionError.value = ''
  try {
    await installQuizPackFromUrl(db, { baseUrl: pack.baseUrl })
    await load()
  } catch (e) {
    installError.value = `安装失败：${userText(e)}`
    actionError.value = installError.value
  } finally {
    installing.value = ''
  }
}

function openPack(pack: AvailableQuizPack): void {
  if (pack.installed) void router.push({ name: 'examPack', params: { packId: pack.packId } })
  else void install(pack)
}

function primaryAction(): void {
  const draft = latestDraft.value
  if (draft) openSession(draft)
  else void startPractice()
}

onMounted(load)

/** 卸载题库（D-194）：删题库、题目与该库的会话 / 成绩；错题本按事件聚合，不受影响。 */
async function uninstall(): Promise<void> {
  const db = app.db.value
  const id = packId.value
  if (!db || !id || uninstalling.value) return
  uninstalling.value = true
  uninstallError.value = ''
  try {
    await uninstallQuizPack(db, id)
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
    <div class="hero hero--img hero--exam">
      <div class="topbar">
        <div class="topbar__title">
          真题
          <span class="topbar__sub">{{ heroSub }}</span>
        </div>
        <button
          v-if="primary"
          class="btn btn--secondary btn--sm"
          type="button"
          aria-label="卸载题库"
          @click="confirmUninstall = true"
        >
          <UIcon name="i-ph-trash" />
          卸载
        </button>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <h1 class="hero__headline">{{ headline }}</h1>
          <p class="hero__meta">{{ heroMeta }}</p>
        </div>
      </div>
    </div>

    <div class="content content--float content--split content--col-b-plain content--col-b content--detail">
      <div class="col-a" data-reveal style="--i: 0">
        <div v-if="actionError" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>{{ actionError }}</span>
        </div>

        <section class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">继续上次</span>
            <img class="card-banner__art" src="/assets/generated/exam@2x.webp" alt="" width="68" height="68" loading="lazy" decoding="async" />
          </div>
          <div class="row row--between">
            <span class="card__title">{{ continueTitle }}</span>
            <span class="chip chip--mint">
              {{ latestDraft ? (latestDraft.mode === 'mock' ? '模拟考中' : '练习中') : '未开始' }}
            </span>
          </div>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': continuePct + '%' }" />
          </div>
          <p class="meta">{{ continueMeta }}</p>
          <button
            class="btn btn--primary btn--block"
            type="button"
            :disabled="!!starting"
            @click="primaryAction"
          >
            {{ starting === 'all' ? '正在准备…' : primaryLabel }}
          </button>
          <button
            class="btn btn--secondary btn--block"
            type="button"
            :disabled="!primary"
            @click="primary && router.push({ name: 'examPack', params: { packId: primary.packId } })"
          >
            选择 Part
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <p class="section-title">题库</p>
        <div class="packs">
          <article v-for="pack in packs" :key="pack.packId" class="card pack-card">
            <img class="pack-card__cover" src="/assets/generated/pack-64@2x.webp" alt="" width="44" height="44" loading="lazy" decoding="async" />
            <button class="pack-card__main" type="button" @click="openPack(pack)">
              <span class="pack__name">{{ pack.name }}</span>
              <span class="pack__desc">{{ packDesc(pack) }}</span>
            </button>
            <span class="pack-card__chips">
              <span
                class="chip"
                :class="pack.state === 'installed' ? 'chip--mint' : pack.state === 'needsUpdate' ? 'chip--amber' : ''"
              >
                {{ stateLabel(pack) }}
              </span>
            </span>
            <span class="pack-card__actions">
              <button
                v-if="pack.state === 'installed'"
                class="btn btn--secondary btn--sm"
                type="button"
                @click="openPack(pack)"
              >
                练习
              </button>
              <button
                v-else
                class="btn btn--list btn--sm"
                type="button"
                :disabled="!!installing"
                @click="install(pack)"
              >
                {{ installing === pack.packId ? '安装中…' : pack.state === 'needsUpdate' ? '更新' : '安装' }}
              </button>
            </span>
          </article>
        </div>

        <!-- 横屏右侧辅助栏的内容：竖屏 / 手机辅助栏隐藏时在主列内联显示（D-186），保证各端都能看到 -->
        <div class="detail-inline">
          <section class="card card--sky">
            <p class="section-title">最近成绩</p>
            <template v-if="latestResult">
              <p class="card__title">{{ latestResult.score }} / {{ latestResult.total }}</p>
              <p class="meta">
                正确率 {{ latestResult.pct }}% · 用时 {{ formatDuration(latestResult.durationMs) }} ·
                {{ formatDayLabel(latestResult.submittedAt) }}
              </p>
              <div class="progress">
                <div class="progress__fill" :style="{ '--p': latestResult.pct + '%' }" />
              </div>
              <button
                class="btn btn--secondary btn--block"
                type="button"
                @click="router.push({ name: 'examReport', params: { sessionId: latestResult.sessionId } })"
              >
                看成绩报告
              </button>
            </template>
            <template v-else>
              <p class="card__title">还没有成绩</p>
              <p class="meta">提交一次练习或模拟考后，这里会显示最近一次得分。</p>
            </template>
          </section>

          <section class="card">
            <p class="section-title">两种模式</p>
            <p class="meta"><b>练习</b>：一题一页，可改答案、跳过、标记，每题后看解析。</p>
            <p class="meta"><b>模拟考</b>：倒计时、暂停停表、自动保存，提交后不能改答案。</p>
          </section>
        </div>
      </div>

      <div class="col-b" data-reveal style="--i: 1">
        <section v-if="partRows.length" class="card">
          <p class="section-title">今日练习</p>
          <button
            v-for="row in partRows"
            :key="row.partId"
            class="task-row"
            type="button"
            :disabled="!!starting"
            @click="startPractice(row.partId)"
          >
            <span class="grow">
              <span class="entry__name">{{ row.name }}</span>
              <span class="entry__sub">{{ row.sub }}</span>
            </span>
            <span class="chip" :class="row.state === '进行中' ? 'chip--mint' : ''">{{ row.state }}</span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <section class="card card--row card--amber">
          <span class="tileicon tileicon--amber"><UIcon name="i-ph-timer" /></span>
          <span class="grow">
            <span class="entry__name">模拟考</span>
            <span class="entry__sub">{{ mockSub }}</span>
          </span>
          <button
            class="btn btn--secondary btn--sm"
            type="button"
            :disabled="!primary || !!starting"
            @click="startMock"
          >
            {{ starting === 'mock' ? '准备中…' : mockDraft ? '继续' : '开始' }}
          </button>
        </section>

        <div class="card list list--compact">
          <button
            class="list__item"
            type="button"
            :disabled="!packWrongs.length || !!starting"
            @click="practiceWrongs"
          >
            <span class="tileicon tileicon--amber"><UIcon name="i-ph-warning-circle-fill" /></span>
            <span class="grow">
              <span class="entry__name">错题</span>
              <span class="entry__sub">
                {{ packWrongs.length ? `真题 ${packWrongs.length} 题 · 点开只练错题` : '还没有错题' }}
              </span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'vocab' })">
            <span class="tileicon tileicon--violet"><UIcon name="i-ph-book-open-fill" /></span>
            <span class="grow">
              <span class="entry__name">词汇表</span>
              <span class="entry__sub">从真题加入的词</span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </div>
      </div>

      <aside class="col-b--detail" aria-label="最近成绩">
        <section class="card card--sky">
          <p class="section-title">最近成绩</p>
          <template v-if="latestResult">
            <p class="card__title">{{ latestResult.score }} / {{ latestResult.total }}</p>
            <p class="meta">
              正确率 {{ latestResult.pct }}% · 用时 {{ formatDuration(latestResult.durationMs) }} ·
              {{ formatDayLabel(latestResult.submittedAt) }}
            </p>
            <div class="progress">
              <div class="progress__fill" :style="{ '--p': latestResult.pct + '%' }" />
            </div>
            <button
              class="btn btn--secondary btn--block"
              type="button"
              @click="router.push({ name: 'examReport', params: { sessionId: latestResult.sessionId } })"
            >
              看成绩报告
            </button>
          </template>
          <template v-else>
            <p class="card__title">还没有成绩</p>
            <p class="meta">提交一次练习或模拟考后，这里会显示最近一次得分。</p>
          </template>
        </section>

        <section class="card">
          <p class="section-title">两种模式</p>
          <p class="meta"><b>练习</b>：一题一页，可改答案、跳过、标记，每题后看解析。</p>
          <p class="meta"><b>模拟考</b>：倒计时、暂停停表、自动保存，提交后不能改答案。</p>
        </section>
      </aside>

      <div class="state-view" data-state="loading" role="status" aria-live="polite">
        <span v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取题库…</p>
      </div>

      <div class="state-view" data-state="empty">
        <div class="empty">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">还没有题库</p>
          <p class="meta">装一个 KET 真题包，题目下载后离线也能练。</p>
          <button
            class="btn btn--primary"
            type="button"
            :disabled="!packs.length || !!installing"
            @click="packs[0] && install(packs[0])"
          >
            {{ installing ? '安装中…' : '安装 KET 阅读题库' }}
          </button>
          <p v-if="installError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ installError }}</span>
          </p>
        </div>
      </div>

      <div class="state-view" data-state="error">
        <div class="empty" role="alert">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">题库读取失败</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="load">重试</button>
        </div>
      </div>
    </div>

    <!-- 危险操作走 Sheet（spec 14 §3.9）：写明影响与可恢复方式 -->
    <SheetShell v-model:open="confirmUninstall" title="卸载题库">
      <span class="card__title">卸载「{{ primary?.name ?? packId }}」？</span>
      <p class="meta">
        删除题目和这个题库的练习记录（含成绩）。错题本按提交事件统计，不受影响；重新安装后可重新开始练。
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
  </section>
</template>
