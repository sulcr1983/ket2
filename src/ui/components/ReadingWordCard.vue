<script setup lang="ts">
/**
 * 课文查词卡（原型 13 / 14 屏 / spec 04 §3.3 / spec 14 §3.14；T-156）
 *
 * 手机与竖屏放进底部 Sheet，横屏放进右侧常驻辅助栏，两处共用这一份内容：
 * 词头卡 → 例句卡 → 加入背词 → 折叠的来源。查词本身不写学习数据（§3.3）。
 *
 * 按钮用 `.btn--list` 而不是 `.btn--primary`：Sheet 打开时页面底栏仍有唯一主按钮，
 * 同屏可见 primary 必须 ≤1（spec 14 §3.14「Sheet 内的提交按钮」）。
 */
import { computed } from 'vue'
import type { PoolEntry } from '@/core/pack'
import type { ReadingWordState } from '@/core/reading-word-status'

const props = defineProps<{
  /** 用户点到的原词。 */
  word: string
  status: 'found' | 'missing' | ''
  entry?: PoolEntry
  fav: boolean
  busy: boolean
  message: string
  /** 词池版本（折叠的来源里显示）。 */
  poolVer: string
  /** 当前生词状态（D-248）；未标注为 ''。 */
  wordState?: ReadingWordState | ''
}>()

const emit = defineEmits<{
  (e: 'favorite'): void
  (e: 'add'): void
  (e: 'speak'): void
  (e: 'close'): void
  (e: 'status', state: ReadingWordState | null): void
}>()

function toggleStatus(state: ReadingWordState): void {
  emit('status', props.wordState === state ? null : state)
}

const zh = computed(() => props.entry?.zh ?? props.entry?.senses?.[0]?.zh ?? '')
const kidZh = computed(() => (typeof props.entry?.kidZh === 'string' ? props.entry.kidZh : ''))
const example = computed(() => {
  const entry = props.entry
  const kidEx = entry?.kidEx as { en?: string; zh?: string } | undefined
  if (kidEx?.en) return { en: kidEx.en, zh: kidEx.zh }
  for (const sense of entry?.senses ?? []) {
    const ex = (sense as { ex?: { en?: string; zh?: string } }).ex
    if (ex?.en) return { en: ex.en, zh: ex.zh }
  }
  return undefined
})
</script>

<template>
  <div class="stack">
    <template v-if="status === 'found' && entry">
      <section class="card word-detail__head">
        <div class="row row--between">
          <span class="stack stack--sm">
            <b class="stem__word">{{ entry.w }}</b>
            <span v-if="entry.ph" class="stem__ph">{{ entry.ph }}</span>
          </span>
          <button
            class="chip chip--outline"
            type="button"
            :disabled="busy"
            @click="emit('favorite')"
          >
            {{ fav ? '取消收藏' : '收藏' }}
          </button>
        </div>
        <p class="stem__zh">{{ zh }}</p>
        <p v-if="kidZh" class="muted">{{ kidZh }}</p>
      </section>

      <section v-if="example" class="card word-detail__quote">
        <p class="section-title">例句</p>
        <p class="ex__en">{{ example.en }}</p>
        <p v-if="example.zh" class="muted">{{ example.zh }}</p>
      </section>

      <div class="row row--between">
        <span class="meta">生词状态</span>
        <span class="row">
          <button
            class="chip chip--outline"
            type="button"
            :disabled="busy"
            :aria-pressed="wordState === 'learning'"
            @click="toggleStatus('learning')"
          >
            学习中
          </button>
          <button
            class="chip chip--outline"
            type="button"
            :disabled="busy"
            :aria-pressed="wordState === 'known'"
            @click="toggleStatus('known')"
          >
            已知
          </button>
          <button
            class="chip chip--outline"
            type="button"
            :disabled="busy"
            :aria-pressed="wordState === 'ignored'"
            @click="toggleStatus('ignored')"
          >
            忽略
          </button>
        </span>
      </div>

      <button class="btn btn--list btn--block" type="button" :disabled="busy" @click="emit('add')">
        加入背词
      </button>
      <button class="btn btn--secondary btn--block" type="button" :disabled="busy" @click="emit('speak')">
        <UIcon name="i-ph-speaker-high" />
        听发音
      </button>

      <details class="details">
        <summary>来源与原始数据</summary>
        <p class="meta">词池 {{ poolVer || '—' }} · slug: {{ entry.slug }} · 查词不写学习数据</p>
      </details>
    </template>

    <template v-else-if="status === 'missing'">
      <span class="card__title">暂无释义</span>
      <p class="meta">词池里没有找到 “{{ word }}”。</p>

      <section class="card">
        <div class="row row--between">
          <span class="entry__name">收藏到生词本</span>
          <button class="btn btn--secondary btn--sm" type="button" disabled>收藏</button>
        </div>
      </section>

      <div class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>自建词库还没开放，查不到的词暂时不能收藏。</span>
      </div>

      <button class="btn btn--list btn--block" type="button" @click="emit('close')">知道了</button>
    </template>

    <p v-if="message" class="meta">{{ message }}</p>
  </div>
</template>
