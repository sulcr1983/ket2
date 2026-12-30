<script setup lang="ts">
/**
 * 听音辨图（G4 / D-337）
 *
 * 纯 Vue + CSS 的 2D 小游戏：听单词发音，从四张真实词图里选出正确的一张。
 * 复用 `src/core/image-choice.ts` 的选项构建（去重、seed 稳定）。词库沿用游戏中心选中的 `currentGamePackId`；
 * 成绩只存 localStorage `ket2:game:image-choice:<packId>`，不写 IDB / FSRS。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import { getInstalledPack } from '@/services/content/read'
import { loadMediaIndexFromPublic, mediaOfEntry } from '@/services/content/media'
import { getMany } from '@/platform/idb'
import type { PoolEntry } from '@/core/pack'
import { shuffle } from '@/core/listening-match'
import { wordZhOf } from '@/core/word-connect'
import { buildImageChoiceOptions, type ImageChoiceCandidate } from '@/core/image-choice'
import { playCorrectSound, playWrongSound, primeFeedbackSound } from '@/ui/composables/feedbackSound'
import {
  loadImageChoiceRecord,
  saveImageChoiceResult,
  type ImageChoiceRecord,
} from '@/services/game/image-choice'

const ROUND_SIZE = 8

interface ChoiceWord {
  eid: string
  en: string
  zh: string
  image: string
  audio?: string
}

interface Question {
  answer: ChoiceWord
  options: ImageChoiceCandidate[]
}

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = String(route.params.packId ?? '')
const loading = ref(true)
const error = ref('')
const packName = ref('')
const words = shallowRef<ChoiceWord[]>([])
const record = ref<ImageChoiceRecord | null>(null)

const phase = ref<'intro' | 'playing' | 'result'>('intro')
const questions = shallowRef<Question[]>([])
const qIndex = ref(0)
const picked = ref<string | null>(null)
const correct = ref(0)
const cheer = ref(false)
let advanceTimer: ReturnType<typeof setTimeout> | null = null

const current = computed<Question | null>(() => questions.value[qIndex.value] ?? null)
const answered = computed(() => picked.value !== null)
const isRight = computed(() => answered.value && picked.value === current.value?.answer.eid)
const canStart = computed(() => words.value.length >= 2)
const total = computed(() => questions.value.length)

function starCount(): number {
  if (!total.value) return 0
  const ratio = correct.value / total.value
  if (ratio >= 0.85) return 3
  if (ratio >= 0.5) return 2
  return 1
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    let db = app.db.value
    if (!db) {
      await app.boot()
      db = app.db.value
    }
    if (!db) throw new Error('数据库还没有准备好，请稍后再试。')
    if (!packId) throw new Error('没有指定词库包。')
    const pack = await getInstalledPack(db, packId)
    if (!pack) {
      error.value = '当前词库包不可用或尚未安装，请回游戏中心切换词库。'
      return
    }
    packName.value = pack.name
    const eids = shuffle((pack.words ?? []).map((w) => w.eid)).slice(0, 300)
    const [index, entries] = await Promise.all([
      loadMediaIndexFromPublic().catch(() => undefined),
      getMany<PoolEntry>(db, 'entries', eids),
    ])
    const collected: ChoiceWord[] = []
    for (const entry of entries) {
      if (!entry) continue
      const en = String(entry.w ?? '').trim()
      const zh = wordZhOf(entry as unknown as Record<string, unknown>)
      if (!en || !zh) continue
      const media = mediaOfEntry(index, entry)
      if (media?.image) {
        collected.push({ eid: entry.eid, en, zh, image: media.image, audio: media.wordAudio })
        if (collected.length >= ROUND_SIZE * 3) break
      }
    }
    words.value = collected
    record.value = loadImageChoiceRecord(packId)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

function buildQuestions(): Question[] {
  const pool = shuffle(words.value)
  const targets = pool.slice(0, ROUND_SIZE)
  return targets.map((answer, i) => {
    const others = pool.filter((w) => w.eid !== answer.eid)
    const options = buildImageChoiceOptions(
      { eid: answer.eid, label: answer.zh, image: answer.image },
      others.map((w) => ({ eid: w.eid, label: w.zh, image: w.image })),
      i + 1,
    )
    return { answer, options }
  })
}

function playAudio(word: ChoiceWord): void {
  if (!word.audio) return
  try {
    const a = new Audio(word.audio)
    void a.play().catch(() => undefined)
  } catch {
    /* 音频失败不阻断游戏 */
  }
}

function startGame(): void {
  if (!canStart.value) return
  primeFeedbackSound()
  questions.value = buildQuestions()
  qIndex.value = 0
  picked.value = null
  correct.value = 0
  cheer.value = false
  phase.value = 'playing'
  if (current.value) playAudio(current.value.answer)
}

function clearAdvance(): void {
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = null
  }
}

function pick(option: ImageChoiceCandidate): void {
  if (answered.value || !current.value) return
  picked.value = option.eid
  const right = option.eid === current.value.answer.eid
  if (right) {
    correct.value += 1
    cheer.value = true
    playCorrectSound()
    playAudio(current.value.answer)
  } else {
    cheer.value = false
    playWrongSound()
  }
  clearAdvance()
  advanceTimer = setTimeout(advance, right ? 1500 : 2600)
}

function advance(): void {
  clearAdvance()
  if (qIndex.value + 1 >= total.value) {
    const saved = saveImageChoiceResult({ packId, correct: correct.value, total: total.value })
    if (saved) record.value = saved
    phase.value = 'result'
    return
  }
  qIndex.value += 1
  picked.value = null
  cheer.value = false
  if (current.value) playAudio(current.value.answer)
}

function replay(): void {
  if (current.value) playAudio(current.value.answer)
}

function goBack(): void {
  void router.push({ name: 'games' })
}

onMounted(() => void load())
onBeforeUnmount(clearAdvance)
</script>

<template>
  <section class="screen wc-screen">
    <header class="wc-topbar">
      <button class="iconbtn" type="button" aria-label="返回游戏中心" @click="goBack">
        <UIcon name="i-ph-arrow-left" />
      </button>
      <span class="wc-brand"><UIcon name="i-ph-image" /> 听音辨图</span>
      <span class="wc-grow" />
      <span v-if="packName" class="wc-pack"><UIcon name="i-ph-books" /> {{ packName }}</span>
    </header>

    <div v-if="loading" class="content wc-content" role="status" aria-live="polite" aria-busy="true">
      <div class="stack">
        <div class="skeleton" />
        <div class="skeleton" />
        <p class="meta">正在准备图片题…</p>
      </div>
    </div>

    <div v-else-if="error" class="content wc-content">
      <div class="empty" role="alert">
        <p class="empty__title">暂时不能开始</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>

    <div v-else-if="phase === 'intro'" class="content wc-content">
      <div class="card wc-card wc-card--intro">
        <div class="wc-hero wc-hero--shot" aria-hidden="true">
          <img class="wc-hero__img" src="/game/hub/choice.webp" alt="" loading="lazy" />
          <span class="wc-hero__veil" />
          <span class="wc-hero__badge"><UIcon name="i-ph-image" /></span>
        </div>
        <div class="wc-card__body">
          <h1 class="wc-title">听音辨图</h1>
          <p class="wc-lead">听发音，从四张词图选出对应的一张。</p>
          <div class="wc-facts">
            <span class="chip">可用图词 {{ words.length }}</span>
            <span v-if="record" class="chip">最佳 {{ record.bestCorrect }} / {{ record.lastTotal }}</span>
          </div>
          <button class="btn btn--primary wc-start" type="button" :disabled="!canStart" @click="startGame">
            开始辨图
          </button>
          <p v-if="!canStart" class="wc-lead" role="status">
            当前词库有图的词太少，请回游戏中心切换词库。
          </p>
          <button class="wc-link" type="button" @click="goBack">返回游戏中心</button>
        </div>
      </div>
    </div>

    <div v-else-if="phase === 'playing' && current" class="content wc-content">
      <div class="gm-layout">
        <div class="gm-main">
      <div class="ic-progress">
        <span class="chip">第 {{ qIndex + 1 }} / {{ total }} 题</span>
        <span class="chip chip--mint">已答对 {{ correct }}</span>
      </div>
      <button class="ic-play" type="button" aria-label="播放单词发音" @click="replay">
        <UIcon name="i-ph-speaker-high" />
        <span>听一听</span>
      </button>

      <div class="ic-grid">
        <button
          v-for="opt in current.options"
          :key="opt.eid"
          class="ic-opt"
          :class="{
            'ic-opt--right': answered && opt.eid === current.answer.eid,
            'ic-opt--wrong': answered && opt.eid === picked && opt.eid !== current.answer.eid,
          }"
          type="button"
          :disabled="answered"
          :aria-label="answered ? opt.label : '选项图片'"
          @click="pick(opt)"
        >
          <img class="ic-opt__img" :src="opt.image" :alt="answered ? opt.label : ''" loading="lazy" decoding="async" />
        </button>
      </div>

      <div v-if="answered" class="ic-result" :class="isRight ? 'ic-result--right' : 'ic-result--wrong'" role="status" aria-live="polite">
        <UIcon :name="isRight ? 'i-ph-confetti' : 'i-ph-lightbulb'" />
        <span class="ic-result__title">{{ isRight ? '答对啦！' : '正确答案' }}</span>
        <strong>{{ current.answer.en }}</strong>
        <span class="ic-result__zh">{{ current.answer.zh }}</span>
      </div>
        </div>
        <aside class="gm-side" aria-label="本局与词库信息">
          <p class="gm-side__title">本局</p>
          <div class="gm-side__row">
            <span>题目</span>
            <span class="gm-side__val">{{ qIndex + 1 }} / {{ total }}</span>
          </div>
          <div class="gm-side__row">
            <span>已答对</span>
            <span class="gm-side__val">{{ correct }}</span>
          </div>
          <p class="gm-side__title">当前词库</p>
          <div class="gm-side__row">
            <span>{{ packName }}</span>
            <span class="gm-side__val">{{ words.length }}</span>
          </div>
          <template v-if="record">
            <p class="gm-side__title">历史最佳</p>
            <div class="gm-side__row">
              <span>最多答对</span>
              <span class="gm-side__val">{{ record.bestCorrect }}</span>
            </div>
            <div class="gm-side__row">
              <span>已玩</span>
              <span class="gm-side__val">{{ record.plays }} 局</span>
            </div>
          </template>
          <p class="gm-side__note">听发音选图片；答对会欢呼并自动进入下一题。</p>
        </aside>
      </div>
    </div>

    <div v-else-if="phase === 'result'" class="content wc-content">
      <div class="card wc-card">
        <span class="wc-mark"><UIcon name="i-ph-trophy" /></span>
        <h1 class="wc-title">本局完成！</h1>
        <div class="wc-stars" aria-hidden="true">
          <UIcon v-for="n in 3" :key="n" :name="n <= starCount() ? 'i-ph-star-fill' : 'i-ph-star'" />
        </div>
        <p class="wc-score">{{ correct }} / {{ total }}</p>
        <p class="meta wc-sub">词库：{{ packName }}</p>
        <p class="meta wc-sub">正确率 {{ Math.round((correct / Math.max(1, total)) * 100) }}% · 共 {{ total }} 题</p>
        <div class="wc-facts">
          <span v-if="record" class="chip chip--mint">最佳答对：{{ record.bestCorrect }}</span>
          <span v-if="record" class="chip">已玩 {{ record.plays }} 局</span>
        </div>
        <button class="btn btn--primary wc-start" type="button" @click="startGame">再来一局</button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>
  </section>
</template>
