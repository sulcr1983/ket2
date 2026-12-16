<script setup lang="ts">
/**
 * 口语参考表达卡（原型 20–24 屏右侧辅助栏 / spec 03 §2.2；T-160）
 *
 * 竖屏 / 手机在列内 `.detail-inline` 显示，横屏放进右侧常驻辅助栏，两处共用这一份内容
 * （D-186：两侧互斥，不新增数据、不重复显示）。参考表达只作提示，不要求逐字匹配。
 */
import type { SpeakingTurn } from '@/core/pack'

const props = defineProps<{
  turn: SpeakingTurn
  /** 示范音频是否正在播放。 */
  playing: boolean
}>()

const emit = defineEmits<{ (e: 'play-sample'): void }>()
</script>

<template>
  <div class="stack">
    <section class="card card--tint">
      <p class="section-title">参考表达</p>
      <p class="qcard__text">{{ props.turn.sample }}</p>
      <button
        v-if="props.turn.sampleAudio"
        class="audio audio--label"
        :class="{ 'is-playing': props.playing }"
        type="button"
        aria-label="听示范回答"
        @click="emit('play-sample')"
      >
        <UIcon name="i-ph-speaker-high" />
        听示范
      </button>
    </section>

    <section v-if="props.turn.tip || props.turn.tipErr" class="card">
      <p class="section-title">提示</p>
      <p v-if="props.turn.tip" class="meta">{{ props.turn.tip }}</p>
      <p v-if="props.turn.tipErr" class="meta">{{ props.turn.tipErr }}</p>
    </section>
  </div>
</template>
