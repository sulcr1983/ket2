<script setup lang="ts">
/**
 * 识别关（spec 12 §4.7 / 契约 §1-§3 / 原型 screen="quiz"）
 *
 * 变体：英文→中文 / 中文→英文 / 听音选义（变体规则来自 core/recognition）
 * 结构：学习壳 + 题干卡（变体标签 + 发音 + 题干 + 插画）+ 4 选项 + 反馈
 *
 * 规则（契约）：
 * - 答对：柔和绿反馈，约 1.4s 自动下一词，也可点「继续」
 * - 答错：柔和红，不显示正确答案，允许继续选；同词只提交一次首答
 * - 跳过：无确认，立即下一个，入错题本
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import {
  systemRecognitionVariant,
  variantForItem,
  withVariantOverride,
  applyListeningFallback,
  RECOGNITION_VARIANTS,
  type RecognitionVariant,
} from '@/core/recognition'
import { getWordAudio } from '@/services/audio/word-audio'
import { getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))

/** 干扰项池：直接用本轮队列里的词条，不再加载整包（避免 24k 词条的 IO） */
const pool = computed(() =>
  session.items.value.map((i) => i.entry).filter((e): e is NonNullable<typeof e> => Boolean(e)),
)
/** 手动切换的变体覆盖（按 item.key） */
const overrides = ref<Record<string, RecognitionVariant>>({})
/** 已选中并答错的选项（同词内保留，便于继续选） */
const wrongPicks = ref<string[]>([])
const pickedCorrect = ref(false)
const submitting = ref(false)
const feedback = ref<'ok' | 'bad' | ''>('')
const audioState = ref<'idle' | 'playing' | 'failed'>('idle')
/** 听音变体降级提示 */
const degraded = ref(false)

const VARIANT_LABEL: Record<RecognitionVariant, string> = {
  en2zh: '英文 → 中文',
  zh2en: '中文 → 英文',
  listening: '听音选义',
}

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)

/** 系统变体 + 手动覆盖 + 听音降级 */
const variant = computed<RecognitionVariant>(() => {
  const it = item.value
  if (!it) return 'en2zh'
  const sys = systemRecognitionVariant({
    kind: session.plan.value?.kind === 'review' ? 'review' : session.plan.value?.kind === 'drill' ? 'drill' : 'new',
    index: session.index.value,
    // SessionCard 是队列精简视图，不含 FSRS 的 reps；
    // 变体对 review 会按 index 奇偶轮转，够用。
  })
  const chosen = variantForItem(sys, overrides.value, it.key)
  const fallback = applyListeningFallback(chosen, audioAvailable.value)
  degraded.value = fallback.degraded
  return fallback.variant
})

const audioAvailable = computed(() => Boolean(entry.value?.slug))

/** 正确答案文本 */
const answerText = computed(() => {
  const e = entry.value
  if (!e) return ''
  return String((variant.value === 'zh2en' ? e.w : e.zh) ?? '')
})

/** 选项列表（正确答案 + 3 个干扰项，稳定顺序） */
const options = computed<string[]>(() => {
  const e = entry.value
  if (!e) return []
  const field: 'w' | 'zh' = variant.value === 'zh2en' ? 'w' : 'zh'
  const answer = String(e[field] ?? '')
  const others: string[] = pool.value
    .filter((p) => p.eid !== e.eid)
    .map((p) => String(p[field] ?? ''))
    .filter((v) => v.length > 0 && v !== answer)

  // 去重后按当前词 eid 做稳定取样，保证同一词每次渲染选项一致。
  // 注意：步长必须与池长度互质或逐步 +1，否则会出现取样重复、凑不满 3 个干扰项。
  const uniq = [...new Set(others)]
  const seed = e.eid.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + session.index.value
  const start = uniq.length ? seed % uniq.length : 0
  const rotated = [...uniq.slice(start), ...uniq.slice(0, start)]
  const picked = rotated.slice(0, 3)
  // 答案位置也稳定
  const list = [...picked]
  list.splice(seed % (list.length + 1), 0, answer)
  return list
})

const canContinue = computed(() => pickedCorrect.value)

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  await session.open(db, {
    packId: packId.value,
    kind: (route.query.kind as 'new' | 'review' | 'drill') || 'new',
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
  })
  gates.value = await getGateConfig(db, packId.value)
}

const gates = ref<ResolvedGateConfig>()

/** 本关结束（答对 / 跳过 / 续练）后的统一推进：下一关 or 换词 or 收尾 */
async function advanceGate() {
  const db = app.db.value
  const config = gates.value
  if (!db || !config) return
  const step = await session.advance(db, app.deviceId.value, config, 'recognition')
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

function resetPerWord() {
  wrongPicks.value = []
  pickedCorrect.value = false
  feedback.value = ''
  audioState.value = 'idle'
}

watch(
  () => session.index.value,
  () => resetPerWord(),
)

async function pick(opt: string) {
  if (!item.value || pickedCorrect.value || submitting.value) return
  const db = app.db.value
  if (!db) return

  const correct = opt === answerText.value
  if (!correct) {
    if (!wrongPicks.value.includes(opt)) wrongPicks.value = [...wrongPicks.value, opt]
    feedback.value = 'bad'
    // 首答记错（同词只提交一次，由 composable 保证）
    await session.answer(db, app.deviceId.value, false)
    return
  }

  pickedCorrect.value = true
  feedback.value = 'ok'
  submitting.value = true
  try {
    await session.answer(db, app.deviceId.value, true)
  } finally {
    submitting.value = false
  }
  // 契约：答对约 1.4s 自动进入下一词
  window.setTimeout(() => {
    if (pickedCorrect.value) goNext()
  }, 1400)
}

async function goNext() {
  if (!item.value) return
  await advanceGate()
}

async function skip() {
  const db = app.db.value
  if (!db) return
  // 跳过：入错词本、不评 FSRS、不计额度（契约 §3.1），随后推进关卡
  await session.skip(db, app.deviceId.value)
  await advanceGate()
}

async function exit() {
  // 退出不弹确认，自动保存续练点（契约 §4：saveDrillSession 已在 open 时保存）
  await router.replace({ name: 'words' })
}

/** 手动切换变体（轻量，不打断答题） */
function cycleVariant() {
  const it = item.value
  if (!it) return
  const idx = RECOGNITION_VARIANTS.indexOf(variant.value)
  const nextVariant = RECOGNITION_VARIANTS[(idx + 1) % RECOGNITION_VARIANTS.length]
  overrides.value = withVariantOverride(overrides.value, it.key, nextVariant)
  resetPerWord()
}

async function playAudio() {
  const db = app.db.value
  const e = entry.value
  if (!db || !e) return
  audioState.value = 'playing'
  try {
    const res = await getWordAudio(db, e.eid)
    if (res.blob || res.url) {
      const url = res.url ?? URL.createObjectURL(res.blob!)
      const audio = new Audio(url)
      audio.onended = () => (audioState.value = 'idle')
      await audio.play()
    } else {
      audioState.value = 'failed'
    }
  } catch {
    audioState.value = 'failed'
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <p v-if="session.loading.value" class="hint">正在准备本轮单词…</p>
    <p v-else-if="session.error.value" class="hint hint--bad">{{ session.error.value }}</p>

    <div v-else-if="!session.total.value" class="empty">
      <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
      <p class="empty__title">今日新词已完成</p>
      <p class="empty__text">还有到期的词可以复习。</p>
      <UButton color="primary" variant="solid" label="返回" @click="exit" />
    </div>

    <LearnShell
      v-else
      :index="session.index.value + 1"
      :total="session.total.value"
      stage="识别"
      :can-skip="!pickedCorrect"
      :primary-label="canContinue ? (session.isLast.value ? '完成本轮' : '继续') : ''"
      :primary-busy="submitting"
      right-icon="i-ph-arrows-clockwise"
      right-label="切换题型"
      @exit="exit"
      @skip="skip"
      @primary="goNext"
      @right="cycleVariant"
    >
      <!-- 题干卡（原型 .card--stem） -->
      <section class="stem-card">
        <div class="stem-card__top">
          <span class="chip chip--plain">{{ VARIANT_LABEL[variant] }}</span>
          <UButton
            v-if="variant !== 'listening'"
            color="neutral"
            variant="ghost"
            square
            size="sm"
            :icon="audioState === 'playing' ? 'i-ph-speaker-high' : 'i-ph-speaker-high'"
            aria-label="播放发音"
            @click="playAudio"
          />
        </div>

        <!-- 听音变体不显示词形 -->
        <div v-if="variant === 'listening'" class="stem-card__body">
          <UButton
            color="primary"
            variant="soft"
            size="lg"
            icon="i-ph-speaker-high"
            label="点这里听发音"
            @click="playAudio"
          />
          <p class="stem__ph">听发音，选出正确的意思</p>
        </div>

        <div v-else-if="variant === 'zh2en'" class="stem-card__body">
          <p class="stem__zh">{{ entry?.zh }}</p>
        </div>

        <div v-else class="stem-card__body">
          <p class="stem__word">{{ entry?.w }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
        </div>

        <img class="ill-stem" src="/assets/generated/flashcards-52@2x.webp" alt="" />
      </section>

      <p v-if="degraded" class="banner banner--warn">
        <UIcon name="i-ph-info" />
        发音暂时放不出来，先按拼写选。
      </p>

      <!-- 选项（原型 .opt） -->
      <div class="opts">
        <button
          v-for="(opt, i) in options"
          :key="opt"
          type="button"
          class="opt"
          :class="{
            'is-correct': pickedCorrect && opt === answerText,
            'is-wrong': wrongPicks.includes(opt),
          }"
          :disabled="pickedCorrect"
          @click="pick(opt)"
        >
          <span class="opt__key">{{ 'ABCD'[i] }}</span>
          <span class="opt__text">{{ opt }}</span>
        </button>
      </div>

      <!-- 反馈（原型 .banner--ok / 错误提示） -->
      <p v-if="feedback === 'ok'" class="banner banner--ok">
        <UIcon name="i-ph-check-circle-fill" />
        答对了，继续下一个。
      </p>
      <p v-else-if="feedback === 'bad'" class="banner banner--bad">
        <UIcon name="i-ph-x-circle-fill" />
        答错了，再试一次。
      </p>
    </LearnShell>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.hint {
  margin: 0;
  padding: var(--space-6) var(--page-pad);
  text-align: center;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.hint--bad {
  color: var(--color-accent-amber);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  flex: 1 1 auto;
  padding: var(--space-6) var(--page-pad);
  text-align: center;
}

.empty__art {
  width: var(--ill-empty);
  height: var(--ill-empty);
  object-fit: contain;
}

.empty__title {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.empty__text {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

/* 题干卡（原型 .card--stem） */
.stem-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--color-accent-mint-border);
  border-radius: var(--radius-card);
  background: linear-gradient(180deg, var(--color-surface) 0%, var(--color-accent-mint-container) 100%);
}

.stem-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.chip--plain {
  padding: 3px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
}

.stem-card__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  align-items: flex-start;
}

.stem__word {
  margin: 0;
  font-size: var(--fs-word);
  font-weight: var(--fw-bold);
  line-height: 1.08;
  letter-spacing: -0.03em;
  color: var(--color-text);
  word-break: break-word;
}

.stem__zh {
  margin: 0;
  font-size: var(--fs-h1);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.stem__ph {
  margin: 0;
  font-size: var(--fs-lead);
  color: var(--color-text-subtle);
  letter-spacing: 0.01em;
}

.ill-stem {
  width: var(--ill-stem-w);
  height: var(--ill-stem-h);
  margin: 2px auto 0;
  border-radius: var(--radius-ctl);
  object-fit: cover;
  background: var(--color-accent-mint-container);
}

/* 选项（原型 .opt） */
.opts {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.opt {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--tap-opt);
  padding: 10px 14px;
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-row);
  background: var(--color-surface);
  font-size: var(--fs-strong);
  font-weight: var(--fw-semibold);
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
  transition: background var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}

.opt:disabled {
  cursor: default;
}

.opt__key {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--color-surface-muted);
  color: var(--color-primary);
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
  flex: 0 0 auto;
}

.opt__text {
  flex: 1;
  min-width: 0;
  word-break: break-word;
}

.opt.is-correct {
  background: var(--color-accent-mint-container);
  border-color: var(--color-primary-container);
  color: var(--color-primary-deep);
}

.opt.is-wrong {
  background: var(--color-state-danger-container);
  border-color: var(--color-state-danger-border);
  color: var(--color-on-danger);
}

.opt.is-wrong .opt__key {
  background: var(--color-state-danger-border);
  color: var(--color-on-danger);
}

/* 反馈条（原型 .banner） */
.banner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: 13px 14px;
  border-radius: var(--radius-row);
  font-size: var(--fs-body);
  font-weight: var(--fw-semibold);
  background: var(--color-surface-muted);
  color: var(--color-primary-deep);
}

.banner--ok {
  background: var(--color-accent-mint-container);
  color: var(--color-primary-deep);
}

.banner--bad {
  background: var(--color-state-danger-container);
  color: var(--color-on-danger);
}

.banner--warn {
  background: var(--color-accent-amber-container);
  color: var(--color-accent-amber);
}
</style>
