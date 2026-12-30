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
import { spellTarget, normalizeSpelling } from '@/core/spelling'
import { getLearningSettings, getGateConfig, updateLearningSettings } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'
import { useWordAudioPlayer } from '@/ui/composables/useWordAudioPlayer'
import { getWordMnemonic } from '@/services/learning/mnemonic'
import { userText } from '@/ui/composables/errorText'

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

/** 我的助记（D-270）：词卡里写的一句话记忆法，拼写关作为提示显示。 */
const mnemonic = ref('')
async function loadMnemonic(): Promise<void> {
  const db = app.db.value
  const eid = entry.value?.eid
  mnemonic.value = ''
  if (!db || !eid) return
  try {
    mnemonic.value = await getWordMnemonic(db, eid)
  } catch {
    mnemonic.value = ''
  }
}

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)
const answerLength = computed(() => spellTarget(String(entry.value?.w ?? '')).length)

/**
 * D-114：词组、含点/括号的词、超长词用字母块很难拼。
 * 规范 §3.5 允许“空格/连字符作为块或提示改用键盘”，这里默认切键盘（仍可手动切回）。
 */
/**
 * 超长单词提示（2026-12-11 收窄）。
 *
 * 原来是「含空格/标点 或 >12 字母」一律判为难拼 → 强制键盘。
 * 但输入槽现在已按词段分组（`a / lot / of` 之间留间隙），
 * 词组用字母块完全可拼，再强制键盘就是**覆盖用户的明确选择**，
 * 正是「改了之后下次继续这样」的根因之一。
 *
 * 现在只保留真正难拼的场景：**不含空格**的超长单词（>12 字母）。
 * 词组一律交给用户设置决定。
 */
const isTrickyWord = computed(() => {
  const w = String(entry.value?.w ?? '')
  if (!w) return false
  const hasSpace = /\s/.test(w)
  return !hasSpace && spellTarget(w).length > 12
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

/**
 * 词组按空格分段（2026-12-11）。
 *
 * 背景：`spellTarget()` 会删掉空格用于校验（`a lot of` → `alotof`），
 * 但**显示**不该这样——1454 个词组（占词库 6%）在输入槽里连成一串，
 * 孩子看不出词边界，也不知道该在哪断词。
 *
 * 这里只做显示分组：把原词按空格切开、逐段取 `spellTarget` 长度。
 * 校验仍用扁平字符串，`core` 层不动。
 */
const segments = computed(() => {
  const w = String(entry.value?.w ?? '')
  if (!w) return []
  return normalizeSpelling(w)
    .split(' ')
    .map((part) => spellTarget(part))
    .filter((part) => part.length > 0)
    .map((part) => part.length)
})

/**
 * 字母块列数（2026-12-11）。
 *
 * 原来字母块用 flex 自动折行：8 个字母在 297px 里得到 5+3，
 * 第二行居中、与第一行不对齐，视觉参差。
 * 这里按数量算出「两行尽量等分」的列数，交给 CSS grid 定列：
 *   6 → 3 列（3+3）· 7 → 4 列（4+3）· 8 → 4 列（4+4）· 9 → 5 列（5+4）
 * 单词不超过 5 个字母时单行排布。
 */
const tileCols = computed(() => {
  const n = tiles.value.length
  if (n === 0) return 1
  if (n <= 5) return n
  return Math.ceil(n / 2)
})

/**
 * 槽位模型：按「词段」分组（2026-12-11，D-165）。
 *
 * 之前是扁平数组 + `groupStart` 标记，配合 flex-wrap 排列——
 * 问题是**换行会发生在任意字母之间**：`a glass of water` 可能被拆成
 * `a gla / ss of / water`，一个词被劈成两半，孩子看不出词边界。
 *
 * 现在改成「组」结构：每个词段是一个不可分割的组，只允许**组与组之间**换行。
 *   a glass of water → [a] [glass] [of] [water]，每组内部绝不拆开。
 */
const slotGroups = computed(() => {
  const typedLen = typedWord.value.length
  const value = typedWord.value
  const groups: Array<{
    key: number
    slots: Array<{ index: number; ch: string; filled: boolean }>
  }> = []
  let index = 0
  for (let si = 0; si < segments.value.length; si += 1) {
    const len = segments.value[si]
    const slots: Array<{ index: number; ch: string; filled: boolean }> = []
    for (let k = 0; k < len; k += 1) {
      slots.push({
        index,
        ch: value[index] ?? '',
        filled: index < typedLen,
      })
      index += 1
    }
    groups.push({ key: si, slots })
  }
  return groups
})

/** 是否词组（多段）：决定用「紧凑组」还是「等分铺满」 */
const isPhrase = computed(() => slotGroups.value.length > 1)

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
  const resume = route.query.resume === '1' || route.query.resume === 'true'
  await session.open(db, {
    packId: packId.value,
    kind,
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
    ...(eids ? { eids } : {}),
    ...(resume ? { resume: true } : {}),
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
  /**
   * D-155：packId 为空时不能拿空字符串当路由参数。
   * `packId = String(route.params.packId ?? '')`，坏 URL 或跳转丢参时得到 `''`，
   * 而 `/learn/:packId/*` 的 packId 是必填，Vue Router 会抛
   * `Missing required param "packId"` 并中断整个关卡推进（实测浏览器报错）。
   * 这里兜底回首页，而不是把异常抛到用户面前。
   */
  const pid = packId.value
  if (!pid) {
    await router.replace({ name: 'home' })
    return
  }
  await router.replace({
    name: step.step.route,
    params: { packId: pid },
    query: {
      ...(route.query.kind ? { kind: String(route.query.kind) } : {}),
      ...(route.query.part ? { part: String(route.query.part) } : {}),
      ...(route.query.skip ? { skip: String(route.query.skip) } : {}),
      ...(route.query.eids ? { eids: String(route.query.eids) } : {}),
      ...(route.query.resume ? { resume: String(route.query.resume) } : {}),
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
  // D-254：换词必须回到隐藏态，否则上一词按住的状态会带到下一词
  peeked.value = false
  audioHint.value = ''
  submitError.value = ''
  // D-141：下一词恢复默认；词组默认键盘，但本词内用户手动切换由 modeOverride 保持
  modeOverride.value = null
  void loadMnemonic()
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

/**
 * 看一眼（D-254：按住显示、松手隐藏）。
 *
 * 语义演进：点一次「看一直」→ 限时 2.5 秒自动消失 → **按住才显示、松手立即消失**。
 * 定时器是替孩子决定「能看多久」，手一慢就错过；按住把时长交回用户手上，
 * 也天然杜绝「看一眼」变成「一直看」。
 * 不计错次、不评 FSRS（规范 §3.5）；每次按下记一次 hint，供结果页薄弱词判断。
 */
function peek() {
  if (revealed.value || peeked.value) return
  peeked.value = true
  if (entry.value) session.recordHint(entry.value.eid)
}

/**
 * 松手 / 手指拖出 / 系统手势打断 / 失焦：一律回到隐藏态（契约 §3.5）。
 *
 * 键盘走 Space/Enter 的 keydown/keyup，与 pointer 两条路径等价；
 * `preventDefault` 掉 Enter 的 keydown，避免按钮默认 click 抢先触发。
 */
function unpeek() {
  peeked.value = false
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
    if (!res.correct && entry.value) session.recordSpellingError(entry.value.eid)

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
    submitError.value = userText(e)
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

/**
 * 拼写方式切换。
 *
 * 2026-12-11 修复：原来只设 `modeOverride`（仅当前词生效），**从不写回设置**，
 * 于是用户切成"字母块"后，下一词 `resetPerWord()` 清空 override，
 * 词组又被 `isTrickyWord` 判成键盘——用户感受就是「改了之后下次继续这样」。
 *
 * 现在的契约：
 * - 用户手动切换 = 明确的偏好表达 → 写回设置（`spellMode`），以后一直是它。
 * - `modeOverride` 仍保留，只用于「本词立刻生效」，避免等待异步写库。
 * - 词组（`isTrickyWord`）仅在**用户没有明确偏好时**才默认键盘。
 */
/**
 * 拼写方式切换（D-165，2026-12-11）。
 *
 * 从「toggleMode 盲切」改为「setMode 明确目标」：参考图把模式做成显式双按钮
 * （字母块 / 键盘输入），用户点哪个就是哪个，不再需要猜当前状态。
 *
 * 契约：
 * - 用户手动选择 = 明确偏好 → 写回设置（`spellMode`），以后一直是它。
 * - `modeOverride` 用于「本词立刻生效」，避免等待异步写库。
 * - 切换时清空已输入内容，避免字母块与键盘的残留混在一起。
 */
async function setMode(next: Mode) {
  if (effectiveMode.value === next) return
  modeOverride.value = next
  typed.value = []
  usedTiles.value = []
  keyboardValue.value = ''
  const db = app.db.value
  if (!db) return
  try {
    await updateLearningSettings(db, { spellMode: next })
    defaultMode.value = next
  } catch {
    // 写库失败不阻断学习：本词仍按 override 生效，下次进页面再读设置
  }
}

onMounted(load)
</script>

<template>
  <LearnShell
    v-if="session.loading.value"
    :index="0"
    :total="0"
    :loading="true"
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
    <div class="empty" role="alert">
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
      @right="setMode(effectiveMode === 'tiles' ? 'keyboard' : 'tiles')"
    >
      <section class="card card--stem card--stem-photo stack">
        <!-- ① 题干卡：词义 + 音标 + 发音（参考图的独立成块） -->
        <div class="stack stack--sm center">
          <p v-if="entry?.zh" class="stem__zh">{{ entry.zh }}</p>
          <p v-if="entry?.ph" class="stem__ph">{{ entry.ph }}</p>
          <button
            class="audio audio--label"
            type="button"
            aria-label="听单词发音"
            @click="playAudio"
          >
            <UIcon name="i-ph-speaker-high" />
            听发音
          </button>
        </div>

        <!-- 我的助记：词卡里写过的记忆法，拼写时作为提示 -->
        <p v-if="mnemonic" class="meta center">我的助记：{{ mnemonic }}</p>

        <!-- 提示：默认只给首字母与长度；D-254 按住「按住看拼写」期间显示完整拼写 -->
        <p class="meta center" :class="{ 'is-peeked': peeked }">
          {{ peeked ? entry?.w : answerPreview }}
        </p>

        <!-- ② 作答区 -->
        <div class="spell-input">
          <!-- 输入槽：每个词段自成一组，组内绝不拆开，只在组间换行（D-165） -->
          <div
            class="slot-row slot-row--slots"
            :class="{ 'slot-row--single': !isPhrase, 'slot-row--phrase': isPhrase }"
          >
            <span v-for="g in slotGroups" :key="g.key" class="slot-group">
              <template v-for="s in g.slots" :key="s.index">
                <button
                  v-if="s.filled"
                  type="button"
                  class="slot is-filled"
                  :aria-label="`退回到第 ${s.index + 1} 个字母`"
                  @click="unfill(s.index)"
                >
                  {{ s.ch }}
                </button>
                <span v-else class="slot" />
              </template>
            </span>
          </div>

          <!-- 字母块（按数量等分，避免 5+3 参差） -->
          <div
            v-if="effectiveMode === 'tiles'"
            class="slot-row slot-row--tiles"
            :style="{ '--tile-cols': tileCols }"
          >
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
        </div>

        <!-- ④ 看一眼 / 跳过：白底描边按钮（D-165）。
             `.btn--ghost` 是透明底，实测看起来像纯文本、不像按钮，且长标签在 375 档折行。
             改用 `.btn--secondary`（白底 + 描边），完整含义由 aria-label 承载。
             D-254：提示改为「按住看拼写」——按住期间显示完整拼写，松手立即隐藏。
             按钮常驻不消失、不再用 disabled 表达状态，避免「跳过」变全宽导致布局跳动。 -->
        <div v-if="!revealed" class="row">
          <button
            class="btn btn--secondary btn--sm btn--hold grow"
            type="button"
            aria-label="按住显示完整拼写，松手隐藏；不计错次"
            @pointerdown="peek"
            @pointerup="unpeek"
            @pointerleave="unpeek"
            @pointercancel="unpeek"
            @blur="unpeek"
            @contextmenu.prevent
            @keydown.space.prevent="peek"
            @keydown.enter.prevent="peek"
            @keyup.space="unpeek"
            @keyup.enter="unpeek"
          >
            按住看拼写
          </button>
          <button
            class="btn btn--secondary btn--sm grow"
            type="button"
            aria-label="跳过这个词，把它放进错题本"
            aria-describedby="spell-skip-hint"
            @click="skip"
          >
            跳过
          </button>
        </div>
        <span id="spell-skip-hint" class="sr-only">
          跳过会把这个词放进错题本，先不算答错；不影响本次进度。
        </span>

        <!-- ⑤ 操作提示：说清隐藏交互（点已填字母可退回） -->
        <p class="meta center">按顺序点字母拼出来 · 点已填的字母可退回</p>

        <p class="meta">连续答错 {{ sessionErrors }} 次</p>

        <!-- 连错 4 次的完整出口（契约 §3.4） -->
        <div v-if="revealed" class="banner banner--warn" role="status">
          <UIcon name="i-ph-lightbulb-fill" />
          <span>正确拼写是 <b>{{ revealText }}</b>，看一遍再继续。</span>
        </div>
        <div v-else-if="feedback === 'ok'" class="banner banner--ok" role="status">
          <UIcon name="i-ph-check-circle-fill" />
          <span>拼对了。</span>
        </div>
        <div v-else-if="feedback === 'bad'" class="banner banner--error" role="status">
          <UIcon name="i-ph-x-circle-fill" />
          <span>还不太对，再试一次。</span>
        </div>

        <div v-if="submitError" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>提交失败：{{ submitError }}</span>
        </div>

        <div v-if="audioHint" class="banner banner--warn" role="status">
          <UIcon name="i-ph-info" />
          <span>{{ audioHint }}</span>
        </div>
      </section>
    </LearnShell>
</template>
