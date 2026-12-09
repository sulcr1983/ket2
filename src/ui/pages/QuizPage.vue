<script setup lang="ts">
/**
 * 识别关（spec 12 §4.7 / 契约 §1-§3 / 原型 screen="quiz"）
 *
 * 变体：英文→中文 / 中文→英文 / 听音选义（变体规则来自 core/recognition）
 * 结构：学习壳 + 题干卡（变体标签 + 发音 + 题干 + 插画）+ 4 选项 + 反馈
 *
 * 结构与类名直接采用原型；样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 规则（契约）：
 * - 答对：柔和绿反馈，约 1.4s 自动下一词，也可点「继续」
 * - 答错：柔和红，不显示正确答案，允许继续选；同词只提交一次首答
 * - 跳过：无确认，立即下一个，入错题本
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { eidsFromQuery, modulesFromSkip } from '@/ui/composables/useGateQuery'
import { emptyActionRoute, emptySessionCopy } from '@/ui/composables/sessionEmpty'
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
import { getEntry, getInstalledPack } from '@/services/content/read'
import type { PoolEntry } from '@/core/pack'
import { getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))

/**
 * 干扰项池：本轮队列优先；队列不足 4 个时从当前包补 24 个，
 * 否则 1 个词的小队列会只显示 1 个选项，既不像题也没法练。
 */
const extras = ref<PoolEntry[]>([])
const pool = computed(() => {
  const current = session.items.value
    .map((i) => i.entry)
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
  const seen = new Set(current.map((e) => e.eid))
  return [...current, ...extras.value.filter((e) => !seen.has(e.eid))]
})
/** 手动切换的变体覆盖（按 item.key） */
const overrides = ref<Record<string, RecognitionVariant>>({})
/** 已选中并答错的选项（同词内保留，便于继续选） */
const wrongPicks = ref<string[]>([])
const pickedCorrect = ref(false)
const submitting = ref(false)
const feedback = ref<'ok' | 'bad' | ''>('')
const audioState = ref<'idle' | 'playing' | 'failed'>('idle')
const audioHint = ref('')
/** 保存失败时可见错误 + 重试；不能假装首答已落库 */
const answerError = ref('')
const pendingPick = ref<{ opt: string; correct: boolean } | null>(null)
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
  extras.value = []
  const kind = (route.query.kind as 'new' | 'review' | 'drill') || 'new'
  // drill 可带指定词表（结果页「重新练习本次全部单词」「专项复习薄弱词」）
  const eids = kind === 'drill' ? eidsFromQuery(route.query.eids) : undefined
  await session.open(db, {
    packId: packId.value,
    kind,
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
    ...(eids ? { eids } : {}),
  })
  gates.value = await getGateConfig(db, packId.value, modulesFromSkip(route.query.skip))

  // 小队列（1 个到期/剩余额度 1）也要有 3 个干扰项；只取 24 个，避免读整包
  if (session.items.value.length < 4) {
    const pack = await getInstalledPack(db, packId.value)
    if (pack) {
      const used = new Set(session.items.value.map((i) => i.word.eid))
      const candidates = pack.words.filter((w) => !used.has(w.eid)).slice(0, 24)
      const entries = await Promise.all(candidates.map((w) => getEntry(db, w.eid)))
      extras.value = entries.filter((e): e is PoolEntry => Boolean(e))
    }
  }
  // D-111：只有听音变体在进入时自动播放；英文→中文 / 中文→英文不自动播。
  if (variant.value === 'listening' && entry.value?.slug) void playAudio()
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
      ...(route.query.skip ? { skip: String(route.query.skip) } : {}),
    },
  })
}

function resetPerWord() {
  wrongPicks.value = []
  pickedCorrect.value = false
  feedback.value = ''
  audioState.value = 'idle'
  audioHint.value = ''
  answerError.value = ''
  pendingPick.value = null
}

watch(
  () => session.index.value,
  () => {
    resetPerWord()
    // 听音变体换词后自动播一遍；其他变体不自动播。
    if (variant.value === 'listening') void playAudio()
  },
)

/** 提交一次作答；失败时保留可重试状态，不推进关卡。 */
async function commitAnswer(correct: boolean, opt: string): Promise<boolean> {
  const db = app.db.value
  if (!db) return false
  try {
    await session.answer(db, app.deviceId.value, correct)
    answerError.value = ''
    pendingPick.value = null
    return true
  } catch (e) {
    answerError.value =
      e instanceof Error ? `保存失败：${e.message}` : '保存失败，请检查存储后重试。'
    pendingPick.value = { opt, correct }
    return false
  }
}

function applyCorrect(): void {
  pickedCorrect.value = true
  feedback.value = 'ok'
  window.setTimeout(() => {
    if (pickedCorrect.value) goNext()
  }, 1400)
}

async function pick(opt: string) {
  if (!item.value || pickedCorrect.value || submitting.value) return
  const db = app.db.value
  if (!db) return

  const correct = opt === answerText.value
  if (!correct) {
    if (!(await commitAnswer(false, opt))) return
    if (!wrongPicks.value.includes(opt)) wrongPicks.value = [...wrongPicks.value, opt]
    feedback.value = 'bad'
    return
  }

  submitting.value = true
  const saved = await commitAnswer(true, opt)
  submitting.value = false
  if (saved) applyCorrect()
}

/** 保存失败后的显式重试：只重发同一答案，不改变首答内容。 */
async function retryAnswer() {
  const pending = pendingPick.value
  if (!pending || submitting.value) return
  submitting.value = true
  const saved = await commitAnswer(pending.correct, pending.opt)
  submitting.value = false
  if (!saved) return
  if (pending.correct) {
    applyCorrect()
  } else {
    if (!wrongPicks.value.includes(pending.opt)) {
      wrongPicks.value = [...wrongPicks.value, pending.opt]
    }
    feedback.value = 'bad'
  }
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

/** 空态文案与下一步（契约 §1.4：new/review/drill 三种空态都不是错误） */
const emptyCopy = computed(() => emptySessionCopy(route.query.kind))

function emptyAction(): void {
  const target = emptyActionRoute(emptyCopy.value, packId.value)
  if (target) void router.replace(target)
  else void exit()
}

/** 手动切换变体（轻量，不打断答题） */
function cycleVariant() {
  const it = item.value
  if (!it) return
  const idx = RECOGNITION_VARIANTS.indexOf(variant.value)
  const nextVariant = RECOGNITION_VARIANTS[(idx + 1) % RECOGNITION_VARIANTS.length]
  overrides.value = withVariantOverride(overrides.value, it.key, nextVariant)
  resetPerWord()
  if (variant.value === 'listening') void playAudio()
}

async function playAudio() {
  const db = app.db.value
  const e = entry.value
  if (!db || !e) return
  audioHint.value = ''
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
      audioHint.value = '这个词暂时没有发音，先按拼写选。'
    }
  } catch {
    audioState.value = 'failed'
    audioHint.value = '浏览器阻止了发音，点“听发音”再试一次。'
  }
}

onMounted(load)
</script>

<template>
  <LearnShell
    v-if="session.loading.value"
    :index="0"
    :total="0"
    stage="识别"
    :can-skip="false"
    @exit="exit"
  >
    <div class="stack" role="status" aria-live="polite" aria-busy="true">
      <div v-for="i in 3" :key="i" class="skeleton" />
      <p class="meta">正在准备本轮单词…</p>
    </div>
  </LearnShell>

  <LearnShell
    v-else-if="session.error.value"
    :index="0"
    :total="0"
    stage="识别"
    :can-skip="false"
    @exit="exit"
  >
    <div class="empty">
      <p class="empty__title">这一轮没能加载</p>
      <p class="meta">{{ session.error.value }}</p>
      <button class="btn btn--primary" type="button" @click="exit">返回</button>
    </div>
  </LearnShell>

  <LearnShell
    v-else-if="!session.total.value"
    :index="0"
    :total="0"
    stage="识别"
    :can-skip="false"
    @exit="exit"
  >
    <div class="empty">
      <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
      <p class="empty__title">{{ emptyCopy.title }}</p>
      <p class="meta">{{ emptyCopy.hint }}</p>
      <button class="btn btn--primary" type="button" @click="emptyAction">
        {{ emptyCopy.actionLabel }}
      </button>
      <button v-if="emptyCopy.action !== 'back'" class="btn btn--ghost" type="button" @click="exit">
        返回
      </button>
    </div>
  </LearnShell>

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
      <section class="card card--stem card--stem-photo">
        <div class="row row--between">
          <span class="chip">{{ VARIANT_LABEL[variant] }}</span>
          <button
            v-if="variant !== 'listening'"
            class="audio"
            type="button"
            aria-label="听单词发音"
            @click="playAudio"
          >
            <UIcon name="i-ph-speaker-high" />
          </button>
        </div>

        <!-- 听音变体不显示词形 -->
        <div v-if="variant === 'listening'" class="stack stack--sm center">
          <button class="audio audio--lg" type="button" aria-label="点这里听发音" @click="playAudio">
            <UIcon name="i-ph-speaker-high" />
          </button>
          <p class="stem__ph">听发音，选出正确的意思</p>
        </div>

        <div v-else-if="variant === 'zh2en'" class="stem">
          <p class="stem__zh">{{ entry?.zh }}</p>
        </div>

        <div v-else class="stem">
          <p class="stem__word">{{ entry?.w }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
        </div>

        <img class="ill ill--stem" src="/assets/generated/flashcards-52@2x.webp" alt="" />
      </section>

      <div v-if="degraded" class="banner banner--warn">
        <UIcon name="i-ph-info" />
        <span>发音暂时放不出来，先按拼写选。</span>
      </div>

      <div v-if="audioHint" class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>{{ audioHint }}</span>
      </div>

      <!-- 选项（原型 .opts / .opt / .opt__key） -->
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
          <span class="grow">{{ opt }}</span>
        </button>
      </div>

      <!-- 反馈（原型 .banner--ok / .banner--error） -->
      <div v-if="feedback === 'ok'" class="banner banner--ok">
        <UIcon name="i-ph-check-circle-fill" />
        <span>答对了，继续下一个。</span>
      </div>
      <div v-else-if="feedback === 'bad'" class="banner banner--error">
        <UIcon name="i-ph-x-circle-fill" />
        <span>答错了，再试一次。</span>
      </div>

      <div v-if="answerError" class="banner banner--error" role="alert">
        <UIcon name="i-ph-warning-circle-fill" />
        <span class="grow">{{ answerError }}</span>
        <button
          class="btn btn--secondary btn--sm"
          type="button"
          :disabled="submitting"
          @click="retryAnswer"
        >
          重试
        </button>
      </div>
    </LearnShell>
</template>
