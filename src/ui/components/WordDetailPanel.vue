<script setup lang="ts">
/**
 * 单词详情面板（D-242）：词汇表「手机/竖屏 Sheet」与「横屏右侧详情常驻栏」复用的同一份内容。
 *
 * 结构（spec14 §3.6 词汇详情四段 + D-242 紧凑化）：
 *   词头卡（墨玉渐变反白）→ 中文多义项 → 标签卡（考纲/CEFR/词形/词频合并）→ 例句 → 词汇关系 → 学习状态（仅已学）→ 英文释义折叠。
 * 纯展示：详情数据与交互回调由父级传入/emit，不直接读写 IDB/路由。
 */
import { computed, ref } from 'vue'
import type { VocabularyItem } from '@/services/learning/library'
import { buildZhMoreLines } from '@/ui/composables/zhMore'

interface Example {
  en: string
  zh?: string
  ai?: boolean
}

const props = withDefaults(
  defineProps<{
    item: VocabularyItem
    image?: string
    wordAudio?: string
    exampleAudio?: string
    examples?: Example[]
    sourceName?: string
    bucketLabel?: string
    isLearned?: boolean
    /** 从学习流（词卡关）进入时为 true：底部显示「加入复习 + 接下一个」两按钮 */
    showNext?: boolean
  }>(),
  { image: '', wordAudio: '', exampleAudio: '', examples: () => [], sourceName: '', bucketLabel: '', isLearned: false, showNext: false },
)

const emit = defineEmits<{
  (e: 'favorite', item: VocabularyItem): void
  (e: 'drill', item: VocabularyItem): void
  (e: 'next'): void
}>()

const examplePlaying = ref(false)
const wordPlaying = ref(false)
const audioMsg = ref('')

async function playWord(): Promise<void> {
  if (!props.wordAudio) return
  wordPlaying.value = true
  audioMsg.value = ''
  try {
    const a = new Audio(props.wordAudio)
    a.onended = () => { wordPlaying.value = false }
    a.onerror = () => { wordPlaying.value = false; audioMsg.value = '单词音频放不出来' }
    await a.play()
  } catch {
    wordPlaying.value = false
    audioMsg.value = '单词音频放不出来'
  }
}

async function playExample(): Promise<void> {
  if (!props.exampleAudio) return
  examplePlaying.value = true
  audioMsg.value = ''
  try {
    const a = new Audio(props.exampleAudio)
    a.onended = () => { examplePlaying.value = false }
    a.onerror = () => { examplePlaying.value = false; audioMsg.value = '例句音频放不出来' }
    await a.play()
  } catch {
    examplePlaying.value = false
    audioMsg.value = '例句音频放不出来'
  }
}

/** 中文多义项：去重主释义、同词性合并、跨词性去重 */
const zhMoreList = computed(() => buildZhMoreLines(props.item.zh, props.item.zhMore, { maxLines: 8 }))

/** 词形字段按 · 拆成小块，避免长串文字堆成一片 */
const formParts = computed(() =>
  props.item.forms
    ? props.item.forms
        .split('·')
        .map((s) => s.trim())
        .filter(Boolean)
    : [],
)

const freqText = computed(() =>
  [
    props.item.collins && `柯林斯 C${props.item.collins}`,
    props.item.frq && `COCA ${props.item.frq}`,
    props.item.bnc && `BNC ${props.item.bnc}`,
  ]
    .filter(Boolean)
    .join(' · '),
)

const hasTags = computed(
  () =>
    props.item.examTags?.length ||
    props.item.cefr ||
    props.item.forms ||
    props.item.collins ||
    props.item.frq ||
    props.item.bnc,
)

function fmtDate(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
</script>

<template>
  <div class="stack word-detail__body">
    <section class="card word-detail__head word-detail__head--center">
      <div class="row word-detail__head-actions">
        <span class="row">
          <button
            v-if="wordAudio"
            class="chip chip--outline word-detail__play"
            :class="{ 'is-playing': wordPlaying }"
            type="button"
            :aria-label="wordPlaying ? '正在播放' : '听发音'"
            @click="playWord"
          >
            <UIcon name="i-ph-speaker-high" />
            听发音
          </button>
          <button class="chip chip--outline" type="button" @click="emit('favorite', item)">
            {{ item.fav ? '取消收藏' : '收藏' }}
          </button>
        </span>
      </div>
      <div class="word-detail__hero-main">
        <b class="stem__word">{{ item.w }}</b>
        <span v-if="item.ph" class="stem__ph">{{ item.ph }}</span>
        <div v-if="image" class="wordcard__figure">
          <img class="scene" :src="image" :alt="item.w" loading="lazy" decoding="async" />
        </div>
        <p class="stem__zh">{{ item.zh }}</p>
        <p v-if="item.kidZh" class="muted">{{ item.kidZh }}</p>
      </div>
    </section>

    <p v-if="audioMsg" class="meta">{{ audioMsg }}</p>

    <div class="wd-pair">
      <section v-if="zhMoreList.length" class="card card--tint">
        <p class="section-title detail__title">
          <span class="wordcard__icon wordcard__icon--mint"><UIcon name="i-ph-book-open-text" /></span>中文多义项
        </p>
        <p v-for="(z, index) in zhMoreList" :key="index" class="meta">{{ z }}</p>
      </section>

      <section v-if="hasTags" class="card card--sky">
        <div class="wd-tags">
          <p v-if="item.examTags?.length || item.cefr" class="wd-tag-row">
            <span class="wordcard__icon wordcard__icon--sky"><UIcon name="i-ph-graduation-cap" /></span>
            <span class="wordcard__label">考纲</span>
            <span class="row row--wrap">
              <span v-for="tag in item.examTags ?? []" :key="tag" class="chip chip--outline">{{ tag }}</span>
              <span v-if="item.cefr" class="chip chip--outline">{{ item.cefr }}</span>
            </span>
          </p>
          <p v-if="item.forms" class="wd-tag-row">
            <span class="wordcard__icon wordcard__icon--violet"><UIcon name="i-ph-subscript" /></span>
            <span class="wordcard__label">词形</span>
            <span class="wordcard__forms">
              <span v-for="(part, i) in formParts" :key="i" class="wordcard__form">{{ part }}</span>
            </span>
          </p>
          <p v-if="freqText" class="wd-tag-row">
            <span class="wordcard__icon wordcard__icon--amber"><UIcon name="i-ph-chart-bar" /></span>
            <span class="wordcard__label">词频</span>
            <span>{{ freqText }}</span>
          </p>
        </div>
      </section>
    </div>

    <section v-if="examples.length || item.collocations?.length" class="card word-detail__quote">
      <div class="row row--between">
        <p class="section-title detail__title">
          <span class="wordcard__icon wordcard__icon--amber"><UIcon name="i-ph-quotes" /></span>例句与搭配
        </p>
        <button
          v-if="exampleAudio && examples.length"
          class="btn btn--secondary btn--sm"
          type="button"
          :disabled="examplePlaying"
          @click="playExample"
        >
          {{ examplePlaying ? '播放中…' : '听例句' }}
        </button>
      </div>
      <div v-for="(ex, index) in examples" :key="index" class="wd-ex">
        <p class="ex__en">{{ ex.en }}</p>
        <p v-if="ex.zh" class="muted">{{ ex.zh }}<span v-if="ex.ai" class="meta"> · AI</span></p>
      </div>
      <div v-if="item.collocations?.length" class="wd-collocs">
        <span v-for="(c, index) in item.collocations.slice(0, 4)" :key="`c${index}`" class="wd-colloc">{{ c }}</span>
      </div>
    </section>

    <section
      v-if="item.synonyms?.length || item.antonyms?.length || item.wordFamily?.length"
      class="card card--violet"
    >
      <p class="section-title detail__title">
        <span class="wordcard__icon wordcard__icon--violet"><UIcon name="i-ph-share-network" /></span>词汇关系
      </p>
      <p v-if="item.synonyms?.length" class="meta">近义词：{{ item.synonyms.join('、') }}</p>
      <p v-if="item.antonyms?.length" class="meta">反义词：{{ item.antonyms.join('、') }}</p>
      <p v-if="item.wordFamily?.length" class="meta">词族：{{ item.wordFamily.join('、') }}</p>
    </section>

    <section v-if="isLearned" class="stack stack--sm">
      <div class="stats word-detail__stats">
        <div class="card card--stat card--amber">
          <div class="stat__value">{{ item.wrongCount }}</div>
          <div class="stat__label">错误次数</div>
        </div>
        <div class="card card--stat card--sky">
          <div class="stat__value">{{ Number(item.card?.reps ?? 0) }}</div>
          <div class="stat__label">复习次数</div>
        </div>
      </div>
      <p class="meta">上次复习：{{ fmtDate(item.card?.last_review) }} · 下次复习：{{ fmtDate(item.card?.due) }}</p>
    </section>

    <section class="stack stack--sm">
      <p v-if="sourceName || bucketLabel" class="meta">来源：{{ [sourceName, bucketLabel].filter(Boolean).join(' · ') }}</p>
      <details v-if="item.defEn?.length" class="details">
        <summary>英文释义（辅助）</summary>
        <p v-for="(line, index) in item.defEn" :key="index" class="muted">{{ line }}</p>
      </details>
    </section>

    <div v-if="showNext" class="row">
      <button class="btn btn--secondary btn--sm grow" type="button" @click="emit('drill', item)">
        加入复习
      </button>
      <button class="btn btn--primary btn--sm grow" type="button" @click="emit('next')">
        接下一个
      </button>
    </div>
    <button v-else class="btn btn--primary btn--sm grow" type="button" @click="emit('drill', item)">
      加入复习
    </button>
  </div>
</template>
