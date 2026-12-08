<script setup lang="ts">
/**
 * 词卡关（spec 12 §4.8 / 原型 screen="card"）
 *
 * 规则：
 * - 零写入：本关不碰 FSRS、不写事件
 * - 用户主动点「继续」才前进，不自动跳转（与识别关不同）
 * - 自动发音遵循设置；音频失败只给轻提示，不阻断
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { getWordAudio } from '@/services/audio/word-audio'
import { getLearningSettings, getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))
const audioHint = ref('')
const autoSpeak = ref(false)

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)

/** 义项与例句（词条里可能有 senses） */
const senses = computed(() => {
  const raw = entry.value?.senses
  if (!Array.isArray(raw)) return []
  return raw
    .map((s) => {
      const o = s as Record<string, unknown>
      return {
        pos: typeof o.pos === 'string' ? o.pos : '',
        zh: typeof o.zh === 'string' ? o.zh : '',
        example: typeof o.example === 'string' ? o.example : '',
        exampleZh: typeof o.exampleZh === 'string' ? o.exampleZh : '',
      }
    })
    .filter((s) => s.zh || s.example)
})

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const settings = await getLearningSettings(db)
  autoSpeak.value = settings.autoSpeak
  await session.open(db, {
    packId: packId.value,
    kind: (route.query.kind as 'new' | 'review' | 'drill') || 'new',
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
  })
  gates.value = await getGateConfig(db, packId.value)
  if (autoSpeak.value) await playAudio()
}

const gates = ref<ResolvedGateConfig>()

/** 词卡零写入（D-071）：继续只推进关卡 */
async function advanceGate() {
  const db = app.db.value
  const config = gates.value
  if (!db || !config) return
  const step = await session.advance(db, app.deviceId.value, config, 'card')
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

async function playAudio() {
  const db = app.db.value
  const e = entry.value
  if (!db || !e) return
  audioHint.value = ''
  try {
    const res = await getWordAudio(db, e.eid)
    if (res.blob || res.url) {
      const url = res.url ?? URL.createObjectURL(res.blob!)
      await new Audio(url).play()
    } else {
      audioHint.value = '这个词暂时没有发音'
    }
  } catch {
    audioHint.value = '发音暂时放不出来'
  }
}

/** 继续 → 下一关（词卡零写入） */
async function next() {
  const before = session.index.value
  await advanceGate()
  // 换词时回到第一关，页内自动发音只在换词后触发
  if (session.index.value !== before && autoSpeak.value) await playAudio()
}

async function exit() {
  await router.replace({ name: 'words' })
}

watch(
  () => session.index.value,
  () => {
    audioHint.value = ''
  },
)

onMounted(load)
</script>

<template>
  <div class="page">
    <p v-if="session.loading.value" class="hint">正在准备本轮单词…</p>
    <p v-else-if="session.error.value" class="hint hint--bad">{{ session.error.value }}</p>

    <div v-else-if="!session.total.value" class="empty">
      <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
      <p class="empty__title">今日新词已完成</p>
      <UButton color="primary" variant="solid" label="返回" @click="exit" />
    </div>

    <LearnShell
      v-else
      :index="session.index.value + 1"
      :total="session.total.value"
      stage="词卡"
      :can-skip="false"
      :primary-label="session.isLast.value ? '完成本轮' : '继续'"
      @exit="exit"
      @primary="next"
    >
      <section class="word-card">
        <div class="word-card__top">
          <span class="chip chip--plain">词卡</span>
          <UButton
            color="neutral"
            variant="ghost"
            square
            size="sm"
            icon="i-ph-speaker-high"
            aria-label="播放发音"
            @click="playAudio"
          />
        </div>

        <p class="word">{{ entry?.w }}</p>
        <p v-if="entry?.ph" class="ph">{{ entry.ph }}</p>

        <p v-if="entry?.zh" class="zh">{{ entry.zh }}</p>

        <ul v-if="senses.length" class="senses">
          <li v-for="(s, i) in senses" :key="i" class="sense">
            <span v-if="s.pos" class="sense__pos">{{ s.pos }}</span>
            <span class="sense__zh">{{ s.zh }}</span>
            <p v-if="s.example" class="sense__ex">{{ s.example }}</p>
            <p v-if="s.exampleZh" class="sense__ex-zh">{{ s.exampleZh }}</p>
          </li>
        </ul>

        <img class="ill" src="/assets/generated/flashcards-52@2x.webp" alt="" />

        <p v-if="audioHint" class="audio-hint">
          <UIcon name="i-ph-info" />
          {{ audioHint }}
        </p>
      </section>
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

.word-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--color-accent-mint-border);
  border-radius: var(--radius-card);
  background: linear-gradient(180deg, var(--color-surface) 0%, var(--color-accent-mint-container) 100%);
}

.word-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.chip--plain {
  padding: 3px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
}

.word {
  margin: 0;
  font-size: var(--fs-word);
  font-weight: var(--fw-bold);
  line-height: 1.08;
  letter-spacing: -0.03em;
  color: var(--color-text);
  word-break: break-word;
}

.ph {
  margin: 0;
  font-size: var(--fs-lead);
  color: var(--color-text-subtle);
}

.zh {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-semibold);
  color: var(--color-text);
  line-height: 1.5;
}

.senses {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sense {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-surface);
}

.sense__pos {
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
  color: var(--color-primary);
}

.sense__zh {
  font-size: var(--fs-body);
  color: var(--color-text);
}

.sense__ex {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-muted);
  line-height: 1.5;
}

.sense__ex-zh {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  line-height: 1.5;
}

.ill {
  width: var(--ill-stem-w);
  height: var(--ill-stem-h);
  margin: 2px auto 0;
  border-radius: var(--radius-ctl);
  object-fit: cover;
  background: var(--color-accent-mint-container);
}

.audio-hint {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-accent-amber);
}
</style>
