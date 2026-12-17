<script setup lang="ts">
/**
 * 讯飞语音评测明细（官方英文题型结果字段）：
 * 总分以外的分维度（准确度 / 流利度 / 完整度 / 标准度）、词级得分与漏读增读标记、
 * 音节（syll_score）与音素（phone）明细；纠音建议只依据失败项。
 * 供朗读关、课文跟读复用；口语轮次明细由会话答案的 weakWords 展示。
 */
import { computed } from 'vue'
import type { IseResult } from '@/platform/ise'
import { buildPronAdvice, pronLevel, wordErrorLabel } from '@/core/pronunciation'

const props = defineProps<{
  result: IseResult | null | undefined
}>()

const dims = computed(() => {
  const r = props.result
  if (!r) return []
  const rows: Array<{ key: string; label: string; value: number | null }> = [
    { key: 'accuracy', label: '准确度', value: r.accuracy },
    { key: 'fluency', label: '流利度', value: r.fluency },
    { key: 'completeness', label: '完整度', value: r.completeness },
    { key: 'standard', label: '标准度', value: r.standard },
  ]
  return rows.filter((row) => typeof row.value === 'number')
})

const words = computed(() =>
  (props.result?.words ?? []).filter((word) => word.word && word.word !== 'sil' && word.word !== 'fil'),
)

const advice = computed(() => buildPronAdvice(props.result))
</script>

<template>
  <div v-if="result" class="pron stack stack--sm">
    <div v-if="dims.length" class="pron__dims">
      <span v-for="dim in dims" :key="dim.key" class="pron__dim">
        <i>{{ dim.label }}</i>
        <b>{{ dim.value }}</b>
      </span>
    </div>

    <div v-if="words.length" class="pron__words">
      <div v-for="(word, index) in words" :key="`${word.word}-${index}`" class="pron__word">
        <span class="pron__word-head">
          <b>{{ word.word }}</b>
          <i v-if="typeof word.score === 'number'" class="pron__score">{{ word.score }}</i>
          <span v-if="wordErrorLabel(word)" class="pron__flag">{{ wordErrorLabel(word) }}</span>
        </span>
        <span v-if="word.syllables?.length" class="pron__sylls">
          <span
            v-for="(syllable, si) in word.syllables"
            :key="si"
            class="pron__syll"
            :class="`pron__syll--${pronLevel(syllable.score, syllable.error)}`"
          >
            {{ syllable.text }}
            <i v-if="typeof syllable.score === 'number'">{{ syllable.score }}</i>
          </span>
        </span>
        <span v-if="word.phonemes?.length" class="pron__phones">
          <span
            v-for="(phone, pi) in word.phonemes"
            :key="pi"
            class="pron__phone"
            :class="`pron__phone--${pronLevel(null, phone.dpMessage ? String(phone.dpMessage) : null)}`"
          >
            {{ phone.text }}
          </span>
        </span>
      </div>
    </div>

    <ul v-if="advice.length" class="pron__advice">
      <li v-for="tip in advice" :key="tip">{{ tip }}</li>
    </ul>
  </div>
</template>
