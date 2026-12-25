<script setup lang="ts">
/**
 * 口语统一反馈（原型 25 屏 / spec 03 §3 第 5–7 条 / spec 14 §4.2；T-160）
 *
 * 成绩来自 `speakingResults`（评分汇总，卸载口语包后仍可查看）；原始录音只在内存里，
 * 本页生成 Blob URL 供回听，**离开本页即 `release()` 删除**（§5 / AC-S04）。
 * 未评分的轮次显示「未评分」，不认定未掌握；评分不改 FSRS。
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { usePageState, type PageState } from '@/ui/composables/usePageState'
import { createOpId } from '@/kernel/opid'
import type { SpeakingResult, SpeakingRound } from '@/core/speaking'
import { getSpeakingReport, startSpeakingSession } from '@/services/speaking/session'
import { settleSession, type SettleResult } from '@/services/pet/settle'
import { createSpeakingPlayback, type SpeakingPlayback } from '@/services/speaking/playback'
import {
  getSpeakingRecording,
  listSpeakingRecordingTurns,
  releaseSpeakingRecordings,
} from '@/ui/composables/speakingRecordings'
import { userText } from '@/ui/composables/errorText'

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const sessionId = computed(() => String(route.params.sessionId ?? ''))
/**
 * 本页正在展示的会话 id。
 *
 * 离开时 `useRoute()` 已经指向新路由（`params.sessionId` 变成空串），卸载钩子里不能再读
 * `sessionId.value`——否则 `releaseSpeakingRecordings('')` 删不掉任何录音（AC-S04）。
 */
const shownId = ref('')

const loading = ref(true)
const error = ref('')
const actionError = ref('')
const result = ref<SpeakingResult>()
/** D-209：本次结算（幂等读取；宠物关闭时不写 pet 但仍展示）。 */
const reward = ref<SettleResult>()
const restarting = ref(false)
/** 本次对话还留着原始录音的轮次 id（只在内存里，离开本页即删）。 */
const replayTurns = ref<string[]>([])
const playingTurnId = ref('')

let playback: SpeakingPlayback | undefined
let audio: HTMLAudioElement | null = null

const pageState = computed<PageState>(() => (loading.value ? 'loading' : error.value ? 'error' : ''))
usePageState(pageState)

const modeLabel = computed(() => (result.value?.mode === 'part2' ? 'Part 2' : 'Part 1'))
const topMeta = computed(() =>
  result.value ? `${result.value.topic} · ${modeLabel.value} · ${result.value.total} 轮` : '',
)
const headline = computed(() =>
  result.value?.score === null || result.value?.score === undefined
    ? '未评分'
    : `${result.value.score} 分`,
)
const summaryMeta = computed(() => {
  const item = result.value
  if (!item) return ''
  const unscored = item.total - item.scoredCount
  return `${item.total} 轮完成 · ${item.scoredCount} 轮已评分 · ${unscored} 轮未评分`
})

/** 问题位置：所有轮次里得分低于阈值的词（去重，按得分从低到高）。 */
const weakWords = computed(() => {
  const map = new Map<string, number>()
  for (const round of result.value?.rounds ?? []) {
    for (const item of round.weakWords ?? []) {
      const current = map.get(item.word)
      if (current === undefined || item.score < current) map.set(item.word, item.score)
    }
  }
  return [...map.entries()].sort((a, b) => a[1] - b[1]).map(([word, score]) => ({ word, score }))
})

const adviceRows = computed(() =>
  (result.value?.rounds ?? [])
    .map((round, i) => ({ no: i + 1, tip: round.tip, tipErr: round.tipErr }))
    .filter((row) => row.tip || row.tipErr),
)

const replayRows = computed(() =>
  (result.value?.rounds ?? [])
    .map((round, i) => ({ no: i + 1, turnId: round.turnId }))
    .filter((row) => replayTurns.value.includes(row.turnId)),
)

function roundLabel(round: SpeakingRound): string {
  if (round.scored && typeof round.score === 'number') return `${round.score} 分`
  if (round.kind === 'text') return '文字 · 未评分'
  return '跳过 · 未评分'
}

function stopReplay(): void {
  if (audio) {
    audio.onended = null
    audio.onerror = null
    audio.pause()
    audio = null
  }
  playback?.release()
  playback = undefined
  playingTurnId.value = ''
}

/** 回听一轮：PCM → WAV Blob URL；离开本页时统一 `release()`。 */
function replay(turnId: string): void {
  const pcm = getSpeakingRecording(shownId.value, turnId)
  if (!pcm) {
    actionError.value = '这一轮的原始录音已经删除了。'
    return
  }
  stopReplay()
  actionError.value = ''
  playback = createSpeakingPlayback(pcm)
  const element = new Audio(playback.url)
  audio = element
  playingTurnId.value = turnId
  element.onended = () => {
    if (audio === element) stopReplay()
  }
  element.onerror = () => {
    if (audio !== element) return
    stopReplay()
    actionError.value = '这段录音放不出来，可以再练一遍。'
  }
  void element.play().catch(() => {
    stopReplay()
    actionError.value = '浏览器阻止了播放，点一下再试。'
  })
}

async function restart(): Promise<void> {
  const db = app.db.value
  const item = result.value
  if (!db || !item || restarting.value) return
  restarting.value = true
  actionError.value = ''
  try {
    const started = await startSpeakingSession(db, {
      packId: item.packId,
      sceneId: item.sceneId,
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    await router.replace({ name: 'speakingSession', params: { sessionId: started.session.sessionId } })
  } catch (e) {
    actionError.value = `没能再练一遍：${userText(e)}`
  } finally {
    restarting.value = false
  }
}

function exit(): void {
  backNav.back({ name: 'speaking' })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  actionError.value = ''
  result.value = undefined
  shownId.value = sessionId.value
  stopReplay()
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const report = await getSpeakingReport(db, shownId.value)
    if (!report) {
      error.value = '这份成绩不在本机了。'
      return
    }
    result.value = report.result
    replayTurns.value = listSpeakingRecordingTurns(shownId.value)
    reward.value = await settleSession(db, {
      kind: 'speaking',
      summary: { completed: report.result.total },
      opId: `${shownId.value}_settle`,
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

watch(sessionId, () => {
  void load()
}, { immediate: true })

onBeforeUnmount(() => {
  // 离开结果页即删除原始录音：吊销 Blob URL + 清掉内存里的 PCM（AC-S04）。
  stopReplay()
  releaseSpeakingRecordings(shownId.value)
})
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="exit">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          对话完成
          <span class="topbar__sub">{{ topMeta || '口语' }}</span>
        </div>
      </div>
    </div>

    <div class="content content--split content--col-b-plain content--col-b content--detail">
      <template v-if="result">
        <div class="col-a">
          <div v-if="actionError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ actionError }}</span>
          </div>

          <section class="card card--center">
            <img class="ill ill--result" src="/assets/generated/lumi-win@2x.webp" alt="" width="128" height="128" loading="lazy" decoding="async" />
            <span class="card__title">{{ headline }}</span>
            <p class="meta">{{ summaryMeta }}</p>
          </section>

          <div v-if="reward && reward.stars > 0" class="banner banner--ok" role="status">
            <UIcon name="i-ph-star-fill" />
            <span>
              本次奖励：{{ reward.stars }} 颗星 · 能量 {{ reward.energyDelta >= 0 ? '+' : '' }}{{ reward.energyDelta }}<template v-if="reward.dayStreak"> · 连续 {{ reward.dayStreak }} 天</template>
            </span>
          </div>

          <section class="card">
            <span class="card__title">问题位置</span>
            <div v-if="weakWords.length" class="row row--wrap">
              <span v-for="item in weakWords" :key="item.word" class="chip chip--amber">
                {{ item.word }} · {{ item.score }}
              </span>
            </div>
            <p v-else class="meta">没有发现明显的问题词。</p>

            <span class="card__title">参考表达 / 你的回答</span>
            <div class="list">
              <div v-for="(round, i) in result.rounds" :key="round.turnId" class="list__item">
                <b class="part__pct">{{ i + 1 }}</b>
                <span class="grow">
                  <span class="meta">参考：{{ round.sample }}</span>
                  <span v-if="round.text" class="meta">你的回答：{{ round.text }}</span>
                  <span v-else class="meta">你的回答：语音作答（未转写）</span>
                </span>
              </div>
            </div>

            <template v-if="adviceRows.length">
              <span class="card__title">改进建议</span>
              <div class="list">
                <div v-for="row in adviceRows" :key="row.no" class="list__item">
                  <b class="part__pct">{{ row.no }}</b>
                  <span class="grow">
                    <span v-if="row.tip" class="meta">{{ row.tip }}</span>
                    <span v-if="row.tipErr" class="meta">{{ row.tipErr }}</span>
                  </span>
                </div>
              </div>
            </template>
          </section>

          <section class="card">
            <span class="card__title">回听我的录音</span>
            <template v-if="replayRows.length">
              <button
                v-for="row in replayRows"
                :key="row.turnId"
                class="audio audio--label"
                :class="{ 'is-playing': playingTurnId === row.turnId }"
                type="button"
                :aria-label="`回听第 ${row.no} 轮`"
                @click="replay(row.turnId)"
              >
                <UIcon name="i-ph-speaker-high" />
                回听第 {{ row.no }} 轮
              </button>
              <p class="meta">离开这一页就删除原始录音，只保留评分汇总。</p>
            </template>
            <p v-else class="meta">
              这次对话的原始录音已经删除（离开结果页即删），这里只保留评分汇总。
            </p>
          </section>
        </div>

        <div class="col-b">
          <section class="card">
            <span class="card__title">逐轮</span>
            <div class="list">
              <div v-for="(round, i) in result.rounds" :key="round.turnId" class="list__item">
                <b class="part__pct">{{ i + 1 }}</b>
                <span class="grow"><span class="meta">{{ round.prompt }}</span></span>
                <span class="chip" :class="round.scored ? 'chip--mint' : 'chip--outline'">
                  {{ roundLabel(round) }}
                </span>
              </div>
            </div>
          </section>

          <section class="card card--tint">
            <p class="section-title">评分口径</p>
            <p class="meta">完成预设轮次即完成；未评分的一轮显示“未评分”，不认定未掌握。</p>
            <p class="meta">评分不改 FSRS。</p>
          </section>

          <div class="row">
            <button
              class="btn btn--secondary grow"
              type="button"
              :disabled="restarting"
              @click="restart"
            >
              {{ restarting ? '正在准备…' : '再练一遍' }}
            </button>
            <button
              class="btn btn--primary grow"
              type="button"
              @click="router.push({ name: 'speaking' })"
            >
              完成
            </button>
          </div>
        </div>

        <aside class="col-b--detail" aria-label="评分口径">
          <section class="card card--sky">
            <p class="section-title">评分口径</p>
            <p class="meta">完成预设轮次即完成；未评分的一轮显示“未评分”，不认定未掌握。</p>
            <p class="meta">评分不改 FSRS。</p>
          </section>

          <section class="card">
            <p class="section-title">录音</p>
            <p class="meta">现在可以回听；离开这一页就删除原始录音，只保留评分汇总。</p>
          </section>
        </aside>
      </template>

      <div class="state-view" data-state="loading" role="status" aria-live="polite">
        <span v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取成绩…</p>
      </div>

      <div class="state-view" data-state="error">
        <div class="empty" role="alert">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">成绩没能加载</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="router.push({ name: 'speaking' })">
            回口语首页
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
