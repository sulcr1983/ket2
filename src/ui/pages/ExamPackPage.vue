<script setup lang="ts">
/**
 * 真题套题详情（原型 03 / spec 02 §3.1 / spec 14 §4.2；T-152）
 *
 * 结构沿用原型（lightbar / content--split / 摘要卡 / Part 列表 / 横屏规则说明），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * Part 状态只来自真实数据：有未提交的练习 → 进行中（已答比例）；
 * 有已提交成绩 → 已练过（最近正确率）；都没有 → 未开始。不编造进度。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { createOpId } from '@/kernel/opid'
import {
  MOCK_DURATION_MS,
  MOCK_QUESTION_COUNT,
  quizProgress,
  type QuizResult,
  type QuizSession,
} from '@/core/quiz'
import { getQuizPackMeta, type QuizPackMeta } from '@/services/content/quiz'
import { listAvailableQuizPacks, type AvailableQuizPack } from '@/services/content/quiz-source'
import {
  listDraftQuizSessions,
  listQuizResults,
  startMockQuizSession,
  startQuizSession,
} from '@/services/quiz/session'
import { userText } from '@/ui/composables/errorText'

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const packId = computed(() => String(route.params.packId ?? ''))
const loading = ref(true)
const error = ref('')
const meta = ref<QuizPackMeta>()
const source = ref<AvailableQuizPack>()
const drafts = ref<QuizSession[]>([])
const results = ref<QuizResult[]>([])
const starting = ref('')
const actionError = ref('')

const latestDraft = computed(() => drafts.value[0])
const mockDraft = computed(() => drafts.value.find((session) => session.mode === 'mock'))

const sizeLine = computed(() => {
  const m = meta.value
  if (!m) return ''
  return `${m.questionCount} 题 · ${m.partCount} 个 Part · 配图 ${m.imageCount} 张`
})

const draftProgress = computed(() => {
  const draft = latestDraft.value
  if (!draft) return null
  const progress = quizProgress(draft)
  return {
    ...progress,
    pct: progress.total > 0 ? Math.round((progress.answered / progress.total) * 100) : 0,
    partName: meta.value?.parts.find((part) => part.partId === draft.partId)?.name ?? '整包练习',
  }
})

interface PartRow {
  partId: string
  name: string
  theme: string
  state: string
  pct: number
  label: string
}

const partRows = computed<PartRow[]>(() => {
  const m = meta.value
  if (!m) return []
  return m.parts.map((part) => {
    const draft = drafts.value.find(
      (session) => session.partId === part.partId && quizProgress(session).answered > 0,
    )
    const result = results.value.find((item) => item.partId === part.partId)
    if (draft) {
      const progress = quizProgress(draft)
      const pct = Math.round((progress.answered / part.questionCount) * 100)
      return {
        partId: part.partId,
        name: part.name,
        theme: `${typeLabel(part.type)} · ${part.questionCount} 题`,
        state: '进行中',
        pct,
        label: `${part.name}，已答 ${progress.answered} / ${part.questionCount} 题`,
      }
    }
    if (result) {
      return {
        partId: part.partId,
        name: part.name,
        theme: `${typeLabel(part.type)} · ${part.questionCount} 题`,
        state: '已练过',
        pct: result.pct,
        label: `${part.name}，最近正确率 ${result.pct}%`,
      }
    }
    return {
      partId: part.partId,
      name: part.name,
      theme: `${typeLabel(part.type)} · ${part.questionCount} 题`,
      state: '未开始',
      pct: 0,
      label: `${part.name}，${part.questionCount} 题，未开始`,
    }
  })
})

const mockSub = `${MOCK_QUESTION_COUNT} 题 · ${Math.round(MOCK_DURATION_MS / 60_000)} 分钟`

function typeLabel(type: string): string {
  if (type === 'cloze') return '填空'
  if (type === 'set-stem') return '共用文本'
  return '3 选 1'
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
    const [packMeta, list, draftList, resultList] = await Promise.all([
      getQuizPackMeta(db, packId.value),
      listAvailableQuizPacks(db),
      listDraftQuizSessions(db, { packId: packId.value }),
      listQuizResults(db, { packId: packId.value }),
    ])
    meta.value = packMeta
    source.value = list.find((pack) => pack.packId === packId.value)
    drafts.value = draftList
    results.value = resultList
    if (!packMeta) error.value = '这个题库不在本机，先回真题首页安装。'
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function startPractice(partId?: string): Promise<void> {
  const db = app.db.value
  if (!db || starting.value) return
  starting.value = partId ?? 'all'
  actionError.value = ''
  try {
    const { session } = await startQuizSession(db, {
      packId: packId.value,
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

/** 每次都开新的一场（继续未提交的那场走上面的主按钮）。 */
async function startMock(): Promise<void> {
  const db = app.db.value
  if (!db || starting.value) return
  starting.value = 'mock'
  actionError.value = ''
  try {
    const { session } = await startMockQuizSession(db, {
      packId: packId.value,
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

function primaryAction(): void {
  const draft = latestDraft.value
  if (draft) openSession(draft)
  else void startPractice()
}

function back(): void {
  backNav.back({ name: 'exam' })
}

// /exam/pack/A → /exam/pack/B 会复用组件，必须按 packId 重新加载
watch(packId, () => void load(), { immediate: true })
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回真题" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          套题详情
          <span class="topbar__sub">{{ meta?.name ?? source?.name ?? packId }}</span>
        </div>
      </div>
    </div>

    <div v-if="loading" class="content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在读取题库…</p>
      </div>
    </div>

    <div v-else-if="error" class="content">
      <div class="empty" role="alert">
        <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
        <p class="empty__title">题库没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="router.push({ name: 'exam' })">
          回真题首页
        </button>
      </div>
    </div>

    <div v-else-if="meta" class="content content--split content--col-b-plain content--col-b content--detail">
      <div class="col-a">
        <div v-if="actionError" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>{{ actionError }}</span>
        </div>

        <section class="card card--row">
          <img class="ill--packcover" src="/assets/generated/pack@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <span class="grow">
            <span class="card__title">{{ meta.name }}</span>
            <span class="row row--wrap">
              <span class="chip">v{{ meta.version }}</span>
              <span class="chip chip--mint">已安装</span>
              <span v-if="meta.level" class="chip chip--outline">{{ meta.level }} · KET</span>
            </span>
            <span class="pack__desc">{{ sizeLine }}</span>
            <span class="pack__intro">
              KET 阅读 Part 1–5：告示与标识、文本匹配、长文理解、选词填空与完形填空。题目随包下载，离线也能练。
            </span>
          </span>
        </section>

        <section v-if="draftProgress" class="card">
          <div class="row row--between">
            <b>未提交的练习</b>
            <b>{{ draftProgress.pct }}%</b>
          </div>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': draftProgress.pct + '%' }" />
          </div>
          <p class="meta">
            {{ draftProgress.partName }} · 已答 {{ draftProgress.answered }} / {{ draftProgress.total }} 题 ·
            停在第 {{ (latestDraft?.position ?? 0) + 1 }} 题
          </p>
        </section>

        <section class="card">
          <span class="card__title">怎么练</span>
          <p class="meta">练习：一题一页，可改答案、跳过、标记，每题后看解析；随时可以提交。</p>
          <p class="meta">模拟考：{{ mockSub }}，倒计时、暂停停表、自动保存，提交后不能改答案。</p>
          <button
            class="btn btn--primary btn--block"
            type="button"
            :disabled="!!starting"
            @click="primaryAction"
          >
            {{
              starting === 'all'
                ? '正在准备…'
                : latestDraft
                  ? latestDraft.mode === 'mock'
                    ? '继续模拟考'
                    : '继续练习'
                  : '开始练习'
            }}
          </button>
          <button
            class="btn btn--secondary btn--block"
            type="button"
            :disabled="!!starting"
            @click="startMock"
          >
            {{
              starting === 'mock'
                ? '正在准备…'
                : mockDraft
                  ? '重新开一场模拟考'
                  : `模拟考（${mockSub}）`
            }}
          </button>
        </section>

        <!-- 横屏右侧辅助栏的内容：竖屏 / 手机辅助栏隐藏时在主列内联显示（D-186） -->
        <div class="detail-inline">
          <section class="card card--tint">
            <p class="section-title">成绩口径</p>
            <p class="meta">每题 1 分（完形每空 1 分）；未答按错处理；标记不影响得分。</p>
            <p class="meta">真题不写 FSRS；错题自动进错题本，可加入背词。</p>
          </section>
        </div>
      </div>

      <div class="col-b">
        <p class="section-title">Part 列表</p>
        <div class="parts-grid">
          <button
            v-for="part in partRows"
            :key="part.partId"
            class="card card--row"
            :class="{ 'card--current': part.partId === latestDraft?.partId }"
            type="button"
            :disabled="!!starting"
            :aria-label="part.label"
            @click="startPractice(part.partId)"
          >
            <span class="grow">
              <b>{{ part.name }}</b>
              <span class="part__theme">{{ part.theme }}</span>
            </span>
            <span class="stack stack--sm part__right">
              <span class="chip" :class="part.state === '进行中' ? 'chip--mint' : ''">{{ part.state }}</span>
              <span class="part__pct">{{ part.pct }}%</span>
            </span>
          </button>
        </div>

        <section class="card card--tint">
          <p class="section-title">练习规则</p>
          <p class="meta">一题一页；可改答案、跳过、标记不确定；每题作答后看解析。</p>
          <p class="meta">练习不评 FSRS；答错进错题本，可加入背词。</p>
        </section>

        <section class="card">
          <details class="details">
            <summary>模拟考规则</summary>
            <p class="meta">倒计时、暂停停表、自动保存；时间到自动提交；提交后不能改答案。</p>
            <p class="meta">未答的题按错题处理并标注；标记不影响得分。</p>
          </details>
        </section>
      </div>

      <aside class="col-b--detail" aria-label="成绩口径">
        <section class="card card--tint">
          <p class="section-title">成绩口径</p>
          <p class="meta">每题 1 分（完形每空 1 分）；未答按错处理；标记不影响得分。</p>
          <p class="meta">真题不写 FSRS；错题自动进错题本，可加入背词。</p>
        </section>
      </aside>
    </div>
  </section>
</template>
