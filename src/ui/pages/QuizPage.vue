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
 * - 答对：不显示正确提示，直接进入下一关（D-221）
 * - 答错：柔和红，不显示正确答案，允许继续选；同词只提交一次首答
 * - 跳过：无确认，立即下一个，入错题本
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { eidsFromQuery, modulesFromSkip } from '@/ui/composables/useGateQuery'
import { emptyActionRoute, emptySessionCopy } from '@/ui/composables/sessionEmpty'
import LearnShell from '@/ui/components/LearnShell.vue'
import SpeakerGlyph from '@/ui/components/SpeakerGlyph.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import {
  systemRecognitionVariant,
  withVariantOverride,
  applyListeningFallback,
  applyClozeFallback,
  applyImageFallback,
  applyPictureFallback,
  wordAudioPolicy,
  RECOGNITION_VARIANTS,
  type RecognitionVariant,
} from '@/core/recognition'
import { buildClozePrompt } from '@/core/cloze'
import { buildImageChoiceOptions, type ImageChoiceCandidate } from '@/core/image-choice'
import type { ImageChoiceWord } from '@/core/image-choice-words'
import { loadImageChoiceWords } from '@/services/content/image-choice-words'
import { buildWordChoiceOptions, type WordChoiceCandidate } from '@/core/word-choice'
import { getEntry, getInstalledPack } from '@/services/content/read'
import { getWordMedia, type WordMedia } from '@/services/content/media'
import type { PoolEntry } from '@/core/pack'
import { getGateConfig, getLearningSettings } from '@/services/settings'
import { useWordAudioPlayer, type PlayAudioOptions } from '@/ui/composables/useWordAudioPlayer'
import { prefetchWordAudio } from '@/services/audio/word-audio'
import { userText } from '@/ui/composables/errorText'
import { primeFeedbackSound, playCorrectSound } from '@/ui/composables/feedbackSound'
import type { ResolvedGateConfig } from '@/core/gates'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

/** D-133：识别关承担单词音，autoSpeak 默认开 */
const autoSpeak = ref(true)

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
const feedback = ref<'bad' | ''>('')
const audio = useWordAudioPlayer(() => app.db.value)
const audioState = audio.status
const audioHint = audio.hint
/** D-138：识别卡显示当前词真实图片；无图收起 */
const media = ref<WordMedia | null>(null)
/** 保存失败时可见错误 + 重试；不能假装首答已落库 */
const answerError = ref('')
const pendingPick = ref<{ opt: string; correct: boolean } | null>(null)
/** 听音变体降级提示 */
const degraded = ref(false)
/** 降级原因（区分发音/图片），用于横幅文案 */
const degradedReason = ref<'' | 'audio' | 'image'>('')
/** D-282：听音辨图专项经路由强制 imageChoice（手动切换优先） */
const forcedVariant = ref<RecognitionVariant | null>(null)
/** D-284：word-atlas 式「听音选词 / 看图选词」专项 */
const forcedWordMode = ref(false)
/** D-283：听音辨图可用词（高具体性 + 有图有音 + 单词 + 名词/动词） */
const imageWords = ref<ImageChoiceWord[]>([])
const imageById = computed(() => {
  const m = new Map<string, ImageChoiceWord>()
  for (const w of imageWords.value) m.set(w.eid, w)
  return m
})

const VARIANT_LABEL: Record<RecognitionVariant, string> = {
  en2zh: '英文 → 中文',
  zh2en: '中文 → 英文',
  listening: '听音选义',
  cloze: '例句选词',
  imageChoice: '听音选图',
  audio2word: '听音选词',
  picture2word: '看图选词',
}

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)

/** D-274：语境选词（cloze）题干——从词条例句里找含目标词的句子并挖空；无则回退 en2zh。 */
const clozePrompt = computed(() => {
  const e = entry.value as
    | { w?: string; examples?: Array<{ en?: string; zh?: string }> }
    | undefined
  return buildClozePrompt(String(e?.w ?? ''), e?.examples)
})

/** 系统变体 + 手动覆盖/专项强制 + 听音/选图降级 */
const variant = computed<RecognitionVariant>(() => {
  const it = item.value
  if (!it) return 'en2zh'
  const sys = systemRecognitionVariant({
    kind: session.plan.value?.kind === 'review' ? 'review' : session.plan.value?.kind === 'drill' ? 'drill' : 'new',
    index: session.index.value,
    // D-170：复习变体按真实 reps 奇偶切换；此前未传 reps，zh2en 实际从未生效。
    reps: item.value?.card?.reps,
    // 新词中英随机：用词的稳定 key 做种子，同一词同一次会话内保持稳定。
    seedKey: it.key,
    // D-275：有含目标词的例句才让语境选词参与分配（避免选中后静默回退）。
    clozeAvailable: Boolean(clozePrompt.value),
  })
  // D-282/284：专项入口经路由强制；手动切换优先于强制。
  const forced = forcedWordMode.value
    ? imageAvailable.value
      ? 'picture2word'
      : 'audio2word'
    : forcedVariant.value
  const chosen = overrides.value[it.key] ?? forced ?? sys
  const listening = applyListeningFallback(chosen, audioAvailable.value)
  const clozeFallback = applyClozeFallback(listening.variant, Boolean(clozePrompt.value))
  const imageFallback = applyImageFallback(clozeFallback.variant, imageAvailable.value)
  const pictureFallback = applyPictureFallback(imageFallback.variant, imageAvailable.value)
  degraded.value = imageFallback.degraded || listening.degraded
  degradedReason.value = imageFallback.degraded ? 'image' : listening.degraded ? 'audio' : ''
  return pictureFallback.variant
})

const audioAvailable = computed(() => {
  if (!entry.value?.slug) return false
  if (audioState.value === 'failed') return false
  if (media.value) return Boolean(media.value.wordAudio)
  return true
})

/** D-283：听音选图只对「可图词白名单」内的词可用。 */
const imageAvailable = computed(() => Boolean(entry.value?.eid && imageById.value.has(entry.value.eid)))

/** D-203：中文→英文作答前不给任何单词音频（听了等于抄答案）；答对后播一次做强化。 */
const audioPolicy = computed(() => wordAudioPolicy(variant.value, pickedCorrect.value))
const audioAllowed = computed(() => audioPolicy.value !== 'hidden')

/** 选项（统一为对象）：文本变体用 label，听音选图用 image。 */
interface QuizOption {
  value: string
  label: string
  image?: string
}

/** 正确答案文本（文本变体） */
const answerText = computed(() => {
  const e = entry.value
  if (!e) return ''
  const useWord = variant.value === 'zh2en' || variant.value === 'cloze' || variant.value === 'audio2word' || variant.value === 'picture2word'
  return String((useWord ? e.w : e.zh) ?? '')
})

/** 用于点击比对的正确答案值：听音选图按 eid，文本变体按答案文本。 */
const answerValue = computed(() => {
  const e = entry.value
  if (!e) return ''
  return variant.value === 'imageChoice' ? e.eid : answerText.value
})

/** 选项列表（正确答案 + 3 个干扰项，稳定顺序） */
const options = computed<QuizOption[]>(() => {
  const e = entry.value
  if (!e) return []
  if (variant.value === 'audio2word' || variant.value === 'picture2word') {
    const answer: WordChoiceCandidate = { eid: e.eid, w: String(e.w ?? ''), zh: String(e.zh ?? '') }
    const others: WordChoiceCandidate[] = pool.value
      .filter((p) => p.eid !== e.eid)
      .map((p) => ({ eid: p.eid, w: String(p.w ?? ''), zh: String(p.zh ?? '') }))
    const seed = e.eid.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + session.index.value
    return buildWordChoiceOptions(answer, others, variant.value === 'audio2word' ? 'audio' : 'picture', seed)
  }
  if (variant.value === 'imageChoice') {
    const cur = imageById.value.get(e.eid)
    const answerImg = cur?.image ?? ''
    if (!answerImg) return []
    const inPack: ImageChoiceCandidate[] = pool.value
      .filter((p) => p.eid !== e.eid && imageById.value.has(p.eid))
      .map((p) => {
        const w = imageById.value.get(p.eid)!
        return { eid: w.eid, label: w.w, image: w.image }
      })
    const extra: ImageChoiceCandidate[] = imageWords.value
      .filter((w) => w.eid !== e.eid && !inPack.some((x) => x.eid === w.eid))
      .map((w) => ({ eid: w.eid, label: w.w, image: w.image }))
    const all = [...inPack, ...extra].filter((c) => c.image && c.image !== answerImg)
    // 干扰项优先同词性（同为名词/动词），减少跨类别歧义
    const samePos = cur?.pos ? all.filter((c) => imageById.value.get(c.eid)?.pos === cur.pos) : []
    const others = samePos.length >= 3 ? samePos : all
    const seed = e.eid.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + session.index.value
    return buildImageChoiceOptions({ eid: e.eid, label: String(cur?.w ?? e.w ?? ''), image: answerImg }, others, seed).map(
      (c) => ({ value: c.eid, label: c.label, image: c.image }),
    )
  }
  const field: 'w' | 'zh' = variant.value === 'zh2en' || variant.value === 'cloze' ? 'w' : 'zh'
  const answer = String(e[field] ?? '')
  const others: string[] = pool.value
    .filter((p) => p.eid !== e.eid)
    .map((p) => String(p[field] ?? ''))
    .filter((v) => v.length > 0 && v !== answer)

  // 去重后按当前词 eid 做稳定取样，保证同一词每次渲染选项一致。
  const uniq = [...new Set(others)]
  const seed = e.eid.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + session.index.value
  const start = uniq.length ? seed % uniq.length : 0
  const rotated = [...uniq.slice(start), ...uniq.slice(0, start)]
  const picked: QuizOption[] = rotated.slice(0, 3).map((v) => ({ value: v, label: v }))
  const list = [...picked]
  list.splice(list.length ? seed % (list.length + 1) : 0, 0, { value: answer, label: answer })
  return list
})

/** D-137：非最后一句答对后自动跳转，不再显示“继续”按钮 */

async function refreshMedia(): Promise<void> {
  const db = app.db.value
  const e = entry.value
  if (!db || !e) {
    media.value = null
    return
  }
  media.value = await getWordMedia(db, e.eid).catch(() => null)
}

/** D-283：从当前已装包挑「高具体性可图词」作为听音辨图专项队列（最多 20 个）。 */
async function collectImageQuizEids(db: IDBDatabase, pack: string): Promise<string[]> {
  const installed = await getInstalledPack(db, pack)
  if (!installed) return []
  const eids = new Set((installed.words ?? []).map((w) => w.eid))
  const list = imageWords.value.filter((w) => eids.has(w.eid))
  list.sort((a, b) => {
    const ha = [...a.eid].reduce((s, c) => s + c.charCodeAt(0), 0) % 997
    const hb = [...b.eid].reduce((s, c) => s + c.charCodeAt(0), 0) % 997
    return ha - hb
  })
  return list.slice(0, 20).map((w) => w.eid)
}

/** D-284：word-atlas 式「听音选词/看图选词」专项队列——取当前包任意有音词（听音选词全词可用），最多 20。 */
async function collectWordQuizEids(db: IDBDatabase, pack: string): Promise<string[]> {
  const installed = await getInstalledPack(db, pack)
  if (!installed) return []
  const list = [...(installed.words ?? [])]
  list.sort((a, b) => {
    const ha = [...a.eid].reduce((s, c) => s + c.charCodeAt(0), 0) % 997
    const hb = [...b.eid].reduce((s, c) => s + c.charCodeAt(0), 0) % 997
    return ha - hb
  })
  return list.slice(0, 20).map((w) => w.eid)
}

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  imageWords.value = await loadImageChoiceWords()
  autoSpeak.value = (await getLearningSettings(db)).autoSpeak
  extras.value = []
  const kind = (route.query.kind as 'new' | 'review' | 'drill') || 'new'
  // D-282：听音辨图专项经路由强制 imageChoice
  forcedVariant.value = route.query.variant === 'imageChoice' ? 'imageChoice' : null
  forcedWordMode.value = route.query.variant === 'wordPractice'
  // drill 可带指定词表（结果页「重新练习本次全部单词」「专项复习薄弱词」）
  let eids = kind === 'drill' ? eidsFromQuery(route.query.eids) : undefined
  // D-282：听音辨图专项入口不带 eids，进入时按当前包筛「有图有音」词生成队列。
  if (kind === 'drill' && forcedWordMode.value && (!eids || eids.length === 0)) {
    eids = await collectWordQuizEids(db, packId.value)
  } else if (kind === 'drill' && forcedVariant.value === 'imageChoice' && (!eids || eids.length === 0)) {
    eids = await collectImageQuizEids(db, packId.value)
  }
  const resume = route.query.resume === '1' || route.query.resume === 'true'
  await session.open(db, {
    packId: packId.value,
    kind,
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
    ...(eids ? { eids } : {}),
    ...(resume ? { resume: true } : {}),
  })
  // 后台预热本轮单词音频，点击发音直接命中缓存（D-257）
  void prefetchWordAudio(db, session.items.value.map((i) => i.word.eid)).catch(() => {})
  gates.value = await getGateConfig(db, packId.value, modulesFromSkip(route.query.skip))
  await refreshMedia()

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
  // D-133：识别关承担单词音；所有变体进入时按 autoSpeak 自动播一次
  // D-203：中文→英文作答前不自动播（等于报答案）。
  if (autoSpeak.value && audioAllowed.value && entry.value?.slug) void playAudio({ auto: true })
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
      ...(route.query.eids ? { eids: String(route.query.eids) } : {}),
      ...(route.query.resume ? { resume: String(route.query.resume) } : {}),
    },
  })
}

function resetPerWord() {
  wrongPicks.value = []
  pickedCorrect.value = false
  feedback.value = ''
  // 换词 / 切题型：停掉正在播的音频，并取消等待手势的自动补播（否则切到中文→英文会泄露答案）。
  audio.stop()
  audioState.value = 'idle'
  audioHint.value = ''
  answerError.value = ''
  pendingPick.value = null
}

watch(
  () => session.index.value,
  () => {
    resetPerWord()
    void refreshMedia()
    // 换词后的自动发音同样允许在首个手势后补播
    if (autoSpeak.value && audioAllowed.value) void playAudio({ auto: true })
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
    answerError.value = `保存失败：${userText(e, '请检查存储后重试。')}`
    pendingPick.value = { opt, correct }
    return false
  }
}

function applyCorrect(): void {
  pickedCorrect.value = true
  // 答对提示音：短促「叮」，先响再自动跳关（用户反馈，独立于词音/结束音）。
  playCorrectSound()
  // D-203：中文→英文答对后播一次发音做强化；缺资源时静默，不打扰。
  if (audioPolicy.value === 'reinforce' && entry.value?.slug) playAudio({}, true)
  // D-221：答对不显示正确提示，直接进入下一关。
  void goNext()
}

async function pick(opt: string) {
  // 在点击的同步调用栈内解锁音频上下文（iOS 必需），保证答对提示音能发声。
  primeFeedbackSound()
  if (!item.value || pickedCorrect.value || submitting.value) return
  const db = app.db.value
  if (!db) return

  const correct = opt === answerValue.value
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
  primeFeedbackSound()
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
  if (autoSpeak.value && audioAllowed.value) void playAudio({ auto: true })
}

/** `silent`：答对后的强化发音，缺资源 / 被拦截时都不弹提示。 */
function playAudio(options: PlayAudioOptions = {}, silent = false): void {
  const e = entry.value
  if (!e) return
  void audio.play(e.eid, {
    missingHint: silent ? '' : '这个词暂时没有发音，先按拼写选。',
    blockedHint: silent ? '' : '浏览器阻止了发音，点“听发音”再试一次。',
    ...options,
  })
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
    <div class="empty" role="alert">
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
  </LearnShell>

  <LearnShell
    v-else
      :index="session.index.value + 1"
      :total="session.total.value"
      stage="识别"
      :can-skip="false"
      :primary-label="session.isLast.value && pickedCorrect ? '完成本轮' : ''"
      :primary-busy="submitting"
      :right-icon="audioAllowed ? 'i-ph-speaker-high' : ''"
      :right-label="audioAllowed ? '重播单词发音' : ''"
      @exit="exit"
      @primary="goNext"
      @right="playAudio({})"
    >
      <!-- 题干卡（原型 .card--stem）；识别关不再显示词图（用户反馈：图会让孩子猜义） -->
      <section class="card card--stem card--stem-photo card--stem--quiz">
        <div class="row row--between">
          <div class="row row--wrap">
            <span class="chip">{{ VARIANT_LABEL[variant] }}</span>
            <button class="chip chip--outline" type="button" @click="cycleVariant">
              切换题型
            </button>
            <button
              v-if="variant !== 'listening' && audioAllowed"
              class="audio"
              type="button"
              aria-label="听单词发音"
              @click="playAudio({})"
            >
              <SpeakerGlyph />
            </button>
          </div>
        </div>

        <!-- 听音变体不显示词形 -->
        <div v-if="variant === 'listening'" class="stack stack--sm center">
          <button class="audio audio--lg" type="button" aria-label="点这里听发音" @click="playAudio({})">
            <SpeakerGlyph />
          </button>
          <p class="stem__ph">听发音，选出正确的意思</p>
        </div>

        <div v-else-if="variant === 'audio2word'" class="stack stack--sm center">
          <button class="audio audio--lg" type="button" aria-label="点这里听发音" @click="playAudio({})">
            <SpeakerGlyph />
          </button>
          <p class="stem__ph">听发音，选出正确的单词</p>
        </div>

        <div v-else-if="variant === 'zh2en'" class="stem">
          <p class="stem__zh">{{ entry?.zh }}</p>
          <p v-if="!pickedCorrect" class="stem__ph">选出英文后再听发音</p>
        </div>

        <!-- D-274：语境选词（例句挖空 + 选英文词，与中文识别同级） -->
        <div v-else-if="variant === 'cloze'" class="stem stack stack--sm">
          <p class="ex__en">{{ clozePrompt?.sentence }}</p>
          <p v-if="clozePrompt?.zh" class="muted">{{ clozePrompt.zh }}</p>
          <p class="stem__ph">选一个合适的词填进句子</p>
        </div>

        <!-- D-282：听音选图（只播发音、展示图片选项） -->
        <div v-else-if="variant === 'picture2word'" class="stem stack stack--sm">
          <img class="opt__img" :src="imageById.get(entry?.eid ?? '')?.image ?? media?.image ?? ''" :alt="entry?.w ?? ''" loading="lazy" decoding="async" />
          <p class="stem__ph">看图，选出正确的单词</p>
        </div>

        <div v-else-if="variant === 'imageChoice'" class="stack stack--sm center">
          <button class="audio audio--lg" type="button" aria-label="点这里听发音" @click="playAudio({})">
            <SpeakerGlyph />
          </button>
          <p class="stem__ph">听发音，选出对应的图片</p>
        </div>

        <div v-else class="stem">
          <p class="stem__word">{{ entry?.w }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
        </div>
      </section>

      <div v-if="degraded" class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>{{ degradedReason === 'image' ? '这个词暂无图片，先按词义选。' : '发音暂时放不出来，先按拼写选。' }}</span>
      </div>

      <div v-if="audioHint" class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>{{ audioHint }}</span>
      </div>

      <!-- 选项（原型 .opts / .opt / .opt__key） -->
      <div class="opts" :class="{ 'opts--image': variant === 'imageChoice' }">
        <button
          v-for="(opt, i) in options"
          :key="opt.value"
          type="button"
          class="opt"
          :class="{
            'opt--image': Boolean(opt.image),
            'is-correct': pickedCorrect && opt.value === answerValue,
            'is-wrong': wrongPicks.includes(opt.value),
          }"
          :disabled="pickedCorrect || wrongPicks.includes(opt.value)"
          @click="pick(opt.value)"
        >
          <span class="opt__key">{{ 'ABCD'[i] }}</span>
          <img v-if="opt.image" class="opt__img" :src="opt.image" :alt="opt.label" loading="lazy" decoding="async" />
          <span v-else class="grow">{{ opt.label }}</span>
        </button>
      </div>

      <!-- 反馈：答错保留提示；答对直接进入下一关，不显示正确提示（D-221） -->
      <div v-if="feedback === 'bad'" class="banner banner--error" role="status">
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
