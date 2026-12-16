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
import { resetLearningSession } from '@/ui/composables/useLearningSession'
import { buildReviewSessionPlan, remainingNewQuota } from '@/services/learning/queue'
import { evaluateResume, type ResumeEvaluation } from '@/services/learning/resume'
import { getGateConfig, getLearningSettings, updateLearningSettings } from '@/services/settings'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { setCurrentPack } from '@/services/content/catalog'
import { downloadPack } from '@/services/content/download'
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
const resume = ref<ResumeEvaluation>()
/** 复习到期数：没有专门接口时留空（原型文案为「还有 N 个到期」） */
const reviewDue = ref<number | null>(null)
/** 有可续练会话时，开始学习先询问“继续/重新开始”（PRODUCT §3.4） */
const resumePrompt = ref(false)
const pendingAction = ref<'new' | 'review'>('new')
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
  try {
    const list = await listAvailablePacks(db)
    const targets = list.filter((p) => p.state === 'needsUpdate')
    if (!targets.length) return

    autoUpdating.value = true
    const currentPackId = current.value?.packId
    let currentUpdated = false
    for (const target of targets) {
      autoUpdateNote.value = `正在更新词库：${target.name}…`
      try {
        const result = await downloadPack(db, {
          packId: target.packId,
          version: target.version,
          baseUrl: target.baseUrl,
          allowCellular: true,
        })
        if (result.installed && target.packId === currentPackId) currentUpdated = true
      } catch {
        // 单个包失败不影响其它包；下次打开会重试
      }
    }
    if (currentUpdated) {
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

/** 本次关卡（D-096）：识别固定开启，其余可关；只影响本次会话，不改全局设置。 */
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

function toggleGate(gate: LearningGate): void {
  if (gate === 'recognition') return
  gatesOn.value = { ...gatesOn.value, [gate]: !gatesOn.value[gate] }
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
const currentPartGapText = computed(() => {
  const gap = currentPartGap.value
  if (!gap) return ''
  return gap.reason === 'quota'
    ? `今日新词额度已用完，${currentPart.value?.name ?? '本 Part'}还剩 ${gap.unseen} 个新词。`
    : `${currentPart.value?.name ?? '本 Part'}还剩 ${gap.unseen} 个新词没学。`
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
    remaining.value = await remainingNewQuota(db, packId, next)
  } catch (e) {
    error.value = userText(e, '调整额度失败')
  } finally {
    addingQuota.value = false
  }
}

/**
 * D-168（2026-12-11）：竖屏右列实测空洞 378px（内容止于 581，tabbar 在 960）。
 * 填充用真实增量信息——Part 进度：主卡只有当前 Part 一条进度，这里列出未完成
 * 的前几个，既不重复数字（D-148），也是选段学习的真实决策信息。
 */
const partRows = computed(() => {
  const parts = packDetail.value?.parts ?? []
  const undone = parts.filter((p) => !p.done)
  return (undone.length ? undone : parts).slice(0, 6)
})

const quotaText = computed(() => {
  if (remaining.value === null) return '额度未知'
  if (remaining.value <= 0) return '今日新词已完成'
  return `今日还剩 ${remaining.value} 个新词`
})

const reviewText = computed(() => {
  if (reviewDue.value === null) return '到期数量稍后可见'
  if (reviewDue.value <= 0) return '暂时没有到期的词'
  return `还有 ${reviewDue.value} 个到期，慢慢来。`
})

/** 主行动：额度用完且确有到期词时切到「去复习」（T-065 意图驱动） */
const primaryAction = computed(() =>
  wordsPrimaryAction({ remaining: remaining.value, due: reviewDue.value }),
)

const primaryLabel = computed(() => wordsPrimaryLabel(primaryAction.value))

function startPrimary(): void {
  const action = primaryAction.value === 'review' ? 'review' : 'new'
  // spec 01 §9：普通任务（new/review）再次进入时询问；drill 直接继续，不弹出询问。
  const resumable = resume.value?.status === 'ok' && resume.value.session?.kind !== 'drill'
  if (resumable) {
    pendingAction.value = action
    resumePrompt.value = true
    return
  }
  if (action === 'review') startReview()
  else startNew()
}

/** 用户选择“重新开始”：丢弃旧会话，再按原意图开新会话。 */
function restartLearning(): void {
  resetLearningSession()
  resume.value = undefined
  resumePrompt.value = false
  if (pendingAction.value === 'review') startReview()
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
    remaining.value = await remainingNewQuota(db, packId, settings.wordPerDay)
    resume.value = resumeEval
    reviewDue.value = plan ? plan.items.length + (plan.more ?? 0) : null
    gatesOn.value = {
      recognition: true,
      card: config.modules.card === 'on',
      reading: config.modules.reading === 'on',
      spelling: config.modules.spelling === 'on',
    }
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
  router.push({ name: 'quiz', params: { packId }, query: { kind: 'review' } })
}

function continueLast() {
  resumePrompt.value = false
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
      <p v-if="current" class="hero__meta">{{ current.meta.name }} · {{ metaLine }}</p>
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

    <div v-else class="content content--float content--split content--home content--col-b-plain content--col-b content--detail">
      <div class="col-a">
        <div v-if="autoUpdateNote" class="banner" role="status">
          <UIcon
            name="i-ph-arrows-clockwise"
            :style="autoUpdating ? { animation: 'update-spin 1.1s linear infinite' } : undefined"
          />
          <span>{{ autoUpdateNote }}</span>
        </div>
        <section class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">今日新词</span>
            <img class="card-banner__art" src="/assets/generated/flashcards@2x.webp" alt="" width="68" height="68" loading="lazy" decoding="async" />
          </div>
          <div class="row row--between">
            <span class="card__title">
              {{ remaining !== null && remaining <= 0 ? '今天已完成' : '继续学习' }}
            </span>
            <span
              v-if="packMeta && packMeta.partCount > 0"
              class="chip chip--mint"
              aria-label="多 Part：这个词库分成几段，可以分段学习"
            >多 Part</span>
          </div>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': currentPartPct + '%' }" />
          </div>
          <p class="meta">
            {{ quotaText }}
            <template v-if="currentPart">
              · {{ currentPart.name }} 已学 {{ currentPart.seen }}/{{ currentPart.total }}（{{
                currentPartPct
              }}%）
            </template>
            <span class="sr-only">额度是每天最多学几个新词，可以在背词设置里改。</span>
          </p>
          <!-- D-202：没到 100% 必须说清原因（额度用完 / 还有词没学），不能只给一个百分比。 -->
          <p v-if="currentPartGapText" class="meta" role="status">{{ currentPartGapText }}</p>
          <button class="btn btn--primary btn--block" type="button" @click="startPrimary">
            {{ primaryLabel }}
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
          <!-- D-148：复习并入主卡底部。它和学习新词是同一件事的两个分支，不该分居两栏。
               这里复用已登记的 .row/.meta/.btn 组合，不新增组件类（D-142 只减不增）。 -->
          <div class="row row--between">
            <span class="meta grow">复习 · {{ reviewText }}</span>
            <button class="btn btn--secondary btn--sm" type="button" @click="startReview">
              去复习
            </button>
          </div>
        </section>

        <section class="card card--tint stack stack--sm">
          <div class="row row--between">
            <span class="card__title">本次关卡</span>
            <button
              class="link"
              type="button"
              :aria-expanded="gatesOpen"
              @click="gatesOpen = !gatesOpen"
            >
              {{ gatesOpen ? '收起' : '调整' }}
            </button>
          </div>
          <!-- D-148：默认折叠成一行摘要。关卡开关是会话级低频设置，
               常驻四个芯片会与主卡 CTA 争注意力；展开后仍可页内切换。 -->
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
        </section>

        <button
          v-if="resume?.status === 'ok'"
          class="btn btn--secondary btn--block"
          type="button"
          @click="continueLast"
        >
          继续上次学到一半的进度
        </button>
      </div>

      <div class="col-b">
        <div class="row row--between">
          <p class="section-title">词库</p>
          <button class="link" type="button" @click="router.push({ name: 'packs' })">
            全部词库
            <UIcon name="i-ph-caret-right" />
          </button>
        </div>

        <button class="card card--row card--current" type="button" @click="openLibPicker">
          <img class="pack__cover" src="/assets/generated/pack-64@2x.webp" alt="" width="64" height="64" loading="lazy" decoding="async" />
          <span class="grow">
            <span class="pack__name">{{ current?.meta.name }}</span>
            <span class="pack__desc">{{ metaLine }} · 正在使用</span>
          </span>
          <span class="chip chip--mint">切换</span>
        </button>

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

        <!-- D-168：竖屏右列空洞 378px。主卡只有当前 Part 一条进度，这里列出未完成
             的 Part，是选段学习的真实决策信息，不与主卡重复数字（D-148）。 -->
        <section v-if="partRows.length" class="card list list--compact">
          <p class="section-title">Part 进度</p>
          <button
            v-for="p in partRows"
            :key="p.partId"
            class="list__item"
            type="button"
            :aria-label="`${p.name}，已学 ${p.seen} / ${p.total} 词`"
            @click="router.push({ name: 'parts', params: { packId: current.packId } })"
          >
            <span class="tileicon tileicon--mint"><UIcon name="i-ph-book-open-fill" /></span>
            <span class="grow">
              <span class="entry__name">{{ p.name }}</span>
              <span class="entry__sub">
                已学 {{ p.seen }}/{{ p.total }}<template v-if="p.unseen > 0"> · 还差 {{ p.unseen }} 个</template>
              </span>
            </span>
            <span class="chip chip--outline">{{ Math.round(p.ratio * 100) }}%</span>
          </button>
        </section>

        <!-- D-168：竖屏右列仍剩 198px 空洞，根因是一个真实可用性缺陷——
             「背词设置」入口只写在 .col-b--detail（横屏专用，竖屏隐藏），
             于是平板竖屏没有任何入口改额度/拼写方式/自动发音。
             补回入口既修可用性，也填掉空洞；不重复主卡数字（D-148）。 -->
        <section class="card list list--compact">
          <p class="section-title">本关设置</p>
          <button class="list__item" type="button" @click="router.push({ name: 'wordSettings' })">
            <span class="tileicon tileicon--amber"><UIcon name="i-ph-sliders-horizontal" /></span>
            <span class="grow">
              <span class="entry__name">背词设置</span>
              <span class="entry__sub">拼写方式 · 自动发音 · 每日额度</span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>
      </div>

      <!-- 横屏专用右侧工具区：竖屏隐藏，不占用移动端注意力 -->
      <aside class="col-b--detail" aria-label="横屏词库工具">
        <section class="card card--tint">
          <p class="section-title">当前词库</p>
          <p class="card__title">{{ current?.meta.name || '尚未选择词库' }}</p>
          <p class="meta">{{ metaLine || '选一个词库后开始学习' }}</p>
        </section>

        <!-- D-168：原「本关设置」块已并入 col-b（三端都可见，见上方 Part 进度后的
             入口卡）。此处保留会与新卡跨列重复「本关设置 / 背词设置」，违反 D-148；
             且其文案「今日额度：82 词库内可选」取的是 packMeta.wordCount（词库总词数），
             并非每日额度，属语义错误，一并移除。 -->
        <section class="card">
          <p class="section-title">快捷入口</p>
          <button class="btn btn--secondary btn--block" type="button" @click="openLibPicker">切换词库</button>
          <button class="btn btn--secondary btn--block" type="button" @click="router.push({ name: 'packs' })">词库商店</button>
        </section>
      </aside>
    </div>

    <!-- 续练询问（PRODUCT §3.4）：继续上次，或明确丢掉旧会话重新开始 -->
    <SheetShell v-model:open="resumePrompt" title="继续上次学习">
      <span class="card__title">继续上次的学习？</span>
      <p class="meta">
        上次还有没学完的词。继续会回到原来的位置；重新开始会丢弃这轮的续练点，从第一个词重来。
      </p>
      <div class="row">
        <button class="btn btn--primary btn--sm grow" type="button" @click="continueLast">
          继续上次
        </button>
        <button class="btn btn--secondary btn--sm" type="button" @click="restartLearning">
          重新开始
        </button>
      </div>
    </SheetShell>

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
