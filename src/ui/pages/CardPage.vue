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
import { eidsFromQuery, modulesFromSkip } from '@/ui/composables/useGateQuery'
import { emptyActionRoute, emptySessionCopy } from '@/ui/composables/sessionEmpty'
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { getWordAudio } from '@/services/audio/word-audio'
import { getWordMedia, type WordMedia } from '@/services/content/media'
import { getLearningSettings, getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))
const audioHint = ref('')
const autoSpeak = ref(false)
const media = ref<WordMedia | null>(null)

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)

const str = (value: unknown): string => (typeof value === 'string' && value.trim() ? value.trim() : '')

/** 词条里的教学字段（kidZh / 搭配 / 场景 / 例句 / 英文释义） */
const detail = computed(() => {
  const raw = (entry.value ?? {}) as Record<string, unknown>
  const kidEx = (raw.kidEx ?? {}) as Record<string, unknown>
  return {
    kidZh: str(raw.kidZh),
    kidColl: str(raw.kidColl),
    kidScene: str(raw.kidScene),
    defEn: Array.isArray(raw.defEn)
      ? raw.defEn.filter((item): item is string => typeof item === 'string').slice(0, 3)
      : [],
    kidEx: { en: str(kidEx.en), zh: str(kidEx.zh) },
  }
})

/** 义项与例句（词条里可能有 senses） */
const senses = computed(() => {
  const raw = entry.value?.senses
  if (!Array.isArray(raw)) return []
  return raw
    .map((s) => {
      const o = s as Record<string, unknown>
      const ex = (o.ex ?? {}) as Record<string, unknown>
      return {
        pos: str(o.pos),
        zh: str(o.zh),
        kid: str(o.kid),
        example: str(ex.en),
        exampleZh: str(ex.zh),
      }
    })
    .filter((s) => s.zh || s.kid || s.example)
})

/** 主卡只展示一个例句，避免整页重复；更多义项折叠。 */
const example = computed(() => {
  if (detail.value.kidEx.en) {
    return { en: detail.value.kidEx.en, zh: detail.value.kidEx.zh }
  }
  const first = senses.value.find((s) => s.example)
  return first ? { en: first.example, zh: first.exampleZh } : { en: '', zh: '' }
})

const moreSenses = computed(() =>
  senses.value.filter((s) => s.zh && s.zh !== entry.value?.zh),
)

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const settings = await getLearningSettings(db)
  autoSpeak.value = settings.autoSpeak
  const kind = (route.query.kind as 'new' | 'review' | 'drill') || 'new'
  const eids = kind === 'drill' ? eidsFromQuery(route.query.eids) : undefined
  await session.open(db, {
    packId: packId.value,
    kind,
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
    ...(eids ? { eids } : {}),
  })
  gates.value = await getGateConfig(db, packId.value, modulesFromSkip(route.query.skip))
  media.value = entry.value
    ? await getWordMedia(db, entry.value.eid).catch(() => null)
    : null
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
      ...(route.query.skip ? { skip: String(route.query.skip) } : {}),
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

/** 例句音（媒体索引里有才显示按钮） */
async function playExample(): Promise<void> {
  const url = media.value?.exampleAudio
  if (!url) return
  audioHint.value = ''
  try {
    await new Audio(url).play()
  } catch {
    audioHint.value = '例句音频暂时放不出来'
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

/** 空态文案与下一步（契约 §1.4：三种空态都不是错误） */
const emptyCopy = computed(() => emptySessionCopy(route.query.kind))

function emptyAction(): void {
  const target = emptyActionRoute(emptyCopy.value, packId.value)
  if (target) void router.replace(target)
  else void exit()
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
  <LearnShell
    v-if="session.loading.value"
    :index="0"
    :total="0"
    stage="词卡"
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
    stage="词卡"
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
    stage="词卡"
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
      stage="词卡"
      :can-skip="false"
      :primary-label="session.isLast.value ? '完成本轮' : '继续'"
      @exit="exit"
      @primary="next"
    >
      <section class="card card--stem card--stem-photo stack">
        <div class="row row--between">
          <span class="chip">词卡</span>
          <button class="audio" type="button" aria-label="听单词发音" @click="playAudio">
            <UIcon name="i-ph-speaker-high" />
          </button>
        </div>

        <div class="stem">
          <p class="stem__word">{{ entry?.w }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
        </div>

        <!-- 词图完整展示（contain），不再用 cover 裁切 -->
        <img v-if="media?.image" class="scene" :src="media.image" :alt="entry?.w" />
        <div v-else class="scene scene--empty" aria-hidden="true" />

        <p v-if="entry?.zh" class="stem__zh">{{ entry.zh }}</p>
        <!-- D-113：儿童白话升级为“孩子说”气泡，不再是一行灰字 -->
        <div v-if="detail.kidZh" class="kid-say">
          <span class="kid-say__label">孩子说</span>
          <p class="kid-say__text">{{ detail.kidZh }}</p>
        </div>

        <div v-if="example.en" class="card card--tint stack stack--sm">
          <div class="row row--between">
            <p class="meta">例句</p>
            <button
              v-if="media?.exampleAudio"
              class="btn btn--secondary btn--sm"
              type="button"
              @click="playExample"
            >
              听例句
            </button>
          </div>
          <p class="ex__en">{{ example.en }}</p>
          <p v-if="example.zh" class="muted">{{ example.zh }}</p>
        </div>

        <div v-if="detail.kidColl || detail.kidScene" class="stack stack--sm">
          <p v-if="detail.kidColl" class="meta">搭配 · {{ detail.kidColl }}</p>
          <p v-if="detail.kidScene" class="meta">场景 · {{ detail.kidScene }}</p>
        </div>

        <details v-if="moreSenses.length" class="details">
          <summary>更多义项</summary>
          <div v-for="(sense, index) in moreSenses" :key="index" class="stack stack--sm">
            <p class="meta">
              {{ sense.pos || '释义' }}
              <template v-if="sense.kid"> · {{ sense.kid }}</template>
            </p>
            <p class="stem__zh">{{ sense.zh }}</p>
            <p v-if="sense.example" class="ex__en">{{ sense.example }}</p>
            <p v-if="sense.exampleZh" class="muted">{{ sense.exampleZh }}</p>
          </div>
        </details>

        <div v-if="audioHint" class="banner banner--warn">
          <UIcon name="i-ph-info" />
          <span>{{ audioHint }}</span>
        </div>
      </section>
    </LearnShell>
</template>
