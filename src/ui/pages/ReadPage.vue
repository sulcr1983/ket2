<script setup lang="ts">
/**
 * 朗读关（spec 01 §3.4 / spec 14 §4.2 / 契约 §8.1）
 *
 * 硬规则：
 * - 讯飞 word 级真实评分；评分不评 FSRS；不落原始录音（只写 events words/read）
 * - 无密钥 / 离线 / 48195 / 麦克风拒绝 / 浏览器不支持 → 降级对比听，明示「未评分」，不用错误色
 * - 「继续」始终可用，不要求满分，不被评分阻塞
 * - 朗读关没有「跳过」概念（spec 01 §5），只有「继续」
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { getEntry } from '@/services/content/read'
import type { PoolEntry } from '@/core/pack'
import { getWordAudio } from '@/services/audio/word-audio'
import { getIseKeys } from '@/services/secrets'
import { evaluateWord, type IseKeys } from '@/platform/ise'
import { startRecording, type RecordingSession } from '@/platform/recorder'
import { submitReading } from '@/services/learning/reading'
import { getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'

type Phase = 'idle' | 'recording' | 'submitting'

const app = useApp()
const route = useRoute()
const router = useRouter()
const session = useLearningSession()

const entry = ref<PoolEntry>()
const audioUrl = ref('')
const audioHint = ref('')

const phase = ref<Phase>('idle')
const score = ref<number | null>(null)
const scored = ref(false)
/** 未评分时的原因文案（中性色展示，不用错误色） */
const degradeText = ref('')

let recording: RecordingSession | undefined
const gates = ref<ResolvedGateConfig>()
let keys: IseKeys | null = null

const packId = computed(() => String(route.params.packId ?? ''))
const item = computed(() => session.current.value)

onMounted(async () => {
  // 必须等启动引导完成（db/deviceId 就绪），否则刷新后 db 为空会直接返回
  await app.boot()
  const db = app.db.value
  if (!db) return
  keys = await getIseKeys(db).catch(() => null)
  await session.open(db, {
    packId: packId.value,
    kind: (route.query.kind as 'new' | 'review' | 'drill') || 'new',
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
  })
  gates.value = await getGateConfig(db, packId.value)
  await loadCurrent()
})

watch(
  () => session.index.value,
  async () => {
    score.value = null
    scored.value = false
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
  const db = app.db.value
  const e = entry.value
  if (!db || !e) return
  audioHint.value = ''
  try {
    const res = await getWordAudio(db, e.eid)
    if (res.status === 'missing') {
      // 不是错误，静默降级（契约 §8.2）
      audioHint.value = '这个单词暂时没有示范发音'
      return
    }
    if (res.status === 'failed') {
      audioHint.value = '发音加载失败，可以再试一次'
      return
    }
    if (res.url) {
      audioUrl.value = res.url
      new Audio(res.url).play().catch(() => {
        audioHint.value = '浏览器阻止了播放，点一下屏幕再试'
      })
    }
  } catch {
    audioHint.value = '发音暂时播不了'
  }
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

  const started = await startRecording()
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
    iseOutcome = await evaluateWord({ refText: e.w, pcm: outcome.pcm }, { keys })
  }

  if (iseOutcome.ok) {
    scored.value = true
    score.value = iseOutcome.result.score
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
      return '还没配置讯飞密钥，本次未评分，可以先听一遍示范发音'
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

const starText = computed(() => {
  const s = score.value
  if (s === null) return ''
  if (s >= 85) return '★★★'
  if (s >= 70) return '★★☆'
  return '★☆☆'
})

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
    },
  })
}

async function exit(): Promise<void> {
  recording?.cancel()
  recording = undefined
  await router.replace({ name: 'words' })
}

onBeforeUnmount(() => {
  recording?.cancel()
  recording = undefined
})
</script>

<template>
  <LearnShell
    :index="session.index.value + 1"
    :total="session.total.value"
    stage="朗读"
    :can-skip="false"
    primary-label="继续"
    @exit="exit"
    @primary="goNext"
  >
    <div v-if="session.loading.value" class="hint">正在准备…</div>

    <div v-else-if="session.error.value" class="hint hint--error">{{ session.error.value }}</div>

    <div v-else-if="!item" class="hint">暂时没有可以朗读的单词</div>

    <div v-else class="read">
      <div class="word">
        <p class="word__text">{{ entry?.w ?? '单词' }}</p>
        <p v-if="entry?.ph" class="word__ph">{{ entry.ph }}</p>
        <p v-if="entry?.zh" class="word__zh">{{ entry.zh }}</p>
      </div>

      <button class="sample" type="button" @click="playSample">
        <span aria-hidden="true">🔊</span>
        听示范
      </button>
      <p v-if="audioHint" class="hint-line">{{ audioHint }}</p>

      <div class="mic-zone">
        <button
          class="mic"
          :class="{ 'mic--on': phase === 'recording' }"
          type="button"
          :disabled="phase === 'submitting'"
          :aria-label="micLabel"
          @click="toggleRecord"
        >
          <span class="mic__icon" aria-hidden="true">🎤</span>
        </button>
        <p class="mic__label">{{ micLabel }}</p>
        <p v-if="statusText" class="mic__status">{{ statusText }}</p>
      </div>

      <div v-if="scored" class="score">
        <p class="score__value">{{ score }}<span class="score__unit">分</span></p>
        <p class="score__stars" aria-hidden="true">{{ starText }}</p>
      </div>

      <p v-if="degradeText" class="degrade">{{ degradeText }}</p>
    </div>
  </LearnShell>
</template>

<style scoped>
.read {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) 0;
}

.word {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}

.word__text {
  margin: 0;
  font-size: var(--fs-word);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.word__ph {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.word__zh {
  margin: 0;
  font-size: var(--fs-body);
  color: var(--color-text-muted);
}

.sample {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--tap-min);
  padding: 0 var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.hint-line {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.mic-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.mic {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border: 2px solid var(--color-accent-mint-border);
  border-radius: 50%;
  background: var(--color-accent-mint-container);
  cursor: pointer;
}

/* 录音中只做静态高亮，不做脉冲动画（spec 14 §6 动效克制） */
.mic--on {
  border-color: var(--color-primary);
  background: var(--color-primary);
}

.mic--on .mic__icon {
  filter: grayscale(1) brightness(3);
}

.mic__icon {
  font-size: 36px;
  line-height: 1;
}

.mic__label {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.mic__status {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.score {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: var(--space-3) var(--space-5);
  border-radius: var(--radius-card);
  background: var(--color-accent-amber-container);
}

.score__value {
  margin: 0;
  font-size: var(--fs-title);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.score__unit {
  margin-left: 2px;
  font-size: var(--fs-meta);
}

.score__stars {
  margin: 0;
  font-size: var(--fs-body);
  letter-spacing: 0.2em;
}

/* 未评分：中性色，不用错误色（spec 14 §4.2） */
.degrade {
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  text-align: center;
}

.hint {
  margin: 0;
  padding: var(--space-4);
  color: var(--color-text-subtle);
  font-size: var(--fs-meta);
}

.hint--error {
  color: var(--color-danger, var(--color-text));
}
</style>
