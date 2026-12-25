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
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { getGateConfig } from '@/services/settings'
import { useWordAudioPlayer } from '@/ui/composables/useWordAudioPlayer'
import { prefetchWordAudio } from '@/services/audio/word-audio'
import { getWordMedia, type WordMedia } from '@/services/content/media'
import { getWordMnemonic, setWordMnemonic } from '@/services/learning/mnemonic'
import type { ResolvedGateConfig } from '@/core/gates'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))
const audioPlayer = useWordAudioPlayer(() => app.db.value)
let exampleAudio: HTMLAudioElement | null = null
const examplePlaying = ref(false)
const audioHint = audioPlayer.hint
const media = ref<WordMedia | null>(null)

/** 我的助记（D-270）：本机 meta 存的一句话记忆法，词卡可写/改，拼写关也会显示。 */
const mnemonic = ref('')
const mnemonicDraft = ref('')
const mnemonicEditing = ref(false)
const mnemonicSaving = ref(false)
const mnemonicHint = ref('')

async function loadMnemonic(): Promise<void> {
  const db = app.db.value
  const eid = entry.value?.eid
  mnemonicEditing.value = false
  mnemonicHint.value = ''
  if (!db || !eid) {
    mnemonic.value = ''
    mnemonicDraft.value = ''
    return
  }
  try {
    mnemonic.value = await getWordMnemonic(db, eid)
  } catch {
    mnemonic.value = ''
  }
  mnemonicDraft.value = mnemonic.value
}

function editMnemonic(): void {
  mnemonicDraft.value = mnemonic.value
  mnemonicEditing.value = true
  mnemonicHint.value = ''
}

async function saveMnemonic(): Promise<void> {
  const db = app.db.value
  const eid = entry.value?.eid
  if (!db || !eid || mnemonicSaving.value) return
  mnemonicSaving.value = true
  mnemonicHint.value = ''
  try {
    await setWordMnemonic(db, eid, mnemonicDraft.value)
    mnemonic.value = mnemonicDraft.value.trim()
    mnemonicEditing.value = false
    mnemonicHint.value = mnemonic.value ? '助记已保存。' : '助记已清空。'
  } catch {
    mnemonicHint.value = '助记没能保存，再试一次。'
  } finally {
    mnemonicSaving.value = false
  }
}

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
    forms: str(raw.forms),
    zhMore: Array.isArray(raw.zhMore) ? raw.zhMore.filter((x): x is string => typeof x === 'string') : [],
    examTags: Array.isArray(raw.examTags) ? raw.examTags.filter((x): x is string => typeof x === 'string') : [],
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

/** D-137/D-147：可信例句来源。空 src 为历史人工数据；hand 为人工撰写；v1-tip 为 V1 真实例句；gloss 为 ket ai-gloss 交叉校验替换（均需命中目标词） */
const TRUSTED_EXAMPLE_SRC = new Set(['hand', '', 'v1-tip', 'gloss'])

const kidExTrusted = computed(() => {
  const raw = (entry.value ?? {}) as Record<string, unknown>
  const src = typeof raw.kidSrc === 'string' ? raw.kidSrc : ''
  const kidEx = detail.value.kidEx
  if (!kidEx.en) return null
  // 空 src 视为历史人工数据；auto 明确是批量模板，必须丢弃
  if (src === 'auto') return null
  if (!TRUSTED_EXAMPLE_SRC.has(src) && src !== 'hand') return null
  return kidEx
})

/** 主卡只展示一个例句，避免整页重复；更多义项折叠。 */
const example = computed(() => {
  if (kidExTrusted.value) {
    return { en: kidExTrusted.value.en, zh: kidExTrusted.value.zh }
  }
  const raw = (entry.value ?? {}) as Record<string, unknown>
  const tip = str(raw.tip)
  if (tip) return { en: tip, zh: str(raw.tipZh) }
  const first = senses.value.find((s) => s.example)
  return first ? { en: first.example, zh: first.exampleZh } : { en: '', zh: '' }
})

/** 例句音来自 e2（仅 kidEx 例句有录音）；只有当前展示的例句与 kidEx 完全一致才显示按钮，避免播错句（D-137 / D-257） */
const exampleAudioTrusted = computed(() => {
  const k = kidExTrusted.value
  return Boolean(k && k.en && example.value.en === k.en)
})

/** 去掉与主释义重复的条目：「服务」不应再作为「更多义项」出现一次。 */
const extraSenses = computed(() => {
  const primary = str(entry.value?.zh)
  return senses.value.filter((s) => s.zh && s.zh !== primary && !primary.includes(s.zh))
})

const moreSenses = extraSenses

/**
 * 2026-12-11：更多义项由 `<details>` 折叠改为弹窗。
 * 原因：折叠行本身占 44px，而 375 档词卡已超可用区 105px；且义项是低频深层信息，
 * 不该占主屏空间。改成右上角图标按钮 + SheetShell，主屏省 44px。
 */
/** D-242：词卡中文多义项（zhMore 去重主释义，比 senses 更实用） */
const zhKey = (s: unknown): string =>
  String(s ?? '')
    .toLowerCase()
    .replace(/^\s*[a-z]{1,4}\.\s*/, '')
    .replace(/[\s，,、;；.。:：'"（）()]/g, '')
const zhMoreList = computed(() => {
  const primary = zhKey(entry.value?.zh)
  return (detail.value.zhMore || []).filter((z) => {
    const k = zhKey(z)
    return k && k !== primary && !primary.includes(k)
  }).slice(0, 6)
})

const sensesOpen = ref(false)

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const kind = (route.query.kind as 'new' | 'review' | 'drill') || 'new'
  const eids = kind === 'drill' ? eidsFromQuery(route.query.eids) : undefined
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
  media.value = entry.value
    ? await getWordMedia(db, entry.value.eid).catch(() => null)
    : null
  // 从详情页「接下一个」返回：载入完成后自动推进到下一关 / 下一个单词（D-260）
  if (route.query.autoNext === '1') await next()
  await loadMnemonic()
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
      ...(route.query.eids ? { eids: String(route.query.eids) } : {}),
      ...(route.query.resume ? { resume: String(route.query.resume) } : {}),
    },
  })
}

function playAudio(): void {
  const e = entry.value
  if (!e) return
  exampleAudio?.pause()
  exampleAudio = null
  void audioPlayer.play(e.eid, {
    missingHint: '这个词暂时没有发音',
    blockedHint: '发音暂时放不出来',
  })
}

/** 例句音（媒体索引里有、且与当前例句一致才显示按钮；点击给出明确反馈） */
async function playExample(): Promise<void> {
  const url = media.value?.exampleAudio
  if (!url) {
    audioHint.value = '这句暂时没有例句音频'
    return
  }
  audioPlayer.stop()
  exampleAudio?.pause()
  audioHint.value = ''
  examplePlaying.value = true
  try {
    exampleAudio = new Audio(url)
    exampleAudio.onended = () => {
      examplePlaying.value = false
      audioHint.value = ''
      exampleAudio = null
    }
    exampleAudio.onerror = () => {
      examplePlaying.value = false
      audioHint.value = '例句音频放不出来'
    }
    await exampleAudio.play()
    audioHint.value = '正在播放例句…'
  } catch {
    examplePlaying.value = false
    audioHint.value = '例句音频暂时放不出来'
  }
}

/** 继续 → 下一关（词卡零写入） */
async function next() {
  await advanceGate()
}

/** 词卡只展示精简内容，直达独立单词详情页看完整资料（D-242 修订） */
function openFullDetail(): void {
  const eid = entry.value?.eid
  if (!eid) return
  // 带上来源信息：详情页据此显示「接下一个」，并回到学习流自动继续下一关/下一个单词（D-260）
  const q: Record<string, string> = { eid, from: 'learn', packId: packId.value }
  for (const key of ['kind', 'part', 'skip', 'eids', 'resume'] as const) {
    if (route.query[key]) q[key] = String(route.query[key])
  }
  void router.push({ name: 'wordDetail', query: q })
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
    void loadMnemonic()
  },
)

onMounted(load)
</script>

<template>
  <LearnShell
    :show-aside="false"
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
    :show-aside="false"
    v-else-if="session.error.value"
    :index="0"
    :total="0"
    stage="词卡"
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
    :show-aside="false"
    v-else-if="!session.total.value"
    :index="0"
    :total="0"
    stage="词卡"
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
    :show-aside="false"
    v-else
      :index="session.index.value + 1"
      :total="session.total.value"
      stage="词卡"
      :can-skip="false"
      :primary-label="session.isLast.value ? '完成本轮' : '继续'"
      @exit="exit"
      @primary="next"
    >
      <section class="card card--stem card--stem-photo stack card--word">
        <!-- 手机单列纵向（词/音标/图 → 释义与信息块）；平板左右分栏，卡片吃满学习区高度 -->
        <div class="wordcard__body">
          <div class="wordcard__main">
            <div class="row row--between wordcard__head">
              <span class="chip">第 {{ session.index.value + 1 }} 个单词</span>
              <div class="row">
                <!-- D-242：词卡是精简视图，直达词汇表看完整详情；继续按钮在底栏右侧 -->
                <button
                  v-if="entry?.eid"
                  class="btn btn--secondary btn--sm"
                  type="button"
                  aria-label="查看详情"
                  @click="openFullDetail"
                >
                  <UIcon name="i-ph-info" />
                  详情
                </button>
                <!-- 更多义项弹窗入口 -->
                <button
                  v-if="extraSenses.length"
                  class="iconbtn"
                  type="button"
                  aria-label="更多义项"
                  @click="sensesOpen = true"
                >
                  <UIcon name="i-ph-list-dashes" />
                </button>
                <button class="audio" type="button" aria-label="听单词发音" @click="playAudio">
                  <UIcon name="i-ph-speaker-high" />
                </button>
              </div>
            </div>

            <div class="stem">
              <p class="stem__word">{{ entry?.w }}</p>
              <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
            </div>

            <!-- D-242：词图包进玻璃浮片（立体），无图则不占位 -->
            <div v-if="media?.image" class="wordcard__figure">
              <img class="scene" :src="media.image" :alt="entry?.w" loading="lazy" decoding="async" />
            </div>

            <p v-if="entry?.zh" class="stem__zh">{{ entry.zh }}</p>
          </div>

          <div class="wordcard__side">
            <!-- D-242：中文多义项（zhMore 去重主释义）+ 语义图标锚点；senses 例句仍在弹窗 -->
            <section v-if="zhMoreList.length" class="card card--tint wordcard__block wordcard__senses">
              <div class="wordcard__block-head">
                <span class="wordcard__block-title">
                  <span class="wordcard__icon wordcard__icon--mint"><UIcon name="i-ph-book-open-text" /></span>
                  <span class="wordcard__label">中文多义项</span>
                </span>
                <button
                  v-if="moreSenses.length > 2"
                  class="link wordcard__more--count"
                  type="button"
                  @click="sensesOpen = true"
                >
                  看全部 {{ moreSenses.length }} 条
                </button>
                <button
                  v-else-if="moreSenses.length"
                  class="link"
                  type="button"
                  @click="sensesOpen = true"
                >
                  看义项与例句
                </button>
              </div>
              <p
                v-for="(z, index) in zhMoreList"
                :key="index"
                class="wordcard__sense"
                :class="{ 'wordcard__sense--extra': index >= 2 }"
              >
                <span>{{ z }}</span>
              </p>
            </section>

            <!-- D-242：考纲改 chip 组 + 学士帽图标 -->
            <div v-if="detail.examTags.length" class="wordcard__block">
              <div class="wordcard__block-head">
                <span class="wordcard__block-title">
                  <span class="wordcard__icon wordcard__icon--sky"><UIcon name="i-ph-graduation-cap" /></span>
                  <span class="wordcard__label">考纲</span>
                </span>
              </div>
              <div class="wordcard__tags">
                <span v-for="t in detail.examTags" :key="t" class="chip chip--outline">{{ t }}</span>
              </div>
            </div>

            <!-- D-113：儿童白话升级为“孩子说”气泡，不再是一行灰字（D-264：补语义图标） -->
            <div v-if="detail.kidZh" class="kid-say">
              <span class="kid-say__label">
                <span class="wordcard__icon wordcard__icon--amber"><UIcon name="i-ph-chat-teardrop-text" /></span>
                孩子说
              </span>
              <p class="kid-say__text">{{ detail.kidZh }}</p>
            </div>

            <!-- D-242：词形补语义图标，方便背词时认变形（无则隐藏） -->
            <div v-if="detail.forms" class="wordcard__meta">
              <p>
                <span class="wordcard__icon wordcard__icon--violet"><UIcon name="i-ph-subscript" /></span>
                <span class="wordcard__label">词形</span>
                <span>{{ detail.forms }}</span>
              </p>
            </div>

            <section v-if="example.en" class="card card--tint wordcard__block wordcard__example">
              <div class="wordcard__block-head">
                <span class="wordcard__block-title">
                  <span class="wordcard__icon wordcard__icon--amber"><UIcon name="i-ph-quotes" /></span>
                  <span class="wordcard__label">例句</span>
                </span>
                <button
                  v-if="media?.exampleAudio && exampleAudioTrusted"
                  class="btn btn--secondary btn--sm"
                  type="button"
                  :disabled="examplePlaying"
                  @click="playExample"
                >
                  {{ examplePlaying ? '播放中…' : '听例句' }}
                </button>
              </div>
              <p class="ex__en">{{ example.en }}</p>
              <p v-if="example.zh" class="muted wordcard__example-zh">{{ example.zh }}</p>
            </section>

            <div v-if="detail.kidColl || detail.kidScene" class="wordcard__meta">
              <p v-if="detail.kidColl">
                <span class="wordcard__block-title">
                  <span class="wordcard__icon wordcard__icon--mint"><UIcon name="i-ph-link" /></span>
                  <span class="wordcard__label">搭配</span>
                </span>
                <span>{{ detail.kidColl }}</span>
              </p>
              <p v-if="detail.kidScene">
                <span class="wordcard__block-title">
                  <span class="wordcard__icon wordcard__icon--sky"><UIcon name="i-ph-image" /></span>
                  <span class="wordcard__label">场景</span>
                </span>
                <span>{{ detail.kidScene }}</span>
              </p>
            </div>

            <!-- D-270：我的助记（本机存一句话记忆法，拼写关也会显示） -->
            <section class="card card--tint wordcard__block">
              <div class="wordcard__block-head">
                <span class="wordcard__block-title">
                  <span class="wordcard__icon wordcard__icon--violet"><UIcon name="i-ph-lightbulb" /></span>
                  <span class="wordcard__label">我的助记</span>
                </span>
                <button
                  v-if="!mnemonicEditing"
                  class="btn btn--secondary btn--sm"
                  type="button"
                  @click="editMnemonic"
                >
                  {{ mnemonic ? '修改' : '写一句' }}
                </button>
              </div>
              <template v-if="mnemonicEditing">
                <input
                  v-model="mnemonicDraft"
                  class="input"
                  type="text"
                  placeholder="比如：environment = environ（环绕）+ ment → 环绕我们的一切"
                  aria-label="我的助记"
                  @keyup.enter="saveMnemonic"
                />
                <div class="row">
                  <button
                    class="btn btn--primary btn--sm grow"
                    type="button"
                    :disabled="mnemonicSaving"
                    @click="saveMnemonic"
                  >
                    {{ mnemonicSaving ? '保存中…' : '保存' }}
                  </button>
                  <button
                    class="btn btn--secondary btn--sm grow"
                    type="button"
                    @click="mnemonicEditing = false"
                  >
                    取消
                  </button>
                </div>
              </template>
              <p v-else-if="mnemonic" class="wordcard__sense">{{ mnemonic }}</p>
              <p v-else class="meta">写一句自己的记忆法，拼写关也会显示。</p>
              <p v-if="mnemonicHint" class="meta">{{ mnemonicHint }}</p>
            </section>

            <div v-if="audioHint" class="banner banner--warn" role="status">
              <UIcon name="i-ph-info" />
              <span>{{ audioHint }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 更多义项弹窗 -->
      <SheetShell v-model:open="sensesOpen" title="更多义项">
        <div class="stack">
          <!-- 弹窗内标题统一用 .card__title（与 WrongbookPage / PackPage / WordsPage 一致）。
               SheetShell 的 title 只作 aria-label，不渲染可见标题。 -->
          <p class="card__title">更多义项</p>
          <p class="meta">「{{ entry?.w }}」的其他义项</p>
          <div v-for="(sense, index) in moreSenses" :key="index" class="card stack stack--sm">
            <p class="meta">
              {{ sense.pos || '释义' }}
              <template v-if="sense.kid"> · {{ sense.kid }}</template>
            </p>
            <p class="stem__zh">{{ sense.zh }}</p>
            <p v-if="sense.example" class="ex__en">{{ sense.example }}</p>
            <p v-if="sense.exampleZh" class="muted">{{ sense.exampleZh }}</p>
          </div>
        </div>
      </SheetShell>
    </LearnShell>
</template>
