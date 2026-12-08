<script setup lang="ts">
/**
 * 词卡关（原型 jade-v3.html `data-screen="card"` / spec 12 §4.8）
 *
 * 结构**直接采用原型**（card card--stem card--stem-photo stack / stem / stem__word /
 * stem__ph / row--between / audio / scene / stem__zh / card--tint / ex__en / meta），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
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
  <section class="screen">
    <div v-if="session.loading.value" class="empty">
      <p class="empty__title">正在准备本轮单词…</p>
    </div>

    <div v-else-if="session.error.value" class="empty">
      <p class="empty__title">这一轮没能加载</p>
      <p class="meta">{{ session.error.value }}</p>
      <button class="btn btn--primary" type="button" @click="exit">返回</button>
    </div>

    <div v-else-if="!session.total.value" class="empty">
      <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
      <p class="empty__title">今日新词已完成</p>
      <button class="btn btn--primary" type="button" @click="exit">返回</button>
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
      <section class="card card--stem card--stem-photo stack">
        <div class="row row--between">
          <span class="chip">词卡</span>
          <button class="audio" type="button" aria-label="播放发音" @click="playAudio">
            <UIcon name="i-ph-speaker-high" />
          </button>
        </div>

        <div class="stem">
          <p class="stem__word">{{ entry?.w }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
        </div>

        <img class="scene" src="/assets/generated/flashcards@2x.webp" alt="" />

        <p v-if="entry?.zh" class="stem__zh">{{ entry.zh }}</p>

        <div v-for="(s, i) in senses" :key="i" class="card card--tint stack stack--sm">
          <p v-if="s.pos" class="meta">{{ s.pos }}</p>
          <p class="stem__zh">{{ s.zh }}</p>
          <p v-if="s.example" class="ex__en">{{ s.example }}</p>
          <p v-if="s.exampleZh" class="muted">{{ s.exampleZh }}</p>
        </div>

        <div v-if="audioHint" class="banner banner--warn">
          <UIcon name="i-ph-info" />
          <span>{{ audioHint }}</span>
        </div>
      </section>
    </LearnShell>
  </section>
</template>
