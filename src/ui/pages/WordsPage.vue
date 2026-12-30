<script setup lang="ts">
/**
 * 背单词模块首页（原型 jade-v3.html `data-screen="words"` / spec 12 §4.2 / 契约 §11.1）
 *
 * 结构**直接采用原型**（hero--words / content--float content--split content--home /
 * card--float / card--row card--amber / card--row card--current / stats card--tile），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * - 主卡：学习新词（今日剩余额度 / Part 进度）
 * - 复习卡：到期数量
 * - 当前词库 + 词汇表 / 错题本
 * - 右上：背词设置入口（D-089）
 * - 有可续练会话时给出「继续上次」
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import SheetShell from '@/ui/components/SheetShell.vue'
import { buildReviewSessionPlan, remainingNewQuota } from '@/services/learning/queue'
import { evaluateResume, type ResumeEvaluation } from '@/services/learning/resume'
import { getGateConfig, getLearningSettings, updateLearningSettings, updatePackGateModules } from '@/services/settings'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { setCurrentPack } from '@/services/content/catalog'
import { autoUpdateInstalledPacks as autoUpdateInstalledPacksService } from '@/services/content/auto-update'
import { prefetchPackMedia } from '@/services/content/media-warm'
import { wordsPrimaryAction, wordsPrimaryLabel } from '@/ui/composables/wordsCta'
import { partGapReason } from '@/core/part'
import type { LearningGate } from '@/core/gates'
import { userText } from '@/ui/composables/errorText'

const router = useRouter()
const app = useApp()
const { current, packMeta, packDetail } = app

const loading = ref(true)
const error = ref('')
const remaining = ref<number | null>(null)
/** 今日新词目标（wordPerDay）：用于计算「今日完成/目标」，与首页同一口径。 */
const wordPerDay = ref<number>()
const resume = ref<ResumeEvaluation>()
/** 复习到期数：没有专门接口时留空（原型文案为「还有 N 个到期」） */
const reviewDue = ref<number | null>(null)

/** V2 showLibPanel 迁移：背单词页直接弹窗选已装词库，不必先去商店 */
const libOpen = ref(false)
const libs = ref<AvailablePack[]>([])
const libBusy = ref('')
/** D-132/D-162：打开背单词时把**所有**已装包的旧版本静默升级到最新 */
const autoUpdating = ref(false)
const autoUpdateNote = ref('')

/**
 * 静默升级所有已安装词库的旧版本。
 *
 * D-132 原本只升级**当前包**，导致非当前包永远停在旧版本，商店才不得不保留
 * 「有新版本」提示和手动更新按钮。D-162 改为全量：所有 `needsUpdate` 的包逐个升级。
 *
 * 成本可控：词池版本相同时 `downloadPack` 会 `reusePool`，增量只有一个 pack.json。
 * 失败静默（不阻断学习），下次打开会再试。
 */
async function autoUpdateInstalledPacks(): Promise<void> {
  const db = app.db.value
  if (!db || autoUpdating.value) return
  autoUpdating.value = true
  try {
    const currentPackId = current.value?.packId
    // D-276：统一走 auto-update 服务（App 启动也会跑一轮，in-flight 锁保证不重复下载）
    const result = await autoUpdateInstalledPacksService(db, {
      scopes: ['word'],
      onProgress: (pack) => {
        autoUpdateNote.value = `正在更新词库：${pack.name}…`
      },
    })
    if (result.updated.some((pack) => pack.packId === currentPackId)) {
      await app.reloadCurrent()
      await load()
    }
  } catch {
    // 自动升级失败不阻断学习
  } finally {
    autoUpdateNote.value = ''
    autoUpdating.value = false
  }
}

/** 本次关卡（D-096 修订）：识别固定开启，其余可关；落库到「仅当前词库」的关卡覆盖（不改全局设置）。 */
const GATES: Array<{ id: LearningGate; label: string; fixed?: boolean }> = [
  { id: 'recognition', label: '识别', fixed: true },
  { id: 'card', label: '词卡' },
  { id: 'reading', label: '朗读' },
  { id: 'spelling', label: '拼写' },
]
const gatesOn = ref<Record<LearningGate, boolean>>({
  recognition: true,
  card: true,
  reading: true,
  spelling: true,
})
/** 关卡设置保存失败提示（不改全局，落库到当前词库） */
const gateNote = ref('')

/**
 * 切换本次关卡（D-096 修订）：落库到「仅当前词库」的关卡覆盖（byPack），
 * 刷新/下次进入仍然生效；识别关固定开启，不改全局设置。
 */
async function toggleGate(gate: LearningGate): Promise<void> {
  if (gate === 'recognition') return
  const next = !gatesOn.value[gate]
  gatesOn.value = { ...gatesOn.value, [gate]: next }
  const db = app.db.value
  const packId = current.value?.packId
  if (!db || !packId) return
  try {
    const settings = await getLearningSettings(db)
    await updatePackGateModules(db, packId, {
      ...(settings.byPack[packId] ?? {}),
      [gate]: next ? 'on' : 'off',
    })
    gateNote.value = ''
  } catch (e) {
    gatesOn.value = { ...gatesOn.value, [gate]: !next }
    gateNote.value = userText(e, '关卡设置保存失败')
  }
}

/** D-148：本次关卡默认折叠成一行摘要——关卡开关是会话级低频设置，常驻四个芯片会与主卡 CTA 争注意力。 */
const gatesOpen = ref(false)
const gatesSummary = computed(
  () =>
    GATES.filter((gate) => gatesOn.value[gate.id])
      .map((gate) => gate.label)
      .join(' · ') || '未开启任何关卡',
)

/** 关闭的关卡 → 路由 query `skip=card,spelling` */
function skipQuery(): Record<string, string> {
  const off = GATES.filter((gate) => !gatesOn.value[gate.id]).map((gate) => gate.id)
  return off.length ? { skip: off.join(',') } : {}
}

const metaLine = computed(() => {
  const m = packMeta.value
  if (!m) return ''
  return `${m.wordCount} 词${m.partCount ? ` · ${m.partCount} 个 Part` : ''}`
})

const overallPct = computed(() => {
  const r = packDetail.value?.overall.ratio
  return typeof r === 'number' ? Math.round(r * 100) : 0
})

/** 主卡优先显示当前 Part 进度（spec 12 §4.2）；无 Part 时回退整包进度。 */
const currentPart = computed(() => {
  const parts = packDetail.value?.parts ?? []
  return (
    parts.find((p) => !p.done && p.seen > 0) ??
    parts.find((p) => !p.done) ??
    parts[0]
  )
})
const currentPartPct = computed(() =>
  currentPart.value ? Math.round(currentPart.value.ratio * 100) : overallPct.value,
)

/**
 * D-202：Part 进度 = 已首答新词数 / Part 词数，与「掌握 / 复习过」无关。
 * 没到 100% 必须说清原因——最常见的是今日新词额度用完（本 Part 还剩词）。
 */
const currentPartGap = computed(() => {
  const part = currentPart.value
  if (!part) return null
  const reason = partGapReason(part, remaining.value)
  if (reason === 'done') return null
  return { reason, unseen: part.unseen }
})
const addQuotaCount = computed(() => Math.min(5, currentPartGap.value?.unseen ?? 0))
const addingQuota = ref(false)

/** 今日加学：把每日额度临时调高，继续学完本 Part 剩下的新词。 */
async function addTodayQuota(): Promise<void> {
  const db = app.db.value
  const packId = current.value?.packId
  const add = addQuotaCount.value
  if (!db || !packId || !add || addingQuota.value) return
  addingQuota.value = true
  try {
    const settings = await getLearningSettings(db)
    const next = settings.wordPerDay + add
    await updateLearningSettings(db, { wordPerDay: next })
    wordPerDay.value = next
    remaining.value = await remainingNewQuota(db, packId, next)
  } catch (e) {
    error.value = userText(e, '调整额度失败')
  } finally {
    addingQuota.value = false
  }
}

const quotaText = computed(() => {
  if (remaining.value === null) return '额度未知'
  if (remaining.value <= 0) return '今日新词已完成'
  return `今日还剩 ${remaining.value} 个新词`
})

/**
 * 今日新词完成量 / 目标：与首页 `wordPerDay - remaining` 同一口径（问题01）。
 * 只与「今日额度」有关，切换 Part 不会改变已完成的今日新词数。
 */
const todayDone = computed(() => {
  if (wordPerDay.value == null || remaining.value == null) return 0
  return Math.max(0, wordPerDay.value - remaining.value)
})
const todayPct = computed(() => {
  if (!wordPerDay.value) return 0
  return Math.min(100, Math.round((todayDone.value / wordPerDay.value) * 100))
})

const reviewText = computed(() => {
  if (reviewDue.value === null) return '正在检查复习任务'
  if (reviewDue.value <= 0) return '今日暂无到期复习'
  return `还有 ${reviewDue.value} 个到期，慢慢来。`
})

/** 主行动：额度用完且确有到期词时切到「去复习」（T-065 意图驱动） */
const primaryAction = computed(() =>
  wordsPrimaryAction({ remaining: remaining.value, due: reviewDue.value }),
)

const primaryLabel = computed(() => wordsPrimaryLabel(primaryAction.value))

function startPrimary(): void {
  const action = primaryAction.value === 'review' ? 'review' : 'new'
  // D-263：有可续练进度时页面下方已有独立的「继续上次」入口，主按钮直接开新任务，不再二次弹窗。
  if (action === 'review') startReview()
  else startNew()
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db || !current.value) {
      loading.value = false
      return
    }
    const packId = current.value.packId
    // D-211：进入背词页时的只读查询并行，缩短路由切换后的主线程占用
    const [settings, resumeEval, plan, config] = await Promise.all([
      getLearningSettings(db),
      evaluateResume(db),
      // 到期数复用只读的复习队列装配（不新增服务层接口）；包未装/读取失败时保持 null → 文案回落
      buildReviewSessionPlan(db, packId).catch(() => null),
      getGateConfig(db, packId),
    ])
    wordPerDay.value = settings.wordPerDay
    remaining.value = await remainingNewQuota(db, packId, settings.wordPerDay)
    resume.value = resumeEval
    reviewDue.value = plan ? plan.items.length + (plan.more ?? 0) : null
    gatesOn.value = {
      recognition: true,
      card: config.modules.card === 'on',
      reading: config.modules.reading === 'on',
      spelling: config.modules.spelling === 'on',
    }
    // D-240：进入词库后，空闲时后台分批把该词库全部词图/词音/例句音预下载到 content-media-v1 缓存（离线/秒开）
    const idle: (cb: () => void) => void =
      typeof window !== 'undefined' && 'requestIdleCallback' in window
        ? (cb) => (window as unknown as { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(cb)
        : (cb) => {
            setTimeout(cb, 1500)
          }
    idle(() => void prefetchPackMedia(db, packId, { lowPriority: true }))
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
  // D-132：加载完成后检查当前包是否有新版本，有就静默升级（失败不阻断）
  void autoUpdateInstalledPacks()
}

function startNew() {
  const packId = current.value?.packId
  if (!packId) return
  // D-137：主按钮固定“按当前 Part 开始/继续”，选 Part 交给独立的“选择 Part”入口
  const partId = currentPart.value?.partId
  router.push({
    name: 'quiz',
    params: { packId },
    query: { kind: 'new', ...(partId ? { part: partId } : {}), ...skipQuery() },
  })
}

function startReview() {
  const packId = current.value?.packId
  if (!packId) return
  // 问题04：明确没有到期词时不进入空复习（null 表示尚未算出，交给下方的禁用按钮兜底）
  if (reviewDue.value !== null && reviewDue.value <= 0) return
  router.push({ name: 'quiz', params: { packId }, query: { kind: 'review', ...skipQuery() } })
}

function continueLast() {
  const rec = resume.value?.session
  const packId = rec?.packId ?? current.value?.packId
  if (!packId) return
  // 必须带回 kind/part，否则会话会被按 new + 无 Part 重建，续练点与队列对不上
  const kind = rec?.kind === 'review' || rec?.kind === 'drill' ? rec.kind : 'new'
  const eids = rec?.kind === 'drill' ? rec.items.map((item) => item.eid).join(',') : ''
  router.push({
    name: 'quiz',
    params: { packId },
    query: {
      kind,
      ...(rec?.partId ? { part: rec.partId } : {}),
      ...(eids ? { eids } : {}),
      resume: '1',
      ...skipQuery(),
    },
  })
}

/** V2 showLibPanel 迁移：打开已装词库列表，直接切换当前词库 */
async function openLibPicker(): Promise<void> {
  const db = app.db.value
  if (!db) return
  libOpen.value = true
  try {
    const all = await listAvailablePacks(db)
    libs.value = all.filter((p) => p.state !== 'available')
  } catch {
    libs.value = []
  }
}

async function pickLib(p: AvailablePack): Promise<void> {
  const db = app.db.value
  if (!db || libBusy.value) return
  if (p.packId === current.value?.packId) {
    libOpen.value = false
    return
  }
  libBusy.value = p.packId
  try {
    const view = await setCurrentPack(db, p.packId)
    app.applyCurrent(view)
    libOpen.value = false
    await load()
  } catch (e) {
    error.value = userText(e)
  } finally {
    libBusy.value = ''
  }
}

function goStoreFromLib(): void {
  libOpen.value = false
  void router.push({ name: 'packs' })
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--words">
      <div class="topbar">
        <div class="topbar__title">背单词</div>
        <button
          class="iconbtn"
          type="button"
          aria-label="背词设置"
          @click="router.push({ name: 'wordSettings' })"
        >
          <UIcon name="i-ph-sliders-horizontal" />
        </button>
      </div>
      <!-- D-148：hero 只留 2 层。额度（还剩 N 个）与 Part 进度都只在主卡出现一次，
           不再在 hero 重复一遍——这是「无关内容的字太多」的直接来源。 -->
      <p v-if="current" class="hero__meta">{{ current.meta.name }} · 今日学习</p>
    </div>

    <div v-if="loading" class="content content--home">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在准备…</p>
      </div>
    </div>

    <div v-else-if="error" class="content content--home">
      <div class="empty" role="alert">
        <p class="empty__title">这一页没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>
    </div>

    <div v-else-if="!current" class="content content--home">
      <div class="empty">
        <p class="empty__title">还没有内容包</p>
        <p class="meta">先去词库商店装一个词库。</p>
        <button class="btn btn--primary" type="button" @click="router.push({ name: 'packs' })">
          去词库商店
        </button>
      </div>
    </div>

    <div v-else class="content content--float content--split content--home content--col-b-plain content--col-b content--words">
      <div class="col-a">
        <div v-if="autoUpdateNote" class="banner" role="status">
          <UIcon
            name="i-ph-arrows-clockwise"
            :style="autoUpdating ? { animation: 'update-spin 1.1s linear infinite' } : undefined"
          />
          <span>{{ autoUpdateNote }}</span>
        </div>
        <section class="card card--float words-main">
          <div class="row row--between words-main__head">
            <span class="words-main__title">
              {{ remaining !== null && remaining <= 0 ? '今天已完成' : '今天继续学习' }}
            </span>
            <span v-if="packMeta && packMeta.partCount > 0" class="chip chip--mint">多 Part</span>
          </div>
          <p class="meta">
            {{ quotaText }}
            <template v-if="currentPart">
              · {{ currentPart.name }} 已学 {{ currentPart.seen }}/{{ currentPart.total }}（{{
                currentPartPct
              }}%）
            </template>
          </p>

          <div class="words-progress">
            <div class="row row--between">
              <span class="words-progress__label">
                <span class="wordcard__icon wordcard__icon--mint"><UIcon name="i-ph-chart-line-up" /></span>
                今日新词进度
              </span>
              <span class="words-progress__fraction">
                <b>{{ todayDone }}</b>
                <span>/ {{ wordPerDay ?? 0 }}</span>
              </span>
            </div>
            <div class="progress">
              <div class="progress__fill" :style="{ '--p': todayPct + '%' }" />
            </div>
          </div>

          <button class="btn btn--primary btn--block words-cta" type="button" @click="startPrimary">
            <span class="words-cta__main">
              <UIcon name="i-ph-play" />
              {{ primaryLabel }}
            </span>
          </button>
          <button
            v-if="currentPartGap?.reason === 'quota' && addQuotaCount > 0"
            class="btn btn--secondary btn--block"
            type="button"
            :disabled="addingQuota"
            @click="addTodayQuota"
          >
            {{ addingQuota ? '正在调整…' : `今日加学 ${addQuotaCount} 个` }}
          </button>
          <button
            v-if="packMeta && packMeta.partCount > 0"
            class="btn btn--secondary btn--block"
            type="button"
            :aria-label="`选择 Part，当前 ${currentPart?.name ?? '未选择'}`"
            @click="router.push({ name: 'parts', params: { packId: current.packId } })"
          >
            选择 Part（{{ packMeta.partCount }}）
            <UIcon name="i-ph-caret-right" />
          </button>

          <button
            v-if="resume?.status === 'ok'"
            class="card card--row words-row"
            type="button"
            @click="continueLast"
          >
            <span class="wordcard__icon wordcard__icon--sky"><UIcon name="i-ph-arrow-counter-clockwise" /></span>
            <span class="grow">
              <span class="entry__name">继续上次学习</span>
            </span>
            <span class="link">继续 →</span>
          </button>
          <button
            class="card card--row words-row"
            type="button"
            :disabled="reviewDue === null || reviewDue <= 0"
            @click="startReview"
          >
            <span class="wordcard__icon wordcard__icon--amber"><UIcon name="i-ph-arrows-clockwise" /></span>
            <span class="grow">
              <span class="entry__name">到期复习</span>
              <span class="entry__sub">{{ reviewText }}</span>
            </span>
            <span v-if="reviewDue !== null && reviewDue > 0" class="link">去复习 →</span>
          </button>
        </section>
      </div>

      <div class="col-b words-side">
        <section class="card card--tint">
          <div class="row row--between">
            <span class="wordcard__block-title">
              <span class="wordcard__icon wordcard__icon--sky"><UIcon name="i-ph-book-open-text" /></span>
              <span class="wordcard__label">当前词库</span>
            </span>
            <span class="chip chip--mint">正在使用</span>
          </div>
          <p class="card__title">{{ current?.meta.name || '尚未选择词库' }}</p>
          <p class="meta">{{ metaLine || '选一个词库后开始学习' }}</p>
          <p v-if="packDetail" class="meta">
            整个词库 已学 {{ packDetail.overall.seen }}/{{ packDetail.overall.total }}（{{ overallPct }}%）
          </p>
          <button class="link" type="button" @click="openLibPicker">切换词库 →</button>
        </section>

        <section class="card">
          <div class="wordcard__block-title">
            <span class="wordcard__icon wordcard__icon--mint"><UIcon name="i-ph-toolbox" /></span>
            <span class="wordcard__label">学习工具</span>
          </div>
          <div class="stats">
            <button class="card card--tile card--sky" type="button" @click="router.push({ name: 'vocab' })">
              <img class="ill" src="/assets/generated/vocab@2x.webp" alt="" loading="lazy" decoding="async" />
              <span class="entry__name">词汇表</span>
              <span class="entry__sub">{{ packMeta?.wordCount ?? 0 }} 词</span>
            </button>
            <button class="card card--tile card--violet" type="button" @click="router.push({ name: 'wrongbook' })">
              <img class="ill" src="/assets/generated/wrongbook@2x.webp" alt="" loading="lazy" decoding="async" />
              <span class="entry__name">错题本</span>
              <span class="entry__sub">把错的捡回来</span>
            </button>
          </div>
        </section>

        <section class="card card--violet">
          <div class="row row--between">
            <span class="wordcard__block-title">
              <span class="wordcard__icon wordcard__icon--violet"><UIcon name="i-ph-sliders-horizontal" /></span>
              <span class="wordcard__label">本次学习内容</span>
            </span>
            <button
              class="link"
              type="button"
              :aria-expanded="gatesOpen"
              @click="gatesOpen = !gatesOpen"
            >
              {{ gatesOpen ? '收起' : '调整' }}
            </button>
          </div>
          <p v-if="!gatesOpen" class="meta">{{ gatesSummary }}</p>
          <template v-else>
            <div class="row row--wrap">
              <button
                v-for="gate in GATES"
                :key="gate.id"
                type="button"
                class="chip chip--outline"
                :class="{ 'is-on': gatesOn[gate.id], 'is-fixed': gate.fixed }"
                :disabled="gate.fixed"
                :aria-pressed="gatesOn[gate.id]"
                @click="toggleGate(gate.id)"
              >
                <UIcon v-if="gate.fixed" name="i-ph-lock-simple" />
                {{ gate.label }}
                <template v-if="!gate.fixed && !gatesOn[gate.id]"> · 关</template>
              </button>
            </div>
            <p class="meta">识别关必开；关闭的关卡本次不出现。</p>
          </template>
          <p v-if="gateNote" class="banner banner--error" role="alert">{{ gateNote }}</p>
        </section>
      </div>
    </div>

    <!-- V2 showLibPanel 迁移：背单词页直接切换已装词库 -->
    <SheetShell v-model:open="libOpen" title="选择要练的词库">
      <div class="stack">
        <button
          v-for="p in libs"
          :key="p.packId"
          class="card card--row"
          :class="{ 'card--current': p.packId === current?.packId }"
          type="button"
          :disabled="libBusy === p.packId"
          @click="pickLib(p)"
        >
          <img class="pack__cover" src="/assets/generated/pack-64@2x.webp" alt="" width="64" height="64" loading="lazy" decoding="async" />
          <span class="grow">
            <span class="pack__name">{{ p.name }}</span>
            <span class="pack__desc">
              {{ p.count }} 词{{ p.partCount ? ` · ${p.partCount} 个 Part` : '' }}
            </span>
          </span>
          <span v-if="p.packId === current?.packId" class="chip chip--mint">✓ 当前</span>
        </button>

        <button class="card card--row" type="button" @click="goStoreFromLib">
          <span class="tileicon tileicon--sky"><UIcon name="i-ph-storefront-fill" /></span>
          <span class="grow">
            <span class="pack__name">词库商店</span>
            <span class="pack__desc">下载新词库</span>
          </span>
          <UIcon name="i-ph-caret-right" />
        </button>
        <p class="meta">词库的管理与移除在「词汇表」；下载新词库去词库商店。</p>
      </div>
    </SheetShell>
  </section>
</template>
