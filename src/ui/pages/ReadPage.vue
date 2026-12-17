<script setup lang="ts">
/**
 * 朗读关（原型 jade-v3.html `data-screen="speak"` / spec 01 §3.4 / spec 14 §4.2 / 契约 §8.1）
 *
 * 结构**直接采用原型**（card card--stem card--stem-photo stack / stem / audio /
 * stack--sm center / mic / mic__state / mic__timer / wave / card--tint 评分与未评分 /
 * banner--warn），样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 图标一律 Phosphor（spec 14 §2.8 禁止 emoji）。
 *
 * 硬规则：
 * - 讯飞 word 级真实评分；评分不评 FSRS；不落原始录音（只写 events words/read）
 * - 无密钥 / 离线 / 48195 / 麦克风拒绝 / 浏览器不支持 → 降级对比听，明示「未评分」，不用错误色
 * - 「继续」始终可用，不要求满分，不被评分阻塞
 * - 朗读关没有「跳过」概念（spec 01 §5），只有「继续」
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { eidsFromQuery, modulesFromSkip } from '@/ui/composables/useGateQuery'
import { emptyActionRoute, emptySessionCopy } from '@/ui/composables/sessionEmpty'
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { getEntry } from '@/services/content/read'
import type { PoolEntry } from '@/core/pack'
import { getIseKeys } from '@/services/secrets'
import { evaluateWord, type IseKeys, type IseResult } from '@/platform/ise'
import PronDetail from '@/ui/components/PronDetail.vue'
import { startRecording, type RecordingSession } from '@/platform/recorder'
import { submitReading } from '@/services/learning/reading'
import { getGateConfig } from '@/services/settings'
import { useWordAudioPlayer } from '@/ui/composables/useWordAudioPlayer'
import type { ResolvedGateConfig } from '@/core/gates'

type Phase = 'idle' | 'recording' | 'submitting'

const app = useApp()
const route = useRoute()
const router = useRouter()
const session = useLearningSession()

const entry = ref<PoolEntry>()
const audioPlayer = useWordAudioPlayer(() => app.db.value)
const audioHint = audioPlayer.hint

const phase = ref<Phase>('idle')
const score = ref<number | null>(null)
const scored = ref(false)
/** 本次评分的官方明细（词/音节/分维度）；未评分或换词时清空 */
const detail = ref<IseResult | null>(null)
/** 未评分时的原因文案（中性色展示，不用错误色） */
const degradeText = ref('')

let recording: RecordingSession | undefined
const gates = ref<ResolvedGateConfig>()
/** D-170：无密钥时在未评分卡片给家长一个直达配置入口 */
const keys = ref<IseKeys | null>(null)

const packId = computed(() => String(route.params.packId ?? ''))
const item = computed(() => session.current.value)

onMounted(async () => {
  // 必须等启动引导完成（db/deviceId 就绪），否则刷新后 db 为空会直接返回
  await app.boot()
  const db = app.db.value
  if (!db) return
  keys.value = await getIseKeys(db).catch(() => null)
  const kind = (route.query.kind as 'new' | 'review' | 'drill') || 'new'
  const eids = kind === 'drill' ? eidsFromQuery(route.query.eids) : undefined
  const resume = route.query.resume === '1' || route.query.resume === 'true'
  await session.open(db, {
    packId: packId.value,
    kind,
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
    ...(eids ? { eids } : {}),
    ...(resume ? { resume: true } : {}),
  })
  gates.value = await getGateConfig(db, packId.value, modulesFromSkip(route.query.skip))
  await loadCurrent()
})

watch(
  () => session.index.value,
  async () => {
    score.value = null
    scored.value = false
  detail.value = null
    degradeText.value = ''
    audioHint.value = ''
    phase.value = 'idle'
    await loadCurrent()
  },
)

async function loadCurrent(): Promise<void> {
  const db = app.db.value
  const it = item.value
  if (!db || !it) return
  entry.value = await getEntry(db, it.word.eid).catch(() => undefined)
}

async function playSample(): Promise<void> {
  const e = entry.value
  if (!e) return
  audioHint.value = ''
  const ok = await audioPlayer.play(e.eid, {
    missingHint: '这个单词暂时没有示范发音',
    blockedHint: '浏览器阻止了播放，点一下屏幕再试',
  })
  void ok
}

async function toggleRecord(): Promise<void> {
  if (phase.value === 'recording') {
    await stopAndEvaluate()
    return
  }
  if (phase.value === 'submitting') return

  degradeText.value = ''
  score.value = null
  scored.value = false
  detail.value = null

  const started = await startRecording({
    // D-113：孩子读完停顿后 VAD 自动停，直接进入评分，不用再点一次
    onAutoStop: () => {
      void stopAndEvaluate()
    },
  })
  if (!('stop' in started)) {
    degradeText.value = reasonText(started.reason)
    return
  }
  recording = started
  phase.value = 'recording'
}

async function stopAndEvaluate(): Promise<void> {
  const db = app.db.value
  const current = recording
  const e = entry.value
  const it = item.value
  if (!db || !current || !e || !it) return

  phase.value = 'submitting'
  const outcome = await current.stop()
  recording = undefined

  let iseOutcome: Awaited<ReturnType<typeof evaluateWord>>
  if (!outcome.ok) {
    iseOutcome = { ok: false, reason: outcome.reason === 'decode' ? 'invalid-audio' : 'invalid-audio' }
    degradeText.value = reasonText(outcome.reason)
  } else {
    iseOutcome = await evaluateWord({ refText: e.w, pcm: outcome.pcm }, { keys: keys.value })
  }

  if (iseOutcome.ok) {
    scored.value = true
    score.value = iseOutcome.result.score
    detail.value = iseOutcome.result
  } else {
    degradeText.value = reasonText(iseOutcome.reason)
  }

  // 无论是否评分都记录事件（契约 §8.1）：不评 FSRS、不落录音
  await submitReading(db, {
    packId: packId.value,
    eid: it.word.eid,
    outcome: iseOutcome,
    opId: `op_${app.deviceId.value}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    deviceId: app.deviceId.value,
  }).catch(() => {
    // 事件写入失败不阻断朗读关
  })

  phase.value = 'idle'
}

function reasonText(reason: string): string {
  switch (reason) {
    case 'no-key':
      return '语音评分还没开通，这次不评分，可以先听一遍示范发音'
    case 'offline':
      return '当前离线，本次未评分，可以先听一遍示范发音'
    case '48195':
      return '语音服务暂时不可用，本次未评分'
    case 'denied':
      return '没有麦克风权限，本次未评分，可以先听一遍示范发音'
    case 'no-device':
    case 'unsupported':
      return '这台设备暂时无法录音，本次未评分'
    case 'invalid-audio':
    case 'empty':
      return '没有录到声音，本次未评分，可以再试一次'
    default:
      return '语音服务暂时不可用，本次未评分'
  }
}

const micLabel = computed(() => {
  if (phase.value === 'recording') return '停止并评分'
  if (phase.value === 'submitting') return '评分中…'
  return scored.value ? '再读一次' : '点我开始朗读'
})

const statusText = computed(() => {
  if (phase.value === 'recording') return '正在录音…读完稍等，会自动评分'
  if (phase.value === 'submitting') return '正在评分…'
  if (scored.value) return '评分完成'
  return ''
})

const starCount = computed(() => {
  const s = score.value
  if (s === null) return 0
  if (s >= 85) return 3
  if (s >= 70) return 2
  return 1
})

/** 波形 8 根柱子：静态高度（动效克制，不做持续动画） */
const WAVE_HEIGHTS = ['30%', '70%', '45%', '85%', '55%', '35%', '75%', '40%']

async function goNext(): Promise<void> {
  const db = app.db.value
  const config = gates.value
  if (!db || !config) return
  const step = await session.advance(db, app.deviceId.value, config, 'reading')
  if (step.action === 'done') {
    setLastOutcome(step.outcome)
    await router.replace({ name: 'result' })
    return
  }
  await router.replace({
    name: step.step.route,
    params: { packId: packId.value },
    query: {
      ...(route.query.kind ? { kind: String(route.query.kind) } : {}),
      ...(route.query.part ? { part: String(route.query.part) } : {}),
      ...(route.query.skip ? { skip: String(route.query.skip) } : {}),
      ...(route.query.eids ? { eids: String(route.query.eids) } : {}),
      ...(route.query.resume ? { resume: String(route.query.resume) } : {}),
    },
  })
}

async function exit(): Promise<void> {
  recording?.cancel()
  recording = undefined
  await router.replace({ name: 'words' })
}

/** 空态文案与下一步（契约 §1.4：三种空态都不是错误） */
const emptyCopy = computed(() => emptySessionCopy(route.query.kind))

function emptyAction(): void {
  const target = emptyActionRoute(emptyCopy.value, packId.value)
  if (target) void router.replace(target)
  else void exit()
}

onBeforeUnmount(() => {
  recording?.cancel()
  recording = undefined
})
</script>

<template>
  <LearnShell
    :show-aside="false"
    :index="session.index.value + 1"
    :total="session.total.value"
    stage="朗读"
    :can-skip="false"
    primary-label="继续"
    @exit="exit"
    @primary="goNext"
  >
    <div v-if="session.loading.value" class="stack" role="status" aria-live="polite" aria-busy="true">
      <div v-for="i in 3" :key="i" class="skeleton" />
      <p class="meta">正在准备…</p>
    </div>

    <div v-else-if="session.error.value" class="empty" role="alert">
      <p class="empty__title">朗读关没能加载</p>
      <p class="meta">{{ session.error.value }}</p>
    </div>

    <div v-else-if="!session.total.value || !item" class="empty">
      <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
      <p class="empty__title">{{ emptyCopy.title }}</p>
      <p class="meta">{{ emptyCopy.hint }}</p>
      <button class="btn btn--primary" type="button" @click="emptyAction">
        {{ emptyCopy.actionLabel }}
      </button>
      <button v-if="emptyCopy.action !== 'back'" class="btn btn--ghost" type="button" @click="exit">
        返回
      </button>
    </div>

    <section v-else class="card card--stem card--stem-photo stack">
      <div class="stem">
        <p class="stem__word">{{ entry?.w ?? '单词' }}</p>
        <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
        <p v-if="entry?.zh" class="stem__zh">{{ entry.zh }}</p>
      </div>

      <div class="row">
        <button class="audio" type="button" aria-label="听示范" @click="playSample">
          <UIcon name="i-ph-speaker-high" />
        </button>
      </div>

      <div class="stack stack--sm center">
        <button
          class="mic"
          :class="{ 'is-recording': phase === 'recording' }"
          type="button"
          :disabled="phase === 'submitting'"
          :aria-label="micLabel"
          @click="toggleRecord"
        >
          <UIcon name="i-ph-microphone" />
        </button>
        <p class="mic__state">{{ micLabel }}</p>
        <p v-if="statusText" class="mic__timer">{{ statusText }}</p>
        <div v-if="phase === 'recording'" class="wave" aria-hidden="true">
          <i v-for="(h, i) in WAVE_HEIGHTS" :key="i" :style="{ '--h': h }" />
        </div>
      </div>

      <!-- 已评分（原型 speakResult） -->
      <div v-if="scored" class="card card--tint stack stack--sm">
        <div class="row row--between">
          <b>本次评分</b>
          <span class="chip chip--mint">{{ score }} 分</span>
        </div>
        <span class="stars" :aria-label="`${starCount} 星`">
          <UIcon v-for="n in 3" :key="n" :name="n <= starCount ? 'i-ph-star-fill' : 'i-ph-star'" />
        </span>
        <PronDetail :result="detail" />
      </div>

      <!-- 未评分（原型 speakUnscored，中性色不用错误色） -->
      <div v-else-if="degradeText" class="card card--tint stack stack--sm">
        <div class="row row--between">
          <b>本次评分</b>
          <span class="chip chip--outline">未评分</span>
        </div>
        <p class="muted">{{ degradeText }}</p>
        <button
          v-if="!keys"
          class="btn btn--secondary btn--sm"
          type="button"
          @click="router.push({ name: 'xunfei' })"
        >
          去配置讯飞服务
        </button>
      </div>

      <div v-if="audioHint" class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>{{ audioHint }}</span>
      </div>
    </section>
  </LearnShell>
</template>
