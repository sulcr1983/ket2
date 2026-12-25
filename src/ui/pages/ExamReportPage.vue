<script setup lang="ts">
/**
 * 真题成绩报告（原型 08 / spec 02 §3.3 §4.3 / spec 14 §4.2；T-152）
 *
 * 结构沿用原型（lightbar / 总分卡 / 四张数值卡 / 各题型得分 / 错题与解析 / 横屏成绩口径），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 成绩只读 `quizResults`（提交时已生成、不可改）；错题快照随成绩落盘，
 * 「加入背词」才在目标词库建卡（spec 02 §10.5，真题本身不写 FSRS）。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { formatDuration } from '@/ui/composables/quizFormat'
import { createOpId } from '@/kernel/opid'
import type { QuizResult, QuizWrongItem } from '@/core/quiz'
import { getQuizPackMeta, type QuizPackMeta } from '@/services/content/quiz'
import { addWordsToPack } from '@/services/learning/add-words'
import { getQuizReport, listQuizResults, startQuizSession } from '@/services/quiz/session'
import { settleSession, type SettleResult } from '@/services/pet/settle'
import { userText } from '@/ui/composables/errorText'

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const sessionId = computed(() => String(route.params.sessionId ?? ''))
const loading = ref(true)
const error = ref('')
const result = ref<QuizResult>()
const meta = ref<QuizPackMeta>()
const adding = ref('')
const added = ref<Record<string, string>>({})
const actionError = ref('')
const starting = ref(false)
/** D-209：本次结算（幂等读取；宠物关闭时不写 pet 但仍展示）。 */
const reward = ref<SettleResult>()
/** 同一题库上一次成绩（用于「较上次」趋势对比，D-270）。 */
const previous = ref<QuizResult>()

const packName = computed(() => meta.value?.name ?? result.value?.packId ?? '')
const modeLabel = computed(() => (result.value?.mode === 'mock' ? '模拟考' : '练习'))
const headerSub = computed(() => {
  const r = result.value
  if (!r) return ''
  const part = r.partId ? meta.value?.parts.find((item) => item.partId === r.partId)?.name : undefined
  return `${modeLabel.value} · ${part ?? packName.value} · ${r.total} 分`
})
const stars = computed(() => {
  const pct = result.value?.pct ?? 0
  return pct >= 90 ? 3 : pct >= 60 ? 2 : 1
})
const weakPart = computed(() => {
  const parts = (result.value?.byPart ?? []).filter((part) => part.score < part.total)
  return [...parts].sort((a, b) => a.pct - b.pct || b.total - a.total)[0]
})
const hasWordPack = computed(() => Boolean(app.currentPackId.value))
/** 「较上次」按 Part 趋势：同题库、比本次更早的最近一次成绩对比（同 Part 的 pct 差）。 */
function partTrend(partId: string, pct: number): string {
  const prev = previous.value?.byPart.find((part) => part.partId === partId)
  if (!prev) return ''
  const delta = pct - prev.pct
  if (delta > 0) return `↑${delta}`
  if (delta < 0) return `↓${Math.abs(delta)}`
  return '持平'
}

function wrongLabel(item: QuizWrongItem): string {
  if (item.skipped) return '跳过'
  if (item.unanswered) return '未答'
  return '错'
}

function vocabLine(item: QuizWrongItem): string {
  return item.vocab
    .map((vocab) => [vocab.w, vocab.ph ? `/${vocab.ph}/` : '', vocab.zh].filter(Boolean).join(' '))
    .join(' · ')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const report = await getQuizReport(db, sessionId.value)
    if (!report) {
      error.value = '这份成绩不在本机了。'
      return
    }
    result.value = report.result
    meta.value = await getQuizPackMeta(db, report.result.packId)
    const all = await listQuizResults(db, { packId: report.result.packId }).catch(() => [] as QuizResult[])
    previous.value = all.find(
      (item) =>
        item.sessionId !== report.result.sessionId && item.submittedAt < report.result.submittedAt,
    )
    const graded = report.result
    reward.value = await settleSession(db, {
      kind: 'quiz',
      summary: {
        completed: graded.answered,
        accuracy: graded.answered > 0 ? graded.score / graded.answered : 0,
        durationMs: graded.durationMs,
      },
      opId: `${sessionId.value}_settle`,
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function addWords(item: QuizWrongItem): Promise<void> {
  const db = app.db.value
  const packId = app.currentPackId.value
  if (!db || !packId || item.vocab.length === 0 || adding.value) return
  adding.value = item.qid
  actionError.value = ''
  try {
    const outcome = await addWordsToPack(db, {
      packId,
      words: item.vocab.map((vocab) => vocab.w),
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
      source: { module: 'quiz', itemId: item.qid },
    })
    const note = outcome.created.length
      ? `已加入 ${outcome.created.length} 词`
      : outcome.existing.length
        ? '这些词已在词库里'
        : outcome.notInPack.length
          ? '当前词库没有这些词'
          : '词池里没有这些词'
    added.value = { ...added.value, [item.qid]: note }
  } catch (e) {
    actionError.value = `加入背词失败：${userText(e)}`
  } finally {
    adding.value = ''
  }
}

async function practiceWrongs(): Promise<void> {
  const db = app.db.value
  const r = result.value
  if (!db || !r || starting.value || r.wrongs.length === 0) return
  starting.value = true
  actionError.value = ''
  try {
    const { session } = await startQuizSession(db, {
      packId: r.packId,
      mode: 'practice',
      qids: r.wrongs.map((item) => item.qid),
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    await router.push({ name: 'examPractice', params: { sessionId: session.sessionId } })
  } catch (e) {
    actionError.value = `没能开始错题练习：${userText(e)}`
  } finally {
    starting.value = false
  }
}

async function practiceFlagged(): Promise<void> {
  const db = app.db.value
  const r = result.value
  const qids = r?.flagged ?? []
  if (!db || !r || starting.value || qids.length === 0) return
  starting.value = true
  actionError.value = ''
  try {
    const { session } = await startQuizSession(db, {
      packId: r.packId,
      mode: 'practice',
      qids,
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    await router.push({ name: 'examPractice', params: { sessionId: session.sessionId } })
  } catch (e) {
    actionError.value = `没能开始标记题练习：${userText(e)}`
  } finally {
    starting.value = false
  }
}

function back(): void {
  backNav.back({ name: 'exam' })
}

watch(sessionId, () => void load(), { immediate: true })
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回真题" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          成绩报告
          <span class="topbar__sub">{{ headerSub }}</span>
        </div>
      </div>
    </div>

    <div v-if="loading" class="content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在读取成绩…</p>
      </div>
    </div>

    <div v-else-if="error || !result" class="content">
      <div class="empty" role="alert">
        <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
        <p class="empty__title">成绩没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="router.push({ name: 'exam' })">
          回真题首页
        </button>
      </div>
    </div>

    <div v-else class="content content--split content--col-b-plain content--col-b content--detail">
      <div class="col-a">
        <div v-if="actionError" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>{{ actionError }}</span>
        </div>

        <section class="card card--center">
          <img class="ill ill--result" src="/assets/generated/medal@2x.webp" alt="" width="128" height="128" loading="lazy" decoding="async" />
          <span class="card__title">{{ result.score }} / {{ result.total }}</span>
          <p class="meta">正确率 {{ result.pct }}% · 用时 {{ formatDuration(result.durationMs) }}</p>
          <div class="stars" aria-hidden="true">
            <UIcon v-for="n in 3" :key="n" :name="n <= stars ? 'i-ph-star-fill' : 'i-ph-star'" />
          </div>
        </section>

        <div v-if="reward && reward.stars > 0" class="banner banner--ok" role="status">
          <UIcon name="i-ph-star-fill" />
          <span>
            本次奖励：{{ reward.stars }} 颗星 · 能量 {{ reward.energyDelta >= 0 ? '+' : '' }}{{ reward.energyDelta }}<template v-if="reward.dayStreak"> · 连续 {{ reward.dayStreak }} 天</template>
          </span>
        </div>

        <div class="stats">
          <div class="card card--stat card--tint">
            <span class="stats-kpi__icon"><UIcon name="i-ph-seal-check" /></span>
            <div class="stat__value">{{ result.score }}</div>
            <div class="stat__label">答对</div>
          </div>
          <div class="card card--stat card--sky">
            <span class="stats-kpi__icon"><UIcon name="i-ph-target" /></span>
            <div class="stat__value">{{ result.pct }}%</div>
            <div class="stat__label">正确率</div>
          </div>
          <div class="card card--stat card--violet">
            <span class="stats-kpi__icon"><UIcon name="i-ph-clock" /></span>
            <div class="stat__value">{{ formatDuration(result.durationMs) }}</div>
            <div class="stat__label">用时</div>
          </div>
          <div class="card card--stat card--amber">
            <span class="stats-kpi__icon"><UIcon name="i-ph-warning-circle" /></span>
            <div class="stat__value">{{ result.unanswered }}</div>
            <div class="stat__label">未答</div>
          </div>
        </div>

        <section class="card">
          <span class="card__title">各题型得分</span>
          <div v-for="part in result.byPart" :key="part.partId" class="score-row">
            <span>{{ part.name }}</span>
            <span class="progress">
              <span class="progress__fill" :style="{ '--p': part.pct + '%' }" />
            </span>
            <b>{{ part.score }} / {{ part.total }}</b>
            <span v-if="partTrend(part.partId, part.pct)" class="chip chip--outline">
              较上次 {{ partTrend(part.partId, part.pct) }}
            </span>
          </div>
          <p v-if="weakPart" class="meta">
            薄弱题型：{{ weakPart.name }}（{{ weakPart.pct }}%，{{ weakPart.score }} / {{ weakPart.total }}）
          </p>
          <p v-else class="meta">这次全部答对，没有薄弱题型。</p>
        </section>
      </div>

      <div class="col-b">
        <p class="section-title">错题与解析</p>
        <p v-if="!result.wrongs.length" class="meta">这份没有错题。</p>
        <section v-for="item in result.wrongs" :key="item.qid" class="card">
          <div class="row row--between">
            <span class="chip chip--coral">第 {{ item.no }} 题 · {{ wrongLabel(item) }}</span>
            <button
              class="btn btn--list btn--sm"
              type="button"
              :disabled="!hasWordPack || !item.vocab.length || !!adding || !!added[item.qid]"
              :title="hasWordPack ? '把这些词加进当前词库' : '先选一个词库'"
              @click="addWords(item)"
            >
              <UIcon name="i-ph-plus" />
              {{ added[item.qid] ?? (adding === item.qid ? '加入中…' : '加入背词') }}
            </button>
          </div>
          <p v-if="item.prompt" class="qcard__text"><b>{{ item.prompt }}</b></p>
          <p v-if="item.text && item.type !== 'cloze'" class="qcard__text">{{ item.text }}</p>
          <template v-if="item.type === 'mc3'">
            <p class="meta">你的答案：{{ item.yourAnswer ?? '没答' }}</p>
            <p class="meta"><b>正确答案：{{ item.correctAnswer }}</b></p>
          </template>
          <template v-else>
            <p v-for="gap in item.gaps" :key="gap.n" class="meta">
              第 {{ gap.n }} 空：你的「{{ gap.your || '没填' }}」 ·
              <b>正确「{{ gap.correct }}」</b>
            </p>
          </template>
          <details class="details">
            <summary>解析</summary>
            <p v-if="item.explain" class="meta">{{ item.explain }}</p>
            <p v-if="item.vocab.length" class="meta">词汇：{{ vocabLine(item) }}</p>
          </details>
        </section>
      </div>

      <aside class="col-b--detail" aria-label="成绩口径">
        <section class="card card--tint">
          <p class="section-title">这份成绩怎么算</p>
          <p class="meta">每题 1 分（完形每空 1 分）；未答按错处理；标记不影响得分。</p>
          <p class="meta">真题不写 FSRS；错题自动进错题本，可加入背词。</p>
        </section>

        <section class="card">
          <p class="section-title">下一步</p>
          <button
            class="btn btn--secondary btn--block"
            type="button"
            :disabled="!result.wrongs.length || starting"
            @click="practiceWrongs"
          >
            {{ starting ? '正在准备…' : '只练错题' }}
          </button>
          <button
            class="btn btn--secondary btn--block"
            type="button"
            :disabled="!(result.flagged && result.flagged.length) || starting"
            @click="practiceFlagged"
          >
            只练收藏题<template v-if="result.flagged && result.flagged.length">（{{ result.flagged.length }}）</template>
          </button>
          <button
            class="btn btn--secondary btn--block"
            type="button"
            @click="router.push({ name: 'examPack', params: { packId: result.packId } })"
          >
            回题库
          </button>
        </section>
      </aside>
    </div>
  </section>
</template>
