<script setup lang="ts">
/**
 * 拼写关（spec 12 §4.10 / 契约 §3.2 / 原型 screen="spell"）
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
import LearnShell from '@/ui/components/LearnShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { submitSpelling } from '@/services/learning/spelling'
import { getLearningSettings, getGateConfig } from '@/services/settings'
import type { ResolvedGateConfig } from '@/core/gates'
import { getWordAudio } from '@/services/audio/word-audio'

const route = useRoute()
const router = useRouter()
const app = useApp()
const session = useLearningSession()

const packId = computed(() => String(route.params.packId ?? ''))

type Mode = 'tiles' | 'keyboard'
const mode = ref<Mode>('tiles')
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
const audioHint = ref('')

const item = computed(() => session.current.value)
const entry = computed(() => item.value?.entry)
const answerLength = computed(() => String(entry.value?.w ?? '').length)

const answerPreview = computed(() => {
  const w = String(entry.value?.w ?? '')
  if (!w) return ''
  // 提示：只显示首字母与长度，不显示完整拼写
  return `${w[0]}${'·'.repeat(Math.max(0, w.length - 1))}`
})

/** 字母块：目标词打乱（同一词稳定） */
const tiles = computed(() => {
  const w = String(entry.value?.w ?? '')
  if (!w) return []
  const letters = w.split('')
  // 字母块 = 单词全部字母（重复字母就重复出现），再补几个干扰块。
  // 关键：**同一字母的出现次数必须 ≥ 单词里该字母的次数**，否则孩子永远拼不出正确答案，
  // 提交按钮会一直因长度不足而禁用（实测 information 的 3 个 i 曾因去重而无法完成）。
  const seed = w.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + session.index.value
  const arr = [...letters]
  // 补 2 个干扰字母（不从单词里删，只追加），让难度不至于完全等于原顺序
  const pool = 'abcdefghijklmnopqrstuvwxyz'
  for (let k = 0; k < 2; k += 1) {
    arr.push(pool[(seed + k * 7) % pool.length])
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed + i * 13) % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.map((ch, i) => ({ ch, id: `${i}-${ch}` }))
})

/** 已用掉的字母块下标（tiles 模式防重复使用） */
const usedTiles = ref<number[]>([])

const typedWord = computed(() =>
  mode.value === 'tiles' ? typed.value.join('') : keyboardValue.value,
)

const canSubmit = computed(() => typedWord.value.length > 0 && !revealed.value && !submitting.value)

async function load() {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const settings = await getLearningSettings(db)
  defaultMode.value = settings.spellMode
  mode.value = settings.spellMode
  await session.open(db, {
    packId: packId.value,
    kind: (route.query.kind as 'new' | 'review' | 'drill') || 'new',
    ...(route.query.part ? { partId: String(route.query.part) } : {}),
  })
  gates.value = await getGateConfig(db, packId.value)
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
  // 拼写方式可临时切换，下一词恢复默认（spec 12 §4.10）
  mode.value = defaultMode.value
}

watch(
  () => session.index.value,
  () => resetPerWord(),
)

/** 点字母块 */
function tapTile(t: { ch: string; id: string }, idx: number) {
  if (revealed.value || usedTiles.value.includes(idx)) return
  if (typed.value.length >= answerLength.value) return
  typed.value = [...typed.value, t.ch]
  usedTiles.value = [...usedTiles.value, idx]
}

function backspace() {
  if (revealed.value) return
  if (mode.value === 'tiles') {
    if (!typed.value.length) return
    typed.value = typed.value.slice(0, -1)
    usedTiles.value = usedTiles.value.slice(0, -1)
  } else {
    keyboardValue.value = keyboardValue.value.slice(0, -1)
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
      spellMode: mode.value,
      opId: `op_${app.deviceId.value}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      deviceId: app.deviceId.value,
      sessionErrors: sessionErrors.value,
    })
    sessionErrors.value = res.sessionErrors

    if (res.correct) {
      feedback.value = 'ok'
      // 答对：短暂停留后自动下一词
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

async function goNext() {
  await advanceGate()
}

async function skip() {
  const db = app.db.value
  if (!db) return
  await session.skip(db, app.deviceId.value)
  await advanceGate()
}

async function exit() {
  await router.replace({ name: 'words' })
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

/** 拼写方式临时切换（当前词生效，下一词恢复默认） */
function toggleMode() {
  mode.value = mode.value === 'tiles' ? 'keyboard' : 'tiles'
  typed.value = []
  usedTiles.value = []
  keyboardValue.value = ''
}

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
      stage="拼写"
      :can-skip="true"
      :primary-label="revealed ? (session.isLast.value ? '完成本轮' : '继续') : '提交'"
      :primary-busy="submitting"
      :primary-disabled="!revealed && !canSubmit"
      right-icon="i-ph-keyboard"
      right-label="切换拼写方式"
      @exit="exit"
      @skip="skip"
      @primary="revealed ? goNext : submit"
      @right="toggleMode"
    >
      <!-- 目标提示：不默认显示完整拼写 -->
      <section class="prompt-card">
        <div class="prompt-card__top">
          <span class="chip chip--plain">拼写 · {{ mode === 'tiles' ? '字母块' : '键盘' }}</span>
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

        <p v-if="entry?.zh" class="prompt-zh">{{ entry.zh }}</p>
        <p v-if="entry?.ph" class="prompt-ph">{{ entry.ph }}</p>

        <p class="prompt-hint">
          <!-- 看一眼后显示完整拼写；否则只显示首字母 + 长度 -->
          {{ peeked ? entry?.w : answerPreview }}
        </p>

        <UButton
          v-if="!peeked && !revealed"
          color="neutral"
          variant="subtle"
          size="sm"
          icon="i-ph-eye"
          label="看一眼（不计错）"
          @click="peek"
        />
      </section>

      <!-- 输入区 -->
      <section class="answer-box">
        <div class="answer-slots">
          <span
            v-for="(ch, i) in typedWord.split('')"
            :key="i"
            class="slot slot--filled"
          >{{ ch }}</span>
          <span v-for="n in Math.max(0, answerLength - typedWord.length)" :key="'e' + n" class="slot" />
        </div>
        <p class="errors">连错 {{ sessionErrors }} 次{{ sessionErrors >= 3 ? ' · 再看一次就要揭晓答案了' : '' }}</p>
        <p v-if="submitError" class="submit-error">提交失败：{{ submitError }}</p>
      </section>

      <!-- 字母块 -->
      <div v-if="mode === 'tiles'" class="tiles">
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

      <!-- 键盘模式 -->
      <UInput
        v-else
        v-model="keyboardValue"
        class="kb-input"
        size="lg"
        placeholder="输入拼写"
        :disabled="revealed"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        @keyup.enter="submit"
      />

      <div class="aux">
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          icon="i-ph-backspace"
          label="退格"
          :disabled="revealed"
          @click="backspace"
        />
      </div>

      <!-- 连错 4 次的完整出口（契约 §3.4） -->
      <p v-if="revealed" class="banner banner--reveal">
        <UIcon name="i-ph-lightbulb-fill" />
        <span>正确拼写是 <b>{{ revealText }}</b>，看一遍再继续。</span>
      </p>

      <p v-else-if="feedback === 'ok'" class="banner banner--ok">
        <UIcon name="i-ph-check-circle-fill" />
        拼对了。
      </p>
      <p v-else-if="feedback === 'bad'" class="banner banner--bad">
        <UIcon name="i-ph-x-circle-fill" />
        还不太对，再试一次。
      </p>

      <p v-if="audioHint" class="banner banner--warn">
        <UIcon name="i-ph-info" />
        {{ audioHint }}
      </p>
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

/* 提示卡 */
.prompt-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  align-items: flex-start;
  padding: var(--space-4);
  border: 1px solid var(--color-accent-mint-border);
  border-radius: var(--radius-card);
  background: linear-gradient(180deg, var(--color-surface) 0%, var(--color-accent-mint-container) 100%);
}

.prompt-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.chip--plain {
  padding: 3px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
}

.prompt-zh {
  margin: 0;
  font-size: var(--fs-h1);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.prompt-ph {
  margin: 0;
  font-size: var(--fs-lead);
  color: var(--color-text-subtle);
}

.prompt-hint {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-semibold);
  letter-spacing: 0.14em;
  color: var(--color-primary);
}

/* 输入槽 */
.answer-box {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.answer-slots {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.slot {
  display: grid;
  place-items: center;
  min-width: 34px;
  height: 46px;
  padding: 0 6px;
  border-bottom: 2px solid var(--color-line-strong);
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.slot--filled {
  border-bottom-color: var(--color-primary);
  color: var(--color-primary-deep);
}

.errors {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.submit-error {
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-surface-muted);
  color: var(--color-text);
  font-size: var(--fs-meta);
}

/* 字母块 */
.tiles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.tile {
  min-width: 44px;
  height: 48px;
  padding: 0 var(--space-2);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-ctl);
  background: var(--color-surface);
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
  cursor: pointer;
}

.tile.is-used {
  opacity: 0.35;
  cursor: default;
}

.kb-input {
  width: 100%;
}

.aux {
  display: flex;
  justify-content: flex-end;
}

/* 提示条 */
.banner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: 13px 14px;
  border-radius: var(--radius-row);
  font-size: var(--fs-body);
  font-weight: var(--fw-semibold);
  background: var(--color-surface-muted);
  color: var(--color-primary-deep);
}

.banner--ok {
  background: var(--color-accent-mint-container);
}

.banner--bad {
  background: var(--color-state-danger-container);
  color: var(--color-on-danger);
}

.banner--warn {
  background: var(--color-accent-amber-container);
  color: var(--color-accent-amber);
}

.banner--reveal {
  background: var(--color-accent-amber-container);
  color: var(--color-accent-amber);
}
</style>
