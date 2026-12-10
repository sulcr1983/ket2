<script setup lang="ts">
/**
 * 拼写关（原型 jade-v3.html `data-screen="spell"` / spec 12 §4.10 / 契约 §3.2）
 *
 * 结构**直接采用原型**（card card--stem card--stem-photo stack / stack--sm center /
 * chip / stem__zh / audio / link / slot-row / slot.is-filled / tile.is-used /
 * input--lg / banner），样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 两种模式：字母块（tiles）/ 系统键盘（keyboard），默认取设置。
 *
 * 规则（契约 §3.3）：
 * - sessionErrors 由本页内存持有（每词独立计数，答对归零）
 * - 连错 4 次 → 服务返回 revealAnswer + answerText，显示完整答案，用户点继续
 * - 「看一眼」不评 FSRS、不计错次
 * - 跳过：无确认，立即下一个，入错词本
 * - 拼写完全不碰 FSRS 字段
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { eidsFromQuery, modulesFromSkip } from '@/ui/composables/useGateQuery'
import { emptyActionRoute, emptySessionCopy } from '@/ui/composables/sessionEmpty'
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { submitSpelling } from '@/services/learning/spelling'
import { buildSpellingTiles } from '@/core/spelling-tiles'
import { spellTarget } from '@/core/spelling'
import { getLearningSettings, getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'
import { useWordAudioPlayer } from '@/ui/composables/useWordAudioPlayer'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))

type Mode = 'tiles' | 'keyboard'
const defaultMode = ref<Mode>('tiles')

/** 用户已输入的字母（tiles 模式逐个追加；keyboard 模式直接绑定） */
const typed = ref<string[]>([])
const keyboardValue = ref('')
const sessionErrors = ref(0)
const revealed = ref(false)
const revealText = ref('')
const feedback = ref<'ok' | 'bad' | ''>('')
const peeked = ref(false)
const submitting = ref(false)
const submitError = ref('')
const audioPlayer = useWordAudioPlayer(() => app.db.value)
const audioHint = audioPlayer.hint

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)
const answerLength = computed(() => spellTarget(String(entry.value?.w ?? '')).length)

/**
 * D-114：词组、含点/括号的词、超长词用字母块很难拼。
 * 规范 §3.5 允许“空格/连字符作为块或提示改用键盘”，这里默认切键盘（仍可手动切回）。
 */
const isTrickyWord = computed(() => {
  const w = String(entry.value?.w ?? '')
  if (!w) return false
  return /[\s.（）()]/.test(w) || spellTarget(w).length > 12
})

/**
 * D-141：词组默认键盘，但用户可在“字母块 / 键盘”间手动切换。
 * 手动选择必须在当前词内生效，不能被 isTrickyWord 反复覆盖。
 */
const modeOverride = ref<'tiles' | 'keyboard' | null>(null)
const effectiveMode = computed(() => modeOverride.value ?? (isTrickyWord.value ? 'keyboard' : defaultMode.value))

const answerPreview = computed(() => {
  const w = spellTarget(String(entry.value?.w ?? ''))
  if (!w) return ''
  // 提示：只显示首字母与长度，不显示完整拼写
  return `${w[0]}${'·'.repeat(Math.max(0, w.length - 1))}`
})

/** 字母块：目标词每个字符独立成块，再用确定性 Fisher-Yates 打乱（spec 01 §3.5）。 */
const tiles = computed(() => {
  const w = String(entry.value?.w ?? '')
  if (!spellTarget(w)) return []
  // 用户明确要求：只保留目标词应有的字母，不额外塞干扰字母
  return buildSpellingTiles(w, { distractors: 0 })
})

/** 已用掉的字母块下标（tiles 模式防重复使用） */
const usedTiles = ref<number[]>([])

const typedWord = computed(() =>
  effectiveMode.value === 'tiles' ? typed.value.join('') : keyboardValue.value,
)

const canSubmit = computed(() => {
  if (revealed.value || submitting.value) return false
  if (effectiveMode.value === 'tiles') {
    return typedWord.value.length > 0 && typedWord.value.length === answerLength.value
  }
  return typedWord.value.length > 0
})

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const settings = await getLearningSettings(db)
  // D-141：当前词重置为默认模式；用户手动切换由 modeOverride 保持到换词
  defaultMode.value = settings.spellMode
  modeOverride.value = null
  const kind = (route.query.kind as 'new' | 'review' | 'drill') || 'new'
  const eids = kind === 'drill' ? eidsFromQuery(route.query.eids) : undefined
  await session.open(db, {
    packId: packId.value,
    kind,
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
    ...(eids ? { eids } : {}),
  })
  gates.value = await getGateConfig(db, packId.value, modulesFromSkip(route.query.skip))
  // D-118：首次进入也要应用“词组/超长词默认键盘”，不能只在换词时生效
  resetPerWord()
}

const gates = ref<ResolvedGateConfig>()

/** 拼写不评 FSRS（D-038/D-055）：本关结束只推进关卡 */
async function advanceGate() {
  const db = app.db.value
  const config = gates.value
  if (!db || !config) return
  const step = await session.advance(db, app.deviceId.value, config, 'spelling')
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

function resetPerWord() {
  typed.value = []
  keyboardValue.value = ''
  usedTiles.value = []
  sessionErrors.value = 0
  revealed.value = false
  revealText.value = ''
  feedback.value = ''
  peeked.value = false
  audioHint.value = ''
  submitError.value = ''
  // D-141：下一词恢复默认；词组默认键盘，但本词内用户手动切换由 modeOverride 保持
  modeOverride.value = null
}

watch(
  () => session.index.value,
  () => resetPerWord(),
)

/**
 * D-113：拼对自动提交。
 * 拼写关的“提交”按钮只为拼错后主动确认保留；拼对的最后一个字母落下即判定并自动下一词。
 */
function maybeAutoSubmit(): void {
  if (revealed.value || submitting.value) return
  const target = spellTarget(String(entry.value?.w ?? ''))
  if (!target || typedWord.value !== target) return
  void submit()
}

watch(typedWord, () => maybeAutoSubmit())

/** 点字母块 */
function tapTile(t: { ch: string; id: string }, idx: number) {
  if (revealed.value || usedTiles.value.includes(idx)) return
  if (typed.value.length >= answerLength.value) return
  typed.value = [...typed.value, t.ch]
  usedTiles.value = [...usedTiles.value, idx]
}

/** D-115：点输入槽里已填的字母直接退回；字母块模式同步释放对应 tiles，不再需要“退格”按钮 */
function unfill(index: number): void {
  if (revealed.value) return
  if (effectiveMode.value === 'tiles') {
    typed.value = typed.value.slice(0, index)
    usedTiles.value = usedTiles.value.slice(0, index)
  } else {
    keyboardValue.value = keyboardValue.value.slice(0, index)
  }
}

/** 看一眼：显示完整拼写，不计错次（契约 §3.3） */
function peek() {
  if (revealed.value || peeked.value) return
  peeked.value = true
}

async function submit() {
  const db = app.db.value
  if (!db || !canSubmit.value || !entry.value) return
  submitting.value = true
  try {
    const res = await submitSpelling(db, {
      packId: packId.value,
      eid: entry.value.eid,
      answer: typedWord.value,
      spellMode: effectiveMode.value,
      opId: `op_${app.deviceId.value}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      deviceId: app.deviceId.value,
      sessionErrors: sessionErrors.value,
    })
    sessionErrors.value = res.sessionErrors

    if (res.correct) {
      feedback.value = 'ok'
      playDing()
      // 答对：轻“叮”后自动下一词
      window.setTimeout(() => void goNext(), 900)
    } else if (res.revealAnswer) {
      revealed.value = true
      revealText.value = res.answerText ?? String(entry.value.w ?? '')
      feedback.value = ''
    } else {
      feedback.value = 'bad'
    }
  } catch (e) {
    // 异常必须可见（PRODUCT §5 异常旅程：不静默丢数据）
    submitError.value = e instanceof Error ? e.message : String(e)
    console.error('[spell] submit failed', e)
  } finally {
    submitting.value = false
  }
}

/** 答对提示音：短促两音“叮”，不依赖音频文件；失败静默，不影响流程。 */
function playDing(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    const at = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, at)
    osc.frequency.setValueAtTime(1174.66, at + 0.08)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(at)
    osc.stop(at + 0.24)
    window.setTimeout(() => void ctx.close(), 400)
  } catch {
    // 提示音失败不阻断学习
  }
}

async function goNext() {
  await advanceGate()
}

/**
 * 主按钮：未揭示答案时提交拼写，揭示后进入下一关。
 *
 * 必须是具名函数：`@primary="revealed ? goNext : submit"` 会被 Vue 编译成
 * `$event => (revealed ? goNext : submit)`，只求值不调用，按钮点了没有任何反应。
 */
function onPrimary(): void {
  if (revealed.value) void goNext()
  else void submit()
}

async function skip() {
  const db = app.db.value
  if (!db) return
  // D-140：只写跳过事实，不在这里 next；由 advanceGate 统一推进，避免多跳一个词
  await session.skip(db, app.deviceId.value, 'spelling')
  await advanceGate()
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

function playAudio(): void {
  const e = entry.value
  if (!e) return
  void audioPlayer.play(e.eid, {
    missingHint: '这个词暂时没有发音',
    blockedHint: '发音暂时放不出来',
  })
}

/** 拼写方式临时切换（当前词生效，下一词恢复默认） */
function toggleMode() {
  modeOverride.value = effectiveMode.value === 'tiles' ? 'keyboard' : 'tiles'
  typed.value = []
  usedTiles.value = []
  keyboardValue.value = ''
}

onMounted(load)
</script>

<template>
  <LearnShell
    v-if="session.loading.value"
    :index="0"
    :total="0"
    stage="拼写"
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
    stage="拼写"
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
    stage="拼写"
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
      stage="拼写"
      :can-skip="false"
      :primary-label="revealed ? (session.isLast.value ? '完成本轮' : '继续') : '提交'"
      :primary-busy="submitting"
      :primary-disabled="!revealed && !canSubmit"
      right-icon="i-ph-keyboard"
      right-label="切换拼写方式"
      @exit="exit"
      @primary="onPrimary"
      @right="toggleMode"
    >
      <section class="card card--stem card--stem-photo stack">
        <div class="stack stack--sm center">
          <span class="chip">拼写 · {{ effectiveMode === 'tiles' ? '字母块' : '键盘' }}</span>
          <p v-if="entry?.zh" class="stem__zh">{{ entry.zh }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
          <div class="row">
            <button class="audio" type="button" aria-label="播放发音" @click="playAudio">
              <UIcon name="i-ph-speaker-high" />
            </button>
            <button v-if="!peeked && !revealed" class="link" type="button" @click="peek">
              <UIcon name="i-ph-eye" />
              看一眼（不计错）
            </button>
            <button
              v-if="!revealed"
              class="link"
              type="button"
              aria-describedby="spell-skip-hint"
              @click="skip"
            >
              跳过（入错题本）
            </button>
          </div>
          <span id="spell-skip-hint" class="sr-only">
            跳过会把这个词放进错题本，不计错次；不影响本次进度。
          </span>
        </div>

        <!-- 提示：只显示首字母与长度；看一眼后显示完整拼写 -->
        <p class="meta center">{{ peeked ? entry?.w : answerPreview }}</p>

        <!-- 输入槽（原型 slot-row / slot.is-filled）；D-115：点已填字母直接退回 -->
        <div class="slot-row">
          <button
            v-for="(ch, i) in typedWord.split('')"
            :key="i"
            type="button"
            class="slot is-filled"
            :aria-label="`退回到第 ${i + 1} 个字母`"
            @click="unfill(i)"
          >
            {{ ch }}
          </button>
          <span
            v-for="n in Math.max(0, answerLength - typedWord.length)"
            :key="'e' + n"
            class="slot"
          />
        </div>

        <!-- 字母块（原型 slot-row / tile.is-used） -->
        <div v-if="effectiveMode === 'tiles'" class="slot-row">
          <button
            v-for="(t, i) in tiles"
            :key="t.id"
            type="button"
            class="tile"
            :class="{ 'is-used': usedTiles.includes(i) }"
            :disabled="usedTiles.includes(i) || revealed"
            @click="tapTile(t, i)"
          >
            {{ t.ch }}
          </button>
        </div>

        <!-- 键盘模式（原型 input--lg） -->
        <input
          v-else
          v-model="keyboardValue"
          class="input input--lg"
          type="text"
          :disabled="revealed"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          placeholder="在这里输入单词"
          @keyup.enter="submit"
        />

        <p class="meta">连续答错 {{ sessionErrors }} 次</p>

        <!-- 连错 4 次的完整出口（契约 §3.4） -->
        <div v-if="revealed" class="banner banner--warn">
          <UIcon name="i-ph-lightbulb-fill" />
          <span>正确拼写是 <b>{{ revealText }}</b>，看一遍再继续。</span>
        </div>
        <div v-else-if="feedback === 'ok'" class="banner banner--ok">
          <UIcon name="i-ph-check-circle-fill" />
          <span>拼对了。</span>
        </div>
        <div v-else-if="feedback === 'bad'" class="banner banner--error">
          <UIcon name="i-ph-x-circle-fill" />
          <span>还不太对，再试一次。</span>
        </div>

        <div v-if="submitError" class="banner banner--error">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>提交失败：{{ submitError }}</span>
        </div>

        <div v-if="audioHint" class="banner banner--warn">
          <UIcon name="i-ph-info" />
          <span>{{ audioHint }}</span>
        </div>
      </section>
    </LearnShell>
</template>
